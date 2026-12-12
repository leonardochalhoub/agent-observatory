"""Gate do supervisor: achados do juiz transformados em checagem (fixtures-oraculo-v2)."""
import json, pathlib, subprocess, sys, tempfile
errors = []
# 1. make.ts não apaga o que não é dele (recusar o destino também vale)
with tempfile.TemporaryDirectory() as d:
    for rel in ["bin/alheio.txt", "claude/alheio.txt", "codex/alheio.txt", "fabrica/alheio.txt", "outro.txt"]:
        f = pathlib.Path(d, rel); f.parent.mkdir(exist_ok=True); f.write_text("x")
    subprocess.run(["node", "tests/fixtures/make.ts", d], capture_output=True)
    for rel in ["bin/alheio.txt", "claude/alheio.txt", "codex/alheio.txt", "fabrica/alheio.txt", "outro.txt"]:
        if not pathlib.Path(d, rel).exists(): errors.append(f"make.ts apagou {rel}")
# 2. fallback Codex sem acumulado não gera chamada
with tempfile.TemporaryDirectory() as d:
    day = pathlib.Path(d, "codex", "2026", "12", "12"); day.mkdir(parents=True)
    use = {"input_tokens": 10, "cached_input_tokens": 0, "cache_write_input_tokens": 0, "output_tokens": 1, "reasoning_output_tokens": 0, "total_tokens": 11}
    rows = [{"timestamp": "2026-12-12T10:00:00Z", "type": "session_meta", "payload": {"session_id": "semacc", "id": "semacc", "cwd": "/x/f-codex"}},
            {"timestamp": "2026-12-12T10:00:01Z", "type": "turn_context", "payload": {"model": "gpt-6.3-astra"}},
            {"timestamp": "2026-12-12T10:00:02Z", "type": "event_msg", "payload": {"type": "token_count", "info": {"last_token_usage": use}}},
            {"timestamp": "2026-12-12T10:00:03Z", "type": "event_msg", "payload": {"type": "token_count", "info": {"total_token_usage": {k: 0 for k in use}, "last_token_usage": {k: 0 for k in use}}}},
            {"timestamp": "2026-12-12T10:00:04Z", "type": "event_msg", "payload": {"type": "token_count", "info": {"total_token_usage": use, "last_token_usage": use}}}]
    (day / "rollout-semacc.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    pathlib.Path(d, "claude").mkdir()
    cfg = {"port": 4317, "claude_projects": f"{d}/claude", "codex_roots": [f"{d}/codex"], "factory_repos": [], "orca_bin": None,
           "default_project_filter": [], "timezone": "America/Sao_Paulo", "max_body_bytes": 32768, "billing_override": {}}
    pathlib.Path(d, "observatory.json").write_text(json.dumps(cfg))
    r = subprocess.run([sys.executable, "-I", "tests/oracle/reconcile.py", "--config", f"{d}/observatory.json", "--json"], capture_output=True, text=True)
    if r.returncode: errors.append("oráculo falhou no fallback: " + r.stderr[-300:])
    elif json.loads(r.stdout)["sessions"].get("semacc", {}).get("calls") != 1: errors.append("fallback: só o acumulado que muda (e não zero) é chamada; esperado 1")
# 3. valores por chamada do Codex declarados à mão
calls = json.loads(pathlib.Path("tests/fixtures/expected.json").read_text()).get("codexCalls", {})
keys = {"input", "output", "cacheWriteShort", "cacheRead", "total", "nanoUsd"}
sessions = json.loads(pathlib.Path("tests/fixtures/expected.json").read_text())["sessions"]
cx = [v for k, v in sessions.items() if "f-codex" in v["project"] and k not in ("codex-caller", "codex-exec")]  # as duas excluídas são do Claude
if sum(v["calls"] for v in cx) != len(calls): errors.append(f"codexCalls não cobre todas as chamadas: {len(calls)}")
for k in ["input", "output", "total"]:
    if sum(c[k] or 0 for c in calls.values()) != sum(v["tokens"][k] or 0 for v in cx): errors.append(f"codexCalls.{k} não soma o total das sessões")
if len(calls) < 5 or any(not keys <= set(v) for v in calls.values()): errors.append(f"expected.codexCalls incompleto ({len(calls)})")
if errors: print("\n".join(errors)); sys.exit(1)
print("achados fechados")
