---
id: T-20261221-traces-api
title: "A API de traces devolve uma linha por sessão de agente, com filtros, ordem, página e totais do recorte"
titulo: "Lista de traces: uma linha por agente, com filtros e totais"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths: []
creates_paths:
  - src/server/traces.ts
  - src/app/api/traces/route.ts
  - tests/unit/traces-api.spec.ts
source_note: "F15a folha 2a: API da aba Traces (listTraces e GET /api/traces)"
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
accepted_at: 2026-12-22T01:33:38Z
evidence_refs: []

tests:
  paths:
    - tests/unit/traces-api.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T01:26:38Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3a0db2c191210fc97d6d9849cc074474ba9ee9fbde6b686cd6362b3d841ae329
accepted_tier: 1
accepted_attempt_id: 0302562e-b742-4677-a531-f96a53cb2d11
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3a0db2c191210fc97d6d9849cc074474ba9ee9fbde6b686cd6362b3d841ae329
acceptance_record_digest: sha256:2c741c02490df4b698738a73e25ae5d16a53bdbc9a0aad900bdaf456d74b24bd
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Lista de traces: uma linha por agente, com filtros e totais

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — Novo `src/server/traces.ts` exporta `listTraces(db, q, now = new Date())` que devolve `{ total, count, rows, stats }`: `total` = todas as sessões (menos as linhas sintéticas `kind = 'fabrica_role'`), `count` = as que passam nos filtros, `rows` = a página, `stats` = os totais do recorte inteiro (não da página) [pedido: "de todas as atividades de todos os agentes"]
- **B-2** — Cada linha (`TraceRow`): `id, name, papel, especialista, project, model, effort, temperature, startedAt, endedAt, durationMs, tokens, nanoUsd, spans, tools, errors, status`. `papel`: juiz (run com `role = 'judge'` ou alvo de aresta `evaluation`/`participated`), senão sub-worker (tem pai `spawn` que também tem pai), worker (pai `spawn` sem avô), supervisor (sem pai e com filhos `spawn` que não são juízes) ou `agente` (sem pai e sem filhos). `name`, `model`, `effort`, `status` vêm do nó do próprio run em `runTree(db, id)` (o `Node` com o mesmo id); `especialista` é a coluna do run (null se não houver); `temperature` é o texto de `temperature(model, "codex" se a fonte é codex)` de `src/lib/temperature.ts` [pedido: "estatísticas, o que mais você achar útil"]
- **B-3** — Números da linha, só do próprio run (filhos não entram): `tokens` = soma de input, output, escrita de cache (curta e longa) e leitura de cache das chamadas de `callDetails(db, id)` (null sem nenhuma chamada com tokens); `nanoUsd` = soma dos `nanoUsd` não nulos (null se nenhum); `durationMs` = fim − início (null sem os dois ou negativo); `tools` = eventos `tool_call` do run; `errors` = `tool_call` cujo 1º `tool_result` com o mesmo `ref` e run tem `error = 1`; `spans` = 1 + `tools` + chamadas de modelo + eventos `gate` e `context` + decisões + 1 se há julgamento (a mesma conta de `runSpans` para um run só) [pedido: "estatísticas"]
- **B-4** — Filtros em `q`, todos opcionais e combinados com E: `papel` (lista separada por vírgula), `projeto` (igual ao `project`), `modelo` (qualquer modelo usado no run: `node.models`), `estado` (igual ao `status`), `periodo` (`PeriodKey` de `src/lib/period.ts`, por `periodRange(periodo, now)` sobre `startedAt`), `erro: true` (`errors > 0`), `q` (texto, sem maiúsculas, em `name` e `project`). Valor sem correspondência dá `count` 0, nunca erro [pedido: "filtrável"]
- **B-5** — Ordem: `sort` em `inicio` (padrão), `duracao`, `tokens`, `custo`, `spans`, `ferramentas`, `erros`, `nome`; `dir` `desc` (padrão) ou `asc`; empate por `id` crescente; valor null vai sempre ao fim. Página: `limit` (padrão 30, entre 1 e 200) e `offset` (padrão 0) recortam só `rows` [pedido: "filtrável, útil"]
- **B-6** — `stats` = `{ traces, spans, tokens, nanoUsd, durationMs, tools, errors }`, cada um a soma das linhas do recorte (`traces` = `count`; `tokens` e `nanoUsd` null só se nenhuma linha tem; `durationMs` soma os não nulos) [pedido: "as estatísticas"]
- **B-7** — `GET /api/traces` (novo `src/app/api/traces/route.ts`, no molde de `src/app/api/runs/route.ts`, com `reply` e `badRequest`) lê `papel`, `projeto`, `modelo`, `estado`, `periodo`, `erro` (`1`), `q` (até 200 caracteres), `sort`, `dir`, `limit`, `offset` e responde `listTraces`; `sort`, `dir`, `periodo` fora dos valores, `limit` fora de 1 a 200 ou `offset` que não seja inteiro de até 6 dígitos dão 400; `now` vem de `now()` de `src/server/runtime.ts` [pedido: "filtrável"]

