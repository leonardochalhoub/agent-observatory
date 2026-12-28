#!/usr/bin/env python3
"""README em mais de um idioma (dono, 25/12/2026; spec D, D3, R-2 a R-4, B-6 a B-10).

leiame.py confere                    conta e confere README.md e os idiomas que existirem
leiame.py marca <en|es> [<título>]   regrava só as marcas <!-- pt:... --> depois de traduzir

Recusa: uma linha por erro, <arquivo>:<linha>: seção «<título em português>»: <motivo>, e LEIAME=RECUSADO (saída 1).
Só biblioteca padrão e bin/escrita.py, que fica na mesma pasta.
"""

import hashlib
import re
import sys
from dataclasses import dataclass
from pathlib import Path

import escrita

RAIZ = Path(__file__).resolve().parent.parent
PT = "README.md"
IDIOMAS = {"en": "README.en.md", "es": "README.es.md"}
MARCA = "<!-- pt:"
CRASE = re.compile(r"`([^`\n]+)`")
LINK = re.compile(r"\]\(([^)\s]+)\)|(?:src|href)=\"([^\"]+)\"")
CABECALHO = re.compile(r"^(#{1,6}) (.+)$")
NUMEROS = (re.compile(r"\d+ (?:agentes|agents)\b"), re.compile(r"\d+ (?:lições|lecciones|lessons)\b"))


def ruido(linha):
    """Versão e números do alto: ficam fora das conferências e da impressão digital (B-10)."""
    return linha.startswith(("**Versão", "**Versión", "**Version")) or all(p.search(linha) for p in NUMEROS)


def ancora(titulo):
    """Âncora como o GitHub faz: minúsculas, sem o que não é letra, número, espaço, - ou _; espaço vira -."""
    return "".join(c for c in titulo.lower() if c.isalnum() or c in " -_").replace(" ", "-")


def plural(n, um, varios):
    return f"{n} {um if n == 1 else varios}"


def blocos_de(linhas):
    """[(abertura, fechamento, info)] dos blocos ```; o que não fecha vai até o fim do arquivo."""
    achados, aberto = [], None
    for k, linha in enumerate(linhas):
        if linha.startswith("```"):
            if aberto is None:
                aberto = (k, linha[3:].strip())
            else:
                achados.append((aberto[0], k, aberto[1]))
                aberto = None
    if aberto is not None:
        achados.append((aberto[0], len(linhas), aberto[1]))
    return achados


@dataclass
class Secao:
    ini: int  # primeira linha (0-based): o início do arquivo ou um "## "
    fim: int  # primeira linha da seção seguinte
    titulo: str  # título em português, sem o #
    t: int  # linha do título (0-based); -1 quando o início não tem H1


@dataclass
class Contas:
    titulos: int
    blocos: int
    tabela: int
    bash: list
    crases: set


