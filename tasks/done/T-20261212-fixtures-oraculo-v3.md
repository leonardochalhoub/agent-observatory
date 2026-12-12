---
id: T-20261212-fixtures-oraculo-v3
title: "Fechar o acumulado zerado no oráculo (substitui fixtures-oraculo-v2, esgotada)"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-harness]
supersedes: (none)
touches_paths:
  - tests/fixtures/
  - tests/oracle/
creates_paths: []
source_note: "Ordem 4. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T17:43:20Z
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
signed_off_at: 2026-12-12T17:43:23Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-12T17:43:41Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:a933fb13d218990df7203f88b673e5261529332fe2f5df68367bc9582c1c1c98
accepted_tier: 1
accepted_attempt_id: 0ad9f79c-9fbd-4358-bc18-656944bd4321
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a933fb13d218990df7203f88b673e5261529332fe2f5df68367bc9582c1c1c98
acceptance_record_digest: sha256:cbc6c81f10570424feda3b055ae24447196e345325f817d89d5492404f564bf8
---

# "Fechar o acumulado zerado no oráculo (substitui fixtures-oraculo-v2, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Fechar o acumulado zerado no oráculo (substitui fixtures-oraculo-v2, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — GIVEN um token_count cujo acumulado é zero WHEN o oráculo lê o rollout THEN não conta chamada, e as demais sessões continuam contadas. Escopo do juiz: só este comportamento e regressões que ele cause; o restante já foi revisado em três rodadas

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && python factory/gates/oracle.py && python factory/gates/oracle2.py )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de fixtures-oraculo-v3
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
