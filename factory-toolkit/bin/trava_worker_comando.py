#!/usr/bin/env python3
"""Pre-exec local para impedir workers com configuração fora da política."""
from __future__ import annotations

import json
import os
import re
import shlex
import sys
import time
from pathlib import Path


# Esforço por modelo de WORKER (dono, 28/12): gpt-6-luna e Haiku 5.5 em high, xhigh ou max;
# Sonnet 5.6 só em low, medium ou high; Opus fica fora. Quem muda esta tabela muda também a parada do para_worker_irregular.py.
ESFORCOS_ALTOS = {"high", "xhigh", "max"}
SONNET_ESFORCOS = {"low", "medium", "high"}
ESFORCOS_POR_MODELO = {
    "gpt-6-luna": ESFORCOS_ALTOS,
    "haiku": ESFORCOS_ALTOS,
    "claude-haiku-5-5": ESFORCOS_ALTOS,
    "sonnet": SONNET_ESFORCOS,
    "claude-sonnet-5-5": SONNET_ESFORCOS,
    "claude-sonnet-5-6": SONNET_ESFORCOS,
}


def resposta(motivo: str) -> dict:
    return {
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": motivo,
        },
    }


def partes(command: str) -> list[list[str]]:
    """Comandos separados por ; & | ou quebra de linha fora de aspas; dentro da spec ela fica."""
    lexer = shlex.shlex(command.replace("\\\n", " "), posix=True, punctuation_chars=";&|\n")
    lexer.whitespace = " \t\r"
    lexer.whitespace_split = True
    lexer.commenters = ""
    result: list[list[str]] = [[]]
    for token in lexer:
        if token and all(char in ";&|\n" for char in token):
            result.append([])
        else:
            result[-1].append(token)
    return [part for part in result if part]


def option(tokens: list[str], name: str) -> str | None:
    for i, token in enumerate(tokens):
        if token == name:
            return tokens[i + 1] if i + 1 < len(tokens) else None
        if token.startswith(name + "="):
            return token[len(name) + 1 :]
    return None


def command_head(tokens: list[str]) -> list[str]:
    """Remove simple environment assignments before a command name."""
    i = 0
    while i < len(tokens) and re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*=.*", tokens[i]):
        i += 1
    if i < len(tokens) and tokens[i] == "env":
        i += 1
        while i < len(tokens) and (tokens[i].startswith("-") or "=" in tokens[i]):
            i += 1
    return tokens[i:]


def specialist_is_known(spec: str | None) -> bool:
    if not spec:
        return False
    match = re.search(r"(?im)^\s*Papel:\s*worker\s+[^|\n]+\|\s*([^\n]+?)\s*$", spec)
    if not match:
        return False
    name = match.group(1).strip().strip("`\"'").removesuffix(".")
    try:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import agentes

        index = agentes.ler_indice(agentes.raiz_dados())
        normalized = "-".join(name.replace("_", " ").lower().split())
        return any(
            normalized in {
                "-".join(str(value).replace("_", " ").lower().split())
                for value in [entry.get("nome", ""), *entry.get("aliases", [])]
            }
            for entry in index.values()
        )
    except Exception:
        return False


def worker_start(tokens: list[str]) -> bool:
    """`orchestration worker-start` chamado por orca, orca-ide ou variável ($O, "${ORCA_CLI_COMMAND:-orca}")."""
    if not tokens:
        return False
    # `R=$(orca ...)` e `(orca ...)`: a abertura não esconde o comando.
    primeiro = re.sub(r"^(?:[A-Za-z_]\w*=)?(?:\$\(|\(|`)+", "", tokens[0])
    args = sem_envelope([primeiro, *tokens[1:]])
    if len(args) < 3 or args[1:3] != ["orchestration", "worker-start"]:
        return False
    return args[0].startswith("$") or Path(args[0]).name in {"orca", "orca-ide"}


def claude_command(tokens: list[str]) -> bool:
    args = command_head(tokens)
    return bool(args and Path(args[0]).name == "claude")


def target_kind(registration: object) -> str | None:
    """Accept only an explicit Factory dispatch registration as target evidence."""
    if not isinstance(registration, dict):
        return None
    if registration.get("trusted") is not True:
        return None
    if registration.get("source") != "factory-dispatch":
        return None
    kind = registration.get("kind")
    return kind.strip().lower() if isinstance(kind, str) else None


