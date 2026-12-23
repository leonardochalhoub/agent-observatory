---
id: T-20261222-operacoes-dados
title: "FinOps: a lista das operações do período, na mesma conta do total"
titulo: "Lista de operações do FinOps"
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
  - src/server/traces.ts
  - src/app/api/finops/route.ts
  - tests/unit/finops-leve.spec.ts
creates_paths:
  - src/lib/operacoes.ts
  - src/server/papeis.ts
  - tests/unit/operacoes.spec.ts
  - tests/integration/finops-operacoes.spec.ts
source_note: "F18a operacoes-dados"
created: 2026-12-23T09:19:18Z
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
accepted_at: 2026-12-23T09:29:52Z
evidence_refs: []

tests:
  paths:
    - tests/unit/operacoes.spec.ts
    - tests/integration/finops-operacoes.spec.ts
signed_off: true
signed_off_by: supervisor:Dora
signed_off_at: 2026-12-23T09:20:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fca19bb49bb28f2b2394f9eaa6ffffef16acb8c6afe870bb88fd83a1af1a907a
accepted_tier: 1
accepted_attempt_id: cf60ca65-2cea-439c-a24e-9c9cef7a2084
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fca19bb49bb28f2b2394f9eaa6ffffef16acb8c6afe870bb88fd83a1af1a907a
acceptance_record_digest: sha256:46d63dba6e9c1817dcbcb639a29d485725f38153150c111dbbc82f9424b52c5f
---
Papel: worker Ravi | especialista-dados-ts; leia a definição dela e atue como tal.

# FinOps: a lista das operações do período, na mesma conta do total

## Pedido do dono
"adicione lógica de botão com n últimas operações, e clicar se quiser ver tudo, com filtros* no card" (22/12). Esta folha faz só os dados: a lista, os filtros e a soma. A tela vem na folha seguinte e usa o que está aqui.

## Behavior
- **B-1** — `finops()` devolve também `operacoes`: uma linha por execução com chamada no período, com o que ela gastou **dentro** dele, da primeira chamada mais recente para a mais antiga. A soma das linhas é o total da página, em custo, tokens, chamadas e chamadas sem custo [pedido: "n últimas operações"]
- **B-2** — Cada linha usa os nomes que o dono já vê: título e projeto da lista de Execuções, papel da aba Traces, e a cobrança e os modelos da execução, do que mais custou para o que menos custou [pedido: "n últimas operações"]
- **B-3** — A execução que usou mais de um modelo leva `porModelo`, com o gasto em cada um. Filtrar por um modelo conta só essa parte: a soma do filtro é o valor daquele modelo no período. O mesmo vale para projeto e cobrança [pedido: "com filtros* no card"]
- **B-4** — `src/lib/operacoes.ts` tem as contas da lista, puras, para a tela usar: filtrar, ordenar, somar, dizer as opções e cortar em páginas de 50 [pedido: "clicar se quiser ver tudo, com filtros* no card"]
- **B-5** — A primeira carga do FinOps não leva a lista (o limite de 300 KB continua): leva `foto`, um identificador. `GET /api/finops?…&more=operacoes&foto=<id>` responde `{ rows }` com a lista daquela carga, sem ler o banco de novo. Sem foto, ou com uma que já saiu da memória, a conta é refeita. Ficam na memória as 8 últimas [pedido: "clicar se quiser ver tudo"]
- **B-6** — Nenhum número que a API já responde muda [pedido: "ver tudo"]

## Contrato de `src/lib/operacoes.ts` (novo, funções puras)
- `Gasto`: `tokens` (nulo sem dado), `nanoUsd` (nulo é custo não calculado), `missing` (chamadas sem custo), `calls`
- `Operacao`, que estende `Gasto`: `id`, `agente` (o `external_id`, a chave do recorte da fonte), `titulo`, `quando` (a primeira chamada no período), `projeto`, `papel` (`Papel` de `./papel`), `modelos` (nomes técnicos), `porModelo?` (`Record<string, Gasto>`, só com dois modelos ou mais) e `cobranca`
- `Filtro` (`busca`, `projeto`, `papel`, `modelo`, `cobranca`, `calculado`) e `SEM_FILTRO`, com tudo vazio e `calculado: false`
- `filtra(lista, f)`: as que passam em todos os filtros ao mesmo tempo, na ordem em que vieram. A busca olha título e projeto, sem caixa, sem acento e sem os espaços das pontas; não é expressão regular. Com `f.modelo`, a linha devolvida traz o gasto daquele modelo, e é ele que o filtro `calculado` olha. A lista recebida não muda
- `ordena(lista, "recentes" | "caras" | "nome")`: cópia. Custo nulo no fim das caras; empate: a mais recente e, por fim, o maior `id`. Nome em ordem alfabética do português
- `soma(lista)`: `{ n, nanoUsd, semCusto }`; `nanoUsd` só é nulo quando nenhuma tem custo
- `opcoes(lista)`: `{ projetos, papeis, modelos, cobrancas }`, só valores que têm ao menos uma linha; papéis na ordem supervisor, worker, sub-worker, juiz, executor, agente; o resto em ordem alfabética
- `pagina(lista, p)` e `POR_PAGINA = 50`: `{ linhas, p, paginas, de, ate }`; página fora do intervalo vai para a mais próxima; `de` e `ate` contam a partir de 1, e são 0 na lista vazia

