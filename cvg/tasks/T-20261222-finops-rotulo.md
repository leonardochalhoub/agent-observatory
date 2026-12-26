---
id: T-20261222-finops-rotulo
title: "FinOps: valor centrado sobre a barra"
titulo: "Valor centrado sobre a barra no FinOps"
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
  - src/components/DiaADia.tsx
  - tests/e2e/finops-desenho.spec.ts
creates_paths: []
source_note: "F18a finops-rotulo"
created: 2026-12-26T08:08:10Z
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
accepted_at: 2026-12-26T08:22:52Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/finops-desenho.spec.ts
signed_off: true
signed_off_by: supervisor:Lia
signed_off_at: 2026-12-26T08:11:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f2aca4ef5dc5df231e2a59177ca3927a5bcb21f1de02da76936eacf55a6548b2
accepted_tier: 1
accepted_attempt_id: c9f3000f-3b56-4fab-b1fe-30b04ff7da45
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f2aca4ef5dc5df231e2a59177ca3927a5bcb21f1de02da76936eacf55a6548b2
acceptance_record_digest: sha256:517b6efb6f01ce199259d8f1fdef01fd7f95e0108cd0b1e257a76b43e1d26b7e
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# FinOps: o valor escrito fica no meio da barra

## Pedido do dono
"Os gráficos estão nota 7 e podem ficar melhores."

## Behavior
- **B-1** — em `src/components/DiaADia.tsx`, `RotuloDaBarra` recebe também `width` (o Recharts passa ao `content` do `LabelList`) e desenha o texto em `x + width / 2`. Hoje usa `x`, a borda esquerda. Nada mais muda. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]

## Context
`RotuloDaBarra` em `src/components/DiaADia.tsx`.

## Goal
Cada valor fica centrado sobre a sua barra. Não edite `tests/`.

## Vermelho na base
`tests/e2e/finops-desenho.spec.ts` DS-8: o valor está centrado na borda esquerda.

## Bordas
- entrada: n/a — sem entrada nova
- legado: o texto do valor não muda (tests/e2e/finops-desenho.spec.ts, DS-5)
- colisao: n/a — nada escreve dado
- tempo: n/a — só desenho
- falha: n/a — sem I/O
- real: n/a — a SUPERVISORA olha a prévia com dado real

## Success Criteria

```bash
# eval_1: tipos e idioma
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts
}
# eval_2: o valor na tela
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-desenho.spec.ts -g "DS-5|DS-8"
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "DS-8: valor centrado sobre a barra"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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