def spec_from_tokens(tokens: list[str], cwd: str | None = None) -> str | None:
    inline = option(tokens, "--spec")
    if inline:
        return inline
    spec_path = option(tokens, "--spec-file")
    if spec_path:
        try:
            path = Path(spec_path)
            if not path.is_absolute() and cwd:
                path = Path(cwd) / path
            return path.read_text(encoding="utf-8")
        except (OSError, UnicodeError):
            return None
    return None


def spec_ilegivel(tokens: list[str], cwd: str | None = None) -> str:
    """O conserto, quando há --spec-file que a trava não leu; "" se não é esse o caso."""
    if option(tokens, "--spec") or not option(tokens, "--spec-file") or spec_from_tokens(tokens, cwd) is not None:
        return ""
    return (f"não consegui ler o --spec-file {option(tokens, '--spec-file')} (não existe, ou o caminho usa ~ ou variável): "
            "grave o arquivo antes, em outro comando, e passe o caminho absoluto")


def spec_role(spec: str | None) -> str | None:
    if not spec:
        return None
    match = re.search(r"(?im)^\s*Papel:\s*(worker|supervisor|designer)\b", spec)
    return match.group(1).lower() if match else None


def is_worker_target(tokens: list[str], registration: object, cwd: str | None = None) -> bool:
    registered = target_kind(registration)
    if registered in {"worker", "supervisor", "designer"}:
        return registered == "worker"
    # Sem a linha Papel: vale como WORKER (--help não abre nada).
    if {"--help", "-h"} & set(tokens):
        return False
    return spec_role(spec_from_tokens(tokens, cwd)) not in {"supervisor", "designer"}


def check_worker_start(tokens: list[str], cwd: str | None = None) -> str | None:
    model = (option(tokens, "--model") or "").lower()
    effort = (option(tokens, "--effort") or "").lower()
    if model not in ESFORCOS_POR_MODELO:
        return "worker-start: modelo não permitido para WORKER"
    if effort not in ESFORCOS_POR_MODELO[model]:
        return "worker-start: esforço não permitido para WORKER"
    if not specialist_is_known(spec_from_tokens(tokens, cwd)):
        return "worker-start: --spec não identifica especialista do catálogo"
    return None


def check_claude_worker(tokens: list[str]) -> str | None:
    model = (option(tokens, "--model") or "").lower()
    effort = (option(tokens, "--effort") or "").lower()
    if model not in ESFORCOS_POR_MODELO:
        return "Claude: modelo não permitido para WORKER"
    if effort not in ESFORCOS_POR_MODELO[model]:
        return "Claude: esforço não permitido para WORKER"
    return None


RECUSA_SUPERVISOR = "Isto é de WORKER: abra um (suíte e build não rodam na sessão do SUPERVISOR; lição 125)"
SO_CONSULTA = {"--help", "-h", "--version", "-v", "--list", "list"}
ENVELOPES = {"timeout", "nohup", "nice", "time", "stdbuf", "setsid"}
GERENTES = {"npm", "pnpm", "yarn"}


def sem_envelope(tokens: list[str]) -> list[str]:
    args = command_head(tokens)
    while args and Path(args[0]).name in ENVELOPES:
        args = args[1:]
        while args and (args[0].startswith("-") or re.fullmatch(r"[\d.]+[smhd]?", args[0])):
            args = args[1:]
        args = command_head(args)
    return args


def suite_ou_build(tokens: list[str]) -> bool:
    """Se o trecho roda suíte ou build. Na dúvida, não."""
    args = sem_envelope(tokens)
    if not args:
        return False
    nome, resto = Path(args[0]).name, args[1:]
    if nome in {"bash", "sh"} and len(resto) > 1 and resto[0] in {"-c", "-lc"}:
        return roda_suite(resto[1])
    if nome in GERENTES | {"npx", "bunx"}:
        while resto and (resto[0].startswith("-") or resto[0] in {"exec", "dlx"}):
            resto = resto[1:]
        if not resto:
            return False
        if nome in GERENTES:
            if resto[0] in {"test", "t"}:
                return not SO_CONSULTA & set(resto)
            if resto[0] == "run":
                alvo = resto[1] if len(resto) > 1 else ""
                return re.fullmatch(r"(test|build|e2e)(:.*)?", alvo) is not None
        nome, resto = Path(resto[0]).name, resto[1:]
    if SO_CONSULTA & set(resto):
        return False
    return (
        nome == "vitest"
        or (nome == "playwright" and resto[:1] == ["test"])
        or (nome == "next" and resto[:1] == ["build"])
    )


