---
id: T-20261222-trace-da-tarefa
title: "Aba Traces: cada linha mostra a sua tarefa, a mesma do caminho no topo"
titulo: "A tarefa certa em cada trace"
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
  - src/server/recorte.ts
  - src/server/metrics.ts
  - src/server/traces.ts
creates_paths:
  - tests/unit/trace-da-tarefa.spec.ts
source_note: "F18a trace-da-tarefa"
created: 2026-12-23T13:52:54Z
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
accepted_at: 2026-12-23T14:13:59Z
evidence_refs: []

tests:
  paths:
    - tests/unit/trace-da-tarefa.spec.ts
signed_off: true
signed_off_by: supervisor:Bruna
signed_off_at: 2026-12-23T13:54:53Z
signed_off_sig: hmac-sha256-v3:705d1b9b:223d2358af8326bdc524fa01929a5d7dd295a358c521e1a257c602e2137f9c54
accepted_tier: 1
accepted_attempt_id: e5eab3bd-4b16-46c0-afa3-7bfb62e504c1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:223d2358af8326bdc524fa01929a5d7dd295a358c521e1a257c602e2137f9c54
acceptance_record_digest: sha256:bf8a2a5058d2e2fc17378c7f7bdb0966e0c3e37d60822015fff8b1ca2718a4e5
---

Papel: worker Lino | especialista-dados-ts; leia a definição dela e atue como tal.

# Aba Traces: cada linha mostra a sua tarefa, a mesma do caminho no topo

## Pedido do dono
"dentro de uma factory eu posso ter tasks, que terão execuçoes com traces e spans. quero acesso fácil a esses caminhos" (22/12). E: "muitos agentes soltos, está errado" (22/12). O caminho no topo já sabe a tarefa de cada trace. A coluna "Tarefa / Projeto" mostra outra coisa, o título da folha da fábrica, e por isso todo supervisor aparece "sem tarefa" e o worker em andamento aparece "tarefa não identificada", com a tarefa certa escrita logo acima.

## Behavior
- **B-1** — A tarefa de um trace é a do dono (o item da Orca), a mesma do caminho no topo: sobe por quem chamou a sessão até o supervisor que a Orca despachou, e vale a tarefa do despacho mais novo dele; no empate de horário, a de número maior. Sem tarefa do dono, fica o título da folha, como hoje. Sem as duas, `null` [pedido: "muitos agentes soltos, está errado"]
- **B-2** — Numa pasta de cópia (`cvg-wt-…`, `cvg-judge-…`) sem folha registrada, o projeto é o da execução que a chamou. "tarefa não identificada" e o motivo (`semProva`) só ficam na sessão que nem a folha nem quem a chamou explicam [pedido: "muitos agentes soltos, está errado"]
- **B-3** — O nome do agente continua dizendo a folha, que é a parte do trabalho dele. Só o nome genérico sem folha, que hoje termina em "tarefa não identificada", passa a usar a tarefa do dono [pedido: "quero acesso fácil a esses caminhos"]
- **B-4** — O filtro "Tarefa", as opções dele e a busca valem para a tarefa que a linha mostra, cada título uma vez [pedido: "quero acesso fácil a esses caminhos"]
- **B-5** — A lista, a página do trace, o pai, os filhos e o caminho usam a mesma função: nenhum deles tem regra própria. O que o caminho mostra hoje não muda [pedido: "dentro de uma factory eu posso ter tasks, que terão execuçoes com traces e spans"]
- **B-6** — A lista lê as chamadas de todas as sessões numa consulta só (hoje é uma por sessão, mais de 3 mil), com os mesmos tokens e custos. A página de um trace lê só a cadeia dele, não o banco inteiro [pedido: "quero acesso fácil a esses caminhos"]

