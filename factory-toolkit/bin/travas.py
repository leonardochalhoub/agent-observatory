#!/usr/bin/env python3
"""F66: as travas publicadas. Cada uma recebe a spec (ou o laço) e devolve a frase da recusa, ou '' se passa.

Quem usa: folha.py preflight e fundo. Trava que quebra levanta a exceção: quem chama avisa e segue. Só biblioteca padrão.
"""
import re
from pathlib import Path

import grupo  # a leitura do frontmatter (touches_paths e creates_paths) sem dependência

CONTRATO_SE_CONTRADIZ = "contrato-se-contradiz"  # o nome é a causa da trava; com a frase, dá o id (B-1)
FRASE_CONTRATO = ("Não assine contrato que proíbe um arquivo e também o põe em touches_paths: "
                  "corrija antes do preflight.")
FORMAS_DE_PROC = "formas-de-proc"  # código que lê o comando de outro processo pede as formas reais de /proc (1428065a)
FRASE_FORMAS = ("Código que lê /proc/<pid>/cmdline pede a seção `## Formas lidas de /proc` na spec, com a data (dd/mm) "
                "e ao menos uma forma entre crases copiada do que o processo mostra.")
LEITURA_DE_PROC = re.compile(r"/proc/[^\n\"']*/cmdline")


LACO_IGUAL = "laco-igual"
FRASE_LACO_IGUAL = ("Não repita o laço que acabou vermelho com o mesmo contrato, testes, modelo e esforço: "
                    "mude um deles antes.")
CAMPOS_DO_LACO = ("contrato", "testes", "modelo", "esforco")


def laco_igual(anteriores, atual) -> str:
    """A frase se o último laço das linhas do medidor (`anteriores`, da folha) acabou vermelho e `atual` é igual a ele."""
    ultimo = next((l for l in reversed(anteriores) if l.get("contrato")), None)
    # só o rc 1 é teste vermelho: sem rc, erro do motor (4) e morte por sinal (> 123) não são
    if not ultimo or ultimo.get("rc") != 1 or ultimo.get("sem_vaga") or ultimo.get("memoria"):
        return ""
    return FRASE_LACO_IGUAL if all(ultimo.get(c) == atual.get(c) for c in CAMPOS_DO_LACO) else ""


def _caminho(texto):
    return texto.strip().removeprefix("./").rstrip("/")


def contrato_se_contradiz(spec, pasta):
    """A frase da trava e os arquivos em conflito, se uma crase de Do-Not-Touch está em touches_paths ou creates_paths."""
    texto = Path(pasta, spec).read_text(encoding="utf-8")  # spec absoluta ignora a pasta
    secao = re.search(r"^## Do-Not-Touch[ \t]*\n(.*?)(?=^## |\Z)", texto, re.M | re.S)
    campos = grupo._frontmatter(texto)
    if not secao or campos is None:
        return ""
    escrita = {_caminho(c) for chave in ("touches_paths", "creates_paths")
               if isinstance(campos.get(chave), list) for c in campos[chave]}
    # ponytail: só o mesmo caminho; pasta proibida que cobre um arquivo o bind já recusa (path_matches)
    proibidos = {_caminho(t) for t in re.findall(r"`([^`\n]+)`", secao.group(1))}
    conflito = sorted((escrita & proibidos) - {""})
    return f"{FRASE_CONTRATO} Em conflito: {', '.join(conflito)}" if conflito else ""


def _le_proc(pasta, caminho):
    """Arquivo que dispara: existe, não é teste e lê /proc/<pid>/cmdline (a palavra sozinha não conta)."""
    nome = Path(caminho).name
    if nome.startswith("test_") or ".spec." in nome or ".test." in nome:
        return False
    arq = Path(pasta, caminho)
    return arq.is_file() and LEITURA_DE_PROC.search(arq.read_text(encoding="utf-8")) is not None


def formas_de_proc(spec, pasta):
    """A frase se a spec fala em comando, um arquivo tocado lê /proc/<pid>/cmdline e a seção não tem data e forma."""
    texto = Path(pasta, spec).read_text(encoding="utf-8")  # spec absoluta ignora a pasta
    if "comando" not in texto.lower():
        return ""
    campos = grupo._frontmatter(texto) or {}
    arquivos = sorted({_caminho(c) for chave in ("touches_paths", "creates_paths")
                       if isinstance(campos.get(chave), list) for c in campos[chave]})
    disparam = [c for c in arquivos if _le_proc(pasta, c)]
    if not disparam:
        return ""
    secao = re.search(r"^## Formas lidas de /proc[ \t]*\n(.*?)(?=^## |\Z)", texto, re.M | re.S)
    if secao and re.search(r"(?<!\d)\d{2}/\d{2}(?!\d)", secao.group(1)) and re.search(r"^- .*`[^`\n]+`", secao.group(1), re.M):
        return ""
    return f"{FRASE_FORMAS} Em uso: {', '.join(disparam)}"


TRAVAS_DO_CONTRATO = {CONTRATO_SE_CONTRADIZ: (contrato_se_contradiz, FRASE_CONTRATO),
                      FORMAS_DE_PROC: (formas_de_proc, FRASE_FORMAS)}  # nome da trava -> (função, frase do id)
