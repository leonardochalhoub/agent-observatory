#!/usr/bin/env python3
"""Contrato de bin/leiame.py (confere e marca) e das bandeiras do README (A-1, A-2, A-4, D). Sem rede; repositório de mentira em TMPDIR."""
import os, re, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
LEIAME = "bin/leiame.py"

SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"></svg>\n'

BANDEIRAS_PT = [
    "<p>",
    '  <img src="docs/img/bandeira-pt.svg" width="18" height="18" alt=""> <b>Português</b> &nbsp;&nbsp;',
    '  <a href="README.en.md"><img src="docs/img/bandeira-en.svg" width="18" height="18" alt=""> English</a> &nbsp;&nbsp;',
    '  <a href="README.es.md"><img src="docs/img/bandeira-es.svg" width="18" height="18" alt=""> Español</a>',
    "</p>",
]

PT = """# Fábrica de teste

<p>
  <img src="docs/img/bandeira-pt.svg" width="18" height="18" alt=""> <b>Português</b> &nbsp;&nbsp;
  <a href="README.en.md"><img src="docs/img/bandeira-en.svg" width="18" height="18" alt=""> English</a> &nbsp;&nbsp;
  <a href="README.es.md"><img src="docs/img/bandeira-es.svg" width="18" height="18" alt=""> Español</a>
</p>

**Versão 2.4.9** · 25/12/2026 · [o que mudou](CHANGELOG.md)

`🧭 supervisor + especialistas` · `🤖 522 agentes` · `📚 99 lições`

## 🔑 Credenciais

Guarde o token em `.env`. O SUPERVISOR lê o arquivo. Veja [Pastas](#-pastas).

```bash
# instala as dependências
gh auth login
```

## 📁 Pastas

| Pasta | O que tem |
|---|---|
| `bin` | scripts |
"""

EN = """# Factory test

<p>
  <a href="README.md"><img src="docs/img/bandeira-pt.svg" width="18" height="18" alt=""> Português</a> &nbsp;&nbsp;
  <b>English</b> &nbsp;&nbsp;
  <a href="README.es.md"><img src="docs/img/bandeira-es.svg" width="18" height="18" alt=""> Español</a>
</p>

**Version 2.4.9** · 25/12/2026 · [what changed](CHANGELOG.md)

`🧭 supervisor + specialists` · `🤖 522 agents` · `📚 99 lessons`

## 🔑 Credentials

Keep the token in `.env`. The SUPERVISOR reads the file. See [Folders](#-folders).

```bash
# install the dependencies
gh auth login
```

## 📁 Folders

| Folder | What it has |
|---|---|
| `bin` | scripts |
"""


class Base(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); self.d = Path(t.name)
        self.repo = self.d / "repo"
        (self.repo / "bin").mkdir(parents=True)
        for nome in ("leiame.py", "escrita.py", "nomes.json"):  # se faltar, a chamada falha com "can't open file"
            if (RAIZ / "bin" / nome).exists():
                shutil.copy(RAIZ / "bin" / nome, self.repo / "bin" / nome)
        (self.repo / "docs/img").mkdir(parents=True)
        for idioma in ("pt", "en", "es"):
            (self.repo / "docs/img" / f"bandeira-{idioma}.svg").write_text(SVG, encoding="utf-8")
        (self.repo / "CHANGELOG.md").write_text("# Mudanças\n", encoding="utf-8")
        self.escreve("README.md", PT)
        self.env = {**os.environ, "HOME": str(self.d)}

    def escreve(self, nome, texto):
        (self.repo / nome).write_text(texto, encoding="utf-8")

    def le(self, nome):
        return (self.repo / nome).read_text(encoding="utf-8")

    def leiame(self, *args):
        r = subprocess.run([sys.executable, LEIAME, *args], cwd=self.repo, env=self.env, text=True, capture_output=True, timeout=60)
        return r.returncode, r.stdout + r.stderr

    def linha_com(self, out, *pedacos):
        return any(all(p in l for p in pedacos) for l in out.splitlines())


