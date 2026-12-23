---
id: T-20261222-factories-dados
title: "Os dados da aba Factories"
titulo: "Dados da aba Factories"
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
creates_paths:
  - src/server/factories.ts
  - src/app/api/factories/route.ts
  - tests/unit/factories.spec.ts
source_note: "F18a factories-dados"
created: 2026-12-23T02:53:59Z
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
accepted_at: 2026-12-23T03:05:51Z
evidence_refs: []

tests:
  paths:
    - tests/unit/factories.spec.ts
signed_off: true
signed_off_by: supervisor:Joana
signed_off_at: 2026-12-23T02:54:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1cb5f3c6df874f57c1323ee5a0f4d3a6a9b90d7f8656c7326f3ba3f5260f8333
accepted_tier: 1
accepted_attempt_id: a3710bb9-578c-404d-88db-626580649a6f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1cb5f3c6df874f57c1323ee5a0f4d3a6a9b90d7f8656c7326f3ba3f5260f8333
acceptance_record_digest: sha256:cb143d7eda050c9e6d048fd74e2001eecff9b6390bf7e1e00d42dc7e04b217b5
---
Papel: worker Davi | especialista-dados-ts; leia a definição dele e atue como tal.

# Os dados da aba Factories: cada factory se declara, e os registros se juntam por ela

## Pedido do dono
"Uma aba para Factories. De alguma forma, uma factory precisa declarar que é a Factory TAL NOME, e isso pode ser agrupado no UI com uma aba" (22/12). E: "você não criou a aba Factories" (22/12, 21h03).

## Behavior
- **B-1** — **A declaração** sai de um arquivo só, `factories.yaml`: uma lista de `{id, nome, resumo, repos}`, na ordem do arquivo. O caminho é `OBS_FACTORIES` ou, sem ele, `~/fabrica/factories.yaml`. Sem arquivo, com arquivo que não se lê ou que não é uma lista, volta vazia e um aviso diz o que houve [pedido: "uma factory precisa declarar que é a Factory TAL NOME"]
- **B-2** — Uma factory mal declarada vira um aviso com a posição dela no arquivo, e as outras continuam valendo: id fora de `minúsculas-com-hífen` (ou igual a `sem-factory`), id repetido, sem nome, sem repositório, repositório que já é de outra [pedido: "uma factory precisa declarar que é a Factory TAL NOME"]
- **B-3** — **De quem é cada agente:** da factory de quem o chamou, de cima para baixo (toda aresta de `edge` conta); sem ela, a do próprio repositório; sem prova, `sem-factory`. Um laço nos registros não prende a leitura [pedido: "isso pode ser agrupado"]
- **B-4** — **Os números** (execuções, custo, chamadas sem preço e tokens) são do período. A soma das factories com `sem` é igual ao total do FinOps em todo período, e a soma das `partes` é igual a `sem`. Sem chamada no período, custo e tokens são `null`, nunca zero [pedido: "isso pode ser agrupado"]
- **B-5** — **O estado é de agora**, e a lista sai nesta ordem: `trabalhando` (tem agente em andamento, pelo mesmo estado da arquitetura), `esperando-voce` (tem tarefa que espera o dono), `parada`, `sem-registro`; no mesmo estado, a de atividade mais recente primeiro, depois o nome [pedido: "Uma aba para Factories"]
- **B-6** — **As tarefas** são da factory do último supervisor que trabalhou nelas; sem supervisor, de `sem`. Cada uma diz se alguém trabalha nela agora; a mexida por último vem primeiro [pedido: "Uma aba para Factories"]
- **B-7** — `GET /api/factories?periodo=dia|semana|mes|6meses`: sem período, o mês; período desconhecido, 400 [pedido: "Uma aba para Factories"]

## A resposta
```ts
{ periodo: { chave, rotulo }, avisos: string[], factories: Factory[], sem: Factory }
// Factory: id, nome, resumo, repos[], execucoes, nanoUsd | null, semPreco, tokens | null,
//   estado: "trabalhando" | "esperando-voce" | "parada" | "sem-registro", agentesAgora, ultimaAtividade | null,
//   tarefas: { numero, titulo, estado | null, atualizadaEm | null, execucoes, agora }[],
//   partes: { nome, execucoes, nanoUsd, semPreco, tokens }[]   (só em `sem`; nas outras, [])
```
`sem` tem id `sem-factory`, nome "Sem factory" e resumo "O que não é de nenhuma factory declarada.". As partes, só as que têm execução, nesta ordem: "Conversas com os bots" (repositório que começa com `bot `), "Agentes sem supervisor conhecido" (`cópia temporária`) e "Outras pastas".

