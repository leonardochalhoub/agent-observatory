---
id: T-20261222-agenda-na-hora
title: "Agenda e sprint leem a árvore pronta, sem montá-la a cada pedido"
titulo: "Agenda e sprint leem a árvore pronta, sem montá-la a cada pedido"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: especialista-dados-ts
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/api/agile/rituais/route.ts
  - src/app/api/agile/sprints/route.ts
creates_paths: []
source_note: "Aba Agile, parte 1 (agenda-na-hora) da spec da tarefa 249; a spec fica fora do repositório"
created: 2026-12-26T01:50:36Z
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
signed_off_by: supervisor:Heloísa
signed_off_at: 2026-12-26T02:09:36Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T02:25:48Z
evidence_refs: []

tests:
  na: "testes do supervisor (tests/unit/agenda-na-hora.spec.ts e tests/integration/agenda-na-hora.spec.ts), commitados antes do bind"
signed_off_sig: hmac-sha256-v3:705d1b9b:570ed83fbc12a531542006f69012ec429e4a112712baede1a516c5c4d9650026
accepted_tier: 1
accepted_attempt_id: 853a6658-f10b-4fb2-85cf-4cfdacc69033
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:570ed83fbc12a531542006f69012ec429e4a112712baede1a516c5c4d9650026
acceptance_record_digest: sha256:b65ffb103644a07afb442268f8dd71e6425fbab7ccba28d71cc8a9524bcfc4e9
---

Papel: worker Rui | especialista-dados-ts.

# Agenda e sprint leem a árvore pronta, sem montá-la a cada pedido

## Pedido do dono

A Agenda precisa sair na hora, e abrir, iniciar, entrar, sair e fechar a sprint não pode segurar as outras respostas do site. Hoje a rota da Agenda monta a árvore inteira a cada pedido, no processo que atende o site. A aba Agile já usa a resposta pronta de `/api/agile`; a Agenda e a sprint devem usar a mesma. Fonte: spec da tarefa 249, parte 1 (fora do repositório).

Trechos da spec:

> "sair em até 0,3 s, na mediana de 10 pedidos"

## Behavior

- **B-1** — A Agenda (`GET /api/agile/rituais?factory=…`) com a resposta pronta de `/api/agile` disponível: não chama `arvore()` no pedido; conta as histórias sem pontos da pronta; a resposta leva `x-dados-de` com a hora da conta, como `reply`. [pedido: "sair em até 0,3 s, na mediana de 10 pedidos"]
- **B-2** — Iniciar, entrar, sair e fechar a sprint, e a escrita da Agenda (POST de ritual), leem a árvore de `runtime().prontas` (a conta nova, que espera a conta refeita depois da última gravação), nunca de `runtime().naHora`. Iniciar não monta a árvore. Com a pronta disponível, nenhuma dessas rotas chama `arvore()` no pedido. [pedido: "segurar as outras respostas do site"]

## Context

- Base: `origin/painel-v1` em `9801dbe0`. Os dois arquivos de rota chamam `arvore(runtime().db)` no pedido: `rituais/route.ts` em `semPontosDa` (GET e POST); `sprints/route.ts` em `entrar`/`sair` e em `fechar`.
- `iniciar` não chama a árvore hoje (`iniciaSprint` não a lê). O pedido do dono fala em iniciar e fechar; o contrato cobre as rotas que chamam a árvore e prende o iniciar como guarda (RIT-4).
- A fila de respostas prontas já existe em `src/server/prontas.ts`: `naHora` devolve a guardada de qualquer idade e avisa quando a conta nova chega; `prontas` espera a conta nova. `BASE` é a chave da aba (`http://painel`). Não criar outro cache.
- `reply` (em `src/server/runtime.ts`) é o modelo do cabeçalho `x-dados-de` e do caminho de volta quando a pronta falha. Não mudar `runtime.ts` nem `prontas.ts`.
- Escrita usa a conta nova porque a decisão de gravar (fechar, entrar, sair, cancelar) não pode usar dado de antes da última gravação.

## Goal

A Agenda e a sprint leem a árvore da resposta pronta de `/api/agile`, sem montá-la a cada pedido. Leitura usa a guardada; escrita usa a conta nova. Nenhuma gravação decide com dado de antes da última gravação.

