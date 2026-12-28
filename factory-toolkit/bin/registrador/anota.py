"""Lógica do registrador (npx e npm desta pasta): roda o comando de verdade e, só com rc 0 e
$FABRICA_JA_PASSOU, acrescenta {"argv": [...]} a esse arquivo. O aceite (folha.py) põe esta pasta na frente
do PATH só no taskspec accept; fora dele o registrador não entra no PATH e não anota nada.
"""
import json, os, subprocess, sys


def de_verdade(nome):
    """O primeiro `nome` do PATH que não está nesta pasta."""
    aqui = os.path.realpath(os.path.dirname(os.path.abspath(__file__)))
    for pasta in os.environ.get("PATH", "").split(os.pathsep):
        if pasta and os.path.realpath(pasta) != aqui:
            p = os.path.join(pasta, nome)
            if os.path.isfile(p) and os.access(p, os.X_OK):
                return p
    sys.exit(f"registrador: {nome} não está no PATH")


def rodar(nome, args):
    rc = subprocess.run([de_verdade(nome), *args]).returncode
    if rc < 0:  # morreu por sinal: devolve como o shell
        rc = 128 - rc
    registro = os.environ.get("FABRICA_JA_PASSOU")
    if rc == 0 and registro:
        try:
            with open(registro, "a") as f:
                f.write(json.dumps({"argv": [nome, *args]}) + "\n")
        except OSError as e:  # o registro é cache: falhar aqui não muda o rc do comando
            print(f"AVISO registrador: não anotou {nome} ({e})", file=sys.stderr)
    return rc
