---
id: T-20261221-traces-rapida
title: "A lista de traces monta as 4 mil sessões em menos de 2 segundos, sem montar a árvore de cada uma"
titulo: "Lista de traces rápida com milhares de sessões"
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
  - src/server/traces.ts
  - src/server/metrics.ts
creates_paths:
  - tests/unit/traces-rapida.spec.ts
source_note: "F15a folha 2b: a lista de traces levou 15 s com 2935 sessões reais (runTree por sessão)"
created: 2026-12-21T23:00:00Z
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
accepted_at: 2026-12-22T01:50:00Z
evidence_refs: []

tests:
  paths:
    - tests/unit/traces-rapida.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T01:43:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:16e8d2211ede356d98b0b87161a2c868e738d4f8c90afd48809477d0fa2be82a
accepted_tier: 1
accepted_attempt_id: 6ff8a48f-298a-4824-8dbb-6ae021c9853c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:16e8d2211ede356d98b0b87161a2c868e738d4f8c90afd48809477d0fa2be82a
acceptance_record_digest: sha256:56d2ffd9147cbb265111d577f04fa4a1c9347887cc9f2c6e106cda37e48c842e
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Lista de traces rápida com milhares de sessões

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — `src/server/metrics.ts` exporta `runSummaries(db): Map<number, RunSummary>`: um resumo por execução (todas as linhas de `run`), montado numa passada só (a contagem de chamadas por modelo, `judgments(db)` e `spawnedIds(db)` uma vez cada) com a mesma função `summary` que `runTree` usa; e exporta `lastEffort` (já existe, sem mudar) [pedido: "filtrável, útil"]
- **B-2** — `listTraces` (`src/server/traces.ts`) deixa de chamar `runTree` por sessão: `name`, `model`, `models`, `status`, `project`, `especialista`, `startedAt`, `endedAt` e o julgamento vêm de `runSummaries(db)` (chamado uma vez), e `effort` é `lastEffort(callDetails(db, id))`. As linhas devolvidas são exatamente as de antes (mesmos campos, mesmos valores, mesma ordem) [pedido: "de todas as atividades de todos os agentes"]
- **B-3** — Com 3000 sessões sintéticas `listTraces(db, { limit: 30 })` leva menos de 2 s (hoje 5,8 s; no painel real, 15 s com 2935 sessões) [pedido: "útil"]

## Context
`runTree(db, id)` refaz, por chamada, `judgments(db)` e `spawnedIds(db)` (varreduras de tabela inteira), por isso a lista com milhares de sessões é quadrática. `listRuns` (metrics.ts) já mostra o padrão de montar os mapas uma vez e chamar `summary(r, models, judged, spawned)` por linha. O desempenho de `callDetails` por sessão é bom (0,35 s para 3000 sessões); não mexa nele. Nada em `src/components`, `spans.ts` ou nos testes.

## Goal
A aba Traces carrega a lista inteira em bem menos de 2 s, com as mesmas linhas de hoje.

## Mensagens esperadas na base (medidas antes do bind)
- `traces-rapida` TRR-1 falha com `AssertionError: runSummaries exportada: expected 'undefined' to be 'function'` e TRR-3 com `AssertionError: listTraces levou 5857 ms: expected 5857 to be less than 2000`; TRR-2 já passa na base e fica de guarda das linhas iguais.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: n/a — função interna; os filtros seguem em tests/unit/traces-api.spec.ts (eval_2)
- legado: `runTree` e `listRuns` seguem iguais (tests/unit/metrics e exec-lista; eval_2)
- colisao: n/a — função pura de leitura
- tempo: o limite de 2 s está em tests/unit/traces-rapida.spec.ts TRR-3 (eval_1)
- falha: n/a — sem I/O novo
- real: n/a — o supervisor mede a rota na prévia com as sessões reais

## Success Criteria

```bash
# eval_1: runSummaries, linhas iguais e desempenho
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/traces-rapida.spec.ts && npx vitest run tests/unit/traces-rapida.spec.ts; }
# eval_2: guarda da API de traces, de passos e da lista, mais typecheck
eval_2() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/traces-rapida.spec.ts && npx vitest run tests/unit/traces-api.spec.ts tests/unit/spans-campos.spec.ts tests/unit/spans.spec.ts tests/unit/exec-lista.spec.ts tests/unit/papel.spec.ts && npm run typecheck; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "runSummaries, linhas iguais às do nó da sessão e 3000 sessões em menos de 2 s"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "guarda: API de traces, passos, lista e typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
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
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/traces-rapida.spec.ts` ou qualquer outro teste
- mudar `runTree`, `listRuns`, `callDetails` ou `src/components/*`

## Do-Not-Touch
- `src/components/*`, `src/server/spans.ts`, os testes

## Open Questions
(none)
