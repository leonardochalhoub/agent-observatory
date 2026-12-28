#!/usr/bin/env python3
"""Pre-exec local para impedir workers com configuração fora da política."""
from __future__ import annotations

import json
import os
import re
import shlex
import sys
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


def segmentos(command: str) -> list[list[str]]:
    lexer = shlex.shlex(command, posix=True, punctuation_chars=";&|")
    lexer.whitespace_split = True
    lexer.commenters = "#"
    tokens = list(lexer)
    result: list[list[str]] = [[]]
    for token in tokens:
        if token and all(char in ";&|" for char in token):
            if result[-1]:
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
    args = command_head(tokens)
    if len(args) < 3:
        return False
    return (
        Path(args[0]).name in {"orca", "orca-ide"}
        and args[1:3] == ["orchestration", "worker-start"]
    )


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


def spec_role(spec: str | None) -> str | None:
    if not spec:
        return None
    match = re.search(r"(?im)^\s*Papel:\s*(worker|supervisor|designer)\b", spec)
    return match.group(1).lower() if match else None


def is_worker_target(tokens: list[str], registration: object, cwd: str | None = None) -> bool:
    registered = target_kind(registration)
    if registered in {"worker", "supervisor", "designer"}:
        return registered == "worker"
    return spec_role(spec_from_tokens(tokens, cwd)) == "worker"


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


def checa(event: dict) -> str | None:
    tool = event.get("tool_name")
    if tool not in {"Bash", "bash"}:
        return None
    data = event.get("tool_input")
    command = data.get("command") if isinstance(data, dict) else None
    if not isinstance(command, str) or not command.strip():
        return "comando Bash ausente ou vazio"
    try:
        parts = segmentos(command)
    except ValueError:
        return None
    for tokens in parts:
        if worker_start(tokens):
            if is_worker_target(tokens, event.get("target_registration"), event.get("cwd")):
                reason = check_worker_start(tokens, event.get("cwd"))
                if reason:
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
        if pastas and (not isinstance(event, dict) or not dentro_das_pastas(event, pastas)):
            return 0
        if not isinstance(event, dict):
            print(json.dumps(resposta("evento PreToolUse inválido"), ensure_ascii=False))
            return 0
        reason = checa(event)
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
