"""Nada que é agente fica de fora por causa do nome do arquivo ou da falta de frontmatter pedida pela fonte."""
import sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from test_agentes import Base, agente  # noqa: E402


class Omissos(Base):
    def test_nome_com_readme_ou_context_e_agente(self):
        self.fonte("a", {"agents/readme-generator.md": agente("readme-generator", "r"),
                         "agents/README.md": agente("leia", "x"), "agents/CLUBE_CONTEXT.md": agente("ctx", "y")})
        self.cli("sync")
        self.assertEqual(list(self.indice()), ["readme-generator"])

    def test_fonte_sem_frontmatter(self):
        texto = "# Growth Hacker\n\n## Description\n\nCresce o produto com experimentos. Mede tudo.\n"
        self.fonte("s", {"marketing/growth-hacker.md": texto, "marketing/README.md": "# leia\n"},
                   sem_frontmatter=True)
        cfg = (self.dir / "fontes.json").read_text().replace("**/agents/**/*.md", "*/*.md")
        (self.dir / "fontes.json").write_text(cfg)
        self.cli("sync")
        e = self.indice()["growth-hacker"]
        self.assertEqual(e["especialidade"], "Cresce o produto com experimentos.")
        saida = self.raiz / "a.json"
        self.cli("carregar", "growth-hacker", "--saida", str(saida))
        self.assertIn("Mede tudo", saida.read_text())


del Base


if __name__ == "__main__":
    unittest.main()
