#!/usr/bin/env python3
"""Portão da spec: com risco, nenhum executor começa sem a resposta do dono (decisão dele, 22/12: "Só quando houver risco")."""
import json, subprocess, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import test_folha as tf  # noqa: E402
import os
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

SPEC = "cvg/tasks/T-20261213-x.md"
ASSINADA, ANTES, DEPOIS = "2026-12-22T12:00:00Z", 1797940000000, 1797950000000  # 11h46 e 14h33 UTC do mesmo dia
BANCO = "supabase/migrations/1_nota.sql"


def evento(n, texto="Sim, pode seguir", em=ANTES, ator="owner", tipo="commented"):
    return {"id": f"e{n}", "kind": tipo, "actor": {"kind": ator}, "data": {"text": texto}, "at": em}


class Portao(tf.Base):
    def setUp(self):
        super().setUp()
        t = Path(self.t.name)
        self.falso("cvg", "echo RODOU >> ../rodou\n")
        self.falso("orca", f'echo "$@" >> {t}/orca-chamadas\ncat {t}/orca.json\n')
        self.env |= {"CVG_CLAUDE_AGENT": "agentspec:python:python-developer", "ORCA_CLI_COMMAND": str(self.fake / "orca")}
        self.orca([evento(20)])

    def orca(self, eventos, **k):
        d = {"ok": True, "result": {"item": {"number": 7}, "events": eventos}, **k}
        Path(self.t.name, "orca.json").write_text(json.dumps(d))

    def spec(self, quem="supervisor:Ada", toca=("src/a.ts",), cria=(), extra="", assinada=True):
        topo = (f"touches_paths: {json.dumps(list(toca))}\ncreates_paths: {json.dumps(list(cria))}\n"
                + (f"signed_off: true\nsigned_off_by: {quem}\nsigned_off_at: {ASSINADA}\n" if assinada else "signed_off: false\n"))
        bom = tf.BOM.replace("effort: S\n", "effort: S\n" + topo)
        bom = bom.replace('- entrada: vazio (eval_1)\n- legado: n/a — sem banco\n- colisao: tests/unit/x.spec.ts\n- tempo: n/a: sem datas\n- falha: eval_2\n- real: eval_3',
                          '- entrada: vazio (eval_1)\n- legado: n/a — sem banco\n- colisao: tests/unit/x.spec.ts\n- tempo: n/a — sem datas\n- falha: eval_2\n- real: eval_3')
        self.commit(SPEC, bom + extra)

    def laco(self, *cmd):
        r = self.run_folha("inicio", SPEC); self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        r = self.run_folha("fundo", "l", "--espera", "20", "--", "cvg", "loop", "--issue", SPEC, "--agent", "claude", *cmd)
        self.saida = r.stdout + r.stderr
        return r.returncode

    def rodou(self):
        return Path(self.t.name, "rodou").exists()

    def chamadas_de_item(self):
        return [l for l in Path(self.t.name, "orca-chamadas").read_text().splitlines()
                if l.startswith("bot item show ") and l != "bot item show 1 --json"]

    def comeca(self):
        self.assertEqual(self.laco(), 0, self.saida); self.assertTrue(self.rodou())

    def recusa(self, *pedacos):
        self.assertEqual(self.laco(), 1, self.saida)
        for p in ("FALHA:", *pedacos):
            self.assertIn(p, self.saida)
        self.assertNotIn("Traceback", self.saida); self.assertFalse(self.rodou(), "o executor começou")

    def test_sem_risco_o_supervisor_assina_e_o_orca_nem_e_chamado(self):
        self.spec(); self.comeca()
        self.assertEqual(self.chamadas_de_item(), [])

    def test_risco_nos_caminhos_da_spec_pede_o_dono(self):
        self.spec(toca=["lib/auth.ts"], cria=["config/prices.json"])
        self.recusa("ok do dono", "login e permissão (lib/auth.ts)", "dinheiro e preço (config/prices.json)", "dono:item-")

    def test_migracao_escrita_antes_do_laco_pede_o_dono(self):
        self.origem(); self.commit(BANCO, "create table nota (i int);\n"); self.spec()
        self.recusa("ok do dono", f"banco ({BANCO})")

    def origem(self):
        """Um origin com a main no commit de agora."""
        self.git("init", "-q", "--bare", "-b", "main", str(Path(self.t.name, "o.git")))
        self.git("remote", "add", "origin", str(Path(self.t.name, "o.git")))
        self.git("push", "-q", "origin", "HEAD:main"); self.git("fetch", "-q"); self.git("switch", "-qc", "feat")

    def test_migracao_que_ja_esta_no_origin_nao_e_desta_folha(self):
        self.commit(BANCO, "create table nota (i int);\n"); self.origem(); self.spec(); self.comeca()

    def test_branch_ja_publicado_continua_pedindo(self):
        self.origem(); self.commit(BANCO, "create table nota (i int);\n"); self.git("push", "-q", "origin", "HEAD:feat")
        self.git("fetch", "-q"); self.spec(); self.recusa(f"banco ({BANCO})")

    def test_motor_da_factory_nao_chama_o_dono(self):
        self.commit("bin/folha.py", "x = 1\n"); self.spec(toca=["bin/folha.py", ".agents/bin/cvg"]); self.comeca()

    def test_com_a_resposta_do_dono_antes_da_assinatura_comeca(self):
        self.spec("dono:item-7:e20", ["lib/auth.ts"]); self.comeca()
        chamadas = [l.split() for l in self.chamadas_de_item()]
        self.assertEqual(chamadas, ["bot item show 7 --after e19 --json".split()])

    def test_o_que_nao_e_ok_do_dono_recusa_com_a_causa(self):
        casos = [([evento(20, ator="bot")], "não é uma resposta do dono"), ([evento(20, tipo="status", texto="")], "não é uma resposta do dono"),
                 ([evento(21)], "não tem o evento e20"), ([], "não tem o evento e20"), ([evento(20, "Não, espere")], "não é um ok"),
                 ([evento(20, "Precisa de ajuste")], "não é um ok"), ([evento(20, em=DEPOIS)], "depois da assinatura")]
        self.spec("dono:item-7:e20", ["lib/auth.ts"])
        for eventos, causa in casos:
            with self.subTest(causa=causa, eventos=eventos):
                self.orca(eventos); self.recusa(causa)

    def test_orca_fora_do_ar_ou_item_que_nao_existe_recusa(self):
        self.spec("dono:item-7:e20", ["lib/auth.ts"])
        self.orca([], ok=False, error={"message": "No item 7 on this computer."}); self.recusa("No item 7 on this computer.")
        Path(self.t.name, "orca.json").write_text("sem conexão"); self.recusa("não consegui ler o item 7 no Orca")
        self.env["ORCA_CLI_COMMAND"] = "/nao/existe"; self.recusa("não consegui ler o item 7 no Orca")

    def test_referencia_sem_o_evento_recusa(self):
        self.spec("dono:item-7", ["lib/auth.ts"]); self.recusa("item-<número>:<evento>")

    def test_ok_no_chat_vale_com_as_palavras_dele(self):
        self.spec("dono:chat", ["lib/auth.ts"]); self.recusa("## Ok do dono")
        self.spec("dono:chat", ["lib/auth.ts"], extra="\n## Ok do dono\n22/12, 11h40: \"sim, pode\"\n"); self.comeca()

    def test_assinatura_com_o_usuario_do_computador_recusa(self):
        for quem in ("usuario-de-exemplo", '"supervisor:"'):
            with self.subTest(quem=quem):
                self.spec(quem); self.recusa("supervisor:<nome>")

    def test_esperar_o_laco_nao_pergunta_de_novo(self):
        self.falso("cvg", "sleep 3; echo RODOU >> ../rodou\n"); self.spec("dono:item-7:e20", ["lib/auth.ts"])
        self.run_folha("inicio", SPEC); args = ("--", "cvg", "loop", "--issue", SPEC, "--agent", "claude")
        self.assertEqual(self.run_folha("fundo", "l", "--espera", "0.3", *args).returncode, 75)
        self.env["ORCA_CLI_COMMAND"] = "/nao/existe"
        r = self.run_folha("fundo", "l", "--espera", "20", *args); self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(Path(self.t.name, "rodou").read_text(), "RODOU\n")

    def test_preflight_avisa_antes_de_assinar_e_recusa_depois(self):
        self.spec(toca=["lib/auth.ts"], assinada=False); r = self.run_folha("preflight", SPEC)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("AVISO: esta folha precisa do ok do dono antes da assinatura: login e permissão (lib/auth.ts)", r.stdout)
        self.spec(toca=["lib/auth.ts"]); r = self.run_folha("preflight", SPEC)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("ok do dono: login e permissão (lib/auth.ts)", r.stdout)
        self.spec("dono:item-7:e20", ["lib/auth.ts"]); r = self.run_folha("preflight", SPEC)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_a_linha_de_comando_diz_o_que_ele_respondeu_e_quando(self):
        def le(ref):
            return subprocess.run([sys.executable, str(Path(__file__).with_name("ok_do_dono.py")), ref], capture_output=True, text=True,
                                  env={**self.env, "TZ": "UTC"})
        r = le("item-7:e20"); self.assertEqual((r.returncode, r.stdout), (0, "22/12/2026 11:46 item 7: Sim, pode seguir\n"))
        r = le("item-7:e99"); self.assertEqual((r.returncode, r.stdout), (1, "")); self.assertIn("FALHA: o item 7 não tem o evento e99", r.stderr)


if __name__ == "__main__":
    unittest.main()
