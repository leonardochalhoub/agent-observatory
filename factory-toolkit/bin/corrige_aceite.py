#!/usr/bin/env python3
"""Folha aceita gravada como não aceita: corrige (ou desfaz) no medidor por linha nova.

corrige_aceite.py <lista.json> [--grava --copia <pasta>] [--desfaz]

Sem --grava é ensaio: só mostra. Nenhuma linha é alterada ou apagada. A lista é um array JSON;
cada entrada tem task, task_id, started_at, log, commit, data_prova, motivo e medidores.
"""

import argparse
import json
import math
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

import desempenho

TEXTOS = ("task", "task_id", "started_at", "log", "commit", "data_prova", "motivo")
SOMADOS = ("duration_s", "ciclo_s", "espera_vaga_s", "pausa_s")


def le_medidor(caminho):
    """Os objetos do medidor; linha que não é JSON fica no arquivo e fora da leitura."""
    linhas = []
    for texto in caminho.read_bytes().decode("utf-8", "replace").split("\n"):
        try:
            dado = json.loads(texto)
        except (ValueError, RecursionError):
            continue
        if isinstance(dado, dict):
            linhas.append(dado)
    return linhas


def somas(medidores):
    """Somas sobre as linhas vigentes de todos os medidores."""
    vigentes = [x for linhas in medidores for x in desempenho.sem_corrigidas(linhas)]
    total = {
        campo: math.fsum(x[campo] for x in vigentes if desempenho.numero_valido(x.get(campo)))
        for campo in SOMADOS
    }
    total["supervisor_usd"] = math.fsum(desempenho.custo_usd_da_parte(x) or 0 for x in vigentes)
    total["aceitas"] = sum(x.get("accepted") is True for x in vigentes)
    return total


def prova(entrada):
    """(registro, None) com a prova conferida, ou (None, motivo da recusa).

    O registro sai relativo ao git comum: o medidor é versionado e não leva caminho de usuário."""
    if not entrada["motivo"].strip():
        return None, "motivo vazio"
    try:
        datetime.fromisoformat(entrada["data_prova"].replace("Z", "+00:00"))
    except ValueError:
        return None, "data_prova vazia ou fora do formato ISO"
    log = Path(entrada["log"])
    pasta = re.escape(f"aceite-{entrada['task_id']}-") + "[0-9a-f]+"
    if not (log.is_absolute() and log.name == "log" and log.parent.parent.name == "folha"
            and re.fullmatch(pasta, log.parent.name)):
        return None, f"o log não é <git comum>/folha/aceite-{entrada['task_id']}-<hash>/log"
    try:
        texto = log.read_bytes().decode("utf-8", "replace")
    except OSError:
        return None, "o log falta ou não se lê"
    if "ACCEPTED=1" not in texto.splitlines():
        return None, "o log não tem a linha ACCEPTED=1"
    commit = entrada["commit"]
    if not re.fullmatch(r"[0-9a-f]{7,40}", commit) or subprocess.run(
        ["git", f"--git-dir={log.parents[2]}", "cat-file", "-e", f"{commit}^{{commit}}"],
        capture_output=True,
    ).returncode:
        return None, "o git do log não tem o commit"
    return f"folha/{log.parent.name}/log", None


def linha_nova(original, entrada, registro):
    """A linha a acrescentar; sem `registro`, é o desfazer."""
    nova = {**original, "corrige": entrada["started_at"]}
    if registro is None:
        nova["desfaz"] = True
        return nova
    correcao = {"registro": registro, "commit": entrada["commit"],
                "data": entrada["data_prova"], "motivo": entrada["motivo"]}
    nota = (f"corrigida: ACCEPTED=1 em {registro}, commit {entrada['commit']}, "
            f"{entrada['data_prova']}; {entrada['motivo']}")
    nova.update(accepted=True, state="SETTLED", parada=False, correcao=correcao,
                notes="; ".join(x for x in (original.get("notes"), nota) if x))
    return nova