def roda_suite(command: str) -> bool:
    # Corpo de heredoc é texto, não comando: só se lê até a linha que o abre.
    linhas = []
    for linha in command.replace("\\\n", " ").split("\n"):
        linhas.append(linha)
        if "<<" in linha:
            break
    try:
        lexer = shlex.shlex("\n".join(linhas), posix=True, punctuation_chars=";&|()\n")
        lexer.whitespace = " \t\r"
        lexer.whitespace_split = True
        lexer.commenters = ""
        parte: list[str] = []
        for token in [*lexer, ";"]:
            if token and all(char in ";&|()\n" for char in token):
                if suite_ou_build(parte):
                    return True
                parte = []
            else:
                parte.append(token)
    except ValueError:
        return False
    return False


RECUSA_BOT = "Bot não abre WORKER. Abra um SUPERVISOR, ou mande o pedido ao que já está na tarefa."


def registra_excecao(event: dict, fala: str) -> bool:
    destino = Path(os.environ.get("FABRICA_EXCECOES") or Path.home() / ".local/state/fabrica/excecoes_do_dono.jsonl")
    try:
        destino.parent.mkdir(parents=True, exist_ok=True)
        with open(destino, "a", encoding="utf-8") as arquivo:
            item = {"hora": int(time.time()), "sessao": event.get("session_id"), "pasta": event.get("cwd"), "fala": fala}
            arquivo.write(json.dumps(item, ensure_ascii=False) + "\n")
        return True
    except OSError:
        return False  # exceção sem registro não vale


def bot_abre_worker(event: dict) -> str | None:
    """Sessão na pasta de um bot só abre SUPERVISOR (lição 126). Vale em toda pasta, fora do escopo também."""
    data = event.get("tool_input")
    command = data.get("command") if isinstance(data, dict) else None
    cwd = event.get("cwd")
    if event.get("tool_name") not in {"Bash", "bash"} or not isinstance(command, str) or "worker-start" not in command:
        return None
    bots = Path(os.environ.get("FABRICA_PASTA_BOTS") or Path.home() / ".orca/bots")
    if not isinstance(cwd, str) or not dentro_das_pastas(event, [str(bots)]) or Path(cwd).resolve() == bots.resolve():
        return None
    try:
        comandos = partes(command)
    except ValueError:
        return RECUSA_BOT
    for atual in comandos:
        if not worker_start(atual) or {"--help", "-h"} & set(atual):
            continue
        if spec_role(spec_from_tokens(atual, cwd)) not in {None, "worker"}:
            continue
        fala = next((t.split("=", 1)[1].strip() for t in atual if t.startswith("EXCECAO_DO_DONO=")), "")
        if not (fala and registra_excecao(event, fala)):
            ilegivel = spec_ilegivel(atual, cwd)
            return f"{RECUSA_BOT} Também {ilegivel}." if ilegivel else RECUSA_BOT
    return None


def nasceu_worker(transcript: object) -> bool:
    """A primeira mensagem da conversa diz `Papel: worker`."""
    if not isinstance(transcript, str):
        return False
    with open(transcript, encoding="utf-8", errors="replace") as arquivo:
        for linha in arquivo:
            item = json.loads(linha)
            if item.get("type") != "user":
                continue
            conteudo = item.get("message", {}).get("content")
            if isinstance(conteudo, list):
                conteudo = "\n".join(str(p.get("text", "")) for p in conteudo if isinstance(p, dict))
            return re.search(r"(?im)^\s*Papel:\s*worker\b", str(conteudo)) is not None
    return False


