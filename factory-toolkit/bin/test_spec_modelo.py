"""Modelo da spec (dono, 24/12/2026): nove seções na ordem, ficha de oito linhas e anexo. Dados inventados."""
import re
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MODELO = RAIZ / "templates/spec.md"
NOVE = ["Pedido", "Objetivo", "Escopo", "Requisitos", "Critérios de aceite", "Partes e prazo",
        "Decisões", "Referências", "Versões"]


class Modelo(unittest.TestCase):
    def test_modelo_tem_as_nove_secoes_na_ordem_e_a_ficha(self):
        texto = MODELO.read_text(encoding="utf-8")
        secoes = re.findall(r"^## (\d)\. (.+)$", texto.split("\n## Anexo")[0], re.M)
        self.assertEqual(secoes, [(str(i + 1), n) for i, n in enumerate(NOVE)])
        for chave in ("Tarefa", "Versão", "Data", "Autor", "Factory", "Pontos", "Prazo", "Risco"):
            self.assertIn(f"- **{chave}:**", texto)
        self.assertIn("## Anexo", texto)


if __name__ == "__main__":
    unittest.main()
