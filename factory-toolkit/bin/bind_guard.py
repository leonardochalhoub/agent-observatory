#!/usr/bin/env python3
"""Parada do bind: "ALL evals already pass" quer dizer que o eval não testa a mudança.

Uso: cvg bind --task <spec> 2>&1 | tee bind.txt; python bin/bind_guard.py bind.txt   (ou na entrada padrão)
Sai 1 com a causa; 0 e "ok" se o bind deixou ao menos um eval falhando.
"""
import re
import sys

PARADA = re.compile(r"all\s+evals\s+already\s+pass", re.I)


def main(argv):
    texto = open(argv[0], encoding="utf-8", errors="replace").read() if argv else sys.stdin.read()
    if PARADA.search(texto):
        print("PARADA: todos os evals já passam na base, então o eval não testa a mudança. "
              "Reescreva o eval para falhar (rc != 0) antes do código e refaça o bind.")
        return 1
    print("ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
