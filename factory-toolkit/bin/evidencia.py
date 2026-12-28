#!/usr/bin/env python3
"""Prova do branch: cada arquivo de código que ele muda precisa de uma tarefa aceita que o cubra, com a mudança
anterior ao recibo dela. Regra do dono, 23/12/2026: "Código sem prova não entra".

  python3 bin/evidencia.py --base <base> [--ate <commit>]

Sai em JSON: faltam ({arquivo: motivo}) e tarefas (as aceitas do branch: id, titulo, testes, tentativas, minutos).
Só biblioteca padrão. Nenhum modelo é chamado e nada usa a rede.
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

import risco
from risco import _git as git

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / ".agents/skills/task-to-runtime-contract/scripts"))
from _gate_policy import load_gate_from_git  # noqa: E402

FORA = "fora de toda tarefa aceita"
DEPOIS = "mudou depois do aceite"
MEDIDOR = "factory/runs.jsonl"
NAO_PROVA_DIR = (".github/", ".cvg/", ".claude/")  # configuração do repositório, não código de produto
NAO_PROVA_ARQ = {"package.json", "package-lock.json"}
VERSAO = "APP_RELEASE_AT ="  # só a linha da versão mudou: não é código novo
EVAL = re.compile(r"^\s*eval_\d+\s*\(\)", re.M)


def _lit(arq):
    return f":(literal){arq}"  # nome com * ou [ não vira padrão de caminho


def _mostra(raiz, ref, arq):
    """Conteúdo de arq em ref, ou None se não existe ali."""
    r = subprocess.run(["git", "show", f"{ref}:{arq}"], cwd=raiz, capture_output=True)
    return r.stdout.decode("utf-8", "replace") if r.returncode == 0 else None


def _motor(arq):
    """Motor da Factory, como o risco.py conta: bin/, .agents/, evaluator/ e ferramentas/."""
    partes = PurePosixPath(arq).parts
    return len(partes) > 1 and risco._norm(partes[0]) in risco.PASTAS_MOTOR


def _medidor(raiz, ate):
    """Última linha de cada tarefa no medidor de ate."""
    linhas = {}
    for linha in (_mostra(raiz, ate, MEDIDOR) or "").splitlines():
        if linha.strip():
            dado = json.loads(linha)
            if dado.get("task_id"):
                linhas[dado["task_id"]] = dado
    return linhas


def _caminhos(dados):
    """touches_paths e creates_paths da spec: arquivo ou pasta, sem barra final."""
    out = []
    for chave in ("touches_paths", "creates_paths"):
        valor = dados.get(chave)
        if isinstance(valor, list):
            out += [c for c in (str(x).strip().rstrip("/") for x in valor) if c]
    return out


def _tarefas(raiz, saida, ate, pasta, medidor):
    """Tarefas aceitas do branch: spec T-*.md que ele criou ou mudou, com accepted: true e linha aceita no medidor.
    Devolve (dado público, caminhos que cobre, recibo); recibo é o último commit do branch que mexeu na spec."""
    from folha import frontmatter_de  # import tardio: o folha.py importa o risco.py
    out = git(raiz, "diff", "--no-renames", "--name-only", "-z", saida, ate, "--", pasta)
    tarefas = []
    for arq in sorted({a for a in out.split("\0") if a}):
        nome = PurePosixPath(arq).name
        if not (nome.startswith("T-") and nome.endswith(".md")):
            continue
        recibo = git(raiz, "log", "-1", "--no-merges", "--format=%H", f"{saida}..{ate}", "--", _lit(arq)).strip()
        texto = _mostra(raiz, ate, arq)
        dados = frontmatter_de(texto)[0] if texto is not None else None
        if not recibo or not dados or dados.get("accepted") is not True or not dados.get("id"):
            continue
        linha = medidor.get(dados["id"])
        if not linha or linha.get("accepted") is not True:
            continue
        executores = linha.get("executores")
        tarefa = {"id": dados["id"], "titulo": linha.get("titulo", dados["id"]), "testes": len(EVAL.findall(texto)),
                  "tentativas": len(executores) if isinstance(executores, list) else 0,
                  "minutos": round((linha.get("duration_s") or 0) / 60)}
        tarefas.append((tarefa, _caminhos(dados), recibo))
    return tarefas


def _linhas_mudadas(raiz, saida, ate, arq):
    """Linhas acrescentadas e tiradas de arq entre saida e ate (diff sem contexto)."""
    diff = git(raiz, "diff", "--no-renames", "--no-color", "--no-ext-diff", "--unified=0", saida, ate, "--", _lit(arq))
    linhas, no_trecho = [], False
    for linha in diff.split("\n"):
        if linha.startswith("@@"):
            no_trecho = True
        elif no_trecho and linha[:1] in ("+", "-"):
            linhas.append(linha[1:])
    return linhas


def _precisa_de_prova(raiz, saida, ate, arq):
    """Código de produto: o que o risco.py não tira, menos configuração e menos o arquivo em que só muda a versão."""
    if not risco.e_codigo(arq) or arq in NAO_PROVA_ARQ or arq.startswith(NAO_PROVA_DIR):
        return False
    linhas = _linhas_mudadas(raiz, saida, ate, arq)
    return not (linhas and all(VERSAO in linha for linha in linhas))


def _cobre(caminhos, arq):
    return any(arq == c or arq.startswith(c + "/") for c in caminhos)


def _anteriores(raiz, saida, recibo):
    """Commits que o recibo traz e a saída não tem: onde uma mudança precisa estar para ser provada."""
    return set(git(raiz, "rev-list", f"{saida}..{recibo}").split())


def de_codigo(raiz, saida, ate):
    """Arquivos que ate muda desde saida e precisam de prova (na Factory, só o motor)."""
    fabrica = _mostra(raiz, ate, "bin/folha.py") is not None  # própria Factory: só o motor
    mudados = sorted({a for a in git(raiz, "diff", "--no-renames", "--name-only", "-z", saida, ate).split("\0") if a})
    if fabrica:
        mudados = [a for a in mudados if _motor(a)]
    return [a for a in mudados if _precisa_de_prova(raiz, saida, ate, a)]


def conteudo(raiz, base, ate="HEAD"):
    """12 primeiras letras do sha256 do diff de código que ate muda desde a saída de base: o que o PR muda no produto.
    Sem as linhas de @@, de index e da versão, rebase limpo e número de versão novo não mudam o conteúdo."""
    saida = git(raiz, "merge-base", base, ate).strip()
    arquivos = de_codigo(raiz, saida, ate)
    diff = git(raiz, "diff", "--no-renames", "--no-ext-diff", "--binary", "--unified=0", saida, ate, "--",
               *map(_lit, arquivos)) if arquivos else ""
    linhas = [x for x in diff.split("\n") if not x.startswith(("@@", "index ")) and VERSAO not in x]
    return hashlib.sha256("\n".join(linhas).encode("utf-8")).hexdigest()[:12]


def do_branch(raiz, base, ate="HEAD"):
    """{faltam, tarefas} do branch ate contra base. O ponto de saída é o merge-base; a cerca que vale é a da saída."""
    saida = git(raiz, "merge-base", base, ate).strip()
    fabrica = _mostra(raiz, ate, "bin/folha.py") is not None  # própria Factory: só o motor, specs em tasks/
    tarefas = _tarefas(raiz, saida, ate, "tasks" if fabrica else "cvg/tasks", _medidor(raiz, ate))
    cerca = load_gate_from_git(Path(raiz), saida)
    faltam = {}
    for arq in de_codigo(raiz, saida, ate):
        cercado = cerca.forbids(arq) is not None  # do supervisor: qualquer tarefa aceita do branch cobre
        cobre = tarefas if cercado else [t for t in tarefas if _cobre(t[1], arq)]
        if not cobre:
            faltam[arq] = FORA
            continue
        ultimo = git(raiz, "log", "-1", "--no-merges", "--format=%H", f"{saida}..{ate}", "--", _lit(arq)).strip()
        if not ultimo or any(ultimo in _anteriores(raiz, saida, t[2]) for t in cobre):
            continue  # sem commit que não seja de merge: basta alguém cobrir
        faltam[arq] = DEPOIS
    return {"faltam": faltam, "tarefas": [t[0] for t in tarefas]}


def main(argv=None):
    p = argparse.ArgumentParser(description="Prova de um branch: arquivos sem tarefa aceita e as tarefas aceitas")
    p.add_argument("--base", required=True, help="commit ou branch de saída (ex.: origin/main)")
    p.add_argument("--ate", default="HEAD", help="commit do branch (padrão: HEAD)")
    a = p.parse_args(argv)
    print(json.dumps(do_branch(risco._raiz(), a.base, a.ate), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
