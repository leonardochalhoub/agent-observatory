"""Supervisor da fábrica: despacho, gates fora do executor, juiz, ledger e commit.

  step.py start  <slug>                      gera e assina o spec, commita e emite o handoff
  step.py finish <slug> --agent <id> [--note T] [--human N]
                                             gates (taskspec accept) -> juiz Codex -> ledger -> commit se aceito
      --base <sha>                           julga também o que já foi commitado como wip desde <sha>
"""
import argparse, datetime, glob, json, os, pathlib, shutil, subprocess, sys
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parents[2]
os.chdir(ROOT)
STATE = ROOT / "data" / "factory"
RUNS = ROOT / "factory" / "runs.jsonl"
SP = ZoneInfo("America/Sao_Paulo")
MAX_ATTEMPTS = 3
TRAILER = "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"

def now(): return datetime.datetime.now(SP).isoformat(timespec="seconds")
def sh(*a, **k): return subprocess.run(a, capture_output=True, text=True, **k)
def spec(slug): return f"tasks/T-20261212-{slug}.md"
def commit(msg, paths):
    sh("git", "add", "-A", "--", *paths, check=True)
    if sh("git", "diff", "--cached", "--quiet").returncode: sh("git", "commit", "-qm", f"{msg}\n\n{TRAILER}", check=True)

def start(slug):
    STATE.mkdir(parents=True, exist_ok=True)
    st = STATE / f"{slug}.json"
    if not st.exists():
        subprocess.run([sys.executable, "-I", "factory/bin/make-specs.py", slug], check=True)
        g = sh("taskspec", "gate", "--stamp", spec(slug))
        print(g.stdout[-900:])
        if g.returncode: sys.exit("gate recusou o spec")
        commit(f"factory: spec {slug}", ["tasks", "factory"])
        h = sh("taskspec", "handoff", spec(slug), "--backend", "claude", "--out", str(STATE / f"{slug}.handoff.json"))
        print(h.stdout[-500:], h.stderr[-500:])
        st.write_text(json.dumps({"passes": 0, "started_at": now(), "human": 0}))
    print(f"DISPATCH {spec(slug)}")

def agent_tokens(agent_id):
    hits = glob.glob(os.path.expanduser(f"~/.claude/projects/*/*/subagents/agent-{agent_id}.jsonl"))
    if not hits: return None, None
    usage, model = {}, None
    for line in open(hits[0], encoding="utf-8"):
        try: o = json.loads(line)
        except ValueError: continue
        m = o.get("message")
        if o.get("type") == "assistant" and isinstance(m, dict) and m.get("usage") and m.get("model") != "<synthetic>":
            usage[m["id"]], model = m["usage"], m["model"]
    keys = {"input": "input_tokens", "output": "output_tokens", "cache_write": "cache_creation_input_tokens", "cache_read": "cache_read_input_tokens"}
    return {k: sum(u.get(v) or 0 for u in usage.values()) for k, v in keys.items()}, model

def judge(slug, base=None):
    """Codex, somente leitura. Devolve (verify, achados, tokens, modelo)."""
    schema = STATE / "verdict.schema.json"
    schema.write_text(json.dumps({"type": "object", "additionalProperties": False, "required": ["verdict", "findings"], "properties": {
        "verdict": {"type": "string", "enum": ["UPHELD", "REFUTED"]},
        "findings": {"type": "array", "items": {"type": "string"}}}}))
    changed = sh("git", "status", "--porcelain", "--untracked-files=all").stdout
    scope = "as mudanças ainda não commitadas listadas abaixo (use git diff e leia os arquivos novos)"
    if base:
        changed = sh("git", "diff", "--name-status", base, "--", "src", "scripts", "tests", "package.json", "README.md").stdout + changed
        scope = f"as mudanças desde o commit {base} listadas abaixo, commitadas como wip e ainda não aceitas, mais o que não foi commitado (use git diff {base} e leia os arquivos novos)"
    prompt = (f"Você é o juiz independente de uma tarefa. Somente leitura. Leia {spec(slug)}, o CONTRACT, DESIGN e EVALS em .claude/sdd/features/ "
              f"e revise {scope}. Os gates já passaram; procure o que eles não pegam: "
              "asserções vazias ou que não provam o critério, código que só satisfaz o teste, contagem dupla, vazamento de segredo, leitura fora das raízes, desvio do CONTRACT. "
              "Se o spec tiver uma 'Lista fechada de propriedades', julgue contra ela: refute se alguma propriedade não for provada, citando o número; uma lacuna real fora da lista também refuta e deve começar com LACUNA-NOVA. REFUTED somente para defeito que, no uso real deste painel local de um único usuário, produz número ou arquitetura errados, vaza segredo, perde dados, abre acesso indevido ou faz um eval passar sem provar o critério. Bordas que exigem adulteração proposital dos próprios arquivos de teste vão como observação, com UPHELD. Todo defeito que leve o usuário a confiar em número ou arquitetura errada é bloqueante. O que não é bloqueante começa com 'obs:' e não muda o veredito. No máximo 6 achados, cada um com arquivo:linha. Ignore estilo.\n\n" + changed[:6000])
    crit = ROOT / "factory" / "criteria.json"  # critério do dono por tarefa; sem entrada vale o prompt acima
    if crit.exists() and (override := json.loads(crit.read_text()).get(slug)):
        prompt = prompt.replace("\n\n" + changed[:6000], "") + "\n\n" + override + "\n\n" + changed[:6000]
    out = STATE / f"{slug}.verdict.json"
    out.unlink(missing_ok=True)
    try:
        r = subprocess.run(["codex", "exec", "--sandbox", "read-only", "--json", "--output-schema", str(schema), "-o", str(out), "-"],
                           input=prompt, capture_output=True, text=True, timeout=900)
        v = json.loads(out.read_text())
    except (OSError, ValueError, subprocess.TimeoutExpired) as e:
        return "UNAVAILABLE", [str(e)[:200]], None, "codex"
    tokens = None
    for line in r.stdout.splitlines():
        try: o = json.loads(line)
        except ValueError: continue
        if o.get("type") == "turn.completed" and o.get("usage"):
            u = o["usage"]
            tokens = {"input_total": u.get("input_tokens"), "cached_input": u.get("cached_input_tokens"), "output": u.get("output_tokens")}
    return v["verdict"], v["findings"], tokens, "codex"

