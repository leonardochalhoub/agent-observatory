#!/usr/bin/env python3
"""Portão do pull request: com risco, o merge só sai com a resposta do dono (decisão dele, 22/12: "Só quando houver risco")."""
import datetime, json, re, time, unittest
from pathlib import Path

import test_entrega as te
from test_evidencia import GATE
from test_portao_da_spec import evento

BANCO, M0 = "db/migrations/1.sql", "<!-- factory:evidencia -->"
ESPERA = re.compile(r"<!-- factory:espera (\w{12}) (\S+) -->")
HORA = 3_600_000
LINHAS = "".join(f"linha {n}\n" for n in range(30))
VERSAO = """printf 'export const APP_RELEASE_AT = "%s";\\n' "$1" > release.ts\n"""  # como nos projetos de verdade


def agora():
    return int(time.time() * 1000)


class Portao(te.Base):
    ci = False
    toca = {BANCO: "create table nota (i int);\n"}

    def setUp(self):
        super().setUp(); self.gh([[]])
        d = self.w.parent; orca = d / "bin/orca"
        orca.write_text(f'#!/bin/sh\necho "$@" >> {d}/orca-chamadas\ncat {d}/orca.json\n'); orca.chmod(0o755)
        self.env["ORCA_CLI_COMMAND"] = str(orca)

    def ramo(self):
        """A migração é cercada e entra antes do aceite, como o supervisor faz."""
        self.na_main({".cvg/gate.yaml": GATE, "factory/versao.sh": VERSAO, "release.ts": 'export const APP_RELEASE_AT = "1.0.0";\n',
                      "a.txt": LINHAS})
        self.sh(self.w, "fetch", "-q"); self.sh(self.w, "reset", "-q", "--hard", "origin/main")
        self.commit(self.w, "spec", {"cvg/tasks/T-0.md": te.SPEC_OK})
        self.commit(self.w, "feat", {"a.txt": LINHAS + "da folha\n", **self.toca})
        self.commit(self.w, "aceite", {"cvg/tasks/T-0.md": te.SPEC_ACEITO, "factory/runs.jsonl": te.LINHA})

    def orca(self, *eventos, **k):
        (self.w.parent / "orca.json").write_text(json.dumps({"ok": True, "result": {"events": list(eventos)}, **k}))

    def corpo(self):
        return self.g["pr"]["body"]

    def de_novo(self, *troca):
        """O mesmo pull request, visto por uma segunda chamada."""
        e = json.loads(self.estado.read_text()); e["vistas"], e["checks"] = 0, [[]]
        e["pr"]["body"] = e["pr"]["body"].replace(*troca or ("", "")); self.estado.write_text(json.dumps(e))

    def espera(self, *extra):
        self.assertEqual(self.roda(*extra), 3, self.saida)
        self.assertRegex(self.saida, r"ENTREGA=ESPERA pr=7 conteudo=\w{12}: ")
        self.assertEqual(self.g["merges"], [], "mergeou sem o dono"); self.assertNotIn("Traceback", self.saida)
        self.assertIn("\n**Espera o ok do dono antes do merge.**\n", self.corpo())
        self.assertEqual((self.corpo().count(M0), len(ESPERA.findall(self.corpo()))), (1, 1), self.corpo())
        self.de_novo(); return ESPERA.search(self.corpo()).groups()

    def mergeia(self, *extra):
        self.assertEqual(self.roda(*extra), 0, self.saida)
        self.assertIn("ENTREGA=OK pr=7", self.saida); self.assertEqual(len(self.g["merges"]), 1)
        self.assertNotIn("Espera o ok do dono", self.corpo())

    def test_com_risco_abre_o_pr_espera_os_checks_e_para(self):
        self.gh([te.PENDENTE, te.VERDE]); antes = datetime.datetime.now(datetime.timezone.utc)
        visto, hora = self.espera()
        self.assertIn("banco (db/migrations/1.sql)", self.saida); self.assertIn("--ok-do-dono item-<n>:<evento da resposta>", self.saida)
        self.assertIn(f"conteudo={visto}:", self.saida); self.assertIn("\n**Risco alto**: banco (`db/migrations/1.sql`)\n", self.corpo())
        self.assertLess(abs((datetime.datetime.fromisoformat(hora) - antes).total_seconds()), 60)

    def test_resposta_do_dono_depois_da_espera_mergeia_e_o_pr_diz_qual(self):
        self.espera(); self.orca(evento(20, em=agora() + HORA)); self.mergeia("--ok-do-dono", "item-7:e20")
        self.assertRegex(self.corpo(), r"\n\*\*Ok do dono:\*\* item 7, \d\d/\d\d/\d{4} \d\d:\d\d\n")
        self.assertNotIn("Sim, pode seguir", self.corpo())

    def test_ok_de_antes_da_espera_nao_vale(self):
        self.orca(evento(20, em=agora() - HORA)); self.espera("--ok-do-dono", "item-7:e20")  # pull request que ele nem viu
        self.espera("--ok-do-dono", "item-7:e20"); self.assertIn("é de antes deste conteúdo", self.saida)

    def test_primeira_chamada_ja_com_ok_ainda_espera(self):
        self.orca(evento(20, em=agora() + HORA)); self.espera("--ok-do-dono", "item-7:e20")
        self.mergeia("--ok-do-dono", "item-7:e20")

    def test_conteudo_mudado_volta_a_esperar(self):
        visto, _ = self.espera(); self.commit(self.w, "muda", {BANCO: "create table nota (i text);\n"})
        self.orca(evento(20, em=agora() + HORA))
        outro, _ = self.espera("--ok-do-dono", "item-7:e20", "--sem-tarefa", "teste"); self.assertNotEqual(visto, outro)

    def test_rebase_limpo_e_versao_nova_nao_pedem_outro_ok(self):
        visto, hora = self.espera(); ontem = "2026-12-20T10:00:00+00:00"; self.de_novo(hora, ontem)
        self.na_main({"a.txt": "nova no topo\n" + LINHAS, "package.json": te.pacote("1.0.5"), "package-lock.json": te.lock("1.0.5")})
        self.assertEqual(self.espera(), (visto, ontem))  # continua à espera desde a primeira vez
        self.orca(evento(20, em=agora() + HORA)); self.mergeia("--ok-do-dono", "item-7:e20")

    def test_ok_que_nao_vale_para_antes_do_push(self):
        casos = [([evento(20, ator="bot")], {}, "não é uma resposta do dono"), ([], {}, "não tem o evento e20"),
                 ([evento(20, "Não, espere")], {}, "não é um ok"), ([], {"ok": False, "error": {"message": "No item 7"}}, "No item 7")]
        for eventos, extra, causa in casos:
            with self.subTest(causa=causa):
                self.orca(*eventos, **extra); self.assertEqual(self.roda("--ok-do-dono", "item-7:e20"), 1, self.saida)
                self.assertIn("ENTREGA=PAROU", self.saida); self.assertIn(causa, self.saida)
        self.env["ORCA_CLI_COMMAND"] = "/nao/existe"; self.assertEqual(self.roda("--ok-do-dono", "item-7:e20"), 1, self.saida)
        self.assertIn("não consegui ler o item 7 no Orca", self.saida)
        self.assertEqual((self.g["chamadas"], self.sh(self.remoto, "branch", "--list", "feat")), ([], ""))

    def test_ok_no_chat_vale_depois_da_espera_e_o_pr_diz_que_nao_foi_conferido(self):
        self.assertEqual(self.roda("--ok-do-dono", "chat: "), 1, self.saida)
        ok = ("--ok-do-dono", 'chat: 23/12, 10h40, "pode juntar"')
        self.espera(*ok); self.mergeia(*ok)
        self.assertIn('\n**Ok do dono:** dito no chat e não conferido: 23/12, 10h40, "pode juntar"\n', self.corpo())
        self.assertFalse((self.w.parent / "orca-chamadas").exists())

    def test_check_vermelho_para_como_sempre(self):
        self.gh([te.VERMELHO]); self.parou("check vermelho")


