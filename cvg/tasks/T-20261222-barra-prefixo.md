---
id: T-20261222-barra-prefixo
title: "A barra da sprint nao repete o prefixo Factory"
titulo: "Prefixo uma vez só"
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
  - src/components/Agile.tsx
  - tests/e2e/sprints-barra.spec.ts
creates_paths: []
source_note: "F18a barra-prefixo"
created: 2026-12-25T07:39:04Z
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
accepted_at: 2026-12-25T07:51:42Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/sprints-barra.spec.ts
signed_off: true
signed_off_by: supervisor:Diana
signed_off_at: 2026-12-25T07:45:13Z
signed_off_sig: hmac-sha256-v3:705d1b9b:94ae9eb6dc50cd62925807afe3beb09c5057cd8749b9ba8d2861dabac94f366a
accepted_tier: 1
accepted_attempt_id: 18d304f6-103e-430e-a484-ecc2ad16fcbf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:94ae9eb6dc50cd62925807afe3beb09c5057cd8749b9ba8d2861dabac94f366a
acceptance_record_digest: sha256:8808df20f9fc475e55811d8a934178c3e83c2dc95e62762bda6c87210d6fb08e
---
Papel: worker Vera | especialista-telas; leia a definição dela e atue como tal.

# A barra da sprint não repete o prefixo Factory

## Pedido do dono
"o nome vai com o prefixo Factory" (25/12, via coordenador). Na prévia o nome saiu "Factory Factory ...", porque o nome declarado já traz o prefixo.

## Behavior
- **B-1** — [pedido: "o nome vai com o prefixo Factory"] O prefixo "Factory " só é posto quando o nome ainda não começa pela palavra Factory. Nome "Factory Loja Aurora" e nome "Factory" aparecem como estão. Nome "Loja Aurora" continua "Factory Loja Aurora". Prova: eval_2, BR-5 e BR-1.

## Onde mexer
Só `src/components/Agile.tsx`, em `SprintBarra`, na linha de `nomeDaFactory`: com nome que casa com `/^Factory\b/`, usar o nome como está; senão, o prefixo como hoje. `Sem factory` não muda. O teste já está no repositório e não se mexe nele.

## Context
A barra da sprint está em `SprintBarra` (`src/components/Agile.tsx`). Outras abas já tiram o prefixo repetido do nome declarado.

## Goal
O nome da factory aparece na barra com o prefixo Factory uma única vez.

## Mensagens esperadas na base
- eval_2: os dois casos BR-5 falham com o prefixo repetido.

## Bordas
- entrada: nome igual a "Factory" (tests/e2e/sprints-barra.spec.ts, BR-5; eval_2)
- legado: nome sem prefixo continua ganhando o prefixo (tests/e2e/sprints-barra.spec.ts, BR-1; eval_2)
- colisao: n/a — só muda a apresentação do nome
- tempo: n/a — não depende de relógio
- falha: n/a — sem leitura nem gravação nova
- real: n/a — conferido na prévia pelo supervisor, sem clicar

## Success Criteria

```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 150 npm run typecheck 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/static.spec.ts 2>&1 | tail -20
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sprints-barra.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e static"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build e o arquivo da barra inteiro"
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
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 30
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
- supervisor: Diana | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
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
