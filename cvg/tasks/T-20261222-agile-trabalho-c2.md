---
id: T-20261222-agile-trabalho-c2
title: "Aba Agile: passagens, custo e agentes de cada épico numa rota"
titulo: "Agile: o trabalho de cada épico"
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
  - src/server/runtime.ts
  - src/server/respostas-worker.ts
creates_paths:
  - src/server/agile/trabalho.ts
  - src/app/api/agile/trabalho/route.ts
source_note: "F18a agile-trabalho"
created: 2026-12-24T20:08:51Z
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
accepted_at: 2026-12-24T20:35:45Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Paula
signed_off_at: 2026-12-24T20:29:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4411cdce36dc8df09d8b1f6e02b6dd7c652bd7e3a8c2db4f1be86e18c1dff556
accepted_tier: 1
accepted_attempt_id: 7e1f8e15-479b-4515-8e58-d6f7a17e4b3a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4411cdce36dc8df09d8b1f6e02b6dd7c652bd7e3a8c2db4f1be86e18c1dff556
acceptance_record_digest: sha256:98178b38b49df87a8bf04cc80e057de98adf0fc3bd8a20e2a239d4c285bccf18
---
Papel: worker Davi | especialista-dados-ts; leia a definição dela e atue como tal.

# Trabalho do épico: passagens, custo e agentes numa rota só

## Pedido do dono
"Nesta aba podem existir Épicos, e dentro dos épicos, histórias. Quero isso bem completo [...] ser muito bonito é fundamental" (23/12). Aprovado no mesmo dia: "Backlog por épico, linha do tempo com cada passagem de situação, página do épico e seis relatórios". Sobre a falha de busca: "acontece bastante isso no site, já te pedi para resolver".

Esta folha entrega só o servidor: a rota nova `GET /api/agile/trabalho` e a conta por trás dela. Não há tela nesta folha.

## Behavior
- **B-1** — Cada situação do Orca vira uma situação da passagem: `planned` é planejada; `in_progress`, andamento; `waiting` e `needs_you`, esperando; `done`, concluida; `canceled`, cancelada. Outra palavra é ignorada, e a passagem anterior continua. [pedido: "linha do tempo com cada passagem de situação"]
- **B-2** — As passagens saem de `item_evento`, tipos `made` (`dados.status`) e `status` (`dados.to`), na ordem de `item` e `ordem`. [pedido: "linha do tempo com cada passagem de situação"]
- **B-3** — Situação igual à anterior não abre passagem nova. Hora menor que a anterior vale a anterior, porque o relógio do computador às vezes volta. [pedido: "linha do tempo com cada passagem de situação"]
- **B-4** — Passagem de duração zero sai da lista. [pedido: "linha do tempo com cada passagem de situação"]
- **B-5** — As passagens de uma história cobrem a vida toda dela, sem buraco; a última tem `ate` nulo. Uma história pronta termina com `[t, null, "concluida"]`. [pedido: "linha do tempo com cada passagem de situação"]
- **B-6** — Só entra tarefa que está na árvore, e o épico de cada uma é o de `arvore(db).historias`. Sem mexer em `arvore.ts`. [pedido: "linha do tempo com cada passagem de situação"]
- **B-7** — Custo de um épico: junte as execuções de todas as histórias dele, com as canceladas, tire as repetidas e some as chamadas de cada uma, de uma leitura só de `callsByRun`. [pedido: "página do épico"]
- **B-8** — `nanoUsd` é nulo quando nenhuma chamada tem preço; `semPreco` conta `nanoUsd === null && !noTokens`; `agentes` conta as execuções com ao menos uma chamada. [pedido: "página do épico"]
- **B-9** — `custos` é o custo de cada história, pela mesma regra, só quando não é nulo. Custo que falta não vira zero. [pedido: "página do épico"]
- **B-10** — `prontoQuando` vem de `lerRegistro()`, e todo épico da árvore tem a sua entrada. [pedido: "página do épico"]
- **B-11** — A resposta da rota fica pronta antes de a página pedir, pela linha à parte; a rota nova entra em `ROTAS` de `respostas-worker.ts`, e sem ela a linha à parte responde 500. [pedido: "acontece bastante isso no site, já te pedi para resolver"]
- **B-12** — A rota responde com `reply((db) => trabalho(db), request)`, e a constante `AGILE_TRABALHO = "/api/agile/trabalho"` entra em `DA_HORA` e em `OITO` de `runtime.ts`, logo depois de `AGILE`. [pedido: "acontece bastante isso no site, já te pedi para resolver"]
- **B-13** — A forma da resposta é `Trabalho`: `passagens`, `custos` e `epicos`, com `epicos` no formato `{ nanoUsd, semPreco, agentes, prontoQuando }`. [pedido: "linha do tempo com cada passagem de situação"]

