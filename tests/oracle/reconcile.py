"""Segundo leitor independente: relê os transcripts e recalcula tokens e equivalente por sessão.

Uso: python tests/oracle/reconcile.py --config observatory.json [--json]
Só stdlib; tabela de preços própria, transcrita das páginas oficiais (DESIGN, 2026-12-12).
"""

import argparse
import fnmatch
import json
import os
import sys
from datetime import datetime, timezone
from fractions import Fraction

CATEGORIES = ("input", "output", "cacheWriteShort", "cacheWriteLong", "cacheRead")

# US$ por milhão: (prompt mínimo, input, write curto, write longo, read, output)
PRICES = {
    ("anthropic", "claude-opus-5-5", "standard"): [(0, "4", "5", "8", "0.20", "20")],
    ("anthropic", "claude-opus-5", "standard"): [(0, "5", "6.25", "10", "0.50", "25")],
    ("anthropic", "claude-sonnet-5-5", "standard"): [(0, "2", "2.50", "4", "0.10", "10")],
    ("anthropic", "claude-haiku-5-5", "standard"): [
        (0, "0.10", "0.125", "0.20", "0.01", "0.50"),
        (100_001, "0.50", "0.625", "1", "0.05", "2.50"),
    ],
    ("openai", "gpt-6.3-astra", "standard"): [
        (0, "8", "10", "20", "0.40", "40"),
        (272_001, "16", "20", "40", "0.80", "60"),
    ],
}
# fast não entra: a página não publica preço de cache, então chamada fast é "sem dado".
VALID_FROM = "2026-01-01"


def nano_usd(call):
    """Equivalente em nano-dólares (inteiro) ou None."""
    t = call["tokens"]
    if any(t[k] is None for k in CATEGORIES):
        return None
    tiers = PRICES.get((call["provider"], call["model"], call["speed"] or "standard"))
    if not tiers or not call["ts"] or call["ts"][:10] < VALID_FROM:  # sem instante não há preço; data UTC
        return None
    prompt = t["input"] + t["cacheWriteShort"] + t["cacheWriteLong"] + t["cacheRead"]
    _, p_in, p_ws, p_wl, p_read, p_out = max((r for r in tiers if r[0] <= prompt), key=lambda r: r[0])
    total = sum(
        t[k] * Fraction(p) * 1000
        for k, p in zip(("input", "cacheWriteShort", "cacheWriteLong", "cacheRead", "output"), (p_in, p_ws, p_wl, p_read, p_out))
    )
    if call["geo"] == "us" and call["provider"] == "anthropic":
        total *= Fraction(11, 10)
    return round(total)


def parse_ts(text):
    try:
        at = datetime.fromisoformat(text.replace("Z", "+00:00"))
        if at.tzinfo is None:  # sem fuso não é um instante
            return None
        at = at.astimezone(timezone.utc)
    except (AttributeError, TypeError, ValueError, OverflowError):
        return None
    return at.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def records(path):
    """Só linhas terminadas em \\n; JSON inválido é ignorado."""
    with open(path, "rb") as handle:
        for raw in handle:
            if not raw.endswith(b"\n"):
                break
            try:
                row = json.loads(raw.decode("utf-8", errors="replace"))
            except (ValueError, RecursionError):
                continue
            if isinstance(row, dict):
                yield row


def files_under(root, *parts):
    """Arquivos cujo caminho relativo casa com `parts` (um padrão por nível; sem parts, *.jsonl em qualquer nível).

    Não desce em diretório que é symlink e descarta arquivo cujo realpath sai da raiz.
    """
    real_root = os.path.realpath(root)
    found = []
    for folder, _, names in os.walk(root, followlinks=False):
        for name in names:
            path = os.path.join(folder, name)
            rel = os.path.relpath(path, root).split(os.sep)
            if parts:
                matches = len(rel) == len(parts) and all(map(fnmatch.fnmatchcase, rel, parts))
            else:
                matches = name.endswith(".jsonl")
            if matches and os.path.isfile(path) and os.path.realpath(path).startswith(real_root + os.sep):
                found.append(path)
    return sorted(found)


def new_session(project):
    return {"project": project, "startedAt": None, "endedAt": None}


def stamp(session, ts):
    if ts:
        session["startedAt"] = min(session["startedAt"] or ts, ts)
        session["endedAt"] = max(session["endedAt"] or ts, ts)


def number(value):
    return value if isinstance(value, int) and not isinstance(value, bool) and value >= 0 else None


def text(value):
    """Só string vira modelo/id/speed; o resto (lista, objeto, número) é ausência."""
    return value if isinstance(value, str) else None


def claude_tokens(usage):
    detail = usage.get("cache_creation")
    if isinstance(detail, dict):  # campo ausente dentro do objeto é null, não 0
        short = number(detail.get("ephemeral_5m_input_tokens"))
        long = number(detail.get("ephemeral_1h_input_tokens"))
    else:
        short = number(usage.get("cache_creation_input_tokens"))
        long = None if short is None else 0
    return {
        "input": number(usage.get("input_tokens")),
        "output": number(usage.get("output_tokens")),
        "cacheWriteShort": short,
        "cacheWriteLong": long,
        "cacheRead": number(usage.get("cache_read_input_tokens")),
    }


def merge(calls, key, new):
    """Chamada repetida (message.id / response_id): maior valor não nulo por categoria."""
    call = calls.setdefault(key, new)
    if call is new:
        return
    call["ts"] = call["ts"] or new["ts"]
    for name, value in new["tokens"].items():
        if value is not None:
            call["tokens"][name] = value if call["tokens"][name] is None else max(call["tokens"][name], value)


