#!/usr/bin/env python3
"""Junta planejadas pequenas e parecidas em trabalho só, até 5 pontos. Só propõe.

python3 bin/junta.py <projeto> [--planejadas <arquivo.json>]

Não muda item, não grava nada e não escreve no orca. Sem --planejadas, lê as
planejadas de cada bot com `orca bot item list`. Pontos e projeto vêm da última
estimativa da tarefa em desempenho.jsonl; o risco vem de desempenho.risco.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

import desempenho

TETO = 5  # pontos do trabalho junto
PEQUENA = (1, 3)  # pontos que uma tarefa precisa ter para entrar
EXTENSOES = "tsx|ts|jsx|js|py|md|json|css|sql|yaml|yml"
# nome de página depois de "aba" ou "página" começa com maiúscula: "página da tarefa" não é a página "da"
PAGINA = re.compile(
    r"(?<![\w/.])/([\w-]+)|(?<!\w)(?:[Aa]ba|[Pp][áa]gina)\s+([A-ZÀ-Ý][\w-]*)"
)
ARQUIVO = re.compile(rf"(?<![\w./-])[\w./-]*\w\.(?:{EXTENSOES})(?!\w)")


@dataclass(frozen=True)
class Tarefa:
    numero: int
    pontos: int
    pagina: str | None
    arquivos: tuple[str, ...]


def _texto(item: dict) -> str:
    return f"{item.get('title') or ''}. {item.get('doneMeans') or ''}"


def _pagina(texto: str) -> str | None:
    """Primeira menção de /nome ou de aba X / página X, em minúsculas."""
    achado = PAGINA.search(texto)
    if achado is None:
        return None
    return "/" + (achado.group(1) or achado.group(2)).lower()


def _arquivos(texto: str) -> tuple[str, ...]:
    return tuple(dict.fromkeys(ARQUIVO.findall(texto)))


def _parecidas(a: Tarefa, b: Tarefa) -> bool:
    mesma_pagina = a.pagina is not None and a.pagina == b.pagina
    return mesma_pagina or bool(set(a.arquivos) & set(b.arquivos))


def _rotulo(grupo: list[Tarefa]) -> str:
    base = grupo[0]
    if base.pagina:
        return base.pagina
    # sem página, o grupo só se junta por arquivo: o primeiro em comum
    for arquivo in base.arquivos:
        if any(arquivo in outra.arquivos for outra in grupo[1:]):
            return arquivo
    return base.arquivos[0]


def agrupa(tarefas: list[Tarefa]) -> list[list[Tarefa]]:
    """Cada tarefa entra no primeiro grupo cujo primeiro membro é parecido com ela
    e cuja soma fica em até TETO; senão abre grupo novo. Só grupos de 2 ou mais."""
    grupos: list[list[Tarefa]] = []
    for tarefa in tarefas:
        for grupo in grupos:
            cabe = sum(t.pontos for t in grupo) + tarefa.pontos <= TETO
            if cabe and _parecidas(grupo[0], tarefa):
                grupo.append(tarefa)
                break
        else:
            grupos.append([tarefa])
    return [g for g in grupos if len(g) >= 2]


def _itens_de(dados: object) -> list[dict]:
    """Aceita {"result": {"items": [...]}}, {"items": [...]} ou a lista direta."""
    if isinstance(dados, dict) and isinstance(dados.get("result"), dict):
        dados = dados["result"]
    if isinstance(dados, dict) and "items" in dados:
        dados = dados["items"]
    if not isinstance(dados, list) or not all(isinstance(i, dict) for i in dados):
        raise ValueError("forma desconhecida (esperava lista de itens)")
    return dados


def _orca(*args: str) -> object:
    r = subprocess.run(
        ["orca", *args], capture_output=True, text=True, timeout=60
    )
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or f"orca saiu com {r.returncode}")
    return json.loads(r.stdout)


def _planejadas_do_orca() -> list[dict]:
    bots = _orca("bot", "list", "--json")["result"]["bots"]
    itens: list[dict] = []
    for bot in bots:
        itens += _itens_de(
            _orca("bot", "item", "list", "--bot", bot["name"],
                  "--status", "planned", "--json")
        )
    return itens


def _da_aba_agile() -> dict[int, tuple[object, object]]:
    """Pontos e factory de cada história da aba Agile, em que vale a última linha de cada campo."""
    arquivo = desempenho.pasta() / "agile" / "factory.jsonl"
    epicos: dict[object, dict] = {}
    historias: dict[int, dict] = {}
    if not arquivo.exists():
        return {}
    for linha in arquivo.read_text(encoding="utf-8", errors="replace").split("\n"):
        try:
            d = json.loads(linha) if linha.strip() else {}
        except ValueError:
            continue
        if not isinstance(d, dict):
            continue
        if d.get("tipo") == "epico":
            epicos.setdefault(d.get("chave"), {}).update(d)
        elif d.get("tipo") == "historia" and type(d.get("numero")) is int:
            historias.setdefault(d["numero"], {}).update(d)
    return {
        n: (h["pontos"], epicos.get(h.get("epico"), {}).get("factory"))
        for n, h in historias.items() if h.get("pontos")
    }


def _estimativas() -> dict[int, tuple[object, object]]:
    """{número: (pontos, projeto)}: a última estimativa da tarefa; sem ela, os pontos da aba Agile."""
    ultima = _da_aba_agile()
    for fato in desempenho.fatos():
        if fato.get("fato") == "estimativa":
            ultima[fato["tarefa"]] = (fato.get("pontos"), fato.get("projeto"))
    return ultima


def propoe(itens: list[dict], projeto: str) -> list[list[Tarefa]]:
    unicos: dict[int, dict] = {}
    for item in itens:
        if item.get("status") != "planned":
            continue
        numero = item.get("number")
        if type(numero) is not int:
            print("AVISO: item sem number, fora da conta", file=sys.stderr)
            continue
        unicos.setdefault(numero, item)  # a mesma tarefa listada duas vezes conta uma

    estimativas = _estimativas()
    sem_estimativa = 0
    tarefas: list[Tarefa] = []
    for numero in sorted(unicos):
        if numero not in estimativas:
            sem_estimativa += 1
            continue
        pontos, do_projeto = estimativas[numero]
        if do_projeto != projeto:
            continue
        if type(pontos) is not int or not PEQUENA[0] <= pontos <= PEQUENA[1]:
            continue
        texto = _texto(unicos[numero])
        if desempenho.risco(texto):
            continue
        pagina, arquivos = _pagina(texto), _arquivos(texto)
        if pagina is None and not arquivos:
            continue  # sem página e sem arquivo, não é parecida com ninguém
        tarefas.append(Tarefa(numero, pontos, pagina, arquivos))
    if sem_estimativa:
        print(f"AVISO: {sem_estimativa} planejadas sem estimativa", file=sys.stderr)
    return agrupa(tarefas)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("projeto")
    parser.add_argument("--planejadas", type=Path)
    args = parser.parse_args(argv)
    try:
        if args.planejadas:
            itens = _itens_de(
                json.loads(args.planejadas.read_text(encoding="utf-8"))
            )
        else:
            itens = _planejadas_do_orca()
    except (OSError, ValueError, KeyError, TypeError, RuntimeError,
            subprocess.SubprocessError) as erro:
        # o laço segue: a proposta falha, a fila não para
        print(f"FALHA: {erro}", file=sys.stderr)
        return 0

    for grupo in propoe(itens, args.projeto):
        numeros = " + ".join(str(t.numero) for t in grupo)
        total = sum(t.pontos for t in grupo)
        print(f"JUNTE {numeros} = {total} pontos: {_rotulo(grupo)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