## Onde mexer (arquivo e função)
1. `src/server/agile/trabalho.ts` (novo): `montaTrabalho` (pura, recebe a árvore, as passagens, as execuções e o registro já lidos) e `trabalho(db)` (lê e chama `montaTrabalho`). Exporta o tipo `Trabalho` e `EstadoDaPassagem` como no item B.
2. `src/app/api/agile/trabalho/route.ts` (novo): `GET(request)` com `reply((db) => trabalho(db), request)`, no mesmo jeito de `src/app/api/agile/route.ts`.
3. `src/server/runtime.ts`: constante `AGILE_TRABALHO`, em `DA_HORA` e em `OITO`, logo depois de `AGILE`.
4. `src/server/respostas-worker.ts`: o import de `GET` da rota nova e a linha `["/api/agile/trabalho", ...]` em `ROTAS`.

A assinatura que o teste usa: `montaTrabalho(entrada: EntradaDoTrabalho): Trabalho`, com `EntradaDoTrabalho` exportado e de campos `historias` (`{ numero, epico }[]`), `eventos` (`EventoDaTarefa[]`, de `arvore.ts`), `execucoes`, `chamadas` e `epicos` (`{ chave, prontoQuando }[]`). Os tipos exatos de cada campo saem de `tests/unit/agile-trabalho.spec.ts`: leia o teste inteiro antes de escrever.

## Armadilhas
- `arvore(db)` leva cerca de 1,3 s: chame uma vez por resposta, e passe a lista pronta para `montaTrabalho`.
- `tarefasDoOrca(db)` lê de novo a cada chamada: leia uma vez. Não use `execucoesDaTarefa(db, numero)` dentro de um laço, porque ele refaz a leitura por número.
- `callsByRun(db, ids)` recebe todos os ids de uma vez (uma consulta); não chame por história.
- `arvore` lê o relógio por `now()` (com `OBS_NOW`); `trabalho` não chama `Date.now()` por conta própria.
- Tarefa sem evento nenhum não tem passagens e não derruba a conta.
- Nenhum número sem fonte vira zero: custo que falta é `null`, não `0`.
- O repositório é público: nenhum dado real em teste, fixture ou comentário. A cena é inventada.

## Context
Os testes e a cena já estão no repositório: `tests/fixtures/agile-epico/` (cena, `esperado.json`, CSS e textos, commitados pela supervisora). Os testes desta folha são escritos pela Dalva antes do bind, não por este executor: `tests/unit/agile-trabalho.spec.ts` (unidade do item B: cada situação, hora que volta, duração zero, reaberta, execução repetida, sem preço, cancelada, sem evento), `tests/integration/agile-trabalho.spec.ts` (a rota no banco de teste), e os dois antigos que mudam: `tests/unit/desempenho-na-hora.spec.ts` (`SEIS` ganha `/api/agile/trabalho` depois de `/api/agile`, e a NH-3 diz "as dez") e `tests/integration/respostas-prontas.spec.ts` (`OITO`, igual).

## Ciclo anterior

- causa: teste do banco criava item do Orca sem a lista de despachos, forma que o dado real não tem
- correcao: o item do teste tem despachos vazios; o codigo do produto nao muda
- skill: factory-licoes

