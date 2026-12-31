#!/usr/bin/env python3
"""Passagens das nove etapas (SPEC 442, parte 2): a entrada e a saída de cada etapa da tarefa.

  entra(etapa, ...)   entra na etapa: fecha a aberta, grava as etapas puladas e a entrada
  sai(etapa, ...)     sai da etapa aberta (o release leva a lição)
  do_passo(passo, ..) o passo de agora (escrevendo, testando, conferindo, entregando) vira a etapa certa
  entrega_concluida(..) o merge leva a tarefa até release (pr sai, as etapas que faltam entram com a hora do merge)

Arquivo: passagens.jsonl ao lado de etapas.jsonl (a pasta do passo de agora). Só acrescenta: uma linha por evento,
ligadas pela passagem. Sem número da tarefa, vale o que o desempenho.py liga à sessão; sem número nem sessão, não grava
e avisa. Nunca levanta: falha vira AVISO no stderr e o comando segue. Só biblioteca padrão (o desempenho.py entra pelo
caminho).

Linha de comando (gancho do merge para quem não passa pelo entrega.py, e registro de um merge já feito):
  passagens.py entrega --tarefa N [--supervisor S] [--folha F] [--hora ISO-Z] [--sem-fecha]"""
import argparse
import datetime
import fcntl
import importlib.util
import json
import os
import re
import secrets
import sys
from pathlib import Path

ETAPAS = ("pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release")
GATES = ("aprova", "pr")  # o resto é trabalho
PASSO_DE_AGORA = {"escrevendo": "implementa", "testando": "verifica", "conferindo": "evidencia", "entregando": "pr"}
OUTRA_FOLHA = "outra folha da tarefa"
LETRAS_DO_MOTIVO = 120
HORA_Z = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z")


def aviso(msg):
    print(f"AVISO passagens: {msg}; o comando segue", file=sys.stderr, flush=True)


def ficheiro():
    """passagens.jsonl ao lado de etapas.jsonl: a pasta do passo de agora (FABRICA_AGORA_DIR isola os testes).
    É a regra de agora.pasta(), repetida aqui: spec.py e desempenho.py carregam este módulo pelo caminho, só com a
    biblioteca padrão, e não podem importar agora."""
    pasta = os.environ.get("FABRICA_AGORA_DIR") or Path.home() / ".local/state/fabrica/agora"
    return Path(pasta).with_name("passagens.jsonl")


def agora_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sessao_do_ambiente():
    """A sessão do supervisor que roda o comando (Claude Code ou Orca), ou None."""
    return os.environ.get("CLAUDE_CODE_SESSION_ID") or os.environ.get("ORCA_AGENT_SESSION_ID") or None


def numero(tarefa):
    """O número do item como int, ou None (texto que não é número não identifica tarefa)."""
    texto = "" if tarefa is None else str(tarefa)
    return int(texto) if texto.isdigit() else None


def le(f):
    """As linhas completas e válidas. A última sem \\n espera e não conta; linha que não é JSON fica de fora."""
    f.seek(0)
    linhas = []
    for bruta in f.read().split(b"\n")[:-1]:
        try:
            d = json.loads(bruta)
        except ValueError:
            continue
        if (isinstance(d, dict) and d.get("v") == 1 and d.get("evento") in ("entrada", "saida")
                and isinstance(d.get("passagem"), str) and d.get("etapa") in ETAPAS):
            linhas.append(d)
    return linhas


def acrescenta(f, dados):
    """Uma linha com O_APPEND. Se o arquivo não termina em \\n, põe um antes: a linha nova não cola na quebrada."""
    f.seek(0, os.SEEK_END)
    antes = b""
    if f.tell():
        f.seek(-1, os.SEEK_END)
        antes = b"" if f.read(1) == b"\n" else b"\n"
    f.seek(0, os.SEEK_END)
    f.write(antes + json.dumps(dados, ensure_ascii=False).encode() + b"\n")
    f.flush()


def linha_de(evento, passagem, etapa, hora, modo, tarefa, sessao, folha, **extra):
    """Uma linha do registro. Campo sem valor não entra: ausente é null."""
    campos = {"v": 1, "evento": evento, "passagem": passagem, "etapa": etapa, "hora": hora, "modo": modo,
              "tarefa": tarefa, "supervisor": sessao, "folha": folha, **extra}
    return {k: v for k, v in campos.items() if v is not None}


def tarefa_da_sessao(sessao):
    """A tarefa que o desempenho.py liga a esta sessão (estimativa, assume ou revisão, nos campos sessao e orca);
    None se não liga ou se a leitura falhar. O desempenho.py é carregado pelo caminho, como o escrita.py do spec."""
    try:
        modulo = importlib.util.spec_from_file_location("desempenho", Path(__file__).with_name("desempenho.py"))
        lib = importlib.util.module_from_spec(modulo)
        modulo.loader.exec_module(lib)
        da = lib.da_sessao({campo: sessao for campo, _, _ in lib.SESSAO})  # (tarefa, fato) ou None
        return numero(da[0]) if da else None
    except Exception as e:  # a leitura do desempenho não derruba a passagem
        aviso(f"a tarefa da sessão não foi lida ({type(e).__name__}: {e})")
        return None