class Doc:
    """Um README lido: linhas, blocos, seções e o que a conferência compara."""

    def __init__(self, nome, texto):
        self.nome = nome
        self.linhas = texto.split("\n")
        self.blocos = blocos_de(self.linhas)
        dentro = set()
        for ini, fim, _ in self.blocos:
            dentro.update(range(ini, fim + 1))
        self.fora = [k for k in range(len(self.linhas)) if k not in dentro]
        cortes = [k for k in self.fora if self.linhas[k].startswith("## ")]
        bordas = [0, *cortes, len(self.linhas)]
        self.secoes = [self._secao(a, b, primeira=(i == 0))
                       for i, (a, b) in enumerate(zip(bordas, bordas[1:]))]

    def _secao(self, ini, fim, primeira):
        if primeira:  # o início: vai até o primeiro "## " e tem o H1, se houver
            m = CABECALHO.match(self.linhas[0])
            if m and m.group(1) == "#":
                return Secao(ini, fim, m.group(2), 0)
            return Secao(ini, fim, "(início)", -1)
        return Secao(ini, fim, self.linhas[ini][3:].strip(), ini)

    def indice_de(self, k):
        return next(i for i, s in enumerate(self.secoes) if s.ini <= k < s.fim)

    def secao_de(self, k):
        return self.secoes[self.indice_de(k)]

    def contas(self, sec):
        ks = [k for k in self.fora if sec.ini <= k < sec.fim]
        bash = [
            [l.rstrip() for l in self.linhas[ini + 1:fim] if not l.lstrip().startswith("#")]
            for ini, fim, info in self.blocos
            if info.startswith("bash") and sec.ini <= ini < sec.fim
        ]
        return Contas(
            titulos=sum(bool(re.match(r"^#{2,} ", self.linhas[k])) for k in ks),
            blocos=sum(sec.ini <= ini < sec.fim for ini, _, _ in self.blocos),
            tabela=sum(self.linhas[k].startswith("|") for k in ks),
            bash=bash,
            crases={c for k in ks if not ruido(self.linhas[k]) for c in CRASE.findall(self.linhas[k])},
        )

    def totais(self):
        cs = [self.contas(s) for s in self.secoes]
        return sum(c.titulos for c in cs), sum(c.blocos for c in cs), sum(c.tabela for c in cs)

    def impressao(self, sec):
        """12 primeiros caracteres do sha256 do texto da seção, sem a linha de versão nem a de números."""
        texto = "\n".join(l.rstrip() for l in self.linhas[sec.ini:sec.fim] if not ruido(l))
        return hashlib.sha256(texto.encode("utf-8")).hexdigest()[:12]

    def ancoras(self):
        out = set()
        for k in self.fora:
            m = CABECALHO.match(self.linhas[k])
            if m:
                out.add(ancora(m.group(2)))
        return out


def erros_de_escrita(doc):
    """A escrita em português (bin/escrita.py): só no README.md."""
    return [(doc.nome, n, doc.secao_de(n - 1).titulo, motivo)
            for n, motivo in escrita.defeitos("\n".join(doc.linhas))]


def erros_de_arquivo(doc, pt):
    """Âncora interna precisa de título no mesmo arquivo; arquivo citado precisa existir (idioma que falta é AVISO)."""
    ancoras = doc.ancoras()
    secoes = pt.secoes if len(pt.secoes) == len(doc.secoes) else doc.secoes  # a recusa diz o título em português
    erros = []
    for k in doc.fora:
        for m in LINK.finditer(doc.linhas[k]):
            alvo = m.group(1) or m.group(2)
            if "://" in alvo or alvo.startswith("mailto:"):
                continue
            caminho, _, ancora_alvo = alvo.partition("#")
            if caminho and caminho not in IDIOMAS.values() and not (RAIZ / caminho).exists():
                motivo = f"arquivo citado não existe: {caminho}"
            elif not caminho and ancora_alvo not in ancoras:
                motivo = f"link para âncora sem título: #{ancora_alvo}"
            else:
                continue
            erros.append((doc.nome, k + 1, secoes[doc.indice_de(k)].titulo, motivo))
    return erros


def erros_de_par(pt, doc, idioma):
    """A tradução contra o português, seção a seção: mesmos títulos, blocos, tabelas, bash e trechos; marca em dia."""
    if len(pt.secoes) != len(doc.secoes):
        return [(doc.nome, 1, doc.secoes[0].titulo,
                 f"{len(doc.secoes)} seções aqui, e o {PT} tem {len(pt.secoes)}")]
    erros = []
    for p, d in zip(pt.secoes, doc.secoes):
        P, D = pt.contas(p), doc.contas(d)
        motivos = []
        if D.titulos != P.titulos:
            motivos.append(f"{plural(D.titulos, 'título', 'títulos')} aqui; o {PT} tem {P.titulos}")
        if D.blocos != P.blocos:
            motivos.append(f"{plural(D.blocos, 'bloco de código', 'blocos de código')} aqui; o {PT} tem {P.blocos}")
        if D.tabela != P.tabela:
            motivos.append(f"{plural(D.tabela, 'linha de tabela', 'linhas de tabela')} aqui; o {PT} tem {P.tabela}")
        if D.bash != P.bash:
            motivos.append(f"bloco bash diferente do {PT}, sem os comentários")
        motivos += [f"trecho `{c}` está no {PT} e falta aqui" for c in sorted(P.crases - D.crases)]
        motivos += [f"trecho `{c}` está aqui e falta no {PT}" for c in sorted(D.crases - P.crases)]
        pos = d.t + 1
        atual = doc.linhas[pos] if pos < len(doc.linhas) else ""
        if atual.rstrip() != f"{MARCA}{pt.impressao(p)} -->":
            motivos.append(f"marca não bate: o {PT} mudou depois da tradução; rode leiame.py marca {idioma} «{p.titulo}»")
        erros += [(doc.nome, max(d.t, 0) + 1, p.titulo, motivo) for motivo in motivos]
    return erros