## Onde mexer (arquivo e função)
- `src/server/factories.ts` (novo): `SEM_FACTORY`; `lerDeclaracao(arquivo?)` → `{ declaradas, avisos }`; `factoryDasExecucoes(db, declaradas, repos?)` → `Map<id da execução, id da factory>`; `factories(db, periodo, agora, declaracao?)` → a resposta acima. O pacote `yaml` já é dependência
- `src/server/metrics.ts`, duas funções novas e exportadas, sem mudar as que existem:
  - `repositorios(db)` → `Map<id, repositório>`, com o mesmo `repoDaExecucao` da lista e do FinOps
  - `metricasPorGrupo(db, { from, to }, grupoDe)` → `Map<grupo, Metric>`, com as mesmas `calls`, `group` e `metric` do FinOps
- `src/app/api/factories/route.ts` (novo): usa `reply`, `now` e `badRequest` de `@/server/runtime`, como as outras rotas

O que já existe e serve: `estadosDe` e `descendentesPorSpawn` (`src/server/estados.ts`) para saber quem trabalha agora, olhando só quem escreveu nos últimos 30 minutos e não tem `outcome` (estados `andamento` e `esperando`); `tarefasDoOrca` (`src/server/tarefas.ts`) para as tarefas e os despachos (o supervisor de um despacho é a primeira execução dele); `periodRange` (`src/lib/period.ts`). A linha `fabrica_role` não é um agente: fica fora do estado e da última atividade.

Leia as chamadas do período uma vez só: o banco real tem 70 mil. Não mude o esquema do banco.

## Context
Os testes já estão no repositório: `tests/unit/factories.spec.ts` (FD-1 a FD-7), com dados sintéticos e relógio fixo. Os servidores de teste (`tests/e2e/app.ts` e `tests/integration/server.ts`) já apontam `OBS_FACTORIES` para um arquivo que não existe: nenhum teste lê o arquivo de verdade da máquina. A tela é de outra folha, que roda ao mesmo tempo e tem os próprios tipos: não crie nada em `src/components`, `src/lib` nem página.

## Goal
Uma chamada só diz, por factory, quem ela é, se trabalha agora, em quê, e quanto custou no período, com a soma igual à do FinOps.

## Mensagens esperadas na base (medidas antes do bind)
- typecheck: `tests/unit/factories.spec.ts: error TS2307: Cannot find module '../../src/server/factories'` e o mesmo para `'../../src/app/api/factories/route'`
- FD-1 a FD-6: `src/server/factories.ts exporta factories: expected 'undefined' to be 'function'`; FD-7: `src/app/api/factories/route.ts exporta GET: expected 'undefined' to be 'function'`
- `finops-projetos` e `finops-leve` já passam e são guardas

## Bordas
- entrada: arquivo ausente, quebrado, vazio, ou com factories mal declaradas (tests/unit/factories.spec.ts, eval_1)
- legado: execução antiga sem ligação cai no próprio repositório ou em `sem-factory` (tests/unit/factories.spec.ts, eval_1)
- colisao: o mesmo repositório em duas factories vira aviso, e vale a primeira (tests/unit/factories.spec.ts, eval_1)
- tempo: sem chamada no período é vazio, nunca zero (tests/unit/factories.spec.ts, eval_1)
- falha: laço nos registros e despacho sem sessão não derrubam a leitura (tests/unit/factories.spec.ts, eval_1)
- real: o coordenador confere a soma com o FinOps e o tempo numa cópia do banco real antes de levar à prévia (tests/unit/factories.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: tipos, as factories e o FinOps que divide as mesmas contas
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/factories.spec.ts && npm run typecheck && npx vitest run tests/unit/factories.spec.ts tests/unit/finops-projetos.spec.ts tests/unit/finops-leve.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "declaração, de quem é cada agente, soma igual à do FinOps, estado, tarefas e rota (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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
- supervisor: Joana | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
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
