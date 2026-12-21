---
id: T-20261221-tarefas-do-orca
title: "O painel lê os itens do Orca como tarefas, liga cada despacho às sessões e nomeia o supervisor pelo título"
titulo: "Ler as tarefas do Orca e nomear o supervisor pelo título"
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
  - src/server/adapters/orca.ts
  - src/server/metrics.ts
creates_paths:
  - src/server/tarefas.ts
  - tests/unit/tarefas-do-orca.spec.ts
source_note: "F11 folha 1: tarefa = item do Orca; despacho ligado às sessões; nome do supervisor pelo título"
created: 2026-12-21T13:45:22Z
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
signed_off_at: 2026-12-21T13:55:00Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T14:18:23Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tarefas-do-orca.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:15ecc7bbc7b5555e64d32c1606a4aa34b0ba2834041ef21e5a37576b677e241b
accepted_tier: 1
accepted_attempt_id: d6afadba-4e85-43e8-be1f-1f19c99b1985
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:15ecc7bbc7b5555e64d32c1606a4aa34b0ba2834041ef21e5a37576b677e241b
acceptance_record_digest: sha256:5d5c0a3369179599d8827f048d4c0c229dcd808383964e05be21d08f3ad38343
---

Papel: worker Lia | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Ler as tarefas do Orca e nomear o supervisor pelo título

## Pedido do dono
eu quero ver a nível de task a arquitetura completa. Posso olhar execuções separadas, sim. Mas também quero visão por task; e esse título deve aparecer nos nomes das execuções

## Behavior
- **B-1** — `readOrca` lê também os itens de cada bot (`orca bot item list --bot <nome> --all --json --limit 100`, seguindo `nextCursor` com `--cursor`) e guarda em `OrcaState.items`: `{ uid, number, title, description, status, bot, createdAt, updatedAt, dispatches: [{ ref, latest, title, state, startedAt, settledAt, pr }] }`; só os links `kind: "dispatch"` viram despacho. Falha ao ler os itens de um bot não derruba bots, conversas nem worktrees [pedido: "visão por task"]
- **B-2** — `mergeOrca` guarda os itens que o Orca deixou de mostrar, com `gone: true`; o item que mudou vale o novo; estado antigo sem `items` segue lendo [pedido: "visão por task"]
- **B-3** — Novo `src/server/tarefas.ts` exporta `tarefasDoOrca(db): Tarefa[]` (lê `meta.orca`). `Tarefa = { numero, titulo, resumo (null sem descrição), estado (status do item), bot, criadaEm, atualizadaEm (ISO ou null), despachos: Despacho[], execucoes: number[] }`; `Despacho = { ref, latest, titulo, estado, inicio, fim (ISO ou null), execucoes: number[], semSessao: boolean }`. Tarefas por `numero` decrescente; despachos por `inicio` crescente [pedido: "visão por task"]
- **B-4** — O despacho liga à execução cujo preâmbulo traz `--dispatch-id` igual ao `ref` ou ao `latest`; `execucoes` do despacho é essa execução (supervisor) primeiro e, depois, todas as descendentes dela pelas arestas (`edge`); a lista da tarefa é a união sem repetir id. Despacho sem execução conhecida: `execucoes: []`, `semSessao: true`, e nenhuma execução é criada. `titulo` do despacho é o do link ou, vazio, o do item [pedido: "a arquitetura completa"]
- **B-5** — Fonte 0 do nome: a execução do supervisor despachado se chama pelo `titulo` do despacho (o do item, se vazio), antes de nome e título gravados; vale na lista, na árvore e no detalhe (`nomeDaExecucao`). Worker, juiz e execução sem despacho de item seguem como eram [pedido: "esse título deve aparecer nos nomes das execuções"]
- **B-6** — Ler os itens não muda custo, tokens, execuções nem totais; sem Orca, sem itens ou com o Orca falhando, `tarefasDoOrca` devolve `[]` e nada quebra [pedido: "visão por task"]

