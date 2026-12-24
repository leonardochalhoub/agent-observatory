---
id: T-20261222-gasto-por-factory-c2
title: "O FinOps soma o gasto por factory, diz a factory de cada operação e entrega as fontes dos preços"
titulo: "Gasto por factory no servidor"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/metrics.ts
  - src/app/api/finops/route.ts
  - src/lib/operacoes.ts
creates_paths: []
source_note: "F18a gasto-por-factory"
created: 2026-12-24T06:12:47Z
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
accepted_at: 2026-12-24T06:25:43Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lívia
signed_off_at: 2026-12-24T06:21:11Z
signed_off_sig: hmac-sha256-v3:705d1b9b:da1db96a41b7a02641b41a9f4cd924e4f91160ca11cf134c347de41244a20438
accepted_tier: 1
accepted_attempt_id: d36ebe98-2a22-4e14-8aae-5e75d1034712
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:da1db96a41b7a02641b41a9f4cd924e4f91160ca11cf134c347de41244a20438
acceptance_record_digest: sha256:50e4a2ce645dfb5a8874e19f2084d22b4a0e08997e27b7ee91325276506bd8c4
---
Papel: worker Bento | especialista-dados-ts.

# O FinOps soma o gasto por factory, diz a factory de cada operação e entrega as fontes dos preços

## Pedido do dono
"pode colocar um terceiro, diminuindo os outros dois. Um por consumo por fábrica" (23/12, chat do Professor, cartões "Por modelo" e "Por projeto") e "quero que tenha o link das origens da fonte da verdade. É sempre API da Anthropic simulado? Está sendo registrado o valor correto da API da OpenAI com o Códex" (23/12, 14h22). Esta folha é a parte do servidor: a soma, o nome e a factory de cada operação, e as fontes. A tela é a folha `finops-tres-cartoes`.

## Behavior
- **B-1** — `finops()` devolve `byFactory`: uma linha por factory com gasto no período, `{ key, nome, metric }`. A soma das linhas de `byFactory` é `total.nanoUsd`, em dia, semana, mês, 6 meses e intervalo, com e sem projeto escolhido. `key` é o id da factory ou `sem-factory`; `nome` vem do `factories.yaml` sem o prefixo "Factory ", e o de `sem-factory` é "Sem factory" [pedido: "Um por consumo por fábrica"]
- **B-2** — Sem projeto escolhido, o `metric.nanoUsd` de cada factory declarada é igual ao `nanoUsd` dela na resposta de `/api/factories` no mesmo período e no mesmo instante (`OBS_NOW`). A linha `sem-factory` é igual ao total de "Sem factory" dessa resposta, que é a soma das partes [pedido: "Um por consumo por fábrica"]
- **B-3** — Cada operação de `finops().operacoes` traz `factory` (a mesma `key` de `byFactory`), e a rota passa a função que diz a factory de cada execução nas três chamadas (`finops`, `more=operacoes` sem foto e `paginaFinops`). A lista sem foto também traz `factory` [pedido: "Um por consumo por fábrica"]
- **B-4** — `src/lib/operacoes.ts`: `Filtro.factory` (vazio é todas), `SEM_FILTRO.factory = ""`, `filtra` deixa só as da factory escolhida e vale junto com os outros filtros, e `opcoes(lista, nomes)` devolve `factories: { key, nome }[]` em ordem alfabética do nome, com `sem-factory` no fim e só as que têm linha [pedido: "Um por consumo por fábrica"]
- **B-5** — `finops().fontes`: uma linha por empresa do arquivo de preços, `{ empresa, url, de, ate }`, com `url` = `source_url` e `de`/`ate` = a menor e a maior `checked_at` (AAAA-MM-DD). Vale com ou sem chamada no período. Endereço e datas saem só de `config/prices.json` (lido por `OBS_PRICES`), nunca de código [pedido: "quero que tenha o link das origens da fonte da verdade"]
- **B-6** — Nenhum campo antigo da resposta muda de forma nem de valor; `byFactory` e `fontes` são os únicos campos novos [pedido: "Um por consumo por fábrica"]