class SemRisco(Portao):
    toca = {"src/a.ts": "x\n"}

    def test_sem_risco_mergeia_sem_perguntar_nem_ler_o_item(self):
        self.mergeia("--ok-do-dono", "item-7:e20", "--sem-tarefa", "teste")
        self.assertIsNone(ESPERA.search(self.corpo())); self.assertNotIn("Ok do dono", self.corpo())
        self.assertFalse((self.w.parent / "orca-chamadas").exists())


for nome in [n for n in vars(Portao) if n.startswith("test_")]:
    setattr(SemRisco, nome, None)  # os casos de Portao são os do risco


def com_quem(texto, quem, extra="", cita=""):
    """A spec aceita com quem a assinou (signed_off_by), mais caminhos declarados em touches_paths e a spec registrada que cita."""
    nota = f'\nsource_note: "{cita}"' if cita else ""
    return texto.replace("signed_off: true", f"signed_off: true\nsigned_off_by: {quem}{nota}").replace("escondido.txt]", f"escondido.txt{extra}]")


class PortaoDaSpec(Portao):
    """A spec aceita do branch chama o dono (assinada por ele ou com risco nos caminhos que declara), mesmo com o diff pequeno."""
    toca = {}
    quem, extra, cita = "supervisor:agente", "", ""  # sem dono, sem caminho de risco e sem spec citada: não chama

    def ramo(self):
        self.na_main({".cvg/gate.yaml": GATE, "factory/versao.sh": VERSAO, "release.ts": 'export const APP_RELEASE_AT = "1.0.0";\n',
                      "a.txt": LINHAS})
        self.sh(self.w, "fetch", "-q"); self.sh(self.w, "reset", "-q", "--hard", "origin/main")
        arq = "cvg/tasks/T-20261224-dono.md"  # com a data, como as specs reais (specs_aceitos só lê esse nome)
        self.commit(self.w, "spec", {arq: com_quem(te.SPEC_OK, self.quem, self.extra, self.cita)})
        self.commit(self.w, "feat", {"a.txt": LINHAS + "da folha\n", **self.toca})
        self.commit(self.w, "aceite", {arq: com_quem(te.SPEC_ACEITO, self.quem, self.extra, self.cita), "factory/runs.jsonl": te.LINHA})


