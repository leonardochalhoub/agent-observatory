"""F12c: toda tentativa de executor grava uma linha de nascimento, mesmo lançada por script auxiliar."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402

ENGINES = Path(__file__).resolve().parent.parent / ".agents/skills/task-loop/scripts/engines"


class Nascimento(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.dir = Path(t.name)
        (self.dir / "p.md").write_text("PEDIDO SECRETO")
        stub = self.dir / "cli.sh"
        stub.write_text("#!/usr/bin/env bash\necho ok\n")
        stub.chmod(0o755)
        self.reg = self.dir / "n.jsonl"
        self.env = com_supervisor({k: v for k, v in os.environ.items() if k != "ORCA_AGENT_SESSION_ID"}, self.reg, sessao="sess-pai")
        self.env.update(CVG_CLAUDE_CMD=str(stub), CVG_TASK_ID="T-x", CVG_ITER="2")
        # script auxiliar: chama o adaptador sem o id da folha no comando
        (self.dir / "aux.sh").write_text(f'#!/usr/bin/env bash\nbash {ENGINES}/claude.sh --prompt-file {self.dir}/p.md --workdir {self.dir} --model haiku --effort high\n')

    def roda(self):
        return subprocess.run(["bash", str(self.dir / "aux.sh")], text=True, capture_output=True, env=self.env)

    def test_script_auxiliar_grava_o_pai_certo(self):
        self.env.update(ORCA_AGENT_SESSION_ID="sess-orca")
        r = self.roda()
        self.assertEqual(r.returncode, 0, r.stderr)
        linha = json.loads(self.reg.read_text().splitlines()[-1])
        self.assertEqual((linha["pai"], linha["folha"], linha["ciclo"], linha["papel"]), ("sess-pai", "T-x", 2, "executor"))
        self.assertEqual((linha["modelo"], linha["esforco"], linha["especialista"]), ("haiku", "high", "agentspec:python:python-developer"))
        self.assertEqual(linha["orca"], "sess-orca")
        self.assertNotIn("PEDIDO", self.reg.read_text())

    def test_juiz_sem_pai_grava_desconhecido_avisa_e_nao_para(self):
        # o executor sem pai nem nasce (test_motor_autorizado.py)
        self.env.pop("CLAUDE_CODE_SESSION_ID")
        self.env.update(CVG_PAPEL="juiz")
        r = self.roda()
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("pai desconhecido", r.stderr)
        self.assertEqual(json.loads(self.reg.read_text().splitlines()[-1])["pai"], "pai desconhecido")

    def roda_motor(self, motor, papel="executor"):
        prompt = self.dir / "p.md"
        workdir = self.dir / "worktree-real"
        workdir.mkdir(exist_ok=True)
        stub = self.dir / f"{motor}-cli.sh"
        stub.write_text('#!/usr/bin/env bash\necho chamada >> "$CHAMADAS"\necho ok\n')
        stub.chmod(0o755)
        self.env.update(CVG_CLAUDE_CMD=str(stub), CVG_CODEX_CMD=str(stub), CVG_PAPEL=papel,
                        CHAMADAS=str(self.dir / "chamadas"))
        return subprocess.run(["bash", str(ENGINES / f"{motor}.sh"), "--prompt-file", str(prompt),
                               "--workdir", str(workdir), "--model", "haiku", "--effort", "high"],
                              text=True, capture_output=True, env=self.env)

    def test_falha_de_gravacao_recusa_claude_e_codex_antes_da_cli(self):
        bloqueio = self.dir / "nao-diretorio"
        bloqueio.write_text("x")
        self.env["CVG_NASCIMENTOS"] = str(bloqueio / "births.jsonl")
        # Autoriza lê o mesmo registro antes da gravação real do engine. Substitui
        # apenas python3 no PATH para isolar a falha da gravação, sem bypassar o engine.
        shim = self.dir / "auth-bin"
        shim.mkdir()
        py = shim / "python3"
        py.write_text("#!/usr/bin/env bash\nexit 0\n")
        py.chmod(0o755)
        self.env["PATH"] = str(shim) + os.pathsep + os.environ["PATH"]
        for motor in ("claude", "codex"):
            with self.subTest(motor=motor):
                self.reg.unlink(missing_ok=True)
                (self.dir / "chamadas").unlink(missing_ok=True)
                r = self.roda_motor(motor)
                self.assertEqual(r.returncode, 2, r.stdout + r.stderr)
                self.assertIn("FALHA:", r.stderr)
                self.assertFalse((self.dir / "chamadas").exists())
                self.assertFalse(self.reg.exists(), "não pode gravar nascimento sintético alternativo")

    def test_nascimento_valido_preserva_motor_pasta_especialista_e_unicidade(self):
        self.env["CVG_NASCIMENTOS"] = str(self.reg)
        self.reg.write_text(json.dumps({"papel": "supervisor", "sessao": "sess-pai"}) + "\n")
        for motor in ("claude", "codex"):
            with self.subTest(motor=motor):
                self.reg.write_text(json.dumps({"papel": "supervisor", "sessao": "sess-pai"}) + "\n")
                r = self.roda_motor(motor)
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                linhas = [json.loads(x) for x in self.reg.read_text().splitlines()]
                executores = [x for x in linhas if x.get("papel") == "executor"]
                self.assertEqual(len(executores), 1, "sem linha sintética ou duplicada")
                linha = executores[0]
                self.assertEqual(linha["motor"], motor)
                self.assertEqual(linha["pasta"], str(self.dir / "worktree-real"))
                self.assertEqual(linha["especialista"], "agentspec:python:python-developer")
                self.assertEqual(linha["pai"], "sess-pai")

    def test_sonda_nao_toca_registro_nao_gravavel(self):
        bloqueio = self.dir / "nao-diretorio-sonda"
        bloqueio.write_text("x")
        self.env["CVG_NASCIMENTOS"] = str(bloqueio / "births.jsonl")
        # Autoriza lê o mesmo registro antes da gravação real do engine. Substitui
        # apenas python3 no PATH para isolar a falha da gravação, sem bypassar o engine.
        shim = self.dir / "auth-bin"
        shim.mkdir()
        py = shim / "python3"
        py.write_text("#!/usr/bin/env bash\nexit 0\n")
        py.chmod(0o755)
        self.env["PATH"] = str(shim) + os.pathsep + os.environ["PATH"]
        for motor in ("claude", "codex"):
            r = subprocess.run(["bash", str(ENGINES / f"{motor}.sh"), "--available"],
                               text=True, capture_output=True, env=self.env)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertFalse((self.dir / "chamadas").exists())

    def test_juiz_nao_e_barrado_por_falha_de_gravacao(self):
        bloqueio = self.dir / "nao-diretorio-juiz"
        bloqueio.write_text("x")
        self.env["CVG_NASCIMENTOS"] = str(bloqueio / "births.jsonl")
        for motor in ("claude", "codex"):
            with self.subTest(motor=motor):
                (self.dir / "chamadas").unlink(missing_ok=True)
                r = self.roda_motor(motor, papel="juiz")
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                self.assertTrue((self.dir / "chamadas").exists(), "juiz segue sem a trava de nascimento")

    def test_juiz_marca_o_papel(self):
        self.env.update(CVG_PAPEL="juiz", CLAUDE_CODE_SESSION_ID="s")
        self.roda()
        self.assertEqual(json.loads(self.reg.read_text().splitlines()[-1])["papel"], "juiz")


if __name__ == "__main__":
    unittest.main()
