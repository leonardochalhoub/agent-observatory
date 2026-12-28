"""bin/ja_passou.py telas aceita as opções do Playwright que o roteiro de fechamento passa."""
import shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))

from test_ja_passou import T, Ambiente  # noqa: E402

class TestOpcoesDoRoteiro(unittest.TestCase):
    """B: `telas` aceita as opções do Playwright que só restringem ou não mudam o teste."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="jpl-"))
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.amb = Ambiente(tempfile.mkdtemp(prefix="repo-", dir=self.tmp))
        self.amb.aceita()  # o arquivo inteiro passou, como no laço

    def roda(self, *args):
        r = self.amb.sobra(*args)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout.split()

    def test_grep_invert_e_workers_nao_derrubam_a_conferencia(self):
        self.assertEqual(self.roda("telas", T, "--grep-invert", "Cartão", "--workers=2"), [])

    def test_workers_com_espaco_reporter_e_fully_parallel_sao_aceitos(self):
        self.assertEqual(self.roda("telas", T, "--workers", "2", "--reporter=line", "--fully-parallel"), [])

    def test_opcao_desconhecida_devolve_tudo_com_saida_zero(self):
        self.assertEqual(self.roda("telas", T, "--opcao-que-nao-existe"), [T])


if __name__ == "__main__":
    unittest.main()
