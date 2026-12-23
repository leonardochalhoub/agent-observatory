---
id: T-20261222-quadro-dados
title: "A coluna de cada tarefa no quadro ao vivo, num endpoint só"
titulo: "Dados do quadro ao vivo"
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
  - src/server/tarefas.ts
creates_paths:
  - src/server/quadro.ts
  - src/app/api/quadro/route.ts
  - tests/unit/quadro.spec.ts
source_note: "F18a quadro-dados"
created: 2026-12-23T03:36:14Z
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
accepted_at: 2026-12-23T03:50:22Z
evidence_refs: []

tests:
  paths:
    - tests/unit/quadro.spec.ts
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-23T03:36:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:81fbb173411f0ccae621b1628956b896e58a0fb32bb42053a376b1aaad4d3ac5
accepted_tier: 1
accepted_attempt_id: 2b71b45a-a33a-49a0-8d6b-b62b5a0b5ee6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:81fbb173411f0ccae621b1628956b896e58a0fb32bb42053a376b1aaad4d3ac5
acceptance_record_digest: sha256:9450e776fdcb7c0663aac3c7d57f5ff1ce964ba7ff5dac6939dd578dc246364f
---
Papel: worker Nilo | especialista-dados-ts; leia a definição dela e atue como tal.

# A coluna de cada tarefa no quadro ao vivo, num endpoint só

## Pedido do dono
"na main page com dashboards que te pedi, e indicadores, quero um quadro kanban ao vivo, que mostre Tarefas em diferentes status, com cores, bonito. A tarefa pode estar planejada por exemplo, em andamento ou Concluída ou talvez com erro?" (22/12). Esta folha entrega os dados do quadro; a tela vem noutra folha.

## Behavior
- **B-1** — `src/server/quadro.ts` exporta `quadro(db, periodo, agora)`: `{ periodo: { chave, rotulo }, total, canceladas, concluidasFora, concluidasAntes, colunas }`. As colunas são sempre cinco, nesta ordem: `planejada` "Planejada", `andamento` "Em andamento", `esperando` "Esperando", `erro` "Com erro", `concluida` "Concluída"; cada uma com `{ id, nome, total, cartoes }`. As tarefas são as de `tarefasDoOrca` [pedido: "que mostre Tarefas em diferentes status"]
- **B-2** — Cada tarefa cai numa coluna só, pela primeira regra que servir:
  1. `canceled`: fora do quadro, contada em `canceladas`
  2. `done`: Concluída (código `concluido`, texto "Concluída")
  3. `needs_you`: Esperando (`esperando`, "Esperando você"), com `esperaVoce: true`. Vale mesmo com alguém trabalhando: a pergunta ao dono nunca se esconde
  4. algum despacho `working`: Em andamento (`andamento`, "Em andamento")
  5. `in_progress` com o último despacho `failed` ou `stopped`: Com erro (`falhou`, "Com erro")
  6. `in_progress`: Em andamento (`ocioso`, "Sem ninguém agora")
  7. `waiting`: Esperando (`esperando`, "Esperando")
  8. `planned` e qualquer outra situação: Planejada (`criado`, "Planejada") [pedido: "A tarefa pode estar planejada por exemplo, em andamento ou Concluída ou talvez com erro?"]