## Goal
A rota `/api/agile/trabalho` responde, pronta antes do pedido, as passagens de cada história, o custo e os agentes de cada épico, com `null` onde falta dado, e o `/api/agile` continua respondendo como hoje.

## Mensagens esperadas na base
`eval_1` falha porque `src/server/agile/trabalho` não existe; `eval_2`, porque a rota não existe.

## Rótulos
- Nenhum texto de tela nesta folha. Os nomes de situação (`planejada`, `andamento`, `esperando`, `concluida`, `cancelada`) são chaves de dado, não de tela.

## Bordas
- entrada: a rota não lê parâmetro (qualquer consulta é ignorada, como em `/api/agile`); nome de épico e objetivo vêm do registro sem tratamento (tests/unit/agile-trabalho.spec.ts, eval_1).
- legado: evento sem `dados.status`; situação desconhecida; tarefa sem evento nenhum, sem passagens e sem derrubar a conta (tests/unit/agile-trabalho.spec.ts, eval_1).
- colisao: a regra de épico da árvore muda na folha 281; esta folha só lê `arvore(db).historias`, e a mudança entra sem editar esta folha (tests/unit/agile-trabalho.spec.ts, eval_1).
- tempo: hora que volta; duas mudanças no mesmo milissegundo; história reaberta, com passagens sem buraco (tests/unit/agile-trabalho.spec.ts, eval_1).
- falha: a rota nova responde 500 e `/api/agile` responde bem, e o contrário; sem a linha em `ROTAS`, a linha à parte responde 500 (tests/integration/agile-trabalho.spec.ts, eval_2).
- real: n/a — o custo de três épicos é somado à parte pela supervisora, numa cópia do banco, na prévia; fica fora do repositório

Fora do alcance desta folha (além da seção do fim):
- `src/server/agile/arvore.ts`
- `src/server/metrics.ts`
- `src/server/tarefas.ts`
- `src/server/agile/registro.ts`
- `src/app/api/agile/route.ts`
- `src/app/agile/epicos/[chave]/page.tsx`
- `src/components/PaginaDoEpico.tsx`, `src/components/LinhaDoTempo.tsx`, `src/components/Agile.tsx`, `src/components/ComoTrabalhamos.tsx`
- `src/components/epico.css`, `src/components/tempo.css`, `src/components/visoes.css`
- `src/lib/passagens.ts`, `src/lib/idioma.ts`
- `src/i18n/agile-epico.json`, `src/i18n/agile-tempo.json`
- `tests/unit/agile-trabalho.spec.ts`, `tests/unit/passagens.spec.ts`, `tests/integration/agile-trabalho.spec.ts`
- `tests/e2e/agile-epicos.spec.ts`, `tests/e2e/agile-epicos-cena.ts`, `tests/fixtures/agile-epico/*`
- Não contar com `grep -c` para decidir nada: conte com `| wc -l`. Nenhuma saída de teste, tipo ou build vai para `/dev/null`.

## Chaves e fontes (decidido)
- `passagens` e `custos` têm como chave o número da tarefa (`Historia.numero`), como texto, como em `tests/fixtures/agile-epico/contas.mjs` (`passagens[h.numero]`). `epicos` tem como chave a chave do épico (`EP-1`).
- As execuções vêm de `Tarefa.execucoes`, de uma leitura de `tarefasDoOrca(db)`, por `numero`.

## Success Criteria

```bash
# eval_2: a rota no banco de teste (integração). O build compila antes; sem tela.
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>&1 | tail -5
  npx vitest run tests/integration/agile-trabalho.spec.ts tests/integration/respostas-prontas.spec.ts 2>&1 | tail -40
}
# eval_1: tipos e unidade do item B (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/agile-trabalho.spec.ts tests/unit/desempenho-na-hora.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: situações, passagens, custo, agentes, custos por história e prontoQuando (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "a rota /api/agile/trabalho no banco de teste, o 500 quando falha, e o /api/agile que segue igual (integração, depois do build)"
    runnable: bash
    check_type: deterministic
    verifies: [B-11, B-12, B-13]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
eval_2
eval_1
```

## Papéis
- supervisor: Paula | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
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
