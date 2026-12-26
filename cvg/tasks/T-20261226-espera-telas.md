---
id: T-20261226-espera-telas
title: "esperar 15 s nas verificacoes dos testes de tela"
titulo: "Testes de tela esperam até 15 s por resposta"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 15
agent: any
parent: (none)  # FEATURE-altitude PRD/SDD this task decomposes from (path or url); the task DISTILLS it, never embeds it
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
severity: bugfix  # cosmetic | refactor | feature | bugfix | security | financial-critical
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: any  # OPEN STRING naming the executor. L must use a backend listed in TASKSPEC_LONG_HORIZON_BACKENDS.
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T09:15:27Z
accepted: false  # flipped true by accept-task.sh AFTER execution — closes the loop (evals re-run from clean checkout + blast-radius + envelope)
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/espera-do-expect.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:6d5e59013da6db9bedb660b661f73d2f763cfdb3e678f1a4c15ee65ba46e8ba7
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
