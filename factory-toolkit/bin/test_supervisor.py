"""F20 supervisor-nasce-declarado: `folha.py supervisor` e a rede de segurança gravam o supervisor em nascimentos.jsonl."""
import json, os, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from test_folha import Base, BOM  # noqa: E402
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

ESP = "agentspec:architect:genai-architect"
SESSAO = "aaaaaaaa-0000-0000-0000-000000000001"
CAMPOS = {"pasta", "folha", "ciclo", "papel", "pai", "despacho", "orca", "motor", "modelo", "esforco", "especialista", "nome", "sessao", "hora"}


class Supervisor(Base):
    def setUp(self):
        super().setUp()
        self.reg = Path(self.t.name, "nasc/nascimentos.jsonl")
        self.env.pop("CODEX_SESSION_ID", None)
        self.env.pop("CODEX_THREAD_ID", None)
        self.env.update(CVG_NASCIMENTOS=str(self.reg), CLAUDE_CODE_SESSION_ID=SESSAO, ORCA_DISPATCH_ID="ctx_abc", ORCA_AGENT_SESSION_ID="orca-1")
        self.estimada(SESSAO, "orca-1")

    def linhas(self):
        return [json.loads(l) for l in self.reg.read_text().splitlines()] if self.reg.exists() else []

    def test_comando_grava_a_linha_no_formato_do_painel(self):
        r = self.run_folha("supervisor", "--especialista", ESP, "--nome", "Teo")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        (l,) = self.linhas()
        self.assertEqual(set(l), CAMPOS)
        esperado = {"pasta": str(self.d.resolve()), "folha": "", "ciclo": None, "papel": "supervisor", "pai": "", "despacho": "ctx_abc",
                    "orca": "orca-1", "motor": "claude", "modelo": "", "esforco": "", "especialista": ESP, "nome": "Teo", "sessao": SESSAO}
        self.assertEqual({k: l[k] for k in esperado}, esperado)
        self.assertRegex(l["hora"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$")

    def test_segundo_comando_da_mesma_sessao_nao_repete(self):
        for _ in range(2):
            self.assertEqual(self.run_folha("supervisor", "--especialista", ESP).returncode, 0)
        self.assertEqual(len(self.linhas()), 1)
        self.env["CLAUDE_CODE_SESSION_ID"] = "bbbbbbbb-0000-0000-0000-000000000002"
        self.assertEqual(self.run_folha("supervisor", "--especialista", ESP).returncode, 0)
        self.assertEqual([l["sessao"] for l in self.linhas()], [SESSAO, "bbbbbbbb-0000-0000-0000-000000000002"])

    def test_nome_e_opcional(self):
        self.assertEqual(self.run_folha("supervisor", "--especialista", ESP).returncode, 0)
        self.assertEqual(self.linhas()[0]["nome"], "")

    def test_preflight_sem_o_comando_grava_o_supervisor_do_spec(self):
        self.commit("spec.md", BOM)
        self.run_folha("preflight", "spec.md")
        (l,) = self.linhas()
        self.assertEqual((l["papel"], l["nome"], l["especialista"], l["sessao"], l["pai"]), ("supervisor", "Ada", ESP, SESSAO, ""))
        self.run_folha("preflight", "spec.md")
        self.assertEqual(len(self.linhas()), 1)

    def test_comando_antes_do_preflight_nao_duplica(self):
        self.run_folha("supervisor", "--especialista", ESP, "--nome", "Teo")
        self.commit("spec.md", BOM)
        self.run_folha("preflight", "spec.md")
        self.assertEqual([l["nome"] for l in self.linhas()], ["Teo"])

    def test_codex_registra_session_id_com_motor_codex(self):
        self.env.pop("CLAUDE_CODE_SESSION_ID")
        self.env["CODEX_SESSION_ID"] = "codex-session-test"
        self.env["CODEX_THREAD_ID"] = "codex-thread-ignored"
        r = self.run_folha("supervisor", "--especialista", ESP)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        (l,) = self.linhas()
        self.assertEqual((l["sessao"], l["motor"], l["especialista"], l["nome"], l["orca"]),
                         ("codex-session-test", "codex", ESP, "", "orca-1"))

    def test_sem_variavel_de_sessao_o_comando_segue_sem_gravar(self):
        self.env.pop("CLAUDE_CODE_SESSION_ID")
        self.env.pop("CODEX_SESSION_ID", None)
        self.env.pop("CODEX_THREAD_ID", None)
        self.commit("spec.md", BOM)
        com = self.run_folha("preflight", "spec.md")
        self.assertEqual(com.returncode, 0, com.stdout + com.stderr)
        self.assertEqual(self.run_folha("supervisor", "--especialista", ESP).returncode, 0)
        self.assertEqual(self.linhas(), [])

    def test_especialista_fora_da_biblioteca_e_recusado(self):
        r = self.run_folha("supervisor", "--especialista", "agentspec:nao:existe")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("agentes.py buscar", r.stdout + r.stderr)
        self.assertEqual(self.linhas(), [])

    def test_registro_que_nao_grava_vira_aviso(self):
        Path(self.t.name, "arq").write_text("x")
        self.env["CVG_NASCIMENTOS"] = str(Path(self.t.name, "arq/nascimentos.jsonl"))  # pai é arquivo
        self.commit("spec.md", BOM)
        r = self.run_folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("AVISO", r.stderr)

    def test_linhas_de_executor_no_mesmo_arquivo_nao_atrapalham(self):
        self.reg.parent.mkdir(parents=True)
        self.reg.write_text(json.dumps({"papel": "executor", "sessao": SESSAO, "pai": SESSAO}) + "\n")
        self.assertEqual(self.run_folha("supervisor", "--especialista", ESP).returncode, 0)
        self.assertEqual([l["papel"] for l in self.linhas()], ["executor", "supervisor"])


if __name__ == "__main__":
    unittest.main()