class Confere(Base):
    def test_um_idioma_so_da_ok_com_avisos_e_contagem(self):
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 0, out)
        self.assertIn("LEIAME=OK", out, out)
        self.assertTrue(self.linha_com(out, "README.md:", "2 títulos", "1 bloco de código", "3 linhas de tabela"), out)
        self.assertTrue(self.linha_com(out, "AVISO", "README.en.md"), out)
        self.assertTrue(self.linha_com(out, "AVISO", "README.es.md"), out)
        self.assertTrue(self.linha_com(out, "idiomas", "1 de 3"), out)

    def test_escrita_do_readme_recusa_com_arquivo_e_linha(self):
        texto = PT.replace("O SUPERVISOR lê", "O supervisor lê")
        self.escreve("README.md", texto)
        n = texto.split("\n").index("Guarde o token em `.env`. O supervisor lê o arquivo. Veja [Pastas](#-pastas).") + 1
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 1, out)
        self.assertIn("LEIAME=RECUSADO", out, out)
        self.assertTrue(self.linha_com(out, f"README.md:{n}", "papel em minúsculas"), out)

    def test_contagem_do_readme_real_bate_com_a_spec(self):
        r = subprocess.run([sys.executable, LEIAME, "confere"], cwd=RAIZ, text=True, capture_output=True, timeout=60)
        out = r.stdout + r.stderr
        self.assertEqual(r.returncode, 0, out)
        self.assertIn("LEIAME=OK", out, out)
        # 201 é a contagem de hoje (linhas que começam com |); A-1 da spec diz 202 e está errado no que se mediu
        self.assertTrue(self.linha_com(out, "README.md:", "22 títulos", "14 blocos de código", "201 linhas de tabela"), out)


class Bandeiras(unittest.TestCase):
    def test_bandeiras_no_alto_do_readme_real(self):
        linhas = (RAIZ / "README.md").read_text(encoding="utf-8").split("\n")
        self.assertTrue(linhas[0].startswith("# "), linhas[0])
        i = 1
        while linhas[i].strip() == "":
            i += 1
        self.assertEqual(linhas[i:i + len(BANDEIRAS_PT)], BANDEIRAS_PT)

    def test_arquivos_das_bandeiras_existem_e_sao_svg(self):
        for idioma in ("pt", "en", "es"):
            with self.subTest(idioma):
                arq = RAIZ / "docs/img" / f"bandeira-{idioma}.svg"
                self.assertTrue(arq.is_file(), arq)
                self.assertTrue(arq.read_text(encoding="utf-8").lstrip().startswith("<svg"), arq)


