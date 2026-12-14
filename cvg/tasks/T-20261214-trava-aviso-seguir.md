---
id: T-20261214-trava-aviso-seguir
title: "Aviso da trava manda gravar HANDOFF e seguir a folha"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - hooks/context_guard.py
  - tests/test_context_guard.py
  - README.md
creates_paths: []
source_note: "(none)"
created: 2026-12-14T12:41:17Z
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
signed_off_at: 2026-12-14T12:43:15Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:4dc7b79d2960e63f60d8a7681d946433cc58efb6dbe526d9278da5fc41950937
---

# "Aviso da trava manda gravar HANDOFF e seguir a folha"

> **Why:** o aviso atual manda "Faça a passagem" (parar e passar a folha adiante); o dono quer que o contexto possa crescer e que o worker grave HANDOFF só como segurança e siga.

---

## Papéis
- supervisor: Ada | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Iris | agentspec:python:code-reviewer

## Pedido do dono

"o contexto pode crescer quando necessário" e "o aviso deve dizer para gravar HANDOFF como segurança e seguir a folha". "Mude só o texto, com teste."

---

## Goal

As duas mensagens de aviso de `hooks/context_guard.py` (160k e 200k) dizem para gravar HANDOFF como segurança e seguir a folha, e o aviso de 200k diz que o contexto pode crescer e nada é bloqueado. Nenhuma lógica, limite ou saída muda. Pronto quando a suíte passa com os testes novos e o caso de fora do arquivo de teste também passa.

---

## Context

`hooks/context_guard.py` só avisa desde `T-20261214-trava-so-aviso-c2`. Os textos em `advice` ainda mandam "Faça a passagem" e "prepare a passagem". `README.md` descreve a mesma mensagem e precisa do mesmo texto. A medida, a detecção de papel e a falha aberta não mudam.

---

## Behavior

- **B-1** — GIVEN supervisor ou worker com contexto de 200000 ou mais WHEN o PreToolUse é de qualquer ferramenta THEN o `additionalContext` contém "HANDOFF", "grave HANDOFF como segurança e siga a folha" e "nada é bloqueado", e não tem `permissionDecision`. [pedido: "o aviso deve dizer para gravar HANDOFF como segurança e seguir a folha"]
- **B-2** — GIVEN supervisor ou worker entre 160000 e 199999 WHEN o hook avisa THEN o texto contém "160k", "grave HANDOFF como segurança e siga a folha" e não contém "passagem". [pedido: "o aviso deve dizer para gravar HANDOFF como segurança e seguir a folha"]
- **B-3** — GIVEN o código e os testes de hoje WHEN a suíte roda THEN medida, detecção de papel, falha aberta e ausência de `permissionDecision` seguem passando. [pedido: "Mude só o texto, com teste."]
- **B-4** — GIVEN o `README.md` WHEN lido THEN a linha do aviso de 200k diz "grave HANDOFF como segurança e siga a folha". [pedido: "o aviso deve dizer para gravar HANDOFF como segurança e seguir a folha"]

## Bordas

- entrada: n/a — motivo: o texto é fixo; a entrada do hook não muda e payload inválido segue silencioso (`test_fails_open`).
- legado: n/a — motivo: nada é lido de arquivo ou banco novo; transcript antigo segue medido como antes (`test_ignores_sidechain_synthetic_and_broken_lines`).
- colisao: n/a — motivo: o hook não guarda nomes nem caminhos entre chamadas.
- tempo: n/a — motivo: a mensagem não depende de data, fuso ou janela.
- falha: transcript sumido ou stdin inválido: silêncio, exit 0 (`test_fails_open`).
- real: eval_2 roda o hook como processo separado, com transcript de 201000 tokens de supervisor despachado, e confere o texto e a ausência de `permissionDecision`.

---

## Success Criteria

```bash
# eval-1: a suíte do contrato passa, com os textos novos nos dois limites
eval_1() {
  python3 -m unittest discover -s tests -p 'test_context_guard.py'
}
# eval-2: caixa-preta: o hook de fora, acima de 200k e entre 160k e 200k, diz o texto novo e não bloqueia
eval_2() {
  python3 -I - <<'PY'
import json, pathlib, subprocess, sys, tempfile

def call(mid, total):
    usage = {"input_tokens": 7, "cache_read_input_tokens": total - 1007, "cache_creation_input_tokens": 1000}
    return {"type": "assistant", "isSidechain": False, "message": {"id": mid, "model": "x", "usage": usage}}

head = {"type": "user", "isSidechain": False, "message": {"role": "user", "content": "You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nx"}}
casos = ((199000, 201000, "grave HANDOFF como segurança e siga a folha", "nada é bloqueado"),
         (150000, 165000, "grave HANDOFF como segurança e siga a folha", "160k"))
with tempfile.TemporaryDirectory() as d:
    for antes, total, *esperados in casos:
        path = pathlib.Path(d) / f"s{total}.jsonl"
        path.write_text("\n".join(json.dumps(x) for x in (head, call("a", antes), call("b", total))) + "\n")
        for tool in ("Read", "Agent"):
            payload = json.dumps({"hook_event_name": "PreToolUse", "tool_name": tool, "tool_input": {}, "transcript_path": str(path)})
            r = subprocess.run([sys.executable, "-I", "hooks/context_guard.py", "--hook"], input=payload, capture_output=True, text=True, timeout=20)
            out = json.loads(r.stdout)["hookSpecificOutput"] if r.stdout.strip() else {}
            texto = out.get("additionalContext", "")
            if any(e not in texto for e in esperados) or "passagem" in texto or "permissionDecision" in out:
                sys.exit(1)
PY
}
# eval-3: o README descreve o mesmo texto do aviso de 200k
eval_3() {
  grep -q 'grave HANDOFF como segurança e siga a folha' README.md
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: suíte do contrato passa com os textos novos nos dois limites
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: caixa-preta acima de 200k e entre 160k e 200k diz o texto novo e não bloqueia
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 10
  - id: eval_3
    description: README com o texto novo do aviso de 200k
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 5

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [code, tests, docs]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: [hooks/context_guard.py, tests/test_context_guard.py, README.md]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

---

## Exit Check

```bash
eval_1 && eval_2 && eval_3
```

---

## Rollback Plan

(none — mudança de texto em arquivos versionados; reverter é `git revert` do commit)

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't devolver `permissionDecision`** — a regra do dono é não bloquear agente. Aviso é `additionalContext`.
- **Don't escrever "faça a passagem" ou "prepare a passagem"** — isso manda parar. O texto novo manda gravar HANDOFF como segurança e seguir a folha.
- **Don't mexer na lógica de limites, na medida ou na detecção de papel** — fora do escopo desta mudança.

---

## Do-Not-Touch

- .cvg/
- cvg/ (exceto este spec)
- factory/
- skills da fábrica (`~/fabrica-uso/skills`, `~/fabrica`)

---

## Open Questions

(none — this task is fully specified)
