#!/usr/bin/env python3
"""Contrato do README em espanhol (README.es.md): os três README, leiame confere, bandeiras, imagens do idioma, tú e nada em português. Sem rede."""
import re, subprocess, sys, unittest
import xml.etree.ElementTree as ET
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PT = RAIZ / "README.md"
EN = RAIZ / "README.en.md"
ES = RAIZ / "README.es.md"
IMAGENS = ("docs/img/factory-fluxo-claro.es.svg", "docs/img/factory-fluxo-escuro.es.svg")

BANDEIRAS_ES = [
    "<p>",
    '  <a href="README.md"><img src="docs/img/bandeira-pt.svg" width="18" height="18" alt=""> Português</a> &nbsp;&nbsp;',
    '  <a href="README.en.md"><img src="docs/img/bandeira-en.svg" width="18" height="18" alt=""> English</a> &nbsp;&nbsp;',
    '  <img src="docs/img/bandeira-es.svg" width="18" height="18" alt=""> <b>Español</b>',
    "</p>",
]

# palavras que só existem em português; um título com elas ficou em português
PT_EM_TITULO = {"do", "da", "dos", "das", "uma", "numa", "num", "com", "quando", "sem", "você", "não", "ao", "pelo", "pela"}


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


class EsFile(unittest.TestCase):
    def setUp(self):
        self.assertTrue(ES.is_file(), "README.es.md não existe na raiz")
        self.es = ES.read_text(encoding="utf-8")
        self.pt = PT.read_text(encoding="utf-8")


class Revisao(EsFile):
    def test_os_tres_readme_existem(self):
        for n in ("README.md", "README.en.md", "README.es.md"):
            self.assertTrue((RAIZ / n).is_file(), n)

    def test_achados_da_revisao(self):
        self.assertNotIn("Escuela Aurora", self.es, "nome próprio traduzido: é Escola Aurora")
        self.assertNotIn("português simples", self.es, "é portugués sencillo")


class Arquivo(unittest.TestCase):
    def test_arquivo_existe(self):
        self.assertTrue(ES.is_file(), "README.es.md não existe na raiz")

    def test_leiame_confere_sai_zero(self):
        r = subprocess.run([sys.executable, "bin/leiame.py", "confere"], cwd=RAIZ, text=True, capture_output=True, timeout=60)
        out = r.stdout + r.stderr
        self.assertEqual(r.returncode, 0, out)
        self.assertIn("LEIAME=OK", out, out)
        self.assertNotIn("AVISO", out, out)


class Topo(EsFile):
    def test_bandeiras_no_alto_com_espanhol_em_negrito_e_sem_link(self):
        self.assertEqual(bloco_do_topo(self.es), BANDEIRAS_ES)

    def test_bandeira_da_pagina_nao_e_link(self):
        self.assertFalse(re.search(r'<a href="[^"]*"><img src="docs/img/bandeira-es\.svg"', self.es))


class Imagens(EsFile):
    def test_readme_cita_o_fluxo_em_espanhol_nos_dois_temas(self):
        for img in IMAGENS:
            with self.subTest(img):
                self.assertIn(f'"{img}"', self.es)
        self.assertFalse(re.search(r'(src|srcset)="[^"]*factory-fluxo-(claro|escuro)\.svg', self.es), "imagem em português citada")


class FluxoSvg(unittest.TestCase):
    """Os SVG do fluxo não dependem do README: existem."""
    def test_arquivos_do_fluxo_existem(self):
        for img in IMAGENS:
            with self.subTest(img):
                self.assertTrue((RAIZ / img).is_file(), img)

class Idioma(EsFile):
    def test_nunca_usted(self):
        self.assertFalse(re.search(r"(?i)\busted(es)?\b", self.es), "aparece 'usted'; é tú")

    def test_usa_tu(self):
        self.assertTrue(re.search(r"\btú\b", self.es), "nenhum 'tú' no texto")

    def test_nenhum_trecho_do_portugues_ficou(self):
        pt_linhas = {l.rstrip() for l, d in zip(self.pt.split("\n"), _dentro(self.pt)) if not d and not l.lstrip().startswith("<") and len(re.findall(r"[^\W\d_]", re.sub(r"`[^`]*`", "", l))) >= 25}
        sobra = [l.rstrip() for l, d in zip(self.es.split("\n"), _dentro(self.es))
                 if not d and not l.lstrip().startswith("<") and len(re.findall(r"[^\W\d_]", re.sub(r"`[^`]*`", "", l))) >= 25 and l.rstrip() in pt_linhas
                 and not (l.startswith("|") and len(re.findall(r"[^\W\d_]", l)) < 45)]
        self.assertEqual(sobra, [], "linhas ainda em português")

    def test_titulo_nao_repete_o_portugues_nem_tem_palavra_dele(self):
        pt_t, es_t = titulos(self.pt), titulos(self.es)
        self.assertEqual(len(pt_t), len(es_t))
        for p, e in zip(pt_t, es_t):
            with self.subTest(e):
                self.assertFalse(e == p and len(e.split()) > 1, f"título igual ao português: {e}")
                palavras = {w.lower().strip(".,:;!?()") for w in e.split()}
                self.assertFalse(palavras & PT_EM_TITULO, f"título com palavra portuguesa: {e}")

    def test_papeis_em_maiusculas_no_texto(self):
        ruins = [m.group(0) for l in prosa(self.es) for m in re.finditer(r"(?i)\b(supervisor[ae]?s?|workers?|juez(es)?|jueza)\b", l)
                 if m.group(0) != m.group(0).upper()]
        self.assertEqual(ruins, [], "SUPERVISORA, WORKER e JUEZA em maiúsculas")

    def test_mermaid_traduzido(self):
        pt_m, es_m = mermaid(self.pt), mermaid(self.es)
        self.assertIsNotNone(es_m, "o diagrama mermaid sumiu")
        self.assertNotEqual(es_m, pt_m, "o diagrama mermaid ficou em português")


if __name__ == "__main__":
    unittest.main()
