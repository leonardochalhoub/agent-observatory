#!/usr/bin/env python3
"""Contrato do README em inglês (README.en.md): arquivo, leiame confere, bandeiras, imagens do idioma, e nada deixado em português. Sem rede."""
import re, subprocess, sys, unittest
import xml.etree.ElementTree as ET
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PT = RAIZ / "README.md"
EN = RAIZ / "README.en.md"
IMAGENS = ("docs/img/factory-fluxo-claro.en.svg", "docs/img/factory-fluxo-escuro.en.svg")

BANDEIRAS_EN = [
    "<p>",
    '  <a href="README.md"><img src="docs/img/bandeira-pt.svg" width="18" height="18" alt=""> Português</a> &nbsp;&nbsp;',
    '  <img src="docs/img/bandeira-en.svg" width="18" height="18" alt=""> <b>English</b> &nbsp;&nbsp;',
    '  <a href="README.es.md"><img src="docs/img/bandeira-es.svg" width="18" height="18" alt=""> Español</a>',
    "</p>",
]

# palavras que só existem em português; um título com elas ficou em português
PT_EM_TITULO = {"de", "do", "da", "dos", "das", "uma", "um", "com", "quando", "para", "sem", "numa", "num", "você", "não", "ao", "pelo", "pela"}


def _dentro(texto):
    """Para cada linha, se ela está dentro de bloco ``` (a cerca de abertura e a de fechamento contam como dentro)."""
    dentro, out = False, []
    for linha in texto.split("\n"):
        if linha.startswith("```"):
            out.append(True)
            dentro = not dentro
        else:
            out.append(dentro)
    return out


def fora_de_codigo(texto):
    """Linhas do texto fora de bloco de código."""
    return [l for l, d in zip(texto.split("\n"), _dentro(texto)) if not d]


def prosa(texto):
    """Texto que se lê: fora de código, sem crases, aspas, destinos de link nem tags HTML."""
    out = []
    for l in fora_de_codigo(texto):
        l = re.sub(r"`[^`\n]*`", " ", l)
        l = re.sub(r"\]\([^)]*\)", "]", l)
        l = re.sub(r"<[^>]+>", " ", l)
        l = re.sub(r"\"[^\"\n]*\"|“[^”\n]*”", " ", l)
        out.append(l)
    return out


def bloco_do_topo(texto):
    linhas = texto.split("\n")
    i = 1
    while i < len(linhas) and (linhas[i].strip() == "" or linhas[i].startswith("<!--")):
        i += 1
    return linhas[i:i + 5]


def titulos(texto):
    """Títulos ## fora de código, sem o emoji e sem o #."""
    return [re.sub(r"^[^\w]+", "", l[3:]).strip() for l, d in zip(texto.split("\n"), _dentro(texto)) if not d and l.startswith("## ")]


def mermaid(texto):
    m = re.search(r"```mermaid\n(.*?)```", texto, re.S)
    return m.group(1) if m else None


class EnFile(unittest.TestCase):
    def setUp(self):
        self.assertTrue(EN.is_file(), "README.en.md não existe na raiz")
        self.en = EN.read_text(encoding="utf-8")
        self.pt = PT.read_text(encoding="utf-8")


class Arquivo(unittest.TestCase):
    def test_arquivo_existe(self):
        self.assertTrue(EN.is_file(), "README.en.md não existe na raiz")

    def test_leiame_confere_sai_zero_e_sem_aviso_do_ingles(self):
        r = subprocess.run([sys.executable, "bin/leiame.py", "confere"], cwd=RAIZ, text=True, capture_output=True, timeout=60)
        out = r.stdout + r.stderr
        self.assertEqual(r.returncode, 0, out)
        self.assertIn("LEIAME=OK", out, out)
        self.assertNotIn("AVISO: README.en.md", out, out)


class Topo(EnFile):
    def test_bandeiras_no_alto_com_ingles_em_negrito_e_sem_link(self):
        self.assertEqual(bloco_do_topo(self.en), BANDEIRAS_EN)

    def test_bandeira_da_pagina_nao_e_link(self):
        self.assertFalse(re.search(r'<a href="[^"]*"><img src="docs/img/bandeira-en\.svg"', self.en))


class Imagens(EnFile):
    def test_readme_cita_o_fluxo_em_ingles_nos_dois_temas(self):
        for img in IMAGENS:
            with self.subTest(img):
                self.assertIn(f'"{img}"', self.en)
        self.assertFalse(re.search(r'(src|srcset)="[^"]*factory-fluxo-(claro|escuro)\.svg', self.en), "imagem em português citada")


class FluxoSvg(unittest.TestCase):
    """Os SVG do fluxo não dependem do README: existem."""
    def test_arquivos_do_fluxo_existem(self):
        for img in IMAGENS:
            with self.subTest(img):
                self.assertTrue((RAIZ / img).is_file(), img)

class Idioma(EnFile):
    def test_numero_da_versao_igual_ao_portugues(self):
        v = lambda t: re.search(r"(?m)^\*\*(?:Version|Versão) (\d+\.\d+\.\d+)", t).group(1)
        self.assertEqual(v(self.en), v(self.pt))

    def test_nenhum_trecho_do_portugues_ficou(self):
        pt_linhas = {l.rstrip() for l, d in zip(self.pt.split("\n"), _dentro(self.pt)) if not d and not l.lstrip().startswith("<") and len(re.findall(r"[^\W\d_]", re.sub(r"`[^`]*`", "", l))) >= 25}
        sobra = [l.rstrip() for l, d in zip(self.en.split("\n"), _dentro(self.en))
                 if not d and not l.lstrip().startswith("<") and len(re.findall(r"[^\W\d_]", re.sub(r"`[^`]*`", "", l))) >= 25 and l.rstrip() in pt_linhas
                 and not (l.startswith("|") and len(re.findall(r"[^\W\d_]", l)) < 45)]
        self.assertEqual(sobra, [], "linhas ainda em português")

    def test_titulo_nao_repete_o_portugues_nem_tem_palavra_dele(self):
        pt_t, en_t = titulos(self.pt), titulos(self.en)
        self.assertEqual(len(pt_t), len(en_t))
        for p, e in zip(pt_t, en_t):
            with self.subTest(e):
                self.assertFalse(e == p and len(e.split()) > 1, f"título igual ao português: {e}")
                palavras = {w.lower().strip(".,:;!?()") for w in e.split()}
                self.assertFalse(palavras & PT_EM_TITULO, f"título com palavra portuguesa: {e}")

    def test_papeis_em_maiusculas_no_texto(self):
        ruins = [m.group(0) for l in prosa(self.en) for m in re.finditer(r"(?i)\b(supervisor|worker)s?\b", l)
                 if m.group(0) != m.group(0).upper()]
        self.assertEqual(ruins, [], "SUPERVISOR e WORKER em maiúsculas")

    def test_mermaid_traduzido(self):
        pt_m, en_m = mermaid(self.pt), mermaid(self.en)
        self.assertIsNotNone(en_m, "o diagrama mermaid sumiu")
        self.assertNotEqual(en_m, pt_m, "o diagrama mermaid ficou em português")


if __name__ == "__main__":
    unittest.main()