def tarefa_desta_chamada(linhas, tarefa, sessao):
    """(número, sessão) desta chamada. Sem número, vale o que o desempenho liga à sessão; sem isso, o da última linha
    da mesma sessão que tem número."""
    n = numero(tarefa)
    if n is None and sessao:
        n = tarefa_da_sessao(sessao)
    if n is None and sessao:
        n = next((x["tarefa"] for x in reversed(linhas)
                  if x.get("supervisor") == sessao and x.get("tarefa") is not None), None)
    return n, sessao


def e_desta(linha, n, sessao):
    """Se a linha é desta tarefa: pelo número, quando a linha tem número; sem número, pela sessão do supervisor."""
    if linha.get("tarefa") is not None:
        return n is not None and linha["tarefa"] == n
    return sessao is not None and linha.get("supervisor") == sessao


def outra_folha(p, folha):
    """Se a passagem p é de outra folha da tarefa (folha desconhecida, de um dos lados, não conta)."""
    return bool(folha and p["folha"] and folha != p["folha"])


def passagens_da_tarefa(linhas, n, sessao):
    """As passagens desta tarefa, na ordem do arquivo. Entrada repetida troca o modo (gate vira humano); saída fecha."""
    ps, por_id = [], {}
    for linha in linhas:
        pid = linha["passagem"]
        if pid in por_id:
            if linha["evento"] == "entrada":
                por_id[pid]["modo"] = linha.get("modo")
            else:
                por_id[pid]["aberta"] = False
        elif linha["evento"] == "entrada" and e_desta(linha, n, sessao):
            por_id[pid] = {"id": pid, "etapa": linha["etapa"], "folha": linha.get("folha"), "modo": linha.get("modo"),
                           "tarefa": linha.get("tarefa"), "supervisor": linha.get("supervisor"), "aberta": True}
            ps.append(por_id[pid])
    return ps


def fecha_passagem(f, p, hora, **extra):
    """A saída da passagem p, com os campos da entrada dela."""
    acrescenta(f, linha_de("saida", p["id"], p["etapa"], hora, p["modo"], p["tarefa"], p["supervisor"], p["folha"],
                           **extra))


def par(f, etapa, n, sessao, folha, hora):
    """Etapa pulada: entrada e saída seguidas, com a mesma hora. Gate = automática; as outras = trabalho."""
    pid, modo = secrets.token_hex(6), ("automática" if etapa in GATES else "trabalho")
    acrescenta(f, linha_de("entrada", pid, etapa, hora, modo, n, sessao, folha))
    acrescenta(f, linha_de("saida", pid, etapa, hora, modo, n, sessao, folha))


def entra(etapa, tarefa=None, supervisor=None, folha=None, modo=None, motivo=None, hora=None):
    """Entra na etapa. Já aberta nela (mesma folha): não faz nada, salvo gate que vira humano (grava a entrada de novo).
    Aberta em outra etapa: fecha-a (volta: para e motivo_volta; outra folha: motivo "outra folha da tarefa") e grava
    entrada e saída de cada etapa pulada (gate = automática, as outras = trabalho) antes da entrada.
    hora é a do fato (o merge); sem ela, a de agora."""
    try:
        if numero(tarefa) is None and not supervisor:  # sem número nem sessão a quem ligar: não grava nem cria arquivo
            aviso(f"sem tarefa nem sessão, a etapa {etapa} não foi gravada")
            return
        arq = ficheiro()
        arq.parent.mkdir(parents=True, exist_ok=True)
        with open(arq, "a+b") as f:
            fcntl.flock(f.fileno(), fcntl.LOCK_EX)  # a trava dura até fechar o arquivo
            linhas = le(f)
            n, sessao = tarefa_desta_chamada(linhas, tarefa, supervisor)
            ps = passagens_da_tarefa(linhas, n, sessao)
            ordem, hora = ETAPAS.index(etapa), hora or agora_iso()
            aberta = next((p for p in reversed(ps) if p["aberta"]), None)
            outra = aberta is not None and outra_folha(aberta, folha)
            if aberta and aberta["etapa"] == etapa and not outra:
                if modo == "humano" and etapa in GATES and aberta["modo"] != "humano":
                    acrescenta(f, linha_de("entrada", aberta["id"], etapa, hora, "humano", aberta["tarefa"],
                                           aberta["supervisor"], aberta["folha"]))
                return
            motivo = motivo[:LETRAS_DO_MOTIVO] if motivo else None
            alto = max((ETAPAS.index(p["etapa"]) for p in ps), default=-1)
            if aberta:
                if ordem < ETAPAS.index(aberta["etapa"]):  # volta: a saída diz para onde e por quê
                    fecha_passagem(f, aberta, hora, para=etapa, motivo_volta=motivo or (OUTRA_FOLHA if outra else None))
                elif outra:
                    fecha_passagem(f, aberta, hora, motivo_volta=OUTRA_FOLHA)
                else:
                    fecha_passagem(f, aberta, hora)
            for i in range(alto + 1, ordem):
                par(f, ETAPAS[i], n, sessao, folha, hora)
            modo_novo = (modo or "automática") if etapa in GATES else "trabalho"
            acrescenta(f, linha_de("entrada", secrets.token_hex(6), etapa, hora, modo_novo, n, sessao, folha))
    except Exception as e:  # passagem é registro: nunca derruba o comando
        aviso(f"não gravei a etapa {etapa} ({type(e).__name__}: {e})")


