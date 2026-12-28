#!/usr/bin/env python3
"""Contrato de bin/evidencia.py e do que o bin/entrega.py faz com ela."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "bin"))
import evidencia  # noqa: E402
import test_entrega as te  # noqa: E402

GATE = 'version: 2\nprotected_paths:\n  - "**/migrations/**"\n  - "**/auth/**"\nmax_changed_files: 12\n'
FORA, DEPOIS = "fora de toda tarefa aceita", "mudou depois do aceite"
M0, M1 = "<!-- factory:evidencia -->", "<!-- /factory:evidencia -->"
AMBIENTE = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t",
            "GIT_COMMITTER_EMAIL": "t@t", "GIT_CONFIG_GLOBAL": "/dev/null"}


def spec(n, touches=(), creates=(), aceita=True):
    return (f"---\nid: T-{n}\nstatus: ready\nsigned_off: true\n" + ("accepted: true\n" if aceita else "")
            + f"touches_paths: {json.dumps(list(touches))}\ncreates_paths: {json.dumps(list(creates))}\n---\n# Spec\n"
            "```bash\neval_1() {\n  true\n}\neval_2() { true; }\n```\n")


def linha(n, **k):
    return json.dumps({"task": n, "task_id": f"T-{n}", "titulo": f"Tarefa {n}", "accepted": True, "duration_s": 3461,
                       "executores": [{}], **k}, ensure_ascii=False) + "\n"


class Repo(unittest.TestCase):
    pasta = "cvg/tasks"
    da_factory = {}

    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); self.w = Path(t.name)
        self.sh("init", "-q", "-b", "main"); self.medidor = linha("velha")
        self.commit({".cvg/gate.yaml": GATE, "factory/runs.jsonl": self.medidor, "src/a.ts": "1\n", "src/rodape.ts":
                     'export const APP_RELEASE_AT = "1";\nexport const ANO = 1;\n', f"{self.pasta}/T-velha.md": spec("velha", ["src"]),
                     **self.da_factory})
        self.sh("switch", "-qc", "feat")

    def sh(self, *a):
        return subprocess.check_output(["git", "-C", str(self.w), *a], env=AMBIENTE, text=True).strip()

    def commit(self, arquivos, msg="x"):
        for nome, texto in arquivos.items():
            f = self.w / nome; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(texto)
        self.sh("add", "-A"); self.sh("commit", "-qm", msg)

    def tarefa(self, n, codigo, touches=(), creates=(), aceita=True, **k):
        """O que uma folha deixa no branch: spec assinada, código, e o recibo do aceite com a linha do medidor."""
        arq = f"{self.pasta}/T-{n}.md"
        self.commit({arq: spec(n, touches, creates, False)}); self.commit(codigo)
        self.medidor += linha(n, **k)
        self.commit({arq: spec(n, touches, creates, aceita), "factory/runs.jsonl": self.medidor})

    def faltam(self):
        return evidencia.do_branch(self.w, "main")["faltam"]


class Regra(Repo):
    def test_codigo_de_tarefa_aceita_tem_prova_e_a_tarefa_sai_com_os_numeros(self):
        self.tarefa("um", {"src/a.ts": "2\n", "src/novo/b.ts": "b\n"}, ["src/a.ts"], ["src/novo/"])
        self.assertEqual(evidencia.do_branch(self.w, "main"), {"faltam": {}, "tarefas": [
            {"id": "T-um", "titulo": "Tarefa um", "testes": 2, "tentativas": 1, "minutos": 58}]})

    def test_arquivo_fora_das_tarefas_e_dito_pelo_nome(self):
        self.tarefa("um", {"src/a.ts": "2\n", "src/ab.ts": "ab\n", "src/a/c.ts": "c\n"}, ["src/a", "src/a.ts"])
        self.assertEqual(self.faltam(), {"src/ab.ts": FORA})

    def test_tarefa_so_assinada_sem_linha_ou_recusada_nao_prova(self):
        self.tarefa("um", {"src/a.ts": "2\n"}, ["src/a.ts"], aceita=False)
        self.assertEqual(self.faltam(), {"src/a.ts": FORA})
        self.commit({f"{self.pasta}/T-um.md": spec("um", ["src/a.ts"]), "factory/runs.jsonl": linha("velha")})
        self.assertEqual(self.faltam(), {"src/a.ts": FORA})  # aceita na spec, sem linha no medidor
        self.commit({"factory/runs.jsonl": linha("velha") + linha("um", accepted=False)})
        self.assertEqual(self.faltam(), {"src/a.ts": FORA})

    def test_tarefa_que_ja_estava_na_base_nao_prova(self):
        self.commit({"src/a.ts": "2\n"})  # a spec velha cobre src/, mas não é deste branch
        self.assertEqual(self.faltam(), {"src/a.ts": FORA})

    def test_mudanca_depois_do_aceite_pede_outra_tarefa(self):
        self.tarefa("um", {"src/a.ts": "2\n"}, ["src/a.ts"])
        self.commit({"src/a.ts": "3\n"})
        self.assertEqual(self.faltam(), {"src/a.ts": DEPOIS})
        self.tarefa("dois", {"src/a.ts": "4\n"}, ["src/a.ts"])
        self.assertEqual(self.faltam(), {})

    def test_cercado_vale_se_entrou_antes_do_aceite(self):
        self.commit({"db/migrations/1.sql": "create table t (i int);\n", "app/auth/route.ts": "r\n"})
        self.assertEqual(self.faltam(), {"db/migrations/1.sql": FORA, "app/auth/route.ts": FORA})
        self.tarefa("um", {"src/a.ts": "2\n"}, ["src/a.ts"])
        self.assertEqual(self.faltam(), {})
        self.commit({"db/migrations/1.sql": "create table t (i text);\n"})
        self.assertEqual(self.faltam(), {"db/migrations/1.sql": DEPOIS})

    def test_a_cerca_que_vale_e_a_da_base(self):
        self.commit({".cvg/gate.yaml": GATE.replace("**/auth/**", "src/**")})
        self.tarefa("um", {"src/b.ts": "b\n"}, ["src/a.ts"])
        self.assertEqual(self.faltam(), {"src/b.ts": FORA})

    def test_texto_teste_imagem_e_configuracao_do_repositorio_nao_contam(self):
        self.commit({"README.md": "r\n", "tests/a.spec.ts": "t\n", "src/a.test.ts": "t\n", "public/x.svg": "<svg/>\n",
                     "package.json": "{}\n", ".github/workflows/ci.yml": "on: push\n", "docs/nota.txt": "n\n"})
        self.assertEqual(self.faltam(), {})

    def test_a_linha_da_versao_nao_conta_e_o_resto_do_arquivo_conta(self):
        self.commit({"src/rodape.ts": 'export const APP_RELEASE_AT = "2";\nexport const ANO = 1;\n'})
        self.assertEqual(self.faltam(), {})
        self.commit({"src/rodape.ts": 'export const APP_RELEASE_AT = "2";\nexport const ANO = 2;\n'})
        self.assertEqual(self.faltam(), {"src/rodape.ts": FORA})

    def test_arquivo_apagado_tambem_precisa_de_tarefa(self):
        self.sh("rm", "-q", "src/a.ts"); self.sh("commit", "-qm", "apaga")
        self.assertEqual(self.faltam(), {"src/a.ts": FORA})

    def test_juntar_a_base_nao_desfaz_a_prova(self):
        self.tarefa("um", {"src/a.ts": "da folha\n"}, ["src/a.ts"])
        self.sh("switch", "-q", "main"); self.commit({"src/a.ts": "da base\n", "src/da-base.ts": "x\n"})
        self.sh("switch", "-q", "feat")
        subprocess.run(["git", "-C", str(self.w), "merge", "-q", "--no-commit", "main"], env=AMBIENTE, capture_output=True)
        self.commit({"src/a.ts": "das duas\n"}, "junta a base")
        self.assertEqual(self.faltam(), {})


class NaFactory(Repo):
    """No repositório da própria Factory conta só o motor, e as specs ficam em tasks/."""
    pasta = "tasks"
    da_factory = {"bin/folha.py": "x = 1\n"}

    def test_so_o_motor_precisa_de_tarefa(self):
        self.tarefa("um", {"bin/folha.py": "x = 2\n"}, ["bin/folha.py"])
        self.commit({"bin/outro.py": "y\n", "bin/test_outro.py": "t\n", "skills/x/SKILL.md": "s\n", "factories.yaml": "f\n"})
        r = evidencia.do_branch(self.w, "main")
        self.assertEqual((r["faltam"], [t["titulo"] for t in r["tarefas"]]), ({"bin/outro.py": FORA}, ["Tarefa um"]))


class NaEntrega(te.Base):
    ci = False

    def setUp(self):
        super().setUp(); self.gh([[]])

    def solto(self):
        self.commit(self.w, "solto", {"solto.ts": "x\n"})

    def corpo(self):
        return self.g["pr"]["body"]

    def chamadas(self, nome):
        return [c for c in self.g["chamadas"] if c[:2] == ["pr", nome]]

    def test_sem_prova_para_antes_do_push(self):
        self.solto(); self.parou("sem prova: solto.ts (fora de toda tarefa aceita)", "--sem-tarefa")
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")
        self.assertEqual(self.g["chamadas"], [])

    def test_motivo_escrito_deixa_passar_e_abre_o_texto(self):
        self.solto()
        self.assertEqual(self.roda("--sem-tarefa", "  "), 1, self.saida)
        self.assertEqual(self.roda("--sem-tarefa", "desfaz o\n PR 12"), 0, self.saida)
        self.assertTrue(self.corpo().startswith(f"{M0}\n**Sem tarefa da Factory:** desfaz o PR 12\n\n- `solto.ts`: {FORA}\n"), self.corpo())

    def test_motivo_a_toa_nao_aparece(self):
        self.assertEqual(self.roda("--sem-tarefa", "por garantia"), 0, self.saida)
        self.assertNotIn("por garantia", self.corpo())

    def test_o_bloco_diz_o_risco_e_as_tarefas_e_o_texto_vem_depois(self):
        (self.w.parent / "corpo.md").write_text("## Resultado\nfeito\n")
        self.assertEqual(self.roda("--corpo", str(self.w.parent / "corpo.md")), 0, self.saida)
        self.assertEqual(self.corpo(), f"{M0}\n**Risco baixo**\n\n| Tarefa aceita | Testes verdes | Tentativas | Minutos |\n"
                         f"|---|---|---|---|\n| Tarefa zero | 0 | 0 | 0 |\n{M1}\n\n## Resultado\nfeito\n")

    def test_risco_alto_sai_com_o_motivo_e_o_arquivo(self):
        self.commit(self.w, "banco", {"db/migrations/1.sql": "create table t (i int);\n"})
        self.roda("--sem-tarefa", "teste")  # se mergeia ou espera o dono, é outro teste
        self.assertIn("\n**Risco alto**: banco (`db/migrations/1.sql`)\n", self.corpo(), self.saida)

    def test_tres_rodadas_um_bloco_so(self):
        self.gh([[]], mover=1); self.entregou("1.0.1")
        self.assertEqual((self.corpo().count(M0), self.corpo().count(M1)), (1, 1))
        self.assertEqual((len(self.chamadas("create")), len(self.chamadas("edit"))), (1, 0))

    def test_pr_ja_aberto_troca_o_bloco_velho_e_guarda_o_texto(self):
        self.sh(self.w, "push", "-q", "origin", "feat")
        e = json.loads(self.estado.read_text())
        e["pr"] = {"branch": "feat", "state": "OPEN", "body": f"{M0}\r\nvelho\r\n{M1}\r\n\r\ntexto de quem abriu"}
        self.estado.write_text(json.dumps(e)); self.entregou("1.0.1")
        self.assertEqual((self.corpo().count(M0), "velho" in self.corpo(), len(self.chamadas("edit"))), (1, False, 1))
        self.assertTrue(self.corpo().startswith(M0) and self.corpo().endswith("\n\ntexto de quem abriu"), self.corpo())

    def test_so_spec_confere_o_mesmo_e_imprime_o_bloco(self):
        self.assertEqual(self.roda_spec(), 0, self.saida)
        self.assertIn(f"{M0}\n**Risco baixo**", self.saida)
        self.solto(); self.assertEqual(self.roda_spec(), 1, self.saida)
        self.assertIn("sem prova: solto.ts", self.saida)
        self.assertEqual(json.loads(self.estado.read_text())["chamadas"], [])

    def test_medidor_que_nao_da_para_ler_para_a_entrega(self):
        self.commit(self.w, "estraga", {"factory/runs.jsonl": te.LINHA + "{quebrada\n"})
        self.parou("não consegui conferir a prova"); self.assertNotIn("Traceback", self.saida)


class OutraBase(te.Base):
    ci = False

    def ramo(self):
        self.sh(self.outro, "switch", "-qc", "painel-v1"); self.commit(self.outro, "painel", {"p.ts": "p\n"})
        self.sh(self.outro, "push", "-q", "-u", "origin", "painel-v1")
        self.sh(self.w, "fetch", "-q"); self.sh(self.w, "reset", "-q", "--hard", "origin/painel-v1"); super().ramo()

    def test_base_escolhida_por_escrito_entrega_nela(self):
        self.gh([[]]); self.assertEqual(self.roda("--base", "painel-v1"), 0, self.saida)
        criado = next(c for c in self.g["chamadas"] if c[:2] == ["pr", "create"])
        self.assertEqual(criado[criado.index("--base") + 1], "painel-v1")
        self.assertIn("ENTREGA=OK", self.saida)

    def test_base_errada_ou_que_nao_existe_nao_publica(self):
        for base, aviso in (("main", "painel-v1"), ("painel-v2", "painel-v2")):
            self.assertEqual(self.roda("--base", base), 1, self.saida)
            self.assertIn(aviso, self.saida)
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")
        self.assertEqual(self.g["chamadas"], [])


if __name__ == "__main__":
    unittest.main()
