"""Conferência da escrita (dono, 23/12: papel em MAIÚSCULAS e no gênero do nome; modelo em negrito).

escrita.py <arquivo.md>...   uma linha por erro (<arquivo>:<linha>: <motivo>); fecha com ESCRITA=OK ou ESCRITA=RECUSADA.
defeitos(texto) é a biblioteca: [(linha, motivo)], com a linha a partir de 1. Usada por spec.py e leiame.py.
"""

import json
import re
import sys
import unicodedata
from pathlib import Path

NOMES = json.loads((Path(__file__).parent / "nomes.json").read_text(encoding="utf-8"))
PAPEL_TEXTO = r"supervisor[ae]?s?|workers?|sub-workers?|juiz(?:es)?|ju[ií]zas?"
PAPEL = re.compile(rf"\b({PAPEL_TEXTO})\b")
ROTULO_FICHA = re.compile(rf"^Papel: ({PAPEL_TEXTO})\b")  # "Papel: worker Tito": rótulo da ficha, não é prosa
ROTULO_PAPEIS = re.compile(rf"^- ({PAPEL_TEXTO}):")  # "- worker: Tito" dentro de "## Papéis": idem
MODELO = re.compile(r"(?<!\*\*)\b(?:Haiku|Sonnet|Opus|Fable) \d(?:\.\d)?\b(?!\*\*)")
COM_NOME = re.compile(r"\b(SUPERVISORA?|JU[IÍ]ZA?)\s+([A-ZÁÉÍÓÚÂÊÔ][a-záéíóúâêôãõç]+)\b")
ARTIGO = re.compile(r"\b([oa])\s+WORKER\s+([A-ZÁÉÍÓÚÂÊÔ][a-záéíóúâêôãõç]+)\b", re.I)


def limpa(texto):
    """Troca por espaços o que não é escrita nossa: bloco e trecho de código, citação entre aspas, link, HTML e o anexo dos agentes."""
    apaga = lambda m: re.sub(r"[^\n]", " ", m.group(0))
    texto = re.sub(r"(?ms)^## Anexo técnico.*", apaga, texto)
    for p in (r"(?ms)^```.*?^```", r"`[^`\n]*`", r"(?s)<!--.*?-->", r"<[^>\n]+>", r"“[^”\n]*”", r"\"[^\"\n]*\"", r"\]\([^)\n]*\)", r"(?ms)\A---\n.*?^---\n"):
        texto = re.sub(p, apaga, texto)
    return texto


def genero(nome):
    k = "".join(c for c in unicodedata.normalize("NFD", nome) if not unicodedata.combining(c)).lower()
    return NOMES.get(k)


def defeitos(texto):
    """[(linha, motivo)]: papel em minúsculas, gênero errado para o nome e modelo sem negrito."""
    sai = []
    em_papeis = False
    for n, linha in enumerate(limpa(texto).split("\n"), 1):
        if linha.startswith("## "):
            em_papeis = linha.startswith("## Papéis")
        rotulo = ROTULO_FICHA.match(linha) or (ROTULO_PAPEIS.match(linha) if em_papeis else None)
        if rotulo:  # o papel do rótulo não entra na conferência de prosa
            a, b = rotulo.span(1)
            linha = linha[:a] + " " * (b - a) + linha[b:]
        for m in PAPEL.finditer(linha):
            sai.append((n, f"papel em minúsculas: {m.group(0)}"))
        for m in MODELO.finditer(linha):
            sai.append((n, f"modelo sem negrito: {m.group(0)}"))
        for m in COM_NOME.finditer(linha):
            g = genero(m.group(2))
            f = m.group(1) in ("SUPERVISORA", "JUÍZA", "JUIZA")
            if g and (g == "f") != f:
                sai.append((n, f"gênero: {m.group(0)}"))
        for m in ARTIGO.finditer(linha):
            g = genero(m.group(2))
            if g and (g == "f") != (m.group(1).lower() == "a"):
                sai.append((n, f"gênero: {m.group(0)}"))
    return sai


def main(argv):
    if not argv:
        print("uso: escrita.py <arquivo.md>...", file=sys.stderr)
        return 2
    ruim = False
    for a in argv:
        for n, motivo in defeitos(Path(a).read_text(encoding="utf-8")):
            print(f"{Path(a).name}:{n}: {motivo}")
            ruim = True
    print("ESCRITA=RECUSADA" if ruim else "ESCRITA=OK")
    return 1 if ruim else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
