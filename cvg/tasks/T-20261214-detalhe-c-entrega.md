---
id: T-20261214-detalhe-c-entrega
title: "Entregar o detalhe-c: resolver o conflito do merge com o painel-v1"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-detalhe-b-c2]

touches_paths:
  - factory/runs.jsonl
creates_paths: []
tests:
  na: "folha só resolve conflito de merge; os testes da detalhe-c já existem e os evals os rodam"
source_note: "(none)"
created: 2026-12-14T21:40:00Z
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
evidence_refs: []
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T21:41:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a143920bd7300eb8554c841dce851d553f95f9d48f12511d2f1851f7813fd2f5
---

# "Entregar o detalhe-c: resolver o conflito do merge com o painel-v1"

> **Why:** o código das abas Decisões e Tokens está pronto, mas a branch conflita com o painel-v1 no medidor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: detalhe | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Conferir o merge do painel-v1 nesta branch: `factory/runs.jsonl` sem marcas de conflito, com as linhas dos dois lados. O supervisor resolveu o conflito (só o medidor) porque o preflight recusa medidor com marcas. Pronto quando `eval_1`, `eval_2` e `eval_3` passam.

---

## Context

- É o único conflito do merge; o resto juntou sozinho.
- `factory/runs.jsonl` é o medidor: uma linha JSON por folha, só se acrescenta.

---

## Pedido do dono

"resolve os conflitos mantendo os dois comportamentos"
"Não reescreva nada além do conflito"

---

## Behavior

- **B-1** [pedido: "resolve os conflitos mantendo os dois comportamentos"] — `factory/runs.jsonl` fica sem marca de conflito, com toda linha JSON válida e com as linhas `detalhe-c-r` e `ao-vivo-b2`.
- **B-2** [pedido: "Não reescreva nada além do conflito"] — nenhuma outra linha nem outro arquivo muda.

---

## Bordas

- entrada: n/a — nenhuma entrada de usuário
- legado: eval_1 (todas as linhas antigas continuam JSON válido)
- colisao: eval_1 (as duas linhas do conflito presentes)
- tempo: n/a — ordem das linhas não é lida por código
- falha: eval_1 (marca restante falha)
- real: eval_3 (`tests/e2e/detalhe-c.spec.ts` sobre o merge)

---

## Success Criteria

```bash
# eval_1: merge sem marcas, medidor íntegro e typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  ! grep -rnE '^(<<<<<<< |=======$|>>>>>>> )' factory src tests || return 1
  node -e 'const r=require("fs").readFileSync("factory/runs.jsonl","utf8").split("\n").filter(Boolean).map(JSON.parse).map(x=>x.task);for(const t of ["detalhe-c-r","ao-vivo-b2"])if(!r.includes(t))process.exit(1)' || return 1
  npm run typecheck
}

# eval_2: unitário da detalhe-c sobre o merge resolvido
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  ! grep -qE '^(<<<<<<< |>>>>>>> )' factory/runs.jsonl || return 1
  test -f tests/unit/detalhe-c.spec.ts && npx vitest run tests/unit/detalhe-c.spec.ts
}

# eval_3: e2e da detalhe-c sobre o merge resolvido
eval_3() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  ! grep -qE '^(<<<<<<< |>>>>>>> )' factory/runs.jsonl || return 1
  test -f tests/e2e/detalhe-c.spec.ts && npm run build && npx playwright test tests/e2e/detalhe-c.spec.ts
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: merge sem marcas, medidor íntegro e typecheck verde
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: unitário da detalhe-c
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 30
  - id: eval_3
    description: e2e da detalhe-c depois do build
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 180

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 10
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1 && eval_2 && eval_3
```

---

## Rollback Plan

1. `git checkout -- factory/runs.jsonl`
2. marcar a folha como `parked` com `blocked_reason`

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't apagar linha do medidor** — só as marcas saem.
- **Don't mexer em código ou teste** — o merge deles já está resolvido.

---

## Do-Not-Touch

- src/
- tests/
- cvg/ (exceto este spec)
- .cvg/

---

## Open Questions

(none — this task is fully specified)
