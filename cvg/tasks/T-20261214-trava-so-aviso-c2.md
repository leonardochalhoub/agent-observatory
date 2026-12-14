---
id: T-20261214-trava-so-aviso-c2
title: "Trava de contexto só avisa, ciclo 2: aviso de 200k em toda chamada"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - hooks/context_guard.py
  - tests/test_context_guard.py
creates_paths: []
source_note: "(none)"
created: 2026-12-14T12:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T11:59:15Z
accepted: true
accepted_by: converge-loop
accepted_at: 2026-12-14T12:00:23Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:088fc307ec693684f0032bf59a8d489578e6bf8e523bfddf5e78e5edf08983ad
accepted_tier: 1
accepted_attempt_id: 8c19132e-82bd-4325-a3f0-f23bac9e48b2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:088fc307ec693684f0032bf59a8d489578e6bf8e523bfddf5e78e5edf08983ad
acceptance_record_digest: sha256:5b5f4a664be7a398bfc9c2d649f25514f760336261f231d5c9a95cba29d40066
---

# "Trava de contexto só avisa, ciclo 2: aviso de 200k em toda chamada"

> **Why:** o juiz Codex reprovou o ciclo 1: acima de 200k o aviso sumia nas chamadas seguidas da mesma faixa de 10k.

---

## Pedido do dono

"o contexto de supervisores e workers pode crescer quando necessário" e "mude a trava para só avisar (manter os avisos de 160k e 200k: preparar HANDOFF como segurança), sem bloquear nenhum agente".

---

## Ciclo anterior

- causa: `hook()` devolve cedo quando a chamada anterior está na mesma faixa de 10k; isso valia também acima de 200k, então chamadas seguidas (ex.: 201000 e 202000) não recebiam o aviso de 200k.
- correcao: acima de 200k o aviso sai em toda chamada de PreToolUse e em todo prompt; a supressão por faixa de 10k fica só abaixo de 200k (faixa de 160k).
- skill: nenhuma (fábrica fora deste leaf); a lição vai em `cvg/docs/lessons/`.

---

## Goal

`hooks/context_guard.py` nunca bloqueia: sai sem `permissionDecision` em todo caso. Acima de 200k, todo PreToolUse e todo prompt recebe o aviso de 200k com HANDOFF como segurança. Abaixo de 200k, o aviso de 160k segue por faixas de 10k. Pronto quando `python3 -m unittest discover -s tests -p 'test_context_guard.py'` passa com um teste de chamadas seguidas acima de 200k.

---

## Context

Ciclo 1 (`T-20261214-trava-so-aviso`) tirou o bloqueio e manteve os avisos, mas a supressão por faixa de 10k valia também acima de 200k. Medida, detecção de papel e fail-open não mudam. O texto do aviso acima de 200k diz que o contexto pode crescer, que nada é bloqueado e que a passagem (HANDOFF) é só segurança.

---

## Behavior

- **B-1** — GIVEN supervisor ou worker com contexto de 200000 ou mais WHEN o PreToolUse é de `Agent`, `Task`, `Workflow`, `CronCreate` ou `RemoteTrigger`, inclusive em chamadas seguidas da mesma faixa de 10000 THEN a saída tem `additionalContext` com "200k" e "HANDOFF", diz que nada é bloqueado, e NÃO tem `permissionDecision`. [pedido: "manter os avisos de 160k e 200k"]
- **B-2** — GIVEN supervisor ou worker com contexto de 200000 ou mais WHEN o PreToolUse é de qualquer ferramenta (Bash, Write, Edit, Read, Agent), inclusive em chamadas seguidas da mesma faixa de 10000 THEN a saída tem o aviso de 200k e nenhum `permissionDecision`. [pedido: "sem bloquear nenhum agente"]
- **B-3** — GIVEN supervisor ou worker entre 160000 e 199999 WHEN o hook roda THEN o aviso de 160k segue nas faixas de 10000 de hoje, sem bloqueio. [pedido: "manter os avisos de 160k e 200k"]
- **B-4** — GIVEN qualquer contexto, papel ou evento WHEN o hook responde THEN nenhuma saída contém `permissionDecision`, e `hooks/context_guard.py` não contém a palavra `permissionDecision`. [pedido: "sem bloquear nenhum agente"]
- **B-5** — GIVEN a CLI de medida e o fail-open WHEN usadas como hoje THEN o comportamento não muda (testes de medida e de falha aberta continuam passando). [pedido: "mude a trava para só avisar"]