def read_claude(root, sessions, calls):
    # principais primeiro, depois subagentes: a chamada repetida fica com quem apareceu primeiro
    paths = files_under(root, "*", "*.jsonl") + files_under(root, "*", "*", "subagents", "agent-*.jsonl")
    for path in paths:
        project = os.path.relpath(path, root).split(os.sep)[0]
        sid = os.path.basename(path)[: -len(".jsonl")]
        for row in records(path):
            session = sessions.setdefault(sid, new_session(project))
            ts = parse_ts(row.get("timestamp"))
            stamp(session, ts)
            message = row.get("message")
            if row.get("type") != "assistant" or not isinstance(message, dict):
                continue
            usage, model, mid = message.get("usage"), text(message.get("model")), text(message.get("id"))
            if not isinstance(usage, dict) or not mid or model == "<synthetic>":
                continue
            merge(calls, ("claude", mid), {"provider": "anthropic", "session": sid, "model": model, "ts": ts, "tokens": claude_tokens(usage),
                                           "speed": text(usage.get("speed")), "geo": text(usage.get("inference_geo"))})


def codex_tokens(usage):
    """Categorias disjuntas; incoerente, negativo ou incompleto vira tudo None."""
    bad = dict.fromkeys(CATEGORIES)
    if not isinstance(usage, dict):
        return bad
    keys = ("input_tokens", "cached_input_tokens", "cache_write_input_tokens", "output_tokens", "total_tokens")
    values = [number(usage.get(k)) for k in keys]
    if any(v is None for v in values):
        return bad
    raw_input, cached, write, output, total = values
    fresh = raw_input - cached - write
    if fresh < 0 or fresh + output + write + cached != total:
        return bad
    return {"input": fresh, "output": output, "cacheWriteShort": write, "cacheWriteLong": 0, "cacheRead": cached}


def read_codex(roots, sessions, calls):
    for root in roots:
        for path in files_under(root):
            rows = list(records(path))
            meta = next((r.get("payload") for r in rows if r.get("type") == "session_meta"), None)
            if not isinstance(meta, dict) or not text(meta.get("session_id")):
                continue
            sid = meta["session_id"]
            project = os.path.basename(str(meta.get("cwd") or "").rstrip("/"))
            session = sessions.setdefault(sid, new_session(project))
            has_records = any(r.get("type") == "token_usage_record" for r in rows)
            model = None
            for row in rows:
                ts = parse_ts(row.get("timestamp"))
                stamp(session, ts)
                payload = row.get("payload")
                if not isinstance(payload, dict):
                    continue
                if row.get("type") == "turn_context":
                    model = text(payload.get("model")) or model
                elif row.get("type") == "token_usage_record" and text(payload.get("response_id")):
                    key = ("codex", payload["response_id"])
                    merge(calls, key, {"provider": "openai", "session": sid, "model": text(payload.get("model")) or model, "ts": ts,
                                       "tokens": codex_tokens(payload.get("usage")), "speed": None, "geo": None})
                elif not has_records and row.get("type") == "event_msg" and payload.get("type") == "token_count" and isinstance(payload.get("info"), dict):
                    info = payload["info"]
                    cumulative = info.get("total_token_usage")
                    if not isinstance(cumulative, dict) or not number(cumulative.get("total_tokens")):  # sem acumulado, ou zerado, não há chamada (Decision 13)
                        continue
                    key = ("codex-count", sid, json.dumps(cumulative, sort_keys=True))  # só conta quando muda
                    calls.setdefault(key, {"provider": "openai", "session": sid, "model": model, "ts": ts,
                                           "tokens": codex_tokens(info.get("last_token_usage")), "speed": None, "geo": None})


def summarize(sessions, calls):
    by_session = {}
    for call in calls.values():
        by_session.setdefault(call["session"], []).append(call)
    result = {}
    for sid, session in sorted(sessions.items()):
        own = by_session.get(sid, [])
        tokens = {}
        for key in CATEGORIES:
            present = [c["tokens"][key] for c in own if c["tokens"][key] is not None]
            tokens[key] = sum(present) if present else None
        present = [v for v in tokens.values() if v is not None]
        tokens["total"] = sum(present) if present else None
        priced = [v for v in map(nano_usd, own) if v is not None]
        result[sid] = {
            "project": session["project"],
            "calls": len(own),
            "tokens": tokens,
            "nanoUsd": sum(priced) if priced else None,
            "missing": len(own) - len(priced),
            "startedAt": session["startedAt"],
            "endedAt": session["endedAt"],
        }
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", required=True)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    with open(args.config, encoding="utf-8") as handle:
        config = json.load(handle)
    sessions, calls = {}, {}
    read_claude(os.path.expanduser(config["claude_projects"]), sessions, calls)
    read_codex([os.path.expanduser(r) for r in config["codex_roots"]], sessions, calls)
    result = summarize(sessions, calls)
    if args.json:
        json.dump({"sessions": result}, sys.stdout, indent=1, sort_keys=True)
        print()
        return
    for sid, s in result.items():
        usd = "sem dado" if s["nanoUsd"] is None else f"{s['nanoUsd'] / 1e9:.9f}"
        print(f"{sid}\t{s['project']}\tchamadas={s['calls']}\ttokens={s['tokens']['total']}\tUS$={usd}\tsem_dado={s['missing']}")


if __name__ == "__main__":
    main()
