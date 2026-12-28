import subprocess, sys, unittest
from pathlib import Path

GUARD = str(Path(__file__).with_name("bind_guard.py"))


def roda(texto):
    return subprocess.run([sys.executable, GUARD], input=texto, capture_output=True, text=True)


class BindGuard(unittest.TestCase):
    def test_todos_os_evals_ja_passam_e_parada(self):
        r = roda("bound T-1\nALL evals already pass on the base\n")
        self.assertEqual(r.returncode, 1)
        self.assertIn("não testa a mudança", r.stdout)

    def test_caixa_e_espacos_nao_escapam(self):
        self.assertEqual(roda("all  EVALS already   pass").returncode, 1)

    def test_eval_que_falha_passa(self):
        r = roda("eval_1 FAIL rc=1\neval_2 FAIL rc=1\n")
        self.assertEqual((r.returncode, r.stdout.strip()), (0, "ok"))

    def test_arquivo_como_argumento(self):
        import tempfile
        with tempfile.NamedTemporaryFile("w", suffix=".txt") as f:
            f.write("ALL evals already pass")
            f.flush()
            r = subprocess.run([sys.executable, GUARD, f.name], capture_output=True, text=True)
        self.assertEqual(r.returncode, 1)


if __name__ == "__main__":
    unittest.main()
