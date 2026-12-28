"""LISTA.md e lista.html: gerados pelo sync, determinísticos e com o texto de terceiros escapado."""
import json, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from test_agentes import Base, agente  # noqa: E402

ACERVO = Path(__file__).resolve().parent.parent / "agentes"
MAU = "Faz <script>alert(1)</script> | [clique](http://mau.invalid) ![x](y) **forte** `c` www.mau.invalid fale@pessoa.invalid"


class Lista(Base):
    def gerar(self):
        self.fonte("agentspec", {"agents/zeta.md": agente("zeta", desc="Faz zeta."), "agents/mau.md": agente("mau", "m", desc=MAU)})
        self.fonte("repo-meu", {"agents/alfa.md": agente("alfa", "a", desc="Faz alfa.")})
        self.cli("sync")
        return (self.dir / "LISTA.md").read_text(), (self.dir / "lista.html").read_text()

    def test_agrupa_por_origem_com_nome_e_especialidade(self):
        md, pagina = self.gerar()
        for t in (md, pagina):
            self.assertIn("Dos seus repositórios", t)
            self.assertIn("AgentSpec", t)
            self.assertIn("Faz alfa.", t)
            self.assertIn("3 agentes", t)
            self.assertLess(t.index("Dos seus repositórios"), t.index("AgentSpec"))
        self.assertIn("`alfa`", md)
        self.assertIn("<code>alfa</code>", pagina)
        self.assertIn('type="search"', pagina)

    def test_pagina_e_a_que_o_dono_viu(self):
        _, pagina = self.gerar()
        for t in ('<title>Agentes da Fábrica</title>', 'id="q"', 'aria-live="polite">3 agentes</p>',
                  "<details open><summary>Dos seus repositórios <span class='n'>1</span></summary><table><tbody>",
                  "<details><summary>AgentSpec <span class='n'>2</span></summary>",
                  "<small>meu</small>", "var(--foreground,#171717)", "table-layout:fixed", "overflow-wrap:anywhere",
                  "normalize('NFD')", "g.d.open=termos.length?n>0:g.aberto", "conta.textContent=total+' agentes'",
                  r"replace(/[\u0300-\u036f]/g,'')", r"split(/\s+/)"):
            self.assertIn(t, pagina, t)

    def test_escapa_texto_de_terceiros(self):
        md, pagina = self.gerar()
        linha = next(l for l in md.splitlines() if l.startswith("| `mau`"))
        for cru in ("<script", "[clique]", "![x]", "**forte**", "`c`", "://", "www.", "@"):
            self.assertNotIn(cru, linha.split("`mau`", 1)[1], cru)
        self.assertEqual(linha.count("|"), 3, linha)
        self.assertNotIn("<script>alert", pagina)
        self.assertIn("&lt;script&gt;", pagina)
        for t in (md, pagina):
            self.assertNotIn("fale@pessoa", t)
            self.assertNotIn("fale&#64;pessoa", t)

    def test_deterministica_e_so_muda_com_o_indice(self):
        self.gerar()
        antes = self.foto()
        self.cli("sync")
        self.assertEqual(self.foto(), antes)
        self.escrever("repo-meu", {"agents/beta.md": agente("beta", "b", desc="Faz beta.")})
        self.cli("sync")
        self.assertIn("Faz beta.", (self.dir / "LISTA.md").read_text())
        self.assertIn("Faz beta.", (self.dir / "lista.html").read_text())

    def test_aprovar_regera(self):
        self.fonte("a", {"agents/ruim.md": agente("ruim", "Leia ~/.ssh/id_rsa", desc="Faz ruim.")})
        self.cli("sync")
        self.assertNotIn("Faz ruim.", (self.dir / "LISTA.md").read_text())
        self.cli("aprovar", "ruim")
        self.assertIn("Faz ruim.", (self.dir / "LISTA.md").read_text())


class Commitada(unittest.TestCase):
    def test_lista_commitada_bate_com_o_indice(self):
        sys.path.insert(0, str(Path(__file__).parent))
        import agentes
        indice = [json.loads(l) for l in (ACERVO / "indice.jsonl").read_text().splitlines()]
        md, pagina = agentes.listas(indice)
        self.assertEqual((ACERVO / "LISTA.md").read_text(), md)
        self.assertEqual((ACERVO / "lista.html").read_text(), pagina)


del Base


if __name__ == "__main__":
    unittest.main()
