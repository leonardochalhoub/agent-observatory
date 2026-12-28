"""O laço imprime RODOU com o que passou na tentativa verde (T-20261225-conferir-laco-anota).

Hermético: loop-kernel.sh e projeto de test_laco_sem_repetir.py, CLI de mentira e um `npx` de mentira."""
import json, os, re, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_laco_sem_repetir as L  # noqa: E402 (o módulo, não as classes: os testes delas não rodam de novo)

RODA = "npx vitest run tests/unit/a.spec.ts"
ARGV = RODA.split()


class TestAnota(L.Base):
    @classmethod
    def setUpClass(cls):
        stubs = tempfile.TemporaryDirectory()
        cls.addClassCleanup(stubs.cleanup)
        npx = Path(stubs.name, "npx")
        npx.write_text("#!/bin/sh\nexit 0\n")
        npx.chmod(0o755)
        spec, path = L.SPEC, os.environ["PATH"]
        # o eval passa a chamar npx: antes do grep, para rodar também na volta vermelha
        L.SPEC = spec.replace("  grep -qs ola ola.txt\n", f"  {RODA}\n  grep -qs ola ola.txt\n")
        os.environ["PATH"] = f"{stubs.name}{os.pathsep}{path}"
        try:
            super().setUpClass()
        finally:
            L.SPEC, os.environ["PATH"] = spec, path

    @staticmethod
    def rodou(saida):
        return [(int(v), json.loads(j)["argv"]) for v, j in re.findall(r"^RODOU (\d+) (.*)$", saida, re.M)]

    def test_volta_verde_imprime_o_que_passou_uma_vez(self):
        saida = self.laco(acao=L.ACERTA)
        self.assertIn("GREEN at iteration 1", saida)
        self.assertEqual(self.rodou(saida), [(1, ARGV)], saida)

    def test_volta_vermelha_nao_imprime(self):
        saida = self.laco(acao="Path('ola.txt').write_text('nada\\n')")
        self.assertNotIn("GREEN at iteration", saida)
        self.assertEqual(self.rodou(saida), [], saida)
        self.novo()  # controle: a mesma montagem, verde, imprime
        self.assertEqual(self.rodou(self.laco(acao=L.ACERTA)), [(1, ARGV)])


if __name__ == "__main__":
    unittest.main()
