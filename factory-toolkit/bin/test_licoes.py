#!/usr/bin/env python3
"""Lições sob demanda: o índice e os arquivos batem; `--prova <ref>` mostra que a divisão não mudou 1 byte."""
import re, subprocess, sys, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PASTA = RAIZ / "skills/fabrica-licoes"
MARCA = "## Índice (uma linha por bloco de lições)\n"


class Indice(unittest.TestCase):
    def test_cada_arquivo_tem_uma_linha_e_cada_link_existe(self):
        links = re.findall(r"\]\((licoes/[^)]+)\)", (PASTA / "SKILL.md").read_text())
        arquivos = sorted(f"licoes/{f.name}" for f in (PASTA / "licoes").glob("*.md"))
        self.assertEqual(sorted(links), arquivos)
        self.assertEqual(len({a.split("/")[1][:3] for a in arquivos}), len(arquivos), "número repetido")

    def test_indice_curto(self):
        self.assertLess(len((PASTA / "SKILL.md").read_bytes()), 25_000)


def prova(ref):
    antigo = subprocess.check_output(["git", "-C", str(RAIZ), "show", f"{ref}:skills/fabrica-licoes/SKILL.md"])
    novo = (PASTA / "SKILL.md").read_bytes().split(MARCA.encode())[0]
    novo += b"".join(f.read_bytes() for f in sorted((PASTA / "licoes").glob("*.md")))
    print(f"original {len(antigo)} bytes, reconstruído {len(novo)} bytes, iguais={antigo == novo}")
    return 0 if antigo == novo else 1


if __name__ == "__main__":
    if sys.argv[1:2] == ["--prova"]:
        sys.exit(prova(sys.argv[2]))
    unittest.main()