for nome in [n for n in vars(Portao) if n.startswith("test_")]:
    setattr(PortaoDaSpec, nome, None)  # os casos de Portao são os do risco pelo diff


class SpecAssinadaPeloDono(PortaoDaSpec):
    quem = "dono:item-320:e4863"

    def test_spec_assinada_pelo_dono_chama_o_dono_mesmo_sem_risco_no_diff(self):
        self.assertEqual(self.roda(), 3, self.saida)
        self.assertIn("ENTREGA=ESPERA pr=7", self.saida); self.assertIn("cvg/tasks/T-20261224-dono.md (assinada pelo dono (dono:item-320:e4863))", self.saida)
        self.assertEqual(self.g["merges"], [], "mergeou sem o dono")


class SpecDeclaraRisco(PortaoDaSpec):
    extra = ", db/migrations/1.sql"

    def test_spec_que_declara_caminho_com_risco_chama_o_dono(self):
        self.assertEqual(self.roda(), 3, self.saida)
        self.assertIn("cvg/tasks/T-20261224-dono.md (banco (db/migrations/1.sql))", self.saida); self.assertEqual(self.g["merges"], [])


class SpecCitadaComRisco(PortaoDaSpec):
    """A Task-Spec cita uma spec registrada (FACTORY_SPECS_DIR/<n>/vK.md): a versão mais nova diz o Risco."""
    cita = "spec 314 v1 do dono, parte 1"

    def setUp(self):
        super().setUp()
        self.registro = self.w.parent / "specs"
        self.env["FACTORY_SPECS_DIR"] = str(self.registro)

    def registra(self, n, v, risco):
        pasta = self.registro / str(n); pasta.mkdir(parents=True, exist_ok=True)
        (pasta / f"v{v}.md").write_text(f"- **Tarefa:** {n}\n- **Risco:** {risco}\n")

    def test_spec_citada_que_pede_o_dono_chama_o_dono(self):
        self.registra(314, 1, "precisa do seu ok: apaga dado")
        self.assertEqual(self.roda(), 3, self.saida)
        self.assertIn("spec 314: precisa do seu ok: apaga dado", self.saida); self.assertEqual(self.g["merges"], [])

    def test_versao_mais_nova_com_risco_nenhum_nao_chama(self):
        self.registra(314, 1, "precisa do seu ok: apaga dado"); self.registra(314, 2, "nenhum")
        self.mergeia()

    def test_spec_citada_sem_registro_chama_como_ilegivel(self):
        self.assertEqual(self.roda(), 3, self.saida)
        self.assertIn("spec 314 citada e ilegível", self.saida); self.assertEqual(self.g["merges"], [])


class SpecSemDonoSemRisco(PortaoDaSpec):
    def test_spec_do_supervisor_sem_risco_nao_chama_o_dono(self):
        self.mergeia(); self.assertFalse((self.w.parent / "orca-chamadas").exists())


if __name__ == "__main__":
    unittest.main()
