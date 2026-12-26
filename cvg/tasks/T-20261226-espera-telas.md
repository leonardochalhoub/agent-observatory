---
id: T-20261226-espera-telas
title: "esperar 15 s nas verificacoes dos testes de tela"
titulo: "Testes de tela esperam até 15 s por resposta"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 15
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - playwright.config.ts
creates_paths:
  - tests/e2e/espera-do-expect.spec.ts
source_note: "(none)"
created: 2026-12-26T09:12:34Z
tags: []
owner: (none)
priority: P2
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T09:16:40Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T09:30:01Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/espera-do-expect.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:bae6213f51a6294ae219074b431f15b7a5421538005e5ac7fb9d9a5810c27384
accepted_tier: 1
accepted_attempt_id: 905f4418-5710-459e-a447-d07df9b4ee4a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bae6213f51a6294ae219074b431f15b7a5421538005e5ac7fb9d9a5810c27384
acceptance_record_digest: sha256:5f5497a87176459a5cf9dec87e74d82526ab4d237fa7a4951c9c0675d6ff99df
---

# Testes de tela esperam até 15 s por resposta

## Pedido do dono
Em playwright.config.ts do painel, uma linha: expect: { timeout: 15_000 }.

## Behavior
- **B-1** — GIVEN um elemento que aparece depois de 6 s WHEN o teste de tela o espera THEN a verificação passa [pedido: "expect: { timeout: 15_000 }"]

## Context
`playwright.config.ts` não define a espera do expect, então vale o padrão de 5 s. Os `expect.configure` soltos nos testes devolvem um expect novo que ninguém usa. Ficam como estão.

## Goal
Uma linha na configuração, `expect: { timeout: 15_000 }`, e o teste `tests/e2e/espera-do-expect.spec.ts`: sem servidor, `page.setContent` com um elemento que aparece depois de 6 s, e `await expect(...).toBeVisible()`.

## Bordas
- entrada: n/a — sem entrada
- legado: n/a — linhas soltas continuam
- colisao: n/a — arquivo de teste novo
- tempo: tests/e2e/espera-do-expect.spec.ts
- falha: tests/e2e/espera-do-expect.spec.ts
- real: n/a — sem serviço externo

## Success Criteria

```bash
# eval_1: o elemento de 6 s e visto, e os tipos passam
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  test -f tests/e2e/espera-do-expect.spec.ts && npm run build && npx playwright test tests/e2e/espera-do-expect.spec.ts && npm run typecheck
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "verificacao espera mais de 5 s"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 10
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Teo | claude-best-practices-specialist
- worker: Nina | claude-best-practices-specialist
- juiz: Vera | claude-best-practices-specialist

## Observability Hooks
(none)

## Anti-Patterns
- mexer nas linhas soltas de expect.configure
- passar timeout na própria verificação do teste

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
