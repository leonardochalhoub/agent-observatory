"""Cada portão roda cada eval uma vez, e o contrato lê a guarda que a assinatura já rodou.

Medido em 23/12 no agent-observatory: antes de o worker começar, uma folha rodava o mesmo teste de tela quatro vezes.
Hermético: usa os portões deste checkout; nenhum modelo é chamado.
"""
import json, os, subprocess, tempfile, unittest
from pathlib import Path

from test_validador_cano import PEDIDO, RAIZ, TS

PORTAO = TS / "src/gate"
EVAL = "eval_1() {\n  grep -q ola pedido.txt\n}"
SAIDA = "## Exit Check\n\n```bash\neval_1\n```"


class UmaVez(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.conta, self.repo = Path(tmp.name) / "conta", Path(tmp.name) / "repo"
        self.conta.mkdir()
        self.repo.mkdir()
        self.env = {**{k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_"))}, "CVG_HOME": str(RAIZ / ".agents"), "CVG_PROJECT_ROOT": str(self.repo), "CVG_TASKSPEC_BIN": str(TS / "bin/taskspec"),
                    "PATH": f"{TS / 'bin'}:{os.environ['PATH']}", "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        self.git("init", "-q", "-b", "main")

    def git(self, *a):
        r = subprocess.run(["git", *a], cwd=self.repo, env=self.env, text=True, capture_output=True)
        self.assertEqual(r.returncode, 0, r.stderr)

    def vezes(self):
        return {p.name: len(p.read_text()) for p in sorted(self.conta.iterdir())}

    def evals(self, *fins):
        """eval_1, eval_2…: cada um conta que rodou e termina com o código pedido."""
        return "\n".join(f"eval_{i}() {{\n  printf x >> {self.conta}/{i}\n  return {fim}\n}}" for i, fim in enumerate(fins, 1))

    def roda(self, evals, saida):
        for p in self.conta.iterdir():
            p.unlink()
        arq = self.repo / "cvg/tasks/T-20261222-pedido.md"
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(PEDIDO.replace("@@GRANDE@@", "").replace(EVAL, evals).replace(SAIDA, SAIDA.replace("eval_1", saida)))
        r = subprocess.run(["bash", str(PORTAO / "run-task-spec.sh"), "--ci", str(arq)], cwd=self.repo, env=self.env, text=True, capture_output=True, timeout=60)
        linhas = {d["eval"]: d["status"] for d in map(json.loads, r.stdout.splitlines())}
        return r.returncode, linhas, self.vezes()

    def test_exit_check_que_so_lista_os_evals_nao_roda_de_novo(self):
        for saida in ("eval_1\neval_2", "eval_1 && eval_2", "eval_1; eval_2", "# a prova final\neval_1\neval_2  # tela", "eval_1 &&\n  eval_2"):
            with self.subTest(saida):
                self.assertEqual(self.roda(self.evals(0, 0), saida), (0, {"eval_1": "pass", "eval_2": "pass", "_exit_check": "pass"}, {"1": 1, "2": 1}))

    def test_um_vermelho_reprova_do_mesmo_jeito(self):
        self.assertEqual(self.roda(self.evals(0, 1), "eval_1\neval_2"), (1, {"eval_1": "pass", "eval_2": "fail", "_exit_check": "fail"}, {"1": 1, "2": 1}))
        self.assertEqual(self.roda(self.evals(1, 0), "eval_1 && eval_2"), (1, {"eval_1": "fail", "eval_2": "pass", "_exit_check": "fail"}, {"1": 1, "2": 1}))
        # só conta quem o Exit Check chama
        rc, linhas, _ = self.roda(self.evals(1, 0), "eval_2")
        self.assertEqual((rc, linhas["_exit_check"]), (0, "pass"))

    def test_exit_check_com_logica_propria_roda_de_verdade(self):
        for fins, saida, rc, vezes in (((0,), "eval_1 && test -f nao-existe", 1, 2), ((1,), "eval_1 || true", 0, 2), ((1,), "! eval_1", 0, 2), ((0,), "if eval_1; then exit 3; fi", 1, 2), ((0,), "eval_1 > /dev/null", 0, 2), ((0,), "eval_1\neval_9", 1, 2)):
            with self.subTest(saida):
                r = self.roda(self.evals(*fins), saida)
                self.assertEqual((r[0], r[2]), (rc, {"1": vezes}))

    # ---- assinatura e contrato
    def assina(self, evals=None):
        self.roda(evals or self.evals(1), "eval_1")
        for p in self.conta.iterdir():
            p.unlink()
        for cmd in (["cvg", "init"], ["taskspec", "setup", "signing"]):
            r = subprocess.run(cmd, cwd=self.repo, env=self.env, text=True, capture_output=True)
            self.assertEqual(r.returncode, 0, f"{cmd}: {r.stdout}{r.stderr}")
        (self.repo / "codigo.txt").write_text("um\n")
        self.git("add", "-A"); self.git("commit", "-qm", "spec")
        r = subprocess.run(["cvg", "tasks", "gate", "--stamp", "cvg/tasks/T-20261222-pedido.md"], cwd=self.repo, env=self.env, text=True, capture_output=True, timeout=60)
        self.git("add", "-A")
        if r.returncode == 0:
            self.git("commit", "-qm", "assina")
        return r.returncode, r.stdout + r.stderr

    def portao(self):
        r = subprocess.run(["bash", str(PORTAO / "safe-to-delegate.sh"), "--require-tier1", "cvg/tasks/T-20261222-pedido.md"], cwd=self.repo, env=self.env, text=True, capture_output=True, timeout=60)
        return r.returncode, r.stdout + r.stderr

    def test_o_contrato_le_a_guarda_que_a_assinatura_ja_rodou(self):
        rc, saida = self.assina()
        self.assertEqual((rc, self.vezes()), (0, {"1": 1}), saida)
        r = subprocess.run(["cvg", "bind", "--task", "cvg/tasks/T-20261222-pedido.md"], cwd=self.repo, env=self.env, text=True, capture_output=True, timeout=120)
        self.assertEqual((r.returncode, self.vezes()), (0, {"1": 1}), r.stdout + r.stderr)
        self.assertTrue(list((self.repo / "cvg/execution").glob("*/*")))
        self.assertIn("(0 pass / 2 fail", self.portao()[1])

    def test_codigo_diferente_roda_de_novo(self):
        self.assina()
        (self.repo / "codigo.txt").write_text("dois\n")
        self.assertEqual((self.portao()[0], self.vezes()), (0, {"1": 2}), "mudança sem commit")
        self.git("commit", "-qam", "outro código")
        self.assertEqual((self.portao()[0], self.vezes()), (0, {"1": 3}), "outro código")
        (self.repo / "novo.txt").write_text("solto\n")
        self.assertEqual((self.portao()[0], self.vezes()), (0, {"1": 4}), "arquivo novo")

    def test_pedido_mudado_depois_da_assinatura_continua_recusado(self):
        self.assina()
        arq = self.repo / "cvg/tasks/T-20261222-pedido.md"
        arq.write_text(arq.read_text().replace("Criar pedido.txt.", "Criar outro.txt."))
        self.assertNotEqual(self.portao()[0], 0)

    def test_eval_quebrado_continua_barrado_na_assinatura(self):
        rc, saida = self.assina("eval_1() {\n  comando_que_nao_existe_aqui\n}")
        self.assertNotEqual(rc, 0)
        self.assertIn("bash-level error", saida)


if __name__ == "__main__":
    unittest.main()
