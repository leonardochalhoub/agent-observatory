---
id: T-20261222-tokenomics-sugestoes-medidas-07
title: "Mostrar medidas do tempo típico das sugestões"
titulo: "Medidas das sugestões"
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
  - src/components/tokenomics/onde.tsx
  - src/lib/tokenomics.ts
  - src/i18n/tokenomics.json
  - tests/unit/tokenomics.spec.ts
creates_paths:
  - tests/unit/tokenomics-sugestoes-medidas.spec.ts
source_note: "F18a tokenomics-sugestoes-medidas-07"
created: 2026-12-27T10:06:42Z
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
accepted_at: 2026-12-27T10:31:42Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-sugestoes-medidas.spec.ts
    - tests/unit/tokenomics.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T10:17:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:30dd5c7b22cfa185b6126ac61134ef35d333bde3cc684315c6aba4ac06abd78f
accepted_tier: 1
accepted_attempt_id: e7a939e7-9730-49eb-a87c-9222d7dd8624
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:30dd5c7b22cfa185b6126ac61134ef35d333bde3cc684315c6aba4ac06abd78f
acceptance_record_digest: sha256:546a6ff613b2ded472bc9b8f0819e40aaf968afd3885adbfcf5d5bdd01fe0f43
---
Papel: worker Rui | especialista-telas.

## Pedido do dono
> Com menos de dez casos, a mediana, o maior e quantos são.

## Context
Onde você entra exibe espera ou duração de agente da tarefa típica de cada sugestão. O texto é gerado por sugestoes, que já tem os tempos por tarefa e mantém a ordem das fontes. O total de tarefas na sugestão pode incluir tarefas sem medida.

## Goal
Aplicar R-11 à medida apresentada como tarefa típica em Onde você entra.

## Behavior
- **B-1** — Mostre quantidade, mediana e maior para cada amostra de menos de dez tempos válidos. A partir de dez, mostre quantidade, mediana, p90 e p99. Use medidas() sobre os mesmos valores hoje selecionados. [pedido: "Com menos de dez casos, a mediana, o maior e quantos são."]
- **B-2** — Preserve os cartões de sugestão, a ordenação, o texto principal, o tempo pedido, as listas de origem e o estado sem dado. Use os formatos existentes nos três idiomas. [pedido: "Com menos de dez casos, a mediana, o maior e quantos são."]

## Bordas
- entrada: nove e dez tempos válidos de espera. (eval_1)
- legado: nenhuma medida usa a mensagem de indisponibilidade já existente. (eval_1)
- colisao: tempo de agente e espera mantêm suas amostras próprias. (eval_1)
- tempo: a precisão e a unidade seguem o formato existente. (eval_1)
- falha: valores de ausência não diluem a amostra ou produzem percentis precoces. (eval_1)
- real: renderização de Onde sobre tarefas fictícias; paridade dos campos já existentes. (eval_1)

## Success Criteria

```bash
eval_1() {
  npm ci --no-audit --no-fund || return
  npm run typecheck || return
  npx vitest run tests/unit/tokenomics-sugestoes-medidas.spec.ts tests/unit/tokenomics.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Renderização das sugestões com amostras curta e longa e paridade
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
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