def sessao_de_supervisor(event: dict) -> bool:
    """Só com prova: sessão registrada como supervisora e nunca como executora. Na dúvida, não."""
    sessao = event.get("session_id")
    if not isinstance(sessao, str) or not sessao or event.get("agent_id"):
        return False  # agent_id: a chamada vem de um WORKER da ferramenta Agent
    registro = os.environ.get("CVG_NASCIMENTOS") or Path.home() / ".local/state/fabrica/nascimentos.jsonl"
    papeis = set()
    try:
        with open(registro, encoding="utf-8", errors="replace") as arquivo:
            for linha in arquivo:
                if sessao in linha:
                    try:
                        item = json.loads(linha)
                    except ValueError:
                        continue
                    if isinstance(item, dict) and item.get("sessao") == sessao:
                        papeis.add(item.get("papel"))
        # WORKER da Orca que rodou um comando com spec fica registrado como supervisor: a conversa desfaz.
        return papeis == {"supervisor"} and not nasceu_worker(event.get("transcript_path"))
    except (OSError, ValueError, AttributeError):
        return False


def checa(event: dict) -> str | None:
    tool = event.get("tool_name")
    if tool not in {"Bash", "bash"}:
        return None
    data = event.get("tool_input")
    command = data.get("command") if isinstance(data, dict) else None
    if not isinstance(command, str) or not command.strip():
        return "comando Bash ausente ou vazio"
    if roda_suite(command) and sessao_de_supervisor(event):
        return RECUSA_SUPERVISOR
    try:
        parts = partes(command)
    except ValueError:
        return None
    for tokens in parts:
        if worker_start(tokens):
            if is_worker_target(tokens, event.get("target_registration"), event.get("cwd")):
                ilegivel = spec_ilegivel(tokens, event.get("cwd"))
                if ilegivel:
                    return f"worker-start: {ilegivel}"
                reason = check_worker_start(tokens, event.get("cwd"))
                if reason:
                    if spec_role(spec_from_tokens(tokens, event.get("cwd"))) is None:
                        reason += " (falta a linha Papel: na spec; sem ela vale como WORKER)"
                    return reason
        elif claude_command(tokens):
            registration_kind = target_kind(event.get("target_registration"))
            # Keep the established non-interactive worker guard for legacy
            # events that lack dispatch registration. A trusted non-worker
            # target always takes precedence over the caller's role.
            legacy_worker_print = (
                registration_kind is None
                and str(event.get("role", "worker")).strip().lower() == "worker"
                and ("-p" in command_head(tokens)[1:] or "--print" in command_head(tokens)[1:])
            )
            if registration_kind == "worker" or legacy_worker_print:
                model = (option(tokens, "--model") or "").lower()
                effort = (option(tokens, "--effort") or "").lower()
                if registration_kind == "worker":
                    reason = check_claude_worker(tokens)
                    if reason:
                        return reason
                elif "opus" in model or ("sonnet" in model and effort not in SONNET_ESFORCOS):
                    return "Claude -p: modelo não permitido para WORKER"
    return None


def dentro_das_pastas(event: dict, pastas: list[str]) -> bool:
    cwd = event.get("cwd")
    if not isinstance(cwd, str) or not Path(cwd).is_absolute():
        return False
    try:
        atual = Path(cwd).resolve()
        return any(atual.is_relative_to(Path(pasta).resolve()) for pasta in pastas)
    except (OSError, RuntimeError):
        return False


def main() -> int:
    pastas = sys.argv[1:]
    try:
        event = json.load(sys.stdin)
        reason = bot_abre_worker(event) if isinstance(event, dict) else None
        if not reason and pastas and (not isinstance(event, dict) or not dentro_das_pastas(event, pastas)):
            return 0
        if not isinstance(event, dict):
            print(json.dumps(resposta("evento PreToolUse inválido"), ensure_ascii=False))
            return 0
        reason = reason or checa(event)
    except (json.JSONDecodeError, UnicodeDecodeError):
        # Sem JSON não há cwd verificável; com escopo configurado, não bloqueie
        # sessões que podem estar fora das pastas da aplicação.
        if pastas:
            return 0
        print(json.dumps(resposta("JSON do evento PreToolUse inválido"), ensure_ascii=False))
        return 0
    if reason:
        print(json.dumps(resposta(reason), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
