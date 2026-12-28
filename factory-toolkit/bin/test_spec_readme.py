"""README da Factory (dono, 24/12/2026): o comando da spec e a recusa do estima estão na tabela de comandos."""
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
README = RAIZ / "README.md"


class Readme(unittest.TestCase):
    def test_tabela_tem_o_spec_registra(self):
        texto = README.read_text(encoding="utf-8")
        self.assertRegex(texto, r"(?m)^\| `spec\.py registra <tarefa> <arquivo>` \|")
        self.assertIn("templates/spec.md", texto)

    def test_linha_do_estima_diz_a_recusa(self):
        texto = README.read_text(encoding="utf-8")
        self.assertRegex(texto, r"(?m)^\| `desempenho\.py estima[^\n]*sem spec registrada")


if __name__ == "__main__":
    unittest.main()
