"""Aviso de SUPERVISOR sem WORKER: a primeira linha do stdout dos comandos da folha, a partir de 90 s sem WORKER.

A conta de WORKER é a de primeiro_worker (sem-worker), copiada para cá: o repositório não depende de nada fora dele.
Não importa o folha.py (ele importa este arquivo). Nunca levanta: sem registro legível, não há aviso e o comando segue."""
import datetime, json, os, re
from pathlib import Path

LIMITE_S = 90  # passou disso sem WORKER, avisa (pedido do dono: "90 segundos")
TOLERANCIA_S = 5  # o WORKER pode ter nascido até 5 s antes do SUPERVISOR


def registro():
    """Mesmo caminho de folha.registro(): CVG_NASCIMENTOS, ou ~/.local/state/fabrica/nascimentos.jsonl."""
    return Path(os.environ.get("CVG_NASCIMENTOS") or Path.home() / ".local/state/fabrica/nascimentos.jsonl")


def linhas_do_registro(reg):
    """Linhas JSON que são mapas; linha ilegível é pulada, como o painel faz."""
    try:
        texto = reg.read_text(errors="replace")
    except OSError:
        return []
    lidas = []
    for l in texto.splitlines():
        try:
            lida = json.loads(l)
        except ValueError:
            continue
        if isinstance(lida, dict):
            lidas.append(lida)
    return lidas


def momento(texto):
    """Data de um campo `hora` (UTC, ISO com Z); None se não der para ler."""
    try:
        return datetime.datetime.strptime(texto, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc)
    except (TypeError, ValueError):
        return None


def supervisor_do_ambiente(linhas, sessao, orca):
    """Primeira linha de supervisor cuja sessão ou orca é a do ambiente; None se não há."""
    for l in linhas:
        if l.get("papel") == "supervisor" and ((sessao and l.get("sessao") == sessao) or (orca and l.get("orca") == orca)):
            return l
    return None


def tem_worker(linhas, sup, nasceu):
    """WORKER da sessão do SUPERVISOR: linha `executor` com pai (ou orca) dele, nascida a partir de 5 s antes dele;
    ou um subagents/agent-*.jsonl da sessão em ~/.claude/projects (ferramenta Agent)."""
    sessao, orca = sup.get("sessao") or "", sup.get("orca") or ""
    for l in linhas:
        if l.get("papel") != "executor" or not ((sessao and l.get("pai") == sessao) or (orca and l.get("orca") == orca)):
            continue
        nasc = momento(l.get("hora"))
        if nasc is not None and (nasc - nasceu).total_seconds() >= -TOLERANCIA_S:
            return True
    if sessao:
        pasta = re.sub(r"[^A-Za-z0-9]", "-", str(sup.get("pasta") or ""))
        return any((Path.home() / ".claude/projects" / pasta / sessao / "subagents").glob("agent-*.jsonl"))
    return False


def linha_de_aviso(agora=None):
    """A linha do aviso, ou None: sem sessão no ambiente, sem SUPERVISOR registrado, até 90 s, ou com WORKER."""
    sessao = os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    orca = os.environ.get("ORCA_AGENT_SESSION_ID", "")
    if not sessao and not orca:
        return None
    linhas = linhas_do_registro(registro())
    sup = supervisor_do_ambiente(linhas, sessao, orca)
    nasceu = momento(sup.get("hora")) if sup else None
    if nasceu is None:
        return None
    agora = agora or datetime.datetime.now(datetime.timezone.utc)
    idade = (agora - nasceu).total_seconds()
    if idade <= LIMITE_S or tem_worker(linhas, sup, nasceu):
        return None
    return f"SEM WORKER há {int(idade)} s: chame um agora pela ferramenta Agent"