## Onde mexer (arquivo e função)
- `src/lib/operacoes.ts` (novo): o contrato acima
- `src/server/papeis.ts` (novo): `papeisDoGrafo` e o tipo `Papel`, que hoje estão em `src/server/traces.ts`. É só mudar de lugar, sem mudar a regra (ela lê também `run.papel`, o supervisor que a ingestão gravou): `metrics.ts` precisa dela, e `traces.ts` já importa de `metrics.ts`. `traces.ts` passa a importar daqui e continua exportando o tipo. `papelDaSessao` fica onde está
- `src/server/metrics.ts`: em `finops()`, a lista, com `group`, `metric`, `nomeDaExecucao`, `repos` e `porCusto`, que já existem ali; em `paginaFinops`, `operacoes` sai da resposta e `foto` entra. As fotos ficam no `globalThis`, como em `runtime.ts`, porque cada rota é empacotada à parte: `fotosDoFinops`, um `Map` do identificador (`randomUUID`) para a lista. `daFoto(id)` devolve a lista ou `undefined`
- `src/app/api/finops/route.ts`: `more=operacoes` e `foto`

## Context
Os testes já estão no repositório: `tests/unit/operacoes.spec.ts` e `tests/integration/finops-operacoes.spec.ts` (novos), e `tests/unit/finops-leve.spec.ts` (ajustado: FLE-4, FLE-5, FLE-8 e FLE-9). Leia os dois novos primeiro. A lista do mês de dezembro tem 3.300 linhas e 1 MB: por isso não vai na primeira carga.

## Goal
A tela do FinOps pode listar, filtrar e somar as operações do período sem que nenhum total deixe de fechar com o que está nas barras.

## Mensagens esperadas na base (medidas em 23/12)
- `operacoes.spec.ts` e `finops-operacoes.spec.ts` nem carregam: "Cannot find module '../../src/lib/operacoes'"
- FLE-8: a carga não traz `foto` (".toMatch() expects to receive a string, but got undefined")
- FLE-9: "uma foto por carga: expected 1 to be 9"
- FLE-1 a FLE-7 já passam e devem continuar passando: são a guarda dos números e do peso da primeira carga

## Rótulos
- texto novo: nenhum (esta folha não tem tela)

## Bordas
- entrada: busca vazia, só com espaços e com sinais de expressão regular; página fora do intervalo (tests/unit/operacoes.spec.ts, eval_1)
- legado: o hash de cada bloco que a API já responde continua o mesmo (tests/unit/finops-leve.spec.ts, eval_1)
- colisao: duas execuções no mesmo instante ficam em ordem fixa (tests/unit/operacoes.spec.ts, eval_1)
- tempo: só o que foi gasto dentro do período entra na linha (tests/integration/finops-operacoes.spec.ts, eval_1)
- falha: foto que saiu da memória ou não existe refaz a conta (tests/unit/finops-leve.spec.ts, eval_1)
- real: execução com dois modelos conta em cada filtro só a parte dele (tests/integration/finops-operacoes.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, as contas da lista, a rota e a soma contra o total do período
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/operacoes.spec.ts && npm run typecheck && npx vitest run tests/unit/operacoes.spec.ts tests/unit/finops-leve.spec.ts tests/integration/finops-operacoes.spec.ts
}
# eval_2: o que já cobria o FinOps e a aba Traces no servidor
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && npx vitest run tests/integration/finops.spec.ts tests/integration/finops-nomes.spec.ts tests/unit/finops-projetos.spec.ts tests/unit/traces-api.spec.ts tests/unit/traces-nomes.spec.ts tests/unit/traces-opcoes.spec.ts tests/unit/traces-detalhe.spec.ts tests/unit/traces-papel.spec.ts tests/unit/caminho-dados.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "filtros, ordem, soma, opções, páginas, a foto da carga e a soma das linhas contra o total (unidade e integração)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 70
  - id: eval_2
    description: "os números do FinOps, a aba Traces e o caminho entre as abas, que usam o papel e as somas"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-6]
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
eval_2
```

## Papéis
- supervisor: Dora | agentspec:architect:genai-architect
- worker: Ravi | especialista-dados-ts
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
