---
id: T-20261222-caminho-dados
title: "O caminho da factory ao trace, e as listas só com o que é dele"
titulo: "Dados do caminho entre as abas"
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
  - src/server/metrics.ts
  - src/server/factories.ts
  - src/server/traces.ts
  - src/app/api/runs/route.ts
  - src/app/api/traces/route.ts
  - src/app/api/tarefas/route.ts
creates_paths:
  - src/server/recorte.ts
  - src/app/api/caminho/route.ts
  - tests/unit/caminho-dados.spec.ts
source_note: "F18a caminho-dados"
created: 2026-12-23T04:59:17Z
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
accepted_at: 2026-12-23T05:17:53Z
evidence_refs: []

tests:
  paths:
    - tests/unit/caminho-dados.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-23T05:00:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:66539e769f6a560236129a7b7ed7e2b2afc881f73eee4e62dcc4fd791cff935d
accepted_tier: 1
accepted_attempt_id: 8e92b98d-9e7c-46dc-922e-5b2d67db560a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:66539e769f6a560236129a7b7ed7e2b2afc881f73eee4e62dcc4fd791cff935d
acceptance_record_digest: sha256:c3c0ea18d1c70b0b668ca13e4286a167d76d07f1e610d20f2209ca0a36683528
---
Papel: worker Caio | especialista-dados-ts; leia a definição dela e atue como tal.

# O caminho da factory ao trace, e as listas só com o que é dele

## Pedido do dono
"eu quero que abas se conversem digamos assim / dentro de uma factory eu posso ter tasks, que terão execuçoes com traces e spans. quero acesso fácil a esses caminhos" (22/12). Esta folha é só de dados: quem é dono de quem, e as três listas recortadas. A faixa do caminho e as abas vêm na folha seguinte.

Palavras: **sessão** é uma linha de `run`. **Recorte** é uma factory, uma tarefa do Orca ou uma execução aberta. **Execução** é um supervisor chamado ou uma conversa aberta à mão; workers, sub-workers e juízes são traces dela.

## Behavior
- **B-1** — As listas aceitam o recorte, junto dos filtros que já têm: `/api/runs?factory=<id>` (e `tarefa=<n>`, como hoje); `/api/traces?factory=<id>`, `tarefa=<n>` ou `run=<id>`; `/api/tarefas?factory=<id>`. Em `/api/traces`, `tarefa` só com dígitos é a tarefa do Orca; com texto segue sendo o título da folha. Com mais de um, vale o mais específico: `run`, depois `tarefa`, depois `factory` [pedido: "eu quero que abas se conversem"]
- **B-2** — As execuções de um recorte são as sessões dele que **ninguém do mesmo recorte chamou** e que a tela abre. Assim, o supervisor chamado pela conversa de um bot aparece na tarefa e na factory, com seus workers e juízes contados nele. Sem recorte, a lista não muda. Executor solto continua no grupo dos soltos, fora da contagem [pedido: "dentro de uma factory eu posso ter tasks, que terão execuçoes"]
- **B-3** — `/api/caminho?factory=|tarefa=|run=|trace=` devolve `{ passos, abas }`. Os passos sobem do alvo até a factory: `{ tipo, nome, href }`, com `tipo` em `factory`, `tarefa`, `execucao`, `trace`. A execução de um agente é a do supervisor despachado mais próximo dele, subindo por quem o chamou; sem nenhum, a primeira sessão que ninguém chamou. `run=<id>` de quem não é a execução ganha o passo do trace [pedido: "quero acesso fácil a esses caminhos"]
- **B-4** — Elo que o banco não prova não ganha endereço: execução sem tarefa dá o passo `{ tipo: "tarefa", nome: "Sem tarefa registrada", href: null }`; sem factory, "Sem factory" com `/factories/sem-factory` [pedido: "quero acesso fácil a esses caminhos"]
- **B-5** — `abas` diz aonde cada lista leva dentro do caminho, quantas linhas ela mostra e o nome de quem a recorta: Tarefas da factory; Execuções da tarefa (ou da factory, sem tarefa); Traces da execução (ou da tarefa, ou da factory). O `n` é **sempre igual** ao `count` da lista no mesmo endereço [pedido: "eu quero que abas se conversem"]
- **B-6** — Cada factory de `/api/factories` ganha `listas: { execucoes, traces }`: as linhas das duas listas dela, de sempre, não do período [pedido: "dentro de uma factory eu posso ter tasks"]
- **B-7** — Parâmetro malformado é 400. Em `/api/caminho`, alvo que o banco não conhece (ou a linha sintética `fabrica_role`) responde 200 com `{ passos: [], abas: null }`: a tela só não mostra caminho [pedido: "quero acesso fácil a esses caminhos"]
- **B-8** — A lista de traces conta os erros em menos de 1,5 s mesmo com uma sessão de 18 mil eventos [pedido: "quero acesso fácil a esses caminhos"]

