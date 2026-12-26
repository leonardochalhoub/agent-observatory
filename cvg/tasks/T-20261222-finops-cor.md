---
id: T-20261222-finops-cor
title: "FinOps: cores neutras das barras como tokens"
titulo: "Cores das barras do FinOps como tokens"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/globals.css
  - src/components/DiaADia.tsx
  - tests/unit/idioma.spec.ts
creates_paths: []
source_note: "F18a finops-cor"
created: 2026-12-26T07:15:01Z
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
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T07:29:11Z
evidence_refs: []

tests:
  paths:
    - tests/unit/idioma.spec.ts
signed_off: true
signed_off_by: supervisor:Lia
signed_off_at: 2026-12-26T07:20:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:607f4ec65135425ad59e5a58bda3dc51e9cf0bf17be2bb7163689212cdea04a0
accepted_tier: 1
accepted_attempt_id: 4997f7be-6753-4fe9-ab8b-5501b98dbf3d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:607f4ec65135425ad59e5a58bda3dc51e9cf0bf17be2bb7163689212cdea04a0
acceptance_record_digest: sha256:cf9fa2abe3896fa9e9eefb95f1455d815e1847435176838f1f3533b982405f7f
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# FinOps: as duas cores neutras das barras viram tokens no CSS

## Pedido do dono
"Os gráficos estão nota 7 e podem ficar melhores."

## Behavior
- **B-1** — em `src/app/globals.css`, ao lado dos outros tokens, declare `--color-ink-78: color-mix(in srgb, var(--color-ink) 78%, transparent);` e `--color-ink-52:` (o mesmo com 52%), valendo em claro e escuro. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]
- **B-2** — em `src/components/DiaADia.tsx`, `COR.usd` passa a `"var(--color-ink-78)"` e `COR.calls` a `"var(--color-ink-52)"`. Nada mais muda. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]

## Context

`COR` em `src/components/DiaADia.tsx` (linhas 28 a 40) e os tokens de cor em `src/app/globals.css`.

## Goal
O teste de idioma ID-4 passa e as barras continuam com a mesma cor na tela. Não edite `tests/`.

## Vermelho na base
`tests/unit/idioma.spec.ts`, ID-4: as duas strings `color-mix(...)` em `DiaADia.tsx` contam como texto solto. É o que esta folha conserta.

## Bordas
- entrada: n/a — sem entrada nova
- legado: a cor na tela não muda (tests/e2e/finops-desenho.spec.ts, DS-2)
- colisao: n/a — nada escreve dado
- tempo: n/a — só CSS
- falha: n/a — sem I/O
- real: n/a — a SUPERVISORA olha a prévia com dado real

## Success Criteria

```bash
# eval_1: tipos e o teste de idioma
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts
}
# eval_2: a cor na tela
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-desenho.spec.ts -g DS-2
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "DS-2: cor neutra nas barras"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Lia | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
