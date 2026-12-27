---
id: T-20261222-historia-medidas-07
title: "Mostrar o maior tempo na comparação da história"
titulo: "medidas da história"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/MudaHistoria.tsx
  - src/i18n/agile-muda.json
  - tests/unit/agile-arvore.spec.ts
creates_paths:
  - tests/unit/historia-medidas.spec.ts
source_note: "F18a historia-medidas-07"
created: 2026-12-27T09:49:06Z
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
accepted_at: 2026-12-27T10:02:49Z
evidence_refs: []

tests:
  paths:
    - tests/unit/historia-medidas.spec.ts
    - tests/unit/agile-arvore.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T09:53:16Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ade2c942ff1b64bf2068dad57d72591a7d3c75c10f4e0706a7636ccfac964bc5
accepted_tier: 1
accepted_attempt_id: 9bcd35fc-c342-434a-b6f1-e385f9f07d1d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ade2c942ff1b64bf2068dad57d72591a7d3c75c10f4e0706a7636ccfac964bc5
acceptance_record_digest: sha256:5f53b3a3b12d652c9fb4f62d02e70aa5610e353ed6b3b8d0adf42a6db4dc659c
---
Papel: worker Rui | especialista-telas.

## Pedido do dono
> Com menos de dez casos, a mediana, o maior e quantos são.

## Context
R-11 vale para as medidas visíveis da comparação na gaveta de história. Medicao já recebe Medida, mas o texto de estatisticas omite o maior quando a amostra é curta.

## Goal
Completar a apresentação estatística das faixas de pontos na comparação.

## Behavior
- **B-1** — A faixa de cada lado mostra quantidade, mediana e maior com menos de dez casos. A partir de dez, mostra quantidade, mediana, p90 e p99. Use Medida e o formatador existente. [pedido: "Com menos de dez casos, a mediana, o maior e quantos são."]
- **B-2** — Traduza o novo rótulo nos três idiomas. Preserve as faixas, valores e classificação já calculados, sem mudanças no formulário. [pedido: "Com menos de dez casos, a mediana, o maior e quantos são."]

## Bordas
- entrada: nove e dez histórias prontas. (eval_1)
- legado: ausência de amostra omite a linha como antes. (eval_1)
- colisao: faixa do dono e faixa da Factory mantêm suas respectivas medidas. (eval_1)
- tempo: a unidade e a precisão seguem o formatador existente. (eval_1)
- falha: a amostra curta não inventa p90 ou p99. (eval_1)
- real: renderização do componente com medidas de valores fictícios. (eval_1)

## Success Criteria

```bash
eval_1() {
  npm ci --no-audit --no-fund || return
  npm run typecheck || return
  npx vitest run tests/unit/historia-medidas.spec.ts tests/unit/agile-arvore.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Renderização de amostras curta e longa e guardas da árvore
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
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
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Rui | especialista-telas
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