def sai(etapa, tarefa=None, supervisor=None, folha=None, licao=None, hora=None):
    """Sai da etapa: fecha a passagem aberta nela (a mais nova). Sem ela aberta, não faz nada.
    No release, licao é o id da lição ou "nenhuma"; sem ele o campo não entra (sem dado). hora: a do fato, ou a de agora."""
    try:
        arq = ficheiro()
        if numero(tarefa) is None and not supervisor:
            aviso(f"sem tarefa nem sessão, a saída de {etapa} não foi gravada")
            return
        if not arq.exists():
            return
        with open(arq, "a+b") as f:
            fcntl.flock(f.fileno(), fcntl.LOCK_EX)
            linhas = le(f)
            n, sessao = tarefa_desta_chamada(linhas, tarefa, supervisor)
            alvo = next((p for p in reversed(passagens_da_tarefa(linhas, n, sessao))
                         if p["aberta"] and p["etapa"] == etapa and not outra_folha(p, folha)), None)
            if alvo:
                fecha_passagem(f, alvo, hora or agora_iso(), licao=licao)
    except Exception as e:
        aviso(f"não gravei a saída de {etapa} ({type(e).__name__}: {e})")


def do_passo(passo, supervisor=None, folha=None):
    """O passo de agora que começou vira a etapa da passagem. Os outros passos (fila) não viram etapa."""
    if passo in PASSO_DE_AGORA:
        entra(PASSO_DE_AGORA[passo], supervisor=supervisor, folha=folha)


def em_release(tarefa, supervisor):
    """Se a tarefa já está com o release aberto (o merge passou): repetir o merge não pode voltar a etapa."""
    try:
        arq = ficheiro()
        if not arq.exists():
            return False
        with open(arq, "a+b") as f:
            fcntl.flock(f.fileno(), fcntl.LOCK_EX)
            linhas = le(f)
            n, sessao = tarefa_desta_chamada(linhas, tarefa, supervisor)
            aberta = next((p for p in reversed(passagens_da_tarefa(linhas, n, sessao)) if p["aberta"]), None)
            return aberta is not None and aberta["etapa"] == "release"
    except Exception as e:
        aviso(f"não li a etapa atual ({type(e).__name__}: {e})")
        return False


def entrega_concluida(tarefa=None, supervisor=None, folha=None, hora=None, sem_fecha=False):
    """O merge leva a tarefa até release (SPEC 442, correção 2.15.5). pr entra (as etapas que faltam entram antes, em
    ordem, com a hora do merge; se pr já está aberto, o passo entregando, não faz nada) e sai no merge; release entra.
    Release sai aqui se o caminho não tem fecha (sem_fecha); senão, sai no desempenho.py fecha."""
    if em_release(tarefa, supervisor):
        return
    entra("pr", tarefa, supervisor, folha, hora=hora)
    sai("pr", tarefa, supervisor, folha, hora=hora)
    entra("release", tarefa, supervisor, folha, hora=hora)
    if sem_fecha:
        sai("release", tarefa, supervisor, folha, hora=hora)


def main(argv=None):
    """`entrega`: o merge leva a tarefa até release. Sem --hora, vale a de agora; com --hora, a do fato (o merge).
    Hora que não é ISO 8601 em UTC com Z recusa com rc 2 e não grava."""
    p = argparse.ArgumentParser(description="Passagens da Factory (SPEC 442): o gancho do merge.")
    sub = p.add_subparsers(dest="comando", required=True)
    e = sub.add_parser("entrega", help="o merge leva a tarefa até release")
    e.add_argument("--tarefa", type=int, help="número do item do Orca")
    e.add_argument("--supervisor", help="sessão do supervisor (quando a tarefa não tem número no registro)")
    e.add_argument("--folha", help="T-AAAAMMDD-slug")
    e.add_argument("--hora", help="hora do merge em ISO 8601 UTC com Z (ex.: 2026-12-29T17:11:58Z)")
    e.add_argument("--sem-fecha", action="store_true", help="o caminho não tem fecha: o release sai na entrega")
    a = p.parse_args(argv)
    if a.hora is not None and not HORA_Z.fullmatch(a.hora):
        print(f"ERRO: --hora tem de ser ISO 8601 em UTC com Z: {a.hora!r}", file=sys.stderr)
        return 2
    entrega_concluida(a.tarefa, a.supervisor, a.folha, hora=a.hora, sem_fecha=a.sem_fecha)
    return 0


if __name__ == "__main__":
    sys.exit(main())