## Onde mexer (arquivo e função)
- `src/server/tarefas.ts`: função nova e exportada `donoDasSessoes(db, todas = false)`, que devolve `(id) => { execucao, tarefa: { numero, titulo } | null }`. Traga para cá a regra que hoje está em `recorte.ts` (`tarefaDoSupervisor`, `quemChamou`, `execucaoDe`). O supervisor é a sessão cujo 1º pedido (`primeiroPedido`) traz um `--dispatch-id` (`idDoDespacho`) que é o `ref` ou o `latest` de um despacho dos itens. Com `todas`, leia os pedidos e as arestas uma vez; sem ele, só os da cadeia pedida (`primeiroPedido(db, id)` e as arestas que chegam no id)
- `src/server/recorte.ts`: as três funções saem, e `caminho` usa `donoDasSessoes`
- `src/server/metrics.ts`: função nova `callsByRun(db, ids)`, que devolve as chamadas por sessão numa consulta. São milhares de ids: passe-os como um parâmetro só (`json_each`), não um `?` para cada. `group` passa a ser exportada
- `src/server/traces.ts`: `identidadeDe` recebe o dono e a pasta da execução; `sessaoUma`, `vinculo`, `nomeDoTrace`, `traceDetail` e `listTraces` passam a função do dono adiante. `traces.ts` não pode importar `recorte.ts`, que já o importa

## Context
O teste já está no repositório: `tests/unit/trace-da-tarefa.spec.ts` (novo). Os testes antigos da aba (`traces-nomes`, `traces-papel`, `traces-api`, `traces-opcoes`, `traces-detalhe`, `traces-rapida`) e do caminho (`caminho-dados`) passam e devem continuar passando. `redact` vale para o título da tarefa, como já vale para o da folha.

## Goal
Nenhuma linha de Traces diz "sem tarefa" quando o caminho no topo sabe qual é, e a lista não fica mais lenta.

## Mensagens esperadas na base (medidas em 23/12)
Falham os 7 testes de `trace-da-tarefa.spec.ts`; os outros já passam.
- TD-1: `expected [ null, 'O regador novo', …(3) ] to deeply equal [ Array(5) ]`
- TD-2: `expected null to be 'Portão da horta'`
- TD-3: `expected [ [ 'horta-app', null ], …(3) ] to deeply equal [ [ 'horta-app', null ], …(3) ]`
- TD-4: `expected 'worker · tarefa não identificada' not to contain 'tarefa não identificada'`
- TD-5: `expected [ 'O regador novo' ] to deeply equal [ Array(4) ]`
- TD-6: `caminho do trace 8: expected null to be 'Sementes de inverno'`
- TD-7: `leituras da tabela de chamadas por sessão: expected 11 to be less than or equal to 1`

## Rótulos
- texto novo: nenhum

## Bordas
- entrada: conversa aberta à mão e executor que ninguém chamou continuam sem tarefa (tests/unit/trace-da-tarefa.spec.ts, eval_1)
- legado: sem itens da Orca, a linha mostra o título da folha, como hoje (tests/unit/traces-nomes.spec.ts, eval_1)
- colisao: um supervisor chamado para duas tarefas, com horários diferentes e com o mesmo horário (tests/unit/trace-da-tarefa.spec.ts, eval_1)
- tempo: despacho sem horário de início perde para o que tem (tests/unit/trace-da-tarefa.spec.ts, eval_1)
- falha: duas sessões que se chamam uma à outra não prendem a busca (tests/unit/trace-da-tarefa.spec.ts, eval_1)
- real: as pastas de cópia vêm como a ingestão grava ("-tmp-cvg-wt-x") e o `--dispatch-id` vem no 1º pedido do supervisor (tests/unit/trace-da-tarefa.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, a tarefa de cada trace, e o que já cobria a aba e o caminho no servidor
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/trace-da-tarefa.spec.ts && npm run typecheck && npx vitest run tests/unit/trace-da-tarefa.spec.ts tests/unit/traces-api.spec.ts tests/unit/traces-nomes.spec.ts tests/unit/traces-papel.spec.ts tests/unit/traces-opcoes.spec.ts tests/unit/traces-detalhe.spec.ts tests/unit/traces-rapida.spec.ts tests/unit/caminho-dados.spec.ts tests/unit/tarefas-do-orca.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a tarefa do dono na lista, na página e no filtro, igual à do caminho, com uma leitura só (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 45
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- supervisor: Bruna | agentspec:architect:genai-architect
- worker: Lino | especialista-dados-ts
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
