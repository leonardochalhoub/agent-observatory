"""F12 registro-liga: o folha.py grava no runs.jsonl quem lançou o loop e quem é o executor; loop sem especialista é recusado."""
import json, os, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from test_folha import Base, BOM  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
PASTA = "/tmp/cvg-wt-AbC123"
LICAO = ("--causa", "codigo", "--regra", "Confira o spec antes de editar")  # F29: fechar falha com executor pede causa e regra
SESSAO_EXEC = "11111111-2222-3333-4444-555555555555"


class Registro(Base):
    def setUp(self):
        super().setUp()
        self.home = Path(self.t.name, "home")
        self.env.update(HOME=str(self.home), CLAUDE_CODE_SESSION_ID="aaaaaaaa-0000-0000-0000-000000000001",
                        ORCA_AGENT_SESSION_ID="bbbbbbbb-0000-0000-0000-000000000002", CVG_CLAUDE_AGENT="agentspec:python:python-developer")
        self.estimada(self.env["CLAUDE_CODE_SESSION_ID"], self.env["ORCA_AGENT_SESSION_ID"])
        self.env.pop("CLAUDE_CONFIG_DIR", None)
        self.commit("cvg/tasks/T-20261213-x.md", BOM)
        self.assertEqual(self.run_folha("inicio", "cvg/tasks/T-20261213-x.md").returncode, 0)
        self.falso("cvg", f'echo "isolation: worktree {PASTA} (branch loop/T-20261213-x-1a2b3c4)"\necho GREEN\n')

    def sessao(self, nome, mtime):
        d = self.home / ".claude/projects" / "-tmp-cvg-wt-AbC123"  # claude-only: fixture do transcript Claude
        d.mkdir(parents=True, exist_ok=True)
        (d / f"{nome}.jsonl").write_text("{}\n")
        os.utime(d / f"{nome}.jsonl", (mtime, mtime))

    def loop(self, *extra):
        r = self.run_folha("fundo", "l", "--espera", "20", "--", "cvg", "loop", "--issue", "cvg/tasks/T-20261213-x.md", "--agent", "claude", *extra)
        return r

    def fim(self, *extra):
        r = (self.run_folha_com_regra("fim", "cvg/tasks/T-20261213-x.md", *extra)
             if "--regra" in extra else self.run_folha("fim", "cvg/tasks/T-20261213-x.md", *extra))
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])

    def test_fim_grava_a_sessao_do_supervisor(self):
        linha = self.fim()
        self.assertEqual(linha.get("supervisor_sessao"), {"claude": self.env["CLAUDE_CODE_SESSION_ID"], "orca": self.env["ORCA_AGENT_SESSION_ID"]})

    def test_fim_sem_ids_no_ambiente_nao_inventa(self):
        for k in ("CLAUDE_CODE_SESSION_ID", "ORCA_AGENT_SESSION_ID"):
            self.env.pop(k)
        self.assertEqual(self.fim().get("supervisor_sessao"), {})

    def test_loop_grava_pasta_branch_modelo_esforco_e_especialista(self):
        self.sessao("velha", 1000)
        self.sessao(SESSAO_EXEC, 2000)
        r = self.loop("--model", "haiku", "--effort", "high")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.fim(*LICAO).get("executores"), [{
            "pasta": PASTA, "branch": "loop/T-20261213-x-1a2b3c4", "modelo": "claude-haiku-5-5", "esforco": "high",
            "especialista": "agentspec:python:python-developer", "sessao": SESSAO_EXEC}])

    def test_loop_repetido_nao_duplica_e_sem_transcript_deixa_sessao_vazia(self):
        self.loop("--model", "claude-sonnet-5-5", "--effort", "low")
        self.assertEqual(self.loop("--model", "claude-sonnet-5-5", "--effort", "low").returncode, 0)
        ex = self.fim(*LICAO).get("executores")
        self.assertEqual([(e["pasta"], e["modelo"], e["sessao"]) for e in ex], [(PASTA, "claude-sonnet-5-5", None)])

    def test_loop_sem_especialista_e_recusado_sem_chamar_o_cvg(self):
        self.env.pop("CVG_CLAUDE_AGENT")
        r = self.loop("--model", "haiku", "--effort", "high")
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)
        self.assertIn("CVG_CLAUDE_AGENT", r.stdout + r.stderr)
        self.assertFalse(any(Path(self.d, ".git/folha").glob("l-*")), "o loop não deve ter começado")

    def test_skills_registram_a_regra_do_dono(self):
        for s in ("fabrica", "fabrica-licoes"):
            texto = (RAIZ / "skills" / s / "SKILL.md").read_text()
            self.assertTrue("sub-workers especialistas" in texto, f"{s}: falta a regra supervisor → workers especialistas → sub-workers especialistas")
        self.assertIn("CVG_CLAUDE_AGENT", (RAIZ / "skills/fabrica/SKILL.md").read_text())


if __name__ == "__main__":
    unittest.main()