## Context
`readOrca`/`mergeOrca` (adapters/orca.ts) já guardam o estado do Orca em `meta.orca` (ingest.ts) e ele chega ao `derive`; `nomeDaExecucao` (metrics.ts) recebe o pedido inteiro (preâmbulo com `--dispatch-id ctx_<hex>`) e `dadosDaFabrica` lê uma vez por chamada: o mapa `ref/latest → título` entra aí e a fonte 0 é aplicada em `nomeDaExecucao`, sem mexer em label.ts. A ligação despacho → execução usa o mesmo preâmbulo que `deriveDispatch` (derive.ts, não tocar). Nenhuma tabela nova: os itens ficam em `meta.orca`.

## Goal
`tarefasDoOrca` devolve as tarefas com os despachos ligados às execuções, e o supervisor despachado ganha o título do despacho como nome.

## Mensagens esperadas na base (medidas antes do bind)
- `tarefas-do-orca` T-1: `expected [] to deeply equal [ 11, 12, 13 ]`; T-2: `mergeOrca devolve os itens: expected undefined to be defined`; T-3 e T-5: `src/server/tarefas.ts existe e exporta tarefasDoOrca: expected null not to be null`; T-4: `expected 'You are working inside Orca. You are …' to be 'Despacho parado sintético'`.
- Guarda: a ligação `sup1 → w1` por spawn já existe na base (probe com a mesma fixture: uma aresta `spawn`).

## Rótulos
- `You are working inside Orca.` (exec-lista.spec.ts:144) segue como está para a execução sem despacho de item.

## Bordas
- entrada: item sem descrição, sem despacho, despacho com título vazio (tests/unit/tarefas-do-orca.spec.ts, eval_1)
- legado: estado antigo do Orca sem `items`; execução sem item segue com o nome de antes (tests/unit/tarefas-do-orca.spec.ts, eval_2)
- colisao: a mesma execução alcançada por dois despachos conta uma vez na tarefa (tests/unit/tarefas-do-orca.spec.ts, eval_1)
- tempo: despachos em ordem de início; itens de várias páginas (tests/unit/tarefas-do-orca.spec.ts, eval_1)
- falha: `orca` que sai com erro nos itens não quebra a ingestão; despacho sem sessão não inventa nó (tests/unit/tarefas-do-orca.spec.ts, eval_1)
- real: n/a — conferido pelo supervisor na prévia, contando itens, despachos e execuções com título do item antes e depois

## Success Criteria

```bash
# eval_1: itens, ligação, nome do supervisor e totais
eval_1() {
  test -f tests/unit/tarefas-do-orca.spec.ts && npx vitest run tests/unit/tarefas-do-orca.spec.ts
}
# eval_2: guarda (a base já cumpre): ligação por despacho, dados, lista, nomes e Orca sintético
eval_2() {
  npx vitest run tests/unit/dispatch.spec.ts tests/unit/dados.spec.ts tests/unit/exec-lista.spec.ts tests/unit/titulo-legivel.spec.ts tests/unit/rotulos-residuais.spec.ts tests/unit/repos-da-fabrica.spec.ts tests/unit/adapter.spec.ts tests/unit/abrir-trace.spec.ts tests/unit/ligar-executores.spec.ts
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
    description: "itens lidos, despachos ligados, supervisor nomeado pelo título, totais iguais"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "guarda: ligação, dados, lista e nomes seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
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
- worker: Lia | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter adapters/orca.ts, metrics.ts e tarefas.ts; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/tarefas-do-orca.spec.ts`
- gravar título, resumo ou texto de item em fixture, log ou arquivo fora de `meta.orca`
- criar tabela, coluna ou execução nova; mudar custo, tokens ou totais
- tocar `derive.ts` (a ligação despacho → worker já existe)

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, `src/server/db.ts`, os testes e2e antigos

## Open Questions
(none)