## Bordas
- colisao: execução que não tem factory declarada entra em `sem-factory` e não some da soma (tests/unit/finops-fabrica.spec.ts, FAB-1)
- entrada: declaração ausente ou sem nenhuma factory vira tudo em `sem-factory`, sem erro (tests/unit/finops-fabrica.spec.ts, FAB-3)
- legado: resposta antiga sem os campos novos segue igual em todos os campos antigos (tests/unit/finops-leve.spec.ts, FLE-5 e a lista de chaves)
- tempo: intervalo de datas e 6 meses somam igual; a soma é de `nanoUsd` do mesmo instante (tests/unit/finops-fabrica.spec.ts, FAB-1 e FAB-2)
- falha: arquivo de preços sem linha de uma empresa não inventa fonte; arquivo trocado muda a saída (tests/unit/finops-fontes.spec.ts, FON-2 e FON-3)
- real: nomes inventados ("Factory Horta", "Factory Padaria"), chamadas sem preço e chamada sem execução conhecida (tests/unit/finops-fabrica.spec.ts, eval_1; tests/integration/finops.spec.ts, eval_2)

## Ciclo anterior

- causa: o FAB-3 cobrava o nome da factory sem entregar os nomes a finops()
- correcao: assinatura com o 4º argumento no contrato e no teste
- skill: o teste entrega à função tudo o que cobra na saída

## Goal
O FinOps tem `byFactory`, `fontes` e `Operacao.factory` no servidor e em `src/lib/operacoes.ts`, com a soma igual ao total e os números iguais à aba Factories, sem mudar nenhum campo antigo.

## Context
- A aba Factories já soma por factory (`src/server/factories.ts`, `factories()`, com `metricasPorGrupo`). Esta folha reusa `factoryDasExecucoes(db, declaradas, repos)`, que recebe os `repos` já lidos para não refazer a leitura.
- Sem ciclo de importação: `factories.ts` importa `metrics.ts`. Por isso `finops(db, q, factoriaDe?)` recebe a função como argumento opcional (`factoriaDe(repos) => Map<runId, factoryId>`); a rota passa `(repos) => factoryDasExecucoes(db, lerDeclaracao().declaradas, repos)`. Sem a função, tudo é `sem-factory`.
- A 265 já entrou no painel-v1 (#344). `Finops.tsx` é da folha 2.
- Preço: `config/prices.json` NÃO muda, nem datas. `prices()` em `metrics.ts` já lê o arquivo por `OBS_PRICES`.
- `Periodo` da aba Factories não tem "intervalo": a comparação com `/api/factories` vale só para dia, semana, mês e 6 meses; intervalo tem só a soma (B-1).
- Nomes que os testes cobram: `fontesDePreco(tabela)` exportada de `metrics.ts`, e `opcoes(lista, nomes?)` em `operacoes.ts`, com `nomes: Map<key, nome>` opcional (o componente de hoje segue compilando).
- A factory de cada execução é calculada uma vez por carga, com os repositórios já lidos.

- Além do Do-Not-Touch abaixo, não mudam: `config/prices.json`, `src/components/**`, `src/i18n/**`, `src/server/factories.ts`, `src/server/pricing.ts`, `src/server/adapters/**`

## Open Questions
- Nenhuma.

## Success Criteria

```bash
# eval_1: tipos e os testes de unidade da soma, da lista de operações e das fontes (cada arquivo sozinho)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck && npx vitest run tests/unit/finops-fabrica.spec.ts --maxWorkers=2 && npx vitest run tests/unit/finops-operacao-fabrica.spec.ts --maxWorkers=2 && npx vitest run tests/unit/finops-fontes.spec.ts --maxWorkers=2 && npx vitest run tests/unit/finops-leve.spec.ts --maxWorkers=2 && npx vitest run tests/unit/operacoes.spec.ts --maxWorkers=2
}
# eval_2: o FinOps de integração com byFactory no grupo de somas
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npx vitest run tests/integration/finops.spec.ts --maxWorkers=2
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; soma por factory igual ao total em todo período e filtro, igual à aba Factories sem projeto; key, nome e ordem; operações filtradas e opções por nome; fontes da tabela; campos antigos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "integração do FinOps: byFactory entra nas quebras que somam o total, nos mesmos números do gabarito"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6]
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
  timeout_minutes: 60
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
- supervisor: Lívia | agentspec:architect:genai-architect
- worker: Bento | especialista-dados-ts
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
