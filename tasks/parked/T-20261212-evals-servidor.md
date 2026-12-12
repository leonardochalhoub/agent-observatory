---
id: T-20261212-evals-servidor
title: "Escrever os evals unitários e de integração antes do código"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-fixtures-oraculo-v3]
supersedes: (none)
touches_paths: []
creates_paths:
  - tests/unit/
  - tests/integration/
source_note: "Ordem 5. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T17:44:21Z
tags: [v1]
owner: owner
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
signed_off_at: 2026-12-12T17:44:23Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:6ec4b7e770c3f2543a97200187ea90d0e92e4533fe720c533913bbf22446bbd2
---

# "Escrever os evals unitários e de integração antes do código"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Escrever os evals unitários e de integração antes do código. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — GIVEN o plano de evals WHEN os testes são escritos THEN cada eval não visual aparece no título de um teste, com as asserções do critério
- **B-2** — GIVEN que o código ainda não existe WHEN a suíte roda THEN falha (vermelho), nunca passa no vazio

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && node factory/gates/coverage.mjs server )
}

# eval_2: B-2
eval_2() {
  ( cd "$(git rev-parse --show-toplevel)" && ! npx vitest run >/dev/null 2>&1 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de evals-servidor
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 300
  - id: eval_2
    description: gate eval_2 de evals-servidor
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 300

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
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
eval_1 && eval_2
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout`/remoção); não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude testes, gates, fixtures ou specs fora do seu escopo** — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