- **B-3** — `motivo` de cada cartão: em "Esperando você", a pergunta curta do Orca (`question.gist`) ou, sem ela, a pergunta (`question.text`); em `waiting`, o que espera (`wait.text`), também quando alguém trabalha; em Com erro, "A última tentativa falhou" (`failed`) ou "A última tentativa foi parada antes de terminar" (`stopped`), e o mesmo na Planejada cujo último despacho terminou assim; em situação que o painel não conhece, "O Orca não informou a situação"; nos outros casos, `null`. `relato` é o `reason` do último despacho que falhou, só nesses casos de falha [pedido: "ou talvez com erro?"]
- **B-4** — `desde` de cada cartão: Concluída, a hora em que terminou (`closedAt`; sem ela, a última mudança); alguém trabalhando, o início do primeiro despacho `working`; Com erro, o fim do último despacho; as demais, a última mudança (`atualizadaEm`) [pedido: "quadro kanban ao vivo"]
- **B-5** — O cartão é `{ numero, titulo, bot, estado: { codigo, texto }, esperaVoce, workers, motivo, relato, desde, total }`. `total` é o mesmo da aba Tarefas (`metricOfRuns` das execuções dela). `workers` conta quem trabalha agora: as execuções que os despachos `working` alcançam, sem o supervisor de cada um e sem juiz, com estado `andamento` ou `esperando` em `estadosDe` (`src/server/estados.ts`; no contexto, `papel` vazio e `descendentes` de `descendentesPorSpawn`), numa chamada só para todas as tarefas [pedido: "em andamento"]
- **B-6** — Ordem em cada coluna: primeiro quem espera o dono e quem tem alguém trabalhando; dentro do grupo, `desde` mais recente; no empate, o número maior. Concluída traz só as que terminaram no período, com os 13 cartões mais recentes e o `total` de todas; as outras colunas trazem todos os cartões. `concluidasFora` conta as concluídas de fora do período, e a soma dos `total` com `canceladas` e `concluidasFora` é sempre `total` [pedido: "Concluída"]
- **B-7** — O período é o de `periodRange` para `dia`, `semana`, `mes` e `6meses`. `concluidasAntes` conta as que terminaram em `trechoAnterior(periodo, agora)`; é `null` quando a primeira tarefa foi criada depois do início desse trecho [pedido: "e indicadores"]
- **B-8** — `GET /api/quadro?periodo=`: sem parâmetro, `semana`; período fora de `PERIODOS` (de `src/server/dashboard.ts`), 400. Relógio e respostas por `now`, `reply` e `badRequest` de `runtime` [pedido: "ao vivo"]

## Onde mexer (arquivo e função)
- novos: `src/server/quadro.ts`, `src/app/api/quadro/route.ts` (igual à rota do dashboard)
- `src/server/adapters/orca.ts`: `OrcaItem` ganha `closedAt`, `pergunta` e `espera`; `OrcaDispatch` ganha `motivo` (o `reason`); preencha em `itemDoOrca`, com `text` e `instante`
- `src/server/tarefas.ts`: `Tarefa` ganha `terminadaEm`, `pergunta` e `espera`; `Despacho` ganha `motivo`. O estado do Orca já gravado pode não ter esses campos: use `?? null`

Os textos do Orca já passam por `redactJson` na ingestão: não grave por outro caminho. Não crie tabela, coluna nem índice: o banco não muda nesta folha.

## Context
Os testes já estão no repositório: `tests/unit/quadro.spec.ts` e os das tarefas que já existiam. Rode-os primeiro. Os códigos de estado são os de `src/lib/estado.ts`.

## Goal
Um pedido devolve o quadro inteiro, com cada tarefa uma vez, em cerca de meio segundo.

## Mensagens esperadas na base (medidas em 23/12)
- QD-1 a QD-6: `src/server/quadro.ts exporta quadro: expected 'undefined' to be 'function'`
- QD-7: `src/app/api/quadro/route.ts exporta GET: expected 'undefined' to be 'function'`

## Rótulos
- texto novo: "Planejada", "Em andamento", "Esperando", "Com erro", "Concluída", "Esperando você", "Sem ninguém agora", "A última tentativa falhou", "A última tentativa foi parada antes de terminar", "O Orca não informou a situação"

## Bordas
- entrada: período desconhecido, `intervalo` e `__proto__` são 400; situação desconhecida ou ausente não some (tests/unit/quadro.spec.ts, eval_1)
- legado: estado do Orca gravado antes, sem os campos novos, abre sem erro (tests/unit/quadro.spec.ts, eval_1)
- colisao: concluída com um despacho que ficou aberto conta só em Concluída (tests/unit/quadro.spec.ts, eval_1)
- tempo: primeiro instante do dia, ontem depois da hora de agora e mês anterior (tests/unit/quadro.spec.ts, eval_1)
- falha: sem Orca ou sem tarefas, cinco colunas vazias (tests/unit/quadro.spec.ts, eval_1)
- real: medido em 23/12 numa cópia do banco real, de 290 a 540 ms nos quatro períodos (tests/unit/quadro.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, os testes da folha e os das tarefas
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/quadro.spec.ts && npm run typecheck && npx vitest run --maxWorkers=3 tests/unit/quadro.spec.ts tests/unit/tarefas-do-orca.spec.ts tests/unit/tarefas-numeros.spec.ts tests/unit/tarefa-arquitetura.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "cada tarefa uma vez, na coluna certa, com o motivo e os números da aba Tarefas (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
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
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Nilo | especialista-dados-ts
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
