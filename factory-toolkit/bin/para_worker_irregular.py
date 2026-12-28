#!/usr/bin/env python3
"""Confere WORKERs Orca de um pai explícito, em modo seco por padrão."""
import argparse
import os
import re
import sys
import time
from functools import partial

import agentes
from orca_worker import EvidenciaInvalida, _resultado
from trava_worker_comando import SONNET_ESFORCOS, spec_role

DISPATCH = re.compile(r"ctx_[A-Za-z0-9_-]+")
MODELO_VEDADO = re.compile(r"(?:^|[^a-z])opus(?:$|[^a-z])", re.I)  # Opus nunca vale em WORKER (dono, 28/12)
MODELO_SONNET = re.compile(r"(?:^|[^a-z])sonnet(?:$|[^a-z])", re.I)  # Sonnet 5.6 em WORKER só de low até high
PAPEL_PROTEGIDO = "__papel_protegido__"
DECLARACAO = re.compile(r"^\s*Papel:\s*(worker|designer|supervisor)\s+([^|]+?)\s*\|\s*(.*?)\s*$", re.I)
ESPECIALISTA = re.compile(r"^(agentspec:[A-Za-z0-9_.:-]+|[A-Za-z0-9_.:-]+)(?:\s+.*)?$", re.I)


def declaracoes(pedido):
    if not isinstance(pedido, str):
        return [], True
    saida, parcial = [], False
    for linha in pedido.splitlines():
        if re.match(r"^\s*Papel\s*:", linha, re.I):
            match = DECLARACAO.fullmatch(linha)
            if match:
                saida.append((match.group(1).casefold(), match.group(2).strip(), match.group(3).strip()))
            else:
                parcial = True
    return saida, parcial


def papel_protegido(pedido):
    if not isinstance(pedido, str):
        return False
    return any(re.match(r"^\s*Papel\s*:\s*(?:designer|supervisor)\b", linha, re.I)
               for linha in pedido.splitlines())


def _especialista(pedido):
    declaradas, parcial = declaracoes(pedido)
    if parcial or not declaradas:
        return "aviso: especialista sem declaração completa de papel"
    if papel_protegido(pedido):
        return None
    workers = [campo for papel, _, campo in declaradas if papel == "worker"]
    if not workers:
        return "aviso: papel não verificável"

    normalizados = []
    for campo in workers:
        # O único enunciado de ausência aceito é o conteúdo inteiro depois do pipe.
        if re.fullmatch(r"sem especialista[.!]?", campo.strip(), re.I):
            normalizados.append(("absente", None))
            continue
        token = ESPECIALISTA.fullmatch(campo.strip())
        if not token:
            return "aviso: especialista omitido ou sintaxe desconhecida"
        nome = token.group(1).rstrip(".").casefold().replace("_", "-")
        normalizados.append(("nome", nome))
    if len(set(normalizados)) != 1:
        return "aviso: declarações conflitantes"
    tipo, nome = normalizados[0]
    if tipo == "absente":
        return "ausência explícita de especialista"
    try:
        indice = agentes.ler_indice(agentes.raiz_dados())
    except (OSError, ValueError):
        return "aviso: catálogo indisponível"
    if not indice:
        return "aviso: catálogo vazio"
    conhecido = any(
        nome == str(valor).casefold().replace("_", "-").rstrip(".")
        for entrada in indice.values()
        for valor in (entrada.get("nome"), *(entrada.get("aliases") or []))
        if valor is not None
    )
    return None if conhecido else "aviso: especialista desconhecido no catálogo"


def falta_especialista(pedido):
    return _especialista(pedido)


def modelo_vedado(modelo, esforco):
    """Opus nunca vale em WORKER; Sonnet 5.6 só de low até high (dono, 28/12). Haiku e gpt-6-luna seguem."""
    if MODELO_VEDADO.search(modelo):
        return True
    return bool(MODELO_SONNET.search(modelo)) and str(esforco or "").strip().casefold() not in SONNET_ESFORCOS


def verifica(filho, pai, run, registro, pedido, parar, aplicar=False):
    dispatch = registro.get("dispatch") or {}
    terminal = registro.get("terminalResource") or {}
    if (filho == pai or dispatch.get("id") != filho or dispatch.get("creatorDispatchId") != pai
            or dispatch.get("runId") != run or dispatch.get("status") != "dispatched"
            or (registro.get("projection") or {}).get("role") != "worker"
            or terminal.get("ownerDispatchId") != filho or terminal.get("originDispatchId") != filho
            or not isinstance(pedido, str) or spec_role(pedido) in {"supervisor", "designer"}
            or papel_protegido(pedido)):
        return None
    opts = (registro.get("worker") or {}).get("startOptions") or {}
    runtime = opts.get("runtime") or {}
    efetivo = (opts.get("launch") or {}).get("effective") or {}
    modelo = runtime.get("model")
    motivo = None
    if (runtime.get("source") == "admitted" and isinstance(modelo, str)
            and modelo == efetivo.get("model") and modelo_vedado(modelo, runtime.get("effort"))):
        motivo = "modelo vedado"
    else:
        motivo = falta_especialista(pedido)
        if motivo and motivo.startswith("aviso:"):
            return motivo
        if motivo not in {"ausência explícita de especialista"}:
            motivo = None
    if motivo and aplicar:
        parar(filho)
    return motivo