## Context
`runTree(db, id)` devolve `nodes` com `name`, `model`, `models`, `effort`, `status`, `especialista`; o nó do próprio id é o da sessão. `callDetails` (metrics.ts) devolve as chamadas do run com `tokens` por categoria e `nanoUsd`. `periodRange` é puro. O papel não vem de `runTree` porque ele é relativo a uma raiz; aqui é global, pelas arestas. Desempenho: o painel real tem ~4000 sessões, então faça as contagens de eventos com um `GROUP BY run_id` cada, nunca uma consulta por sessão; o custo por sessão pode chamar `callDetails` uma vez por sessão. Nenhum campo existente muda; nada de `src/components`.

## Goal
A aba Traces tem, numa chamada só, uma linha por sessão de agente (supervisor, worker, sub-worker, juiz e agente solto) com filtros, ordem, página e os totais do recorte.

## Mensagens esperadas na base (medidas antes do bind)
- `traces-api` TR-1..TR-6 falham na base com a asserção `AssertionError: listTraces exportada: expected 'undefined' to be 'function'`.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: filtro sem correspondência dá `count` 0; `sort`/`dir`/`periodo`/`limit`/`offset` inválidos na rota dão 400 (rota conferida pelo typecheck e pelo supervisor na prévia; função em TR-2, eval_1)
- legado: nada existente muda (eval_2 roda as unidades de passos, lista e métricas)
- colisao: n/a — função pura de leitura
- tempo: `now` é parâmetro, sem relógio escondido (TR-2 `periodo`, eval_1)
- falha: sem tokens ou custo, `tokens` e `nanoUsd` são null, nunca 0 inventado (TR-6, eval_1)
- real: n/a — o supervisor mede o tempo da rota na prévia (~4000 sessões)

## Success Criteria

```bash
# eval_1: a função
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/traces-api.spec.ts && npx vitest run tests/unit/traces-api.spec.ts; }
# eval_2: guarda das unidades de passos e métricas, mais typecheck (cobre a rota)
eval_2() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/traces-api.spec.ts && npx vitest run tests/unit/spans-campos.spec.ts tests/unit/spans-io.spec.ts tests/unit/spans.spec.ts tests/unit/exec-lista.spec.ts tests/unit/papel.spec.ts && npm run typecheck; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "linhas, filtros, ordem, página e totais do recorte"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "guarda: unidades vizinhas e typecheck (cobre a rota)"
    runnable: bash
    check_type: deterministic
    verifies: [B-7]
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
- editar `tests/unit/traces-api.spec.ts` ou qualquer outro teste
- mexer em `src/server/spans.ts`, `src/server/metrics.ts` ou `src/components/*`

## Do-Not-Touch
- `src/components/*`, `src/server/spans.ts`, `src/server/metrics.ts`, os testes

## Open Questions
(none)
