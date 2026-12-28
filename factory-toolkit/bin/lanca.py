#!/usr/bin/env python3
"""Releases da Factory: uma por versão que a main já teve (VERSION), no commit em que ela entrou, com a entrada do
histórico como notas. A de maior número sai como Latest; as outras, com --latest=false. Release que já existe não é
tocada.

Uso: python3 bin/lanca.py --faltam [--so-mostra]
  --faltam     cria as releases que faltam
  --so-mostra  só imprime o que faltaria; não cria nada

A entrega (bin/entrega.py) usa estas mesmas funções depois de cada merge.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile

BASE = "main"
SEMVER = re.compile(r"\d+\.\d+\.\d+")


class Falha(Exception):
    """Motivo de parada: vira mensagem e código de saída; nada é desfeito."""


def roda(cmd):
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")


def git(*args):
    return roda(["git", *args])


def motivo(r):
    return " | ".join((r.stdout + r.stderr).strip().splitlines()[-4:])


def atualiza():
    r = git("fetch", "-q", "origin")
    if r.returncode:
        raise Falha(f"`git fetch` falhou: {motivo(r)}")


def versoes_da_main(base=BASE):
    """[(versão, sha)] na ordem em que a base ganhou cada número: o primeiro commit do first-parent em que VERSION tem
    esse número. Commit sem VERSION, ou com texto que não é x.y.z, não entra."""
    r = git("log", "--first-parent", "--reverse", "--format=%H", f"origin/{base}", "--", "VERSION")
    if r.returncode:
        raise Falha(f"`git log` falhou: {motivo(r)}")
    achados, vistos = [], set()
    for sha in r.stdout.split():
        s = git("show", f"{sha}:VERSION")
        v = s.stdout.strip() if s.returncode == 0 else ""
        if SEMVER.fullmatch(v) and v not in vistos:
            vistos.add(v)
            achados.append((v, sha))
    return achados


def releases_existentes():
    r = roda(["gh", "release", "list", "--limit", "1000", "--json", "tagName"])
    if r.returncode:
        raise Falha(f"`gh release list` falhou: {motivo(r)}")
    try:
        return {x["tagName"] for x in json.loads(r.stdout)}
    except (ValueError, KeyError, TypeError) as e:
        raise Falha(f"`gh release list` devolveu o que não sei ler: {e}")


def notas(sha, v):
    """A entrada `## v · dd/mm/aaaa` do histórico no commit `sha`, inteira; vazio se o commit não tem."""
    r = git("show", f"{sha}:CHANGELOG.md")
    if r.returncode:
        return ""
    m = re.search(rf"(?ms)^## {re.escape(v)} · .*?(?=^## |\Z)", r.stdout)
    return m.group(0).rstrip() + "\n" if m else ""


def cria(v, sha, ultima):
    """Cria a release v<versão> no commit `sha`. `ultima` (a de maior número) sai como Latest; as outras, com
    --latest=false. Quem chama confere antes que ela não existe."""
    fd, arq = tempfile.mkstemp(prefix="notas-release-", suffix=".md")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(notas(sha, v))
        cmd = ["gh", "release", "create", f"v{v}", "--target", sha, "--title", v, "--notes-file", arq]
        if not ultima:
            cmd.append("--latest=false")
        r = roda(cmd)
    finally:
        os.unlink(arq)
    if r.returncode:
        raise Falha(f"`gh release create v{v}` falhou: {motivo(r)}")


def main(argv):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--faltam", action="store_true", required=True, help="cria as releases que faltam")
    p.add_argument("--so-mostra", action="store_true", help="só imprime o que faltaria; não cria nada")
    a = p.parse_args(argv)
    try:
        atualiza()
        versoes = versoes_da_main()
        if not versoes:
            raise Falha(f"origin/{BASE} não tem VERSION com x.y.z")
        ultima = max(versoes, key=lambda x: tuple(map(int, x[0].split("."))))[0]
        existentes = releases_existentes()
        faltam = [(v, sha) for v, sha in versoes if f"v{v}" not in existentes]
        if not faltam:
            print("nenhuma release faltando")
        for v, sha in faltam:
            if a.so_mostra:
                print(f"falta v{v} (commit {sha[:7]})")
            else:
                cria(v, sha, ultima=(v == ultima))
                print(f"criada v{v} (commit {sha[:7]})", flush=True)
    except Falha as e:
        print(f"LANCA=FALHOU {e}", flush=True)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