def planeja(entradas, desfaz):
    """({medidor: linhas lidas}, {medidor: linhas novas}, recusas)."""
    lidos, novas, recusas, vistas = {}, {}, [], set()
    if not isinstance(entradas, list) or not entradas:
        return lidos, novas, ["a lista é um array JSON com ao menos uma entrada"]
    for numero, entrada in enumerate(entradas, 1):
        def recusa(motivo):
            recusas.append(f"entrada {numero}: {motivo}")

        if not isinstance(entrada, dict):
            recusa("não é um objeto")
            continue
        faltam = [c for c in TEXTOS if not isinstance(entrada.get(c), str) or not entrada[c]]
        medidores = entrada.get("medidores")
        if not (isinstance(medidores, list) and medidores
                and all(isinstance(m, str) and Path(m).is_absolute() for m in medidores)):
            faltam.append("medidores (caminhos absolutos)")
        if faltam:
            recusa("campo que falta ou vazio: " + ", ".join(faltam))
            continue
        chave = (entrada["task"], entrada["started_at"])
        if chave in vistas:
            recusa("folha repetida na lista")
            continue
        vistas.add(chave)
        registro = None
        if not desfaz:
            registro, motivo = prova(entrada)
            if motivo:
                recusa(motivo)
        alvos, problemas = [], len(recusas)
        for medidor in dict.fromkeys(Path(m).resolve() for m in medidores):
            try:
                if medidor not in lidos:
                    lidos[medidor] = le_medidor(medidor)
            except OSError:
                recusa(f"medidor ausente ou ilegível: {medidor}")
                continue
            dela = [x for x in lidos[medidor] if x.get("task") == entrada["task"]]
            originais = [x for x in dela
                         if not x.get("corrige") and x.get("started_at") == entrada["started_at"]]
            if not originais:
                recusa(f"sem linha original em {medidor}")
                continue
            original = originais[-1]
            correcoes = [x for x in dela if x.get("corrige") == entrada["started_at"]]
            vigente = correcoes[-1] if correcoes else original
            if original.get("task_id") != entrada["task_id"]:
                recusa(f"o task_id não é o da linha original em {medidor}")
            elif desfaz:
                if vigente.get("correcao") and not vigente.get("desfaz"):
                    alvos.append((medidor, original))
            elif original.get("accepted") is False and vigente.get("accepted") is not True:
                alvos.append((medidor, original))
        if not alvos and len(recusas) == problemas:
            recusa("sem correção deste comando em nenhum medidor" if desfaz
                   else "já aceita ou já corrigida em todos os medidores")
        if desfaz or registro:
            for medidor, original in alvos:
                novas.setdefault(medidor, []).append(linha_nova(original, entrada, registro))
    return lidos, novas, recusas


def grava(lidos, novas, copia):
    """Copia todos os medidores e só então acrescenta; os bytes que já existiam não mudam."""
    copia.mkdir(parents=True, exist_ok=True)
    for numero, medidor in enumerate(lidos, 1):
        destino = copia / f"{numero}-{medidor.name}"
        shutil.copyfile(medidor, destino)
        print(f"COPIA: {medidor} -> {destino}")
    for medidor, linhas in novas.items():
        texto = "".join(json.dumps(x, ensure_ascii=False) + "\n" for x in linhas)
        bruto = medidor.read_bytes()
        if bruto and not bruto.endswith(b"\n"):
            texto = "\n" + texto
        with medidor.open("ab") as saida:
            saida.write(texto.encode("utf-8", "replace"))
        print(f"GRAVADO: {len(linhas)} linha(s) em {medidor}")


def mostra_somas(rotulo, total):
    print(f"{rotulo}: " + " ".join(f"{campo}={round(valor, 6):g}" if campo == "supervisor_usd"
                                   else f"{campo}={int(valor) if valor == int(valor) else valor}"
                                   for campo, valor in total.items()))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("lista")
    parser.add_argument("--grava", action="store_true")
    parser.add_argument("--copia")
    parser.add_argument("--desfaz", action="store_true")
    args = parser.parse_args(argv)
    try:
        entradas = json.loads(Path(args.lista).read_text(encoding="utf-8"))
    except (OSError, ValueError, RecursionError) as erro:
        print(f"RECUSA: não li a lista: {erro}", file=sys.stderr)
        return 1
    lidos, novas, recusas = planeja(entradas, args.desfaz)
    antes = somas(lidos.values())
    depois = somas(linhas + novas.get(m, []) for m, linhas in lidos.items())
    if any(antes[c] != depois[c] for c in (*SOMADOS, "supervisor_usd")):
        recusas.append("as somas de tempo ou de custo mudariam")
    copia = Path(args.copia) if args.copia else None
    if args.grava:
        if copia is None:
            recusas.append("--grava pede --copia <pasta>")
        elif copia.exists() and (not copia.is_dir() or any(p.is_file() for p in copia.rglob("*"))):
            recusas.append("a pasta de --copia já tem arquivo")
    for medidor, linhas in novas.items():
        for linha in linhas:
            print(f"ACRESCENTA em {medidor}: {json.dumps(linha, ensure_ascii=False)}")
    mostra_somas("ANTES", antes)
    mostra_somas("DEPOIS", antes if recusas else depois)
    if recusas:
        for recusa in recusas:
            print(f"RECUSA: {recusa}", file=sys.stderr)
        print("Nada gravado.", file=sys.stderr)
        return 1
    if not args.grava:
        print("ENSAIO: nada gravado.")
        return 0
    try:
        grava(lidos, novas, copia)
    except OSError as erro:
        print(f"FALHA: {erro}. Rode de novo, com outra pasta em --copia: só completa o que falta.",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