def candidatos(orca, run, pai_tarefa):
    cursor = None
    vistos = set()
    while True:
        args = ["orchestration", "worker-list", "--run", run, "--terminal-state", "active", "--full"]
        if cursor:
            args += ["--cursor", cursor]
        resultado = orca(args)
        for item in resultado.get("workers") or []:
            projection = item.get("projection") or {}
            filho = item.get("dispatchId") or ""
            if ((projection.get("parent") or {}).get("taskId") == pai_tarefa
                    and DISPATCH.fullmatch(filho)):
                yield filho
        pagina = resultado.get("page") or {}
        cursor = pagina.get("nextCursor")
        if not pagina.get("hasMore") or not cursor or cursor in vistos:
            return
        vistos.add(cursor)


def mostrar(orca, dispatch):
    return orca(["orchestration", "worker-show", "--dispatch", dispatch, "--full"])


def conferir(orca, pai, filho, aplicar):
    origem = mostrar(orca, pai).get("dispatch") or {}
    run, pai_tarefa = origem.get("runId"), origem.get("taskId")
    if origem.get("id") != pai or not run or not pai_tarefa:
        raise EvidenciaInvalida("dispatch pai não verificável")
    pedidos = orca(["orchestration", "task-list", "--run", run, "--full"]).get("tasks") or []
    alvos = [filho] if filho else dict.fromkeys(candidatos(orca, run, pai_tarefa))

    def cadeia(dispatch, tarefas):
        elo, vistos, resultado = dispatch, set(), []
        while elo:
            if elo in vistos or len(vistos) >= 32:
                return None, "aviso: ciclo ou limite na cadeia followUpOf"
            vistos.add(elo)
            registro = mostrar(orca, elo)
            d = registro.get("dispatch") or {}
            pai_projection = ((registro.get("projection") or {}).get("parent") or {}).get("taskId")
            if (d.get("id") != elo or d.get("runId") != run
                    or d.get("creatorDispatchId") != pai or pai_projection != pai_tarefa):
                return None, "aviso: vínculo de dispatch, run ou pai não verificável"
            tarefa = d.get("taskId")
            exatos = [t for t in tarefas if t.get("id") == tarefa and t.get("run_id") == run]
            if not tarefa or len(exatos) != 1:
                return None, "aviso: pedido oficial ausente ou ambíguo"
            resultado.append((elo, registro, exatos[0].get("spec")))
            elo = d.get("followUpOf")
        return resultado, None

    def motivo_cadeia(dispatch, registro, pedido_atual, tarefas):
        d = registro.get("dispatch") or {}
        if not d.get("followUpOf"):
            return falta_especialista(pedido_atual)
        elos, erro = cadeia(dispatch, tarefas)
        if erro:
            return erro
        specs = [spec for _, _, spec in elos]
        if any(papel_protegido(spec) for spec in specs):
            return PAPEL_PROTEGIDO
        # Complete claims at any level must agree; an omitted header is not a claim.
        alegacoes = []
        for indice, spec in enumerate(specs):
            declaradas, parcial = declaracoes(spec)
            if parcial and indice > 0:
                return "aviso: declaração de origem incompleta"
            alegacoes.extend(campo.strip().casefold() for papel, _, campo in declaradas if papel == "worker")
        if len(set(alegacoes)) > 1:
            return "aviso: declarações conflitantes na cadeia"
        return falta_especialista(elos[-1][2])

    def parar(dispatch):
        # Releia a task-list e a cadeia oficial completa logo antes do stop.
        tarefas_novas = orca(["orchestration", "task-list", "--run", run, "--full"]).get("tasks") or []
        atual = mostrar(orca, dispatch)
        tarefa = (atual.get("dispatch") or {}).get("taskId")
        originais = tarefas_pendentes.get(dispatch)
        if tarefa != originais:
            print(f"AVISO {dispatch}: taskId mudou antes da parada", flush=True)
            return None
        pedido = _pedido(atual, tarefas_novas)
        motivo_atual = motivo_cadeia(dispatch, atual, pedido, tarefas_novas)
        atual_novo = mostrar(orca, dispatch)
        d = atual_novo.get("dispatch") or {}
        terminal = atual_novo.get("terminalResource") or {}
        pai_atual = ((atual_novo.get("projection") or {}).get("parent") or {}).get("taskId")
        estado_atual = (d.get("id") == dispatch and d.get("creatorDispatchId") == pai
                        and d.get("runId") == run and d.get("taskId") == originais
                        and d.get("status") == "dispatched" and pai_atual == pai_tarefa
                        and (atual_novo.get("projection") or {}).get("role") == "worker"
                        and terminal.get("ownerDispatchId") == dispatch
                        and terminal.get("originDispatchId") == dispatch
                        and len([t for t in tarefas_novas if t.get("id") == originais
                                 and t.get("run_id") == run]) == 1)
        if papel_protegido(pedido):
            estado_atual = False
        motivo_modelo = verifica(dispatch, pai, run, atual_novo, pedido, lambda _: None, False)
        if motivo_modelo == "modelo vedado" and motivo_atual != PAPEL_PROTEGIDO \
                and not (motivo_atual and motivo_atual.startswith("aviso:")):
            motivo_atual = motivo_modelo
        if (not motivo_atual or motivo_atual.startswith("aviso:")
                or motivo_atual == PAPEL_PROTEGIDO
                or not estado_atual):
            print(f"AVISO {dispatch}: evidência não confirma parada", flush=True)
            return None
        return orca(["orchestration", "worker-stop", "--dispatch", dispatch, "--full"])

    def _pedido(registro, lista):
        d = registro.get("dispatch") or {}
        matches = [t.get("spec") for t in lista
                   if t.get("id") == d.get("taskId") and t.get("run_id") == run]
        return matches[0] if len(matches) == 1 else None

    tarefas_pendentes = {}
    tarefas_pedidos = {}
    for alvo in alvos:
        detalhe = mostrar(orca, alvo)
        tarefa = (detalhe.get("dispatch") or {}).get("taskId")
        if not tarefa or tarefa == pai_tarefa:
            continue
        parent = (detalhe.get("projection") or {}).get("parent") or {}
        pedidos_exatos = [t for t in pedidos if t.get("id") == tarefa and t.get("run_id") == run]
        if len(pedidos_exatos) != 1 or parent.get("taskId") != pai_tarefa:
            continue
        pedido = pedidos_exatos[0].get("spec")
        tarefas_pendentes[alvo] = tarefa
        tarefas_pedidos[alvo] = pedido
        motivo = motivo_cadeia(alvo, detalhe, pedido, pedidos)
        motivo_gate = verifica(alvo, pai, run, detalhe, pedido, lambda _: None, False)
        if (motivo_gate == "modelo vedado" and motivo != PAPEL_PROTEGIDO
                and not (motivo and motivo.startswith("aviso:"))):
            motivo = motivo_gate
        # A cadeia é consultada mesmo quando o terminal atual foi reutilizado; esse
        # terminal não pertence ao dispatch e nunca pode receber worker-stop.
        if motivo and not motivo.startswith("aviso:") and aplicar:
            if (motivo_gate in {"modelo vedado", "ausência explícita de especialista"}
                    or (detalhe.get("dispatch") or {}).get("followUpOf")):
                parar(alvo)
            else:
                motivo = "aviso: dispatch ativo ou terminal atual não verificável"
        if motivo:
            if motivo != PAPEL_PROTEGIDO:
                print(f"{('AVISO ' if motivo.startswith('aviso:') else '')}{alvo}: {motivo}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    escopo = parser.add_mutually_exclusive_group(required=True)
    escopo.add_argument("--pai", help="dispatch pai explicitamente autorizado")
    escopo.add_argument("--vigia", action="store_true", help="usa supervisores vivos identificados pela Factory")
    parser.add_argument("--filho", help="limita a consulta a um único dispatch")
    parser.add_argument("--aplicar", action="store_true", help="executa a parada")
    parser.add_argument("--intervalo", type=int, help="repete a avaliação neste intervalo em segundos")
    args = parser.parse_args()
    if args.pai and not DISPATCH.fullmatch(args.pai) or args.filho and not DISPATCH.fullmatch(args.filho):
        parser.error("dispatch inválido")
    if args.filho and not args.pai:
        parser.error("--filho exige --pai")
    if args.intervalo is not None and args.intervalo < 1:
        parser.error("intervalo deve ser positivo")
    orca = partial(_resultado, cli=os.environ.get("ORCA_CLI_COMMAND", "orca"))
    while True:
        try:
            if args.vigia:
                from sem_worker_daemon import vivos

                for alvo in vivos():
                    conferir(orca, alvo["id"], None, args.aplicar)
            else:
                conferir(orca, args.pai, args.filho, args.aplicar)
        except EvidenciaInvalida as exc:
            print(exc, file=sys.stderr)
            if not args.intervalo:
                return 1
        except Exception as exc:  # em laço (serviço), Orca ausente ou bot que não existe não derruba a trava
            if not args.intervalo:
                raise
            print(f"AVISO: rodada não conferida ({type(exc).__name__}: {exc})", file=sys.stderr, flush=True)
        if not args.intervalo:
            return 0
        time.sleep(args.intervalo)


if __name__ == "__main__":
    sys.exit(main())