## Bordas

- entrada: payload do hook sem `tool_name` ou com `transcript_path` inválido: silêncio, exit 0 (`test_fails_open`).
- legado: transcript antigo com linhas quebradas ou sidechain: medida continua ignorando (`test_ignores_sidechain_synthetic_and_broken_lines`).
- colisao: n/a — o hook não guarda nomes nem caminhos entre chamadas, então não há colisão possível.
- tempo: n/a — a regra não depende de data, fuso ou janela.
- falha: transcript sumido ou JSON inválido no stdin: silêncio (`test_fails_open`).
- real: n/a — motivo: verificado fora da folha, pelo supervisor, com o hook instalado em `~/.claude/hooks` e um transcript real acima de 200k.

---

## Success Criteria

```bash
# eval-1: os testes do contrato passam, inclusive chamadas seguidas acima de 200k
eval_1() {
  python3 -m unittest discover -s tests -p 'test_context_guard.py'
}
# eval-2: o hook não tem permissionDecision nem lista de bloqueio
eval_2() {
  ! grep -q 'permissionDecision' hooks/context_guard.py && ! grep -q 'BLOCKED_TOOLS' hooks/context_guard.py
}
# eval-3: o script só importa a stdlib
eval_3() {
  python3 -c 'import ast,sys; t=ast.parse(open("hooks/context_guard.py").read()); m={(n.module if isinstance(n,ast.ImportFrom) else a.name).split(".")[0] for n in ast.walk(t) if isinstance(n,(ast.Import,ast.ImportFrom)) for a in n.names}; sys.exit(bool(m-set(sys.stdlib_module_names)))'
}
# eval-4: caixa-preta (sem o arquivo de testes): duas chamadas seguidas acima de 200k na mesma faixa de 10k recebem o aviso nas duas
eval_4() {
  python3 -I - <<'PY'
import json, pathlib, subprocess, sys, tempfile

def call(mid, total):
    usage = {"input_tokens": 7, "cache_read_input_tokens": total - 1007, "cache_creation_input_tokens": 1000}
    return {"type": "assistant", "isSidechain": False, "message": {"id": mid, "model": "x", "usage": usage}}

head = {"type": "user", "isSidechain": False, "message": {"role": "user", "content": "You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nx"}}
with tempfile.TemporaryDirectory() as d:
    path = pathlib.Path(d) / "s.jsonl"
    path.write_text("\n".join(json.dumps(x) for x in (head, call("a", 201000), call("b", 202000))) + "\n")
    for tool in ("Read", "Agent"):
        payload = json.dumps({"hook_event_name": "PreToolUse", "tool_name": tool, "tool_input": {}, "transcript_path": str(path)})
        r = subprocess.run([sys.executable, "-I", "hooks/context_guard.py", "--hook"], input=payload, capture_output=True, text=True, timeout=20)
        out = json.loads(r.stdout)["hookSpecificOutput"] if r.stdout.strip() else {}
        if "HANDOFF" not in out.get("additionalContext", "") or "permissionDecision" in out:
            sys.exit(1)
PY
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: testes do contrato passam, inclusive chamadas seguidas acima de 200k
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: nenhum permissionDecision nem lista de bloqueio no script
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 5
  - id: eval_3
    description: script só com stdlib
    runnable: bash
    check_type: deterministic
    verifies: [B-5]
    terminal: true
    expected_duration_sec: 5
  - id: eval_4
    description: duas chamadas seguidas acima de 200k na mesma faixa recebem o aviso nas duas (caixa-preta)
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 5

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [code, tests]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: [hooks/context_guard.py, tests/test_context_guard.py]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

---

## Exit Check

```bash
eval_1 && eval_2 && eval_3 && eval_4
```

---

## Rollback Plan

(none — mudança de regra em arquivos versionados; reverter é `git revert` do commit)

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't devolver `permissionDecision` em caso nenhum** — a regra do dono é não bloquear agente. Aviso é `additionalContext`.
- **Don't suprimir o aviso de 200k por faixa de 10k** — o ciclo 1 foi reprovado por isso.
- **Don't mexer na medida nem na detecção de papel** — fora do escopo desta mudança.

---

## Do-Not-Touch

- .cvg/
- cvg/ (exceto este spec e a lição)
- factory/
- skills da fábrica (`~/fabrica-uso/skills`, `~/fabrica`)

---

## Open Questions

(none — this task is fully specified)