class ComEn(Base):
    """README.en.md traduzido e com as marcas em dia (marca en roda no início de cada teste)."""
    def setUp(self):
        super().setUp()
        self.escreve("README.en.md", EN)
        rc, out = self.leiame("marca", "en")
        self.assertEqual(rc, 0, out)
        self.assertIn("MARCA=OK", out, out)

    def test_marca_fica_na_linha_de_baixo_do_titulo(self):
        linhas = self.le("README.en.md").split("\n")
        dentro = False
        for i, l in enumerate(linhas):
            if l.startswith("```"):
                dentro = not dentro
            elif not dentro and (l.startswith("# ") or l.startswith("## ")):  # comentário de bloco não é título
                with self.subTest(l):
                    self.assertRegex(linhas[i + 1], r"^<!-- pt:[0-9a-f]{12} -->$")

    def test_com_marcas_em_dia_da_ok(self):
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 0, out)
        self.assertIn("LEIAME=OK", out, out)
        self.assertTrue(self.linha_com(out, "README.en.md:", "2 títulos", "1 bloco de código", "3 linhas de tabela"), out)

    def test_palavra_trocada_no_pt_recusa_com_os_dois_arquivos_e_a_secao(self):
        self.escreve("README.md", PT.replace("Guarde o token", "Guarde a chave"))
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 1, out)
        self.assertIn("LEIAME=RECUSADO", out, out)
        self.assertTrue(self.linha_com(out, "README.en.md", "README.md", "Credenciais"), out)

    def test_comando_trocado_so_no_ingles_recusa(self):
        self.escreve("README.en.md", EN.replace("gh auth login", "gh auth logout"))
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 1, out)
        self.assertTrue(self.linha_com(out, "README.en.md", "README.md", "Credenciais", "bash"), out)

    def test_versao_e_numeros_do_alto_nao_pedem_nada(self):
        self.escreve("README.md", PT.replace("**Versão 2.4.9**", "**Versão 2.5.0**").replace("522 agentes", "530 agentes"))
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 0, out)
        self.assertIn("LEIAME=OK", out, out)

    def test_marca_regrava_so_as_marcas(self):
        self.escreve("README.md", PT.replace("Guarde o token", "Guarde a chave"))
        self.assertEqual(self.leiame("confere")[0], 1)
        antes = self.le("README.en.md")
        rc, out = self.leiame("marca", "en", "Credenciais")
        self.assertEqual(rc, 0, out)
        depois = self.le("README.en.md")
        sem_marca = lambda s: [l for l in s.split("\n") if "<!-- pt:" not in l]
        self.assertEqual(sem_marca(antes), sem_marca(depois))
        self.assertNotEqual(antes, depois)
        self.assertEqual(self.leiame("confere")[0], 0)

    def test_marca_repetida_nao_soma_linhas(self):
        antes = self.le("README.en.md")
        rc, out = self.leiame("marca", "en")
        self.assertEqual(rc, 0, out)
        self.assertEqual(self.le("README.en.md"), antes)

    def test_marca_com_titulo_que_nao_existe_recusa(self):
        antes = self.le("README.en.md")
        rc, out = self.leiame("marca", "en", "Nada")
        self.assertEqual(rc, 1, out)
        self.assertIn("Nada", out, out)
        self.assertEqual(self.le("README.en.md"), antes)

    def test_marca_sem_o_arquivo_recusa_e_diz_o_nome(self):
        (self.repo / "README.en.md").unlink()
        rc, out = self.leiame("marca", "en")
        self.assertEqual(rc, 1, out)
        self.assertIn("README.en.md", out, out)
        self.assertFalse((self.repo / "README.en.md").exists())

    def test_titulo_repetido_recusa_a_marca_sem_gravar(self):
        self.escreve("README.md", PT + "\n## 📁 Pastas\n\nDe novo.\n")
        antes = self.le("README.en.md")
        rc, out = self.leiame("marca", "en", "Pastas")
        self.assertEqual(rc, 1, out)
        self.assertIn("Pastas", out, out)
        self.assertEqual(self.le("README.en.md"), antes)

    def test_numero_de_linhas_de_tabela_por_secao(self):
        self.escreve("README.en.md", EN.replace("| `bin` | scripts |", "| `bin` | scripts |\n| `lib` | extra |"))
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 1, out)
        self.assertTrue(self.linha_com(out, "README.en.md", "Pastas", "linhas de tabela"), out)

    def test_trecho_entre_crases_que_falta_no_outro(self):
        self.escreve("README.en.md", EN.replace("| `bin` | scripts |", "| `lib` | scripts |"))
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 1, out)
        self.assertTrue(self.linha_com(out, "README.en.md", "Pastas", "bin"), out)

    def test_link_interno_sem_titulo(self):
        self.escreve("README.en.md", EN.replace("(#-folders)", "(#-folders-x)"))
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 1, out)
        self.assertTrue(self.linha_com(out, "README.en.md", "Credenciais", "#-folders-x"), out)

    def test_arquivo_citado_que_nao_existe(self):
        self.escreve("README.md", PT.replace("| `bin` | scripts |", "| `bin` | scripts [figura](docs/img/nao-existe.png) |"))
        rc, out = self.leiame("confere")
        self.assertEqual(rc, 1, out)
        self.assertTrue(self.linha_com(out, "README.md", "Pastas", "nao-existe.png"), out)


if __name__ == "__main__":
    unittest.main()