def le(nome):
    return (RAIZ / nome).read_text(encoding="utf-8")


def confere():
    pt = Doc(PT, le(PT))
    docs = [pt]
    erros = erros_de_escrita(pt) + erros_de_arquivo(pt, pt)
    avisos = []
    for idioma, nome in IDIOMAS.items():
        if not (RAIZ / nome).is_file():
            avisos.append(f"AVISO: {nome} ainda não existe; essa tradução fica por fazer")
            continue
        doc = Doc(nome, le(nome))
        docs.append(doc)
        erros += erros_de_arquivo(doc, pt) + erros_de_par(pt, doc, idioma)
    for doc in docs:
        titulos, blocos, tabela = doc.totais()
        print(f"{doc.nome}: {plural(titulos, 'título', 'títulos')}, "
              f"{plural(blocos, 'bloco de código', 'blocos de código')}, "
              f"{plural(tabela, 'linha de tabela', 'linhas de tabela')}")
    for aviso in avisos:
        print(aviso)
    print(f"idiomas: {len(docs)} de {1 + len(IDIOMAS)}")
    for arquivo, linha, titulo, motivo in erros:
        print(f"{arquivo}:{linha}: seção «{titulo}»: {motivo}")
    print("LEIAME=RECUSADO" if erros else "LEIAME=OK")
    return 1 if erros else 0


def com_marca(linhas, pos, texto):
    """Põe a marca na posição pos; se ali já há uma marca, troca em vez de somar outra."""
    if pos < len(linhas) and linhas[pos].startswith(MARCA):
        return linhas[:pos] + [texto] + linhas[pos + 1:]
    return linhas[:pos] + [texto] + linhas[pos:]


def marca(idioma, titulo):
    nome = IDIOMAS[idioma]
    if not (RAIZ / nome).is_file():
        print(f"MARCA: {nome} não existe; traduza antes de marcar")
        return 1
    pt, doc = Doc(PT, le(PT)), Doc(nome, le(nome))
    alvo = list(range(len(pt.secoes)))
    if titulo is not None:
        alvo = [i for i, s in enumerate(pt.secoes) if titulo.casefold() in s.titulo.casefold()]
        if len(alvo) != 1:
            print(f"MARCA: o título «{titulo}» acha {len(alvo)} seções no {PT}; nada gravado")
            return 1
    if len(pt.secoes) != len(doc.secoes):
        print(f"MARCA: {nome} tem {len(doc.secoes)} seções, e o {PT} tem {len(pt.secoes)}; nada gravado")
        return 1
    linhas = doc.linhas
    for i in reversed(alvo):  # de baixo para cima: as posições de cima não mudam
        linhas = com_marca(linhas, doc.secoes[i].t + 1, f"{MARCA}{pt.impressao(pt.secoes[i])} -->")
    (RAIZ / nome).write_text("\n".join(linhas), encoding="utf-8")
    print("MARCA=OK")
    return 0


def main(argv):
    if argv == ["confere"]:
        return confere()
    if len(argv) in (2, 3) and argv[0] == "marca" and argv[1] in IDIOMAS:
        return marca(argv[1], argv[2] if len(argv) == 3 else None)
    print("uso: leiame.py confere | marca <en|es> [<título>]", file=sys.stderr)
    return 2


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except OSError as e:
        print(f"LEIAME: {e.filename}: {e.strerror}")
        sys.exit(1)
