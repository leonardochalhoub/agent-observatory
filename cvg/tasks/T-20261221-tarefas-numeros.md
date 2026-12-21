---
id: T-20261221-tarefas-numeros
title: "Cada tarefa soma custo, tokens e tempo das suas execuções sem contar duas vezes a mesma sessão, e a lista filtra por tarefa"
titulo: "Somar os números de cada tarefa e filtrar execuções por tarefa"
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
  - src/server/tarefas.ts
  - src/server/metrics.ts
  - src/app/api/runs/route.ts
creates_paths:
  - src/app/api/tarefas/route.ts
  - tests/unit/tarefas-numeros.spec.ts
  - tests/unit/tarefas-fixture.ts
source_note: "F11 folha 2a: totais por tarefa, API de tarefas e filtro por tarefa na lista de Execuções"
created: 2026-12-21T14:00:00Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T14:34:33Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T14:55:52Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tarefas-numeros.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:fbc068c94a284702fa241be6e30fecfda63b5e9417a8856a725fa0fdff9e96b3
accepted_tier: 1
accepted_attempt_id: ff8b6bb3-a2b4-4eb6-8281-eeaf1d706b0c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fbc068c94a284702fa241be6e30fecfda63b5e9417a8856a725fa0fdff9e96b3
acceptance_record_digest: sha256:447db98fd9463e09b73d3140d1785f4ee04dad5bb931e211dabbb14d71a4774e
---

Papel: worker Mia | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Somar os números de cada tarefa e filtrar execuções por tarefa

## Pedido do dono
quero visão por task; a soma do cartão é a soma das execuções da tarefa, sem contar duas vezes a mesma sessão; na lista de Execuções, o filtro Tarefa mostra só as execuções daquela tarefa

## Behavior
- **B-1** — `tarefasComTotais(db)` (em `src/server/tarefas.ts`) devolve cada `Tarefa` mais `total: Metric`, somado só sobre `execucoes` da tarefa (cada execução uma vez, mesmo regra de `totalMetric`: use um helper exportado de metrics.ts que receba ids); sem execuções o total é zero (`calls: 0`), nunca invenção [pedido: "soma das execuções da tarefa"]
- **B-2** — A mesma sessão em dois despachos da tarefa, ou em duas tarefas, conta uma vez em cada soma (N-2) [pedido: "sem contar duas vezes a mesma sessão"]
- **B-3** — `listRuns` aceita `tarefa?: number` na lista simples e na paginada (`page`): só as execuções da tarefa; tarefa sem execuções ou desconhecida devolve vazio; `count` e `all` da página seguem o filtro; sem `tarefa` nada muda [pedido: "o filtro Tarefa mostra só as execuções daquela tarefa"]
- **B-4** — `GET /api/tarefas` devolve `{ tarefas: TarefaComTotais[] }` (mais nova primeiro) e `GET /api/runs?tarefa=<n>` repassa o filtro (com ou sem `limit`); `tarefa` que não são dígitos é 400 (`badRequest`) [pedido: "visão por task"]

## Context
`tarefas.ts` já tem `tarefasDoOrca` (folha 1, mergeada) com `execucoes` por tarefa. `totalMetric(db, project)` mostra como somar execuções por ids (`inRuns`, `calls`, `spansOf` em metrics.ts). `listRuns` e a rota `/api/runs` existem; o fixture compartilhado (`tests/unit/tarefas-fixture.ts`) tem 2 bots e 5 itens: 11 (2 despachos: um parado e um continuado por `latest`), 12 (despacho sem sessão), 13, 14 (reaproveita o supervisor do 11) e 15 (dois despachos para a mesma sessão). Nenhum total existente muda.

## Goal
Cada tarefa tem custo, tokens e tempo certos e a lista de Execuções sabe filtrar por ela.

## Mensagens esperadas na base (medidas antes do bind)
- `tarefas-numeros` N-1 e N-2: `tarefas.ts exporta tarefasComTotais: expected 'undefined' to be 'function'`; N-3: `expected [ 'avulsa', 'sup1', 'sup2', 'w1' ] to deeply equal [ 'sup1', 'sup2', 'w1' ]`; N-4: `src/app/api/tarefas/route.ts existe: expected null not to be null`.
- Guarda: `tarefas-do-orca.spec.ts` (5 testes) passa na base.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: `?tarefa=abc` é 400; tarefa desconhecida devolve vazio (tests/unit/tarefas-numeros.spec.ts, eval_1)
- legado: sem `tarefa` a lista e os totais ficam como eram (tests/unit/tarefas-numeros.spec.ts, eval_1)
- colisao: a mesma sessão em dois despachos ou tarefas conta uma vez (tests/unit/tarefas-numeros.spec.ts, eval_1)
- tempo: n/a — soma sem relógio
- falha: tarefa sem execução tem total zerado (tests/unit/tarefas-numeros.spec.ts, eval_1)
- real: n/a — conferido pelo supervisor na prévia: total da tarefa contra a soma das execuções dela

## Success Criteria

```bash
# eval_1: totais por tarefa, filtro e API
eval_1() {
  test -f tests/unit/tarefas-numeros.spec.ts && npx vitest run tests/unit/tarefas-numeros.spec.ts
}
# eval_2: guarda (a base já cumpre): tarefas, lista, totais e rota de execuções
eval_2() {
  npx vitest run tests/unit/tarefas-do-orca.spec.ts tests/unit/exec-lista.spec.ts tests/unit/runs-pagina.spec.ts tests/unit/runs-id-rapido.spec.ts tests/unit/finops-leve.spec.ts
}
# eval_3: tipos
eval_3() {
  npm run typecheck
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "totais por tarefa, filtro por tarefa e API"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "guarda: tarefas, lista e rotas seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 60
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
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
eval_3
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Mia | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/tarefas-numeros.spec.ts` ou `tests/unit/tarefas-fixture.ts`
- mudar totais, custo, tokens ou o texto de qualquer nome existente
- criar tabela, coluna ou execução nova

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, `src/server/db.ts`, `src/server/adapters/orca.ts`, os testes e2e antigos

## Open Questions
(none)