def finish(slug, agent, note, human, base, executor, model_name):
    st_path = STATE / f"{slug}.json"
    st = json.loads(st_path.read_text())
    st["passes"] += 1
    st["human"] += human
    tokens, model = agent_tokens(agent) if agent else (None, model_name)
    # o handoff é reemitido sobre o HEAD atual: commits do supervisor (ledger) não contam no raio da tarefa
    commit(f"factory: supervisor antes do aceite de {slug}", ["factory", ".claude/sdd", "tasks/.plans", "tasks/_metrics.jsonl", "tasks/_state.yaml"])
    h = sh("taskspec", "handoff", spec(slug), "--backend", "claude", "--out", str(STATE / f"{slug}.handoff.json"), "--force")
    if h.returncode: sys.exit(h.stdout + h.stderr)
    acc = sh("taskspec", "accept", "--handoff", str(STATE / f"{slug}.handoff.json"), "--stamp", spec(slug), timeout=1800)
    gates_ok = acc.returncode == 0
    (STATE / f"{slug}.accept.log").write_text(acc.stdout + acc.stderr)
    verify, findings, jtok, jmodel = ("SKIPPED", [], None, None)
    if gates_ok: verify, findings, jtok, jmodel = judge(slug, base)
    accepted = gates_ok and verify == "UPHELD"
    state = "SETTLED" if accepted else ("EXHAUSTED" if st["passes"] >= MAX_ATTEMPTS else "BLOCKED")
    passes = st["passes"]
    if verify == "UNAVAILABLE":  # juiz fora do ar (cota, timeout): não é um passe
        state, verify, jmodel, findings = "AWAITING_JUDGE", None, None, []
        st["passes"] -= 1
    ended = now()
    prev = {"fixtures-oraculo-v2": "fixtures-oraculo", "fixtures-oraculo-v3": "fixtures-oraculo-v2"}.get(slug)
    m = __import__("re").match(r"(.*)-v(\d+)$", slug)
    if m and not prev: prev = m[1] if m[2] == "2" else f"{m[1]}-v{int(m[2])-1}"
    row = {"supersedes": prev, "task": slug, "task_id": f"T-20261212-{slug}", "executor": executor, "agent_id": agent, "model": model,
           "judge": jmodel, "state": state, "verify": verify, "gates": "pass" if gates_ok else "fail", "accepted": accepted,
           "accepted_by": "gates+juiz" if accepted else None,
           "passes": passes, "started_at": st.get("attempt_started_at") or st["started_at"], "ended_at": ended,
           "duration_s": int((datetime.datetime.fromisoformat(ended) - datetime.datetime.fromisoformat(st.get("attempt_started_at") or st["started_at"])).total_seconds()),
           "tokens": {"executor": tokens, "judge": jtok}, "human_interventions": st["human"], "findings": findings[:6], "notes": note}
    with RUNS.open("a", encoding="utf-8") as f: f.write(json.dumps(row, ensure_ascii=False) + "\n")
    st["attempt_started_at"] = ended
    st_path.write_text(json.dumps(st))
    print(json.dumps({k: row[k] for k in ("state", "gates", "verify", "passes", "duration_s", "findings")}, ensure_ascii=False, indent=1))
    if not gates_ok: print(acc.stdout[-3500:])
    if accepted:
        pathlib.Path("tasks/done").mkdir(exist_ok=True)
        shutil.move(spec(slug), f"tasks/done/T-20261212-{slug}.md")
        commit(f"feat: {slug} (aceita pela fábrica, juiz {verify})", [".", ":(exclude).claude/agents"])
    else:
        sh("git", "checkout", "--", spec(slug))  # desfaz o carimbo accepted: o juiz recusou
        shutil.rmtree(f".taskspec/acceptance/T-20261212-{slug}", ignore_errors=True)
        commit(f"factory: ledger {slug}", ["factory/runs.jsonl"])

p = argparse.ArgumentParser()
p.add_argument("cmd", choices=["start", "finish"]); p.add_argument("slug")
p.add_argument("--agent"); p.add_argument("--base"); p.add_argument("--executor", default="claude-subagent"); p.add_argument("--model"); p.add_argument("--note", default=""); p.add_argument("--human", type=int, default=0)
a = p.parse_args()
start(a.slug) if a.cmd == "start" else finish(a.slug, a.agent, a.note, a.human, a.base, a.executor, a.model)
