#!/usr/bin/env python3
"""Preflight de ciclo novo: acusa antes do gate os dois erros que travam o `cvg tasks gate`.

1. status fora do conjunto do Task-Spec (ex.: `superseded`); o ciclo que parou fica `parked`.
2. creates_paths que já existe no branch (o ciclo anterior criou): vai para touches_paths.
3. curinga (*, ? ou [) em creates_paths ou touches_paths: o aceite compara caminho literal e acusa
   BLAST_RADIUS no que a folha criou (loja-aurora docs-readme-automate-c2). Segmento dinâmico do Next.js
   inteiro ([id], [...slug], [[...slug]], [id].tsx) é caminho literal e passa (lição dos colchetes).

Com --bind, logo antes do `cvg bind`: o spec tem de estar commitado no HEAD e cvg/tasks e cvg/execution
limpos; senão a base do bind não leva o spec e o aceite cai no `taskspec handoff` (loja-aurora carteira-google-c2).
Também recusa arquivo não rastreado dentro de touches/creates no raiz e no worktree principal (nao_rastreados).

Uso: python bin/ciclo_preflight.py [--bind] <spec> [raiz do projeto]. Sai 1 e lista os erros; 0 se limpo.
Com --bind, spec relativo é relativo à raiz.
Frontmatter lido com yaml.safe_load: aspas, comentários e listas em linha ou em bloco.
"""
import os
import re
import subprocess
import sys
from pathlib import Path

import yaml

STATUS = {"ready", "in-progress", "blocked", "done", "parked"}
NEXT = re.compile(r"\[\[?(\.\.\.)?[A-Za-z_][\w-]*\]\]?(\.\w+)?")


def curinga(caminho):
    return any(ch in seg for seg in caminho.split("/") if not NEXT.fullmatch(seg) for ch in "*?[")


def frontmatter(texto):
    linhas = texto.splitlines()
    fim = next((i for i, l in enumerate(linhas[1:], 1) if l.rstrip() == "---"), None)
    if not linhas or linhas[0].rstrip() != "---" or fim is None:
        return {}
    dados = yaml.safe_load("\n".join(linhas[1:fim]))
    return dados if isinstance(dados, dict) else {}


def caminhos(valor):
    if isinstance(valor, str):
        return [valor]
    return [str(v) for v in valor] if isinstance(valor, list) else []


def erros(spec, raiz):
    fm = frontmatter(Path(spec).read_text(encoding="utf-8"))
    saida = []
    alvos = [(Path(spec), fm)]
    alvo = fm.get("supersedes")
    if isinstance(alvo, str) and alvo not in ("", "(none)"):
        for p in Path(spec).resolve().parent.rglob(f"{alvo}.md"):
            alvos.append((p, frontmatter(p.read_text(encoding="utf-8"))))
    for p, f in alvos:
        status = f.get("status")
        if not isinstance(status, str) or status not in STATUS:
            saida.append(f"STATUS_INVALIDO: {p.name} tem status {f.get('status')!r}; o ciclo que parou fica parked")
    for campo in ("creates_paths", "touches_paths"):
        for c in caminhos(fm.get(campo)):
            if curinga(c):
                saida.append(f"CURINGA_EM_PATHS: {campo} tem {c!r}; liste os caminhos exatos, um por linha")
    for c in caminhos(fm.get("creates_paths")):
        if os.path.lexists(Path(raiz, c)):  # symlink pendurado também existe no branch
            saida.append(f"CREATES_JA_EXISTE: {c} já existe no branch; mova para touches_paths")
    return saida


ORDEM = "commite o spec, deixe `git status` limpo, rode o bind e só então commite cvg/execution"


def nao_rastreados(spec, raiz):
    """Arquivos não rastreados (sem ignorados) dentro de touches/creates no raiz e no worktree principal."""
    def git(cwd, *args):
        return subprocess.run(["git", "-C", str(cwd), *args], text=True, capture_output=True)
    base = os.path.abspath(raiz)
    fm = frontmatter(Path(base, spec).read_text(encoding="utf-8")) if Path(base, spec).is_file() else {}
    paths = [c for campo in ("touches_paths", "creates_paths") for c in caminhos(fm.get(campo))]
    if not paths:
        return []
    prefixo = git(base, "rev-parse", "--show-prefix").stdout.strip()  # subpasta do repo, "" na raiz do repo
    principal = next((l[len("worktree "):] for l in git(base, "worktree", "list", "--porcelain").stdout.splitlines()
                      if l.startswith("worktree ")), base)
    alvos, vistos, saida = [], set(), []
    for alvo in (base, os.path.join(principal, prefixo)):
        real = os.path.realpath(alvo)
        if real not in vistos and os.path.isdir(real):  # subpasta inexistente no principal não tem achado
            vistos.add(real)
            alvos.append(real)
    for alvo in alvos:
        for c in paths:
            r = git(alvo, "ls-files", "--others", "--exclude-standard", "-z", "--", f":(literal){c}")
            if r.returncode:
                saida.append(f"GIT_FALHOU: {r.stderr.strip()}")
                continue
            for arq in filter(None, r.stdout.split("\0")):
                saida.append(f"NAO_RASTREADO: {os.path.join(alvo, arq)} não rastreado dentro de touches/creates; "
                             "mova para fora desses caminhos ou commite antes do bind")
    return saida


def erros_do_bind(spec, raiz):
    def git(*args):
        return subprocess.run(["git", "-C", str(raiz), *args], text=True, capture_output=True)
    # Uma convenção só: spec relativo é relativo à raiz. Caminho léxico, sem seguir symlink nem exigir que
    # exista: quem decide é o git, sobre o caminho dado.
    base = os.path.abspath(raiz)
    rel = os.path.relpath(os.path.join(base, spec), base)
    if rel == ".." or rel.startswith(".." + os.sep) or os.path.isabs(rel):
        return [f"SPEC_FORA_DA_RAIZ: {spec} não fica dentro de {base}; passe o spec relativo à raiz"]
    rel = Path(rel).as_posix()
    saida = []
    # ./ = relativo à raiz, mesmo em subpasta do repo. Sai 1 só quando o caminho falta no HEAD (ou não há
    # HEAD); outro código é falha do git (sem repo, dono suspeito) e não vira "commite o spec".
    head = git("rev-parse", "--verify", "-q", f"HEAD:./{rel}")
    if head.returncode == 1:
        saida.append(f"SPEC_FORA_DO_HEAD: {rel} não está commitado no HEAD; {ORDEM}")
    elif head.returncode:
        return [f"GIT_FALHOU: {head.stderr.strip()}"]
    sujo = git("status", "--porcelain", "--untracked-files=all", "--", f":(literal){rel}", "cvg/tasks", "cvg/execution")
    if sujo.returncode:
        saida.append(f"GIT_FALHOU: {sujo.stderr.strip()}")
    elif sujo.stdout.strip():
        saida.append(f"ARVORE_SUJA: mudança sem commit em cvg/tasks, cvg/execution ou no spec; {ORDEM}\n"
                     + sujo.stdout.rstrip())
    return saida + nao_rastreados(spec, raiz)


if __name__ == "__main__":
    args = sys.argv[1:]
    bind = args[:1] == ["--bind"]
    args = args[1:] if bind else args
    if len(args) not in (1, 2):
        sys.exit("uso: ciclo_preflight.py [--bind] <spec> [raiz]")
    achados = (erros_do_bind if bind else erros)(args[0], args[1] if len(args) == 2 else ".")
    print("\n".join(achados) or "ok")
    sys.exit(1 if achados else 0)
