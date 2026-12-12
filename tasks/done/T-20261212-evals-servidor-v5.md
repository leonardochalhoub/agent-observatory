---
id: T-20261212-evals-servidor-v5
title: "Horários dos nós sem chamada nos evals de árvore (substitui v4, esgotada)"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-fixtures-oraculo-v3]
supersedes: (none)
touches_paths:
  - tests/unit/
  - tests/integration/
creates_paths: []
source_note: "Ordem 9. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T18:22:02Z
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
signed_off_at: 2026-12-12T18:22:16Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-12T18:23:12Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:8d0afd236695de34a161d188976786363bee4564bf22d04b58ca1455f372338f
accepted_tier: 1
accepted_attempt_id: 328cf867-730c-4cac-9edd-a3caae5a0ede
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8d0afd236695de34a161d188976786363bee4564bf22d04b58ca1455f372338f
acceptance_record_digest: sha256:3431bf4ac37bcdf736406205b1ae5780cf9795bf2b04d55a3d77fa18f5060e56
---

# "Horários dos nós sem chamada nos evals de árvore (substitui v4, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Horários dos nós sem chamada nos evals de árvore (substitui v4, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Lista fechada de propriedades: P21 em own e subtree de TODO nó de toda árvore, startedAt, endedAt e durationMs são conferidos sem verificação condicional: nó ou subárvore sem chamada (nós da Fábrica, sem sessão em expected) exige os três iguais a null. P1 a P20 das specs v3 e v4 (em tasks/parked/) já foram provadas; refute sobre elas só por regressão

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && node factory/gates/coverage.mjs server && ! npx vitest run >/dev/null 2>&1 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de evals-servidor-v5
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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
eval_1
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
