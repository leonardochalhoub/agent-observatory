"""Skill da Factory (dono, 24/12/2026): a regra da spec registrada entra no passo 2 do fluxo."""
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SKILL = RAIZ / "skills/factory/SKILL.md"


class Skill(unittest.TestCase):
    def passo_2(self):
        texto = SKILL.read_text(encoding="utf-8")
        inicio = texto.index("2. **Spec do pedido, sem juiz:**")
        return texto[inicio:texto.index("3. **Plano em passos:**", inicio)]

    def test_passo_2_manda_registrar_a_spec(self):
        passo = self.passo_2()
        self.assertIn("spec.py registra", passo)
        self.assertIn("~/fabrica/templates/spec.md", passo)
        self.assertIn("sem spec registrada", passo)

    def test_passo_2_mantem_o_texto_de_antes(self):
        self.assertIn("Spec e evals vêm antes do", self.passo_2())

    def test_fluxo_continua_no_lugar(self):
        texto = SKILL.read_text(encoding="utf-8")
        self.assertLess(texto.index("## Fluxo"), texto.index("2. **Spec do pedido, sem juiz:**"))
        self.assertIn("desempenho.py estima", texto)


if __name__ == "__main__":
    unittest.main()
