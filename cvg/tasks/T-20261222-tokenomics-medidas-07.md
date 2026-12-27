---
id: T-20261222-tokenomics-medidas-07
title: "Mostrar as medidas das duas amostras em Tokenomics"
titulo: "Medidas em Tokenomics"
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
  - src/components/tokenomics/saiu.tsx
  - src/components/tokenomics/como.tsx
  - src/i18n/tokenomics.json
creates_paths:
  - tests/unit/tokenomics-medidas.spec.ts
source_note: "F18a tokenomics-medidas-07"
created: 2026-12-27T09:58:56Z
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
accepted_at: 2026-12-27T10:15:06Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-medidas.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T10:03:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:df0ec342332af50ed59373eda5b95551a67ee49954d36ba74fef50958b90ccf1
accepted_tier: 1
accepted_attempt_id: e867833f-024e-4860-b2d2-9abc3a473206
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:df0ec342332af50ed59373eda5b95551a67ee49954d36ba74fef50958b90ccf1
acceptance_record_digest: sha256:602a092aefbbc8f9363785df6c797bc9e13804963b7c812ae94280d2b99d9e11
---
Papel: worker Rui | especialista-telas.

## Pedido do dono
> Com menos de dez casos, a mediana, o maior e quantos são.

## Context
Tokenomics mostra a mediana do relógio das tarefas e a mediana da divergência das duas estimativas. Os valores individuais já estão disponíveis nas duas seções. O total de tarefas pode incluir itens sem relógio ou sem estimativa.

## Goal
Completar os resumos de relógio e divergência com as medidas de R-11.

## Behavior
- **B-1** — Em O que saiu disso e Como contamos, mostre quantidade, mediana e maior com menos de dez valores válidos. A partir de dez, mostre quantidade, mediana, p90 e p99. Use medidas() com os mesmos valores válidos considerados hoje e os formatos de tempo e porcentagem existentes. [pedido: "Com menos de dez casos, a mediana, o maior e quantos são."]
- **B-2** — Mantenha o valor principal e a ação do cartão, as premissas, os totais de cada estimativa e a apresentação sem dado. Use traduções nos três idiomas. A mudança se limita ao texto de resumo. [pedido: "Com menos de dez casos, a mediana, o maior e quantos são."]

## Bordas
- entrada: nove e dez observações válidas nos dois resumos. (eval_1)
- legado: tarefa sem valor fica fora da amostra. (eval_1)
- colisao: falta de relógio e de estimativa não altera a quantidade de tarefas concluídas. (eval_1)
- tempo: o relógio continua em minutos formatados. (eval_1)
- falha: a amostra curta omite p90 e p99. (eval_1)
- real: renderização dos dois componentes sobre a conta com tarefas fictícias. (eval_1)

## Success Criteria

```bash
eval_1() {
  npm ci --no-audit --no-fund || return
  npm run typecheck || return
  npx vitest run tests/unit/tokenomics-medidas.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Renderização dos dois resumos com amostras curta e longa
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