## Onde mexer (arquivo e função)
- novo `src/server/recorte.ts`:
  - `lerRecorte(params)`: o recorte da URL. Sem nenhum, `undefined`; malformado, `null`. Números com até 15 dígitos; factory em minúsculas, números e hífens
  - `sessoesDe(db, recorte)`: o conjunto de ids. `run` usa `alcance` (metrics.ts); `tarefa`, `tarefasDoOrca(db)` e o campo `execucoes`; `factory`, `factoryDasExecucoes(db, lerDeclaracao().declaradas)`
  - `tarefasDaFactory(db, tarefas, factory)` e `caminho(db, alvo)`, que devolve `undefined` quando o alvo não existe
  - o supervisor de cada tarefa é a primeira sessão de cada despacho (`d.execucoes[0]`); se servir a duas tarefas, vale a do despacho mais novo (`d.inicio`)
- novo `src/app/api/caminho/route.ts`, com `reply`, `runId` e `badRequest` de `@/server/runtime`. **`reply` com `undefined` responde 404: aqui, devolva o caminho vazio**
- `src/server/metrics.ts`: `listRuns` aceita `dentro` (conjunto de ids); novas `execucoesDe(db, sessoes)`, a regra da B-2 (de `edge`, só entre sessões do recorte; `openable` e `spawnedIds` já existem), e `contaListas(db, sessoes)`, que devolve `{ execucoes, traces }` sem os soltos (`meta.soltos`) nas execuções e sem `fabrica_role` nos traces
- `src/server/factories.ts`: a regra "a tarefa é da factory do último supervisor que trabalhou nela", hoje dentro de `factories()`, vira a função exportada `factoryDaTarefa(t, dona)`; exporte `SEM_NOME`; `Factory` ganha `listas`
- `src/server/traces.ts`: `TraceFilter.dentro`; uma função exportada que dá o nome de um trace, o mesmo da lista (`vinculo(...).name`); e, nas duas consultas que contam erro, `+r.run_id = c.run_id` no lugar de `r.run_id = c.run_id`: o `+` faz o SQLite procurar pelo `ref`, que é único, em vez de percorrer a sessão inteira a cada chamada
- `src/app/api/runs/route.ts`, `traces/route.ts` e `tarefas/route.ts`: só a leitura do recorte

## Context
Os testes já estão em `tests/unit/caminho-dados.spec.ts`. Rode-os primeiro. O relógio vem de `clock()` (metrics.ts), que lê `OBS_NOW`; as horas são as de São Paulo (`formatDateTime`, `src/lib/period.ts`).

## Goal
Dado qualquer agente, tarefa ou factory, uma consulta diz o caminho até ele, e cada lista mostra só o que é dele.

## Mensagens esperadas na base (medidas em 23/12)
- CD-1: `expected [ 6 ] to deeply equal [ 6, 2 ]`
- CD-2: `expected [ 9, 8, 1, 6 ] to deeply equal [ 9, 6, 2 ]`
- CD-3: `expected [ 1, 2, … 11 ] to deeply equal [ 2, 3, 4, 5, 6, 7, 9, 10, 11 ]`
- CD-4: `expected [ 14, 13, 12, 11, 10 ] to deeply equal [ 14, 10 ]`
- CD-5 a CD-8: `/api/caminho responde GET: expected 'undefined' to be 'function'`
- CD-9: `a busca do erro não percorre a sessão inteira a cada chamada: expected 3939 to be less than 1500`
- CD-10: `dia: expected { horta: undefined, …(3) } to deeply equal { …(4) }`

## Rótulos
- passo sem tarefa: `Sem tarefa registrada`
- sem factory: `Sem factory`
- execução de hoje: `das 11:05`; de outro dia: `de 21/12 às 21:10`; sem início: `sem horário registrado`
- `por` de cada aba: `Factory Horta` (o nome dela), `Tarefa <título>`, `Execução das 11:05`

## Bordas
- entrada: parâmetro malformado é 400 nas quatro rotas; alvo desconhecido é caminho vazio (tests/unit/caminho-dados.spec.ts, eval_1)
- legado: sem recorte, as três listas respondem como hoje, e `tarefa=<texto>` em traces segue valendo (tests/unit/caminho-dados.spec.ts, eval_1)
- colisao: o mesmo supervisor em duas tarefas fica na do chamado mais novo (tests/unit/caminho-dados.spec.ts, eval_1)
- tempo: a hora do passo é a de São Paulo, e 21h10 de ontem não vira hoje (tests/unit/caminho-dados.spec.ts, eval_1)
- falha: tarefa sem despacho, despacho sem sessão e factory sem registro dão lista vazia e contagem 0 (tests/unit/caminho-dados.spec.ts, eval_1)
- real: numa cópia dos dados do computador, em 160 de 160 tarefas com execução a regra da B-2 dá exatamente os supervisores chamados (tests/unit/caminho-dados.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, os testes da folha e os que já cobriam as listas e as factories
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/caminho-dados.spec.ts && npm run typecheck && npx vitest run --maxWorkers=3 tests/unit/caminho-dados.spec.ts tests/unit/factories.spec.ts tests/unit/tarefas-numeros.spec.ts tests/unit/exec-lista.spec.ts tests/unit/quadro.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o caminho de cada alvo, as listas recortadas e as contagens iguais às listas (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Caio | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
