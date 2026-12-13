#!/usr/bin/env python3
"""Trava de contexto: mede uma sessão do Claude Code e serve de hook.

Uso: context_guard.py <transcript.jsonl>   imprime os tokens de contexto
     context_guard.py --hook               lê o JSON do hook no stdin
"""
import json
import os
import sys

WARN = 160_000
BLOCK = 200_000
# Bash fica de fora de propósito: o texto do comando não é analisado.
BLOCKED_TOOLS = ("Agent", "Task", "Workflow", "CronCreate", "RemoteTrigger")
USAGE_KEYS = ("input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens")


def reversed_lines(path, chunk_size=1 << 16):
    """Linhas do arquivo, da última para a primeira, sem carregá-lo inteiro."""
    with open(path, "rb") as f:
        pos = f.seek(0, os.SEEK_END)
        tail = []  # pedaços da linha ainda sem começo, do fim para o início
        while pos > 0:
            size = min(chunk_size, pos)
            pos -= size
            f.seek(pos)
            parts = f.read(size).split(b"\n")
            if len(parts) > 1:
                yield b"".join([parts[-1], *reversed(tail)])
                yield from reversed(parts[1:-1])
                tail = []
            tail.append(parts[0])
        yield b"".join(reversed(tail))


def is_count(value):
    return type(value) is int and value >= 0


def measurements(path, sidechain):
    """(message_id, tokens) do mais recente ao mais antigo.

    Uma compactação sai como (None, postTokens); tokens é None se não der para medir.
    """
    for raw in reversed_lines(path):
        try:
            line = json.loads(raw)
            if line.get("isSidechain") and not sidechain:
                continue
            if line.get("type") == "system" and line.get("subtype") == "compact_boundary":
                meta = line.get("compactMetadata")
                post = meta.get("postTokens") if isinstance(meta, dict) else None
                yield None, post if is_count(post) else None
            elif line.get("type") == "assistant":
                message = line["message"]
                if message.get("model") == "<synthetic>":
                    continue
                counts = [message["usage"][key] for key in USAGE_KEYS]
                if all(map(is_count, counts)) and sum(counts) > 0:
                    yield message.get("id"), sum(counts)
        except (ValueError, KeyError, TypeError, AttributeError, RecursionError):
            continue  # linha inválida ou incompleta


def is_dispatched(path):
    """A primeira mensagem de usuário é de executor do cvg loop ou de worker do Orca?"""
    with open(path, "rb") as f:
        for raw in f:
            try:
                line = json.loads(raw)
                if line.get("type") != "user" or line.get("isMeta") or line.get("isSidechain"):
                    continue
            except (ValueError, AttributeError, RecursionError):
                continue
            # só esta mensagem conta; formato inesperado sobe e o hook falha aberto
            text = line["message"]["content"]
            if isinstance(text, list):
                text = "".join(b["text"] for b in text if b.get("type") == "text")
            return text.startswith("You are executing ONE Converge task") or (
                text.startswith("You are working inside Orca") and "You are a dispatched worker" in text)
    return False


def hook(data):
    """Devolve o hookSpecificOutput, ou None para ficar em silêncio."""
    event = data.get("hook_event_name")
    if event not in ("PreToolUse", "UserPromptSubmit"):
        return None
    tool = data.get("tool_name")
    if event == "PreToolUse" and (not isinstance(tool, str) or not tool):
        return None
    path = data["transcript_path"]
    if not isinstance(path, str):
        return None
    subagent = "agent_id" in data
    if subagent:
        agent = data["agent_id"]
        if not isinstance(agent, str) or not agent:
            return None
        path = os.path.join(path.removesuffix(".jsonl"), "subagents", f"agent-{agent}.jsonl")

    history = measurements(path, sidechain=subagent)
    last_id, total = next(history, (None, None))
    if total is None or total < WARN:
        return None
    # o limite é de supervisor e worker; sessão interativa fica em silêncio
    if not subagent and not is_dispatched(path):
        return None

    handoff = ("faça a passagem (HANDOFF) e não abra worker novo. "
               "Salvar, commitar e reportar continuam livres.")
    out = {"hookEventName": event}
    if event == "PreToolUse":
        if total >= BLOCK and tool in BLOCKED_TOOLS:
            out["permissionDecision"] = "deny"
            out["permissionDecisionReason"] = f"Contexto em {total} tokens (limite 200k): {handoff}"
            return out
        previous = next((tokens for mid, tokens in history if mid is None or mid != last_id), None)
        if previous is not None and previous >= WARN and previous // 10_000 == total // 10_000:
            return None

    advice = handoff if total >= BLOCK else "prepare a passagem (HANDOFF) antes de chegar a 200k."
    out["additionalContext"] = f"Contexto em {total} tokens, acima do aviso de 160k: {advice}"
    return out


def main(argv):
    if argv == ["--hook"]:
        try:
            out = hook(json.load(sys.stdin))
            if out:
                print(json.dumps({"hookSpecificOutput": out}))
        except Exception:  # falha aberto: o hook nunca pode travar a sessão
            pass
        return 0
    try:
        _, total = next(measurements(argv[0], sidechain=False))
    except (IndexError, OSError, StopIteration):
        return 1
    if total is None:
        return 1
    print(total)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