## Bordas

- entrada: factory que o registro não tem segue 404, como hoje (RIT-6 e AN-2) (eval_1)
- legado: sem resposta pronta (nos testes ou antes da primeira conta), a rota monta a árvore uma vez e responde a mesma contagem (RIT-2) (eval_1)
- colisao: leitura e escrita ao mesmo tempo: a leitura sai da guardada, a escrita espera a conta nova (RIT-4 e RIT-5) (eval_1)
- tempo: n/a — resposta guardada de qualquer idade sai na hora e a conta nova avisa; é a regra da fila, sem mudança aqui
- falha: se a conta da pronta falha ou a linha sai, a rota monta a árvore aqui e responde igual (RIT-3) (eval_1)
- real: n/a — o tempo de 0,3 s é medido na prévia com dados reais (A-6 da spec), fora do repositório. O eval usa fixture inventada ("Loja Aurora") e não mede tempo.


## Success Criteria

Cada critério é uma função bash que devolve 0 (passa) ou diferente de 0 (falha). O primeiro bloco de código é este.

```bash
# eval_1: tipos e unidade (Agenda e sprint sem árvore no pedido, fila certa, regressão das rotas)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/agenda-na-hora.spec.ts tests/unit/sprints.spec.ts tests/unit/agenda-rituais.spec.ts tests/unit/agenda-edicao.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: servidor compilado; a Agenda sai da resposta pronta, com x-dados-de (build antes)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  npx vitest run tests/integration/agenda-na-hora.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, rotas sem árvore no pedido com a pronta, fila de escrita, caminho de hoje sem pronta e regressão das rotas de sprint e Agenda"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "servidor compilado: GET /api/agile/rituais sai da resposta pronta, com x-dados-de; factory desconhecida segue 404"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis

- supervisor: Heloísa | agentspec:architect:genai-architect
- worker: Rui | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os dois arquivos de rota (`git checkout -- <caminhos>`). A Agenda e a sprint voltam a montar a árvore a cada pedido, como hoje. Nenhum dado é gravado de forma nova: o contrato não muda formato de registro.

## Observability Hooks

- **Expected duration:** eval_1 até 2 min; eval_2 até 3 min com o build.
- **Key metric:** mediana de 10 pedidos da Agenda na prévia com dados reais, até 0,3 s (A-6 da spec). É medida à mão, fora do eval: não há dado real no repositório.
- **Alert condition:** a Agenda volta a passar de 0,3 s na mediana, ou aparece `arvore()` nos pedidos da Agenda com a pronta disponível.
- **Log tail:** (none — sem log novo)

## Anti-Patterns

- **Don't criar um cache novo para a árvore** — a resposta pronta já existe em `src/server/prontas.ts`. Usar essa, sem outra guardada.
- **Don't usar a guardada para gravar** — `naHora` pode ser de antes da última gravação; a decisão de escrita usa `prontas`.
- **Don't mudar `src/server/prontas.ts` ou `src/server/runtime.ts`** — a fila já funciona para a aba Agile; esta folha só troca a fonte nas duas rotas.
- **Don't editar os testes do contrato** — `tests/unit/agenda-na-hora.spec.ts` e `tests/integration/agenda-na-hora.spec.ts` são a prova; afrouxar depois do selo é fraude.

## Do-Not-Touch

Arquivos que o executor não pode modificar:

- src/server/prontas.ts
- src/server/runtime.ts
- src/server/agile/arvore.ts
- src/server/agile/rituais.ts
- src/server/agile/sprints.ts
- src/app/api/agile/route.ts
- tests/unit/sprints.spec.ts
- tests/unit/agenda-rituais.spec.ts
- tests/unit/agenda-edicao.spec.ts
- tests/unit/desempenho-na-hora.spec.ts
- tests/integration/respostas-prontas.spec.ts

## Open Questions

1. **Escrita espera a conta nova** — `prontas` pode levar segundos sob carga, e o POST de fechar espera por ela. Se a medida de A-6 mostrar que isso pesa, a decisão de escrita pode ser revista, mas nunca com a guardada.
