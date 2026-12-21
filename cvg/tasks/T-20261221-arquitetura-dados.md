---
id: T-20261221-arquitetura-dados
title: "A API da tarefa devolve um bloco por despacho, em ordem de início, com o total de cada um e o da tarefa"
titulo: "Dados da arquitetura de uma tarefa, despacho por despacho"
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
creates_paths:
  - src/app/api/tarefas/[n]/route.ts
  - tests/unit/tarefa-arquitetura.spec.ts
source_note: "F11 folha 3a: tarefaArquitetura e GET /api/tarefas/<n>"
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
signed_off_at: 2026-12-21T16:13:09Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T16:25:50Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tarefa-arquitetura.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:12ec22dd4a44e50674842d78de3f0ff8e46c4480fd936e2eee1cc63639769db1
accepted_tier: 1
accepted_attempt_id: a549ff13-c8a2-4813-83c8-443f6e6e8869
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:12ec22dd4a44e50674842d78de3f0ff8e46c4480fd936e2eee1cc63639769db1
acceptance_record_digest: sha256:7dbc9b9696b5872f01239eed15d440d92abb3297ebf8b0b8aee92fc24f37713a
---

Papel: worker Ravi | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Dados da arquitetura de uma tarefa, despacho por despacho

## Pedido do dono
eu quero ver a nível de task a arquitetura completa. Posso olhar execuções separadas, sim. Mas também quero visão por task

## Behavior
- **B-1** — `tarefaArquitetura(db, numero)` (em `src/server/tarefas.ts`) devolve `{ tarefa, despachos }` ou `null` para número desconhecido. `tarefa` é a tarefa com `total` (como `tarefasComTotais`); `despachos` vêm em ordem de início, cada um com os campos do `Despacho` mais `supervisor: number | null` (a execução do supervisor despachado), `parado: boolean` (`estado === "stopped"`), `total: Metric` (as execuções do despacho, a mesma soma de `tarefasComTotais`) e `ultimoEvento: string | null` (o `endedAt` do total) [pedido: "a arquitetura completa"]
- **B-2** — O total da tarefa é a soma dos totais dos despachos (chamadas, tokens e custo), os parados incluídos; despacho sem sessão tem `supervisor: null` e total zerado, sem execução inventada [pedido: "visão por task"]
- **B-3** — `GET /api/tarefas/<n>` devolve a arquitetura; 404 para tarefa desconhecida e 400 para `n` que não são dígitos [pedido: "visão por task"]

## Context
`tarefas.ts` já tem `tarefasDoOrca` e `tarefasComTotais` (folhas 1 e 2a) e o helper de soma por ids de metrics.ts; o formato de rota dinâmica é o de `src/app/api/runs/[id]/tree/route.ts` (`reply`, `badRequest`). O fixture compartilhado `tests/unit/tarefas-fixture.ts` tem o item 11 com 2 despachos (um parado, um continuado por `latest`) e o 12 com despacho sem sessão. Nenhum total existente muda.

## Goal
Uma chamada devolve tudo o que a tela da tarefa precisa para desenhar um contêiner por despacho e o total da tarefa.

## Mensagens esperadas na base (medidas antes do bind)
- `tarefa-arquitetura` A-1 a A-3: `tarefas.ts exporta tarefaArquitetura: expected 'undefined' to be 'function'`; A-4: `src/app/api/tarefas/[n]/route.ts existe: expected null not to be null`.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: número desconhecido é 404 e malformado é 400 (tests/unit/tarefa-arquitetura.spec.ts, eval_1)
- legado: `tarefasDoOrca`, `tarefasComTotais` e os totais seguem iguais (tests/unit/tarefas-numeros.spec.ts, eval_2)
- colisao: n/a — a soma da tarefa usa o mesmo helper sem repetir sessão (tests/unit/tarefa-arquitetura.spec.ts, eval_1)
- tempo: despachos em ordem de início (tests/unit/tarefa-arquitetura.spec.ts, eval_1)
- falha: despacho sem sessão não inventa execução (tests/unit/tarefa-arquitetura.spec.ts, eval_1)
- real: n/a — conferido pelo supervisor na prévia com a tarefa do item 125

## Success Criteria

```bash
# eval_1: arquitetura da tarefa e API
eval_1() {
  test -f tests/unit/tarefa-arquitetura.spec.ts && npx vitest run tests/unit/tarefa-arquitetura.spec.ts
}
# eval_2: guarda (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/tarefas-do-orca.spec.ts tests/unit/tarefas-numeros.spec.ts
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
    description: "arquitetura por despacho, soma da tarefa e API"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "guarda: tarefas e totais seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 40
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
- worker: Ravi | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/tarefa-arquitetura.spec.ts` ou `tests/unit/tarefas-fixture.ts`
- mudar totais, custo ou tokens existentes; criar tabela, coluna ou execução

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, `src/server/db.ts`, `src/server/adapters/orca.ts`, os testes e2e antigos

## Open Questions
(none)
