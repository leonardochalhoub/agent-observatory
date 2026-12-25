---
id: T-20261222-periodo-aviso
title: "O aviso do canto não cobre o filtro"
titulo: "O aviso do canto não cobre mais o filtro de período"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Avisos.tsx
creates_paths: []
source_note: "item 243 v10, parte 1 (periodo-base); as partes 2 a 5 são folhas próprias"
created: 2026-12-25T18:20:00Z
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

tests:
  na: "testes do supervisor, commitados antes do bind"
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T19:56:48Z
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-25T19:53:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6049f9972ccd3b30e03e675ebb714236076cbbd9d3a5464412121453123a4524
accepted_tier: 1
accepted_attempt_id: d12ee975-dce3-40a1-8b1e-ee4146755205
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6049f9972ccd3b30e03e675ebb714236076cbbd9d3a5464412121453123a4524
acceptance_record_digest: sha256:b1c5448e6b9f6f1daeb5c7717da265d07caf96ae239dbe6cb246abd6cda157f0
---

Papel: worker Nina | especialista-telas; leia a definição dela e atue como tal.

# O aviso do canto não cobre o filtro

## Pedido do dono
- "A amostra é o desenho; não redesenhe."

## Context
- `src/components/Avisos.tsx` mede os botões com `cab.querySelector(".dashboard-periodos")` para pôr o aviso 12 px à esquerda. Agora os botões moram em `.periodo`, que também tem a linha "vale para as abas" à esquerda: o aviso cai em cima dela.

## Goal
O aviso do canto fica 12 px à esquerda do bloco `.periodo` inteiro.

## Behavior
- **B-1** — O aviso do canto se ancora no bloco `.periodo` (medida e observação de tamanho), e não só nos botões; o resto do comportamento não muda. [pedido: "A amostra é o desenho; não redesenhe."]

## Bordas
- entrada: n/a — não há entrada nova.
- legado: os outros casos do aviso continuam (tests/e2e/aviso-no-canto.spec.ts).
- colisao: n/a — sem escrita concorrente.
- tempo: n/a — sem datas.
- falha: n/a — sem I/O novo.
- real: a prévia com dado real é do supervisor (eval_2).

## Success Criteria

```bash
# eval_1: tipos
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npx tsc --noEmit 2>&1 | tail -30
}

# eval_2: o aviso e a página inicial
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  npm run build 2>&1 | tail -30 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/aviso-no-canto.spec.ts tests/e2e/pagina-inicial.spec.ts -g "AC-|PI-3:" 2>&1 | tail -40
}
```

## Validation Card


```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "aviso 12 px à esquerda do bloco do período; página inicial com os cinco botões"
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
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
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
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
`git checkout -- src/components/Avisos.tsx`.

## Observability Hooks
(none)

## Anti-Patterns
- editar testes

## Do-Not-Touch
- `src/components/Periodo.tsx`
- `src/components/periodo.css`

## Open Questions
(none)
