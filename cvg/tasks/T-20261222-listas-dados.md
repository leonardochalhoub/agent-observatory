---
id: T-20261222-listas-dados
title: "Cada indicador do Dashboard tem a lista por trás"
titulo: "Dados das listas"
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
  - src/server/dashboard.ts
creates_paths:
  - src/server/lista.ts
  - src/app/api/lista/route.ts
  - tests/unit/lista-dados.spec.ts
source_note: "F18a listas-dados"
created: 2026-12-26T00:49:07Z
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
accepted_at: 2026-12-26T01:09:06Z
evidence_refs: []

tests:
  paths:
    - tests/unit/lista-dados.spec.ts
signed_off: true
signed_off_by: supervisor:Iara
signed_off_at: 2026-12-26T00:54:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:668f31fb737ff156f40d7f991c157be2efb0fed51a028479293fb061f75db8cc
accepted_tier: 1
accepted_attempt_id: a6abf89f-bb95-4ba6-8f9e-8a3d0cf88c34
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:668f31fb737ff156f40d7f991c157be2efb0fed51a028479293fb061f75db8cc
acceptance_record_digest: sha256:b36e566aa1a97402b47bde6d5c04be0d1492c96e9315464d13ea4d7c5f397bc6
---
Papel: worker Davi | especialista-dados-ts; leia a definição dele e atue como tal.

# Cada cartão do Dashboard tem a lista por trás, com o mesmo número (dados)

## Pedido do dono
"Sim, como está" (tarefa 243, resposta do dono à pergunta "Construo os indicadores que abrem a lista como na amostra?"). A amostra anexada mostra "cada indicador abrindo a lista com o mesmo número" (tarefa 243, nota da versão 9). Esta folha entrega só os dados: a tela da lista vem na folha seguinte (listas-tela).

## Behavior
- **B-1** — `GET /api/lista?tipo=custo` devolve uma linha por sessão com custo no período; o total tem `n` e `nanoUsd` iguais aos do cartão Equivalente em API do Dashboard, sem factory e com cada factory [pedido: "cada indicador abrindo a lista com o mesmo número"]
- **B-2** — `tipo=agentes` tem o mesmo conjunto de sessões do cartão Agentes; `total.n` é o número do cartão, sem factory e com cada factory [pedido: "cada indicador abrindo a lista com o mesmo número"]
- **B-3** — `tipo=tarefas` lista as tarefas concluídas no período, cada uma com o instante em que terminou; `total.n` é o da coluna Concluída do quadro no mesmo período, e tarefa em andamento não entra [pedido: "Sim, como está"]
- **B-4** — `tipo=aceite` tem uma linha por folha (a primeira tentativa no período), com `aceita` e a factory da folha; `total` tem `aceitas` e `n` iguais aos do cartão Aceitas na 1ª tentativa [pedido: "Sim, como está"]
- **B-5** — `tipo=horas` tem uma linha por factory com as horas de agente; `total.ms` é o da faixa Tempo dos agentes. `parte=bots` só traz Sem factory, e com uma factory escolhida o total é `null`, nunca zero [pedido: "cada indicador abrindo a lista com o mesmo número"]
- **B-6** — sem linha, a lista devolve zero de verdade (`linhas: []`, total zero); tipo, período ou parte que não existem dão 400 [pedido: "Sim, como está"]
- **B-7** — sem `periodo`, a lista é a semana, como `/api/dashboard` [pedido: "cada indicador abrindo a lista com o mesmo número"]

## Onde mexer
1. `src/server/lista.ts` (novo): as contas das listas, uma função por tipo. Reusa as contas que já existem, sem conta nova: `dashboard()` (custo, execuções, aceite, horas por factory), `finops()` (operações), `quadro()` (coluna Concluída) e `tarefasDoOrca`.
2. `src/server/dashboard.ts`: exporte `primeiraTentativa` e `contaDe` (ou uma função que devolva as folhas com nome, factory e data). Não mude a resposta de `dashboard()`.
3. `src/app/api/lista/route.ts` (novo): `GET`, com o mesmo padrão de `src/app/api/dashboard/route.ts` (`reply`, `now`, `badRequest`, `lerDeclaracao`, `donasDe`). Parâmetros: `tipo`, `parte`, `periodo`, `from`, `to`, `factory`.
4. Formato da resposta: `{ linhas: [...], total: {...} }`.
   - custo e agentes: linha `{ id, agente, projeto, factoryId, data, custo }` (`custo` em nano-dólar, ou `null` quando falta preço); total `{ n, nanoUsd }`.
   - tarefas: linha `{ numero, titulo, factoryId, fim }`; total `{ n }`.
   - aceite: linha `{ folha, factoryId, data, aceita }`; total `{ aceitas, n }`.
   - horas: linha `{ factoryId, ms }`; total `{ ms }`.

## Armadilhas
- Não faça conta nova. O total de cada lista sai da mesma função que o cartão usa, e o teste compara com `dashboard()` e `quadro()`.
- O dinheiro é nano-dólar inteiro, como no resto do painel. Sem preço, o valor é `null`, nunca zero.
- Não mude nenhum número que `/api/dashboard` ou `/api/quadro` já devolvem.
- Só leitura no banco: sem `INSERT`, `UPDATE` ou `DELETE`, e sem mudança de esquema.
- Não toque em tela, componente, i18n, CSS nem em `src/middleware.ts`. Isso é da folha listas-tela.
- Nenhum caminho real, nome de projeto real ou texto de conversa em código, teste ou log: use "Loja Aurora" e similares.

## Context
Base `painel-v1`. O teste `tests/unit/lista-dados.spec.ts` já existe e usa a cena inventada de `tests/unit/factory-nas-contas-cena.ts` (factories aurora, horta, padaria e sem factory, com relógio fixo em `AGORA`). A conta de cada cartão está em `src/server/dashboard.ts` e em `src/server/quadro.ts`.

## Goal
`GET /api/lista` devolve, para cada cartão, a lista cujo total é igual ao número do cartão, por período e por factory.

## Mensagens esperadas na base
`tests/unit/lista-dados.spec.ts` falha com "Cannot find module" de `src/app/api/lista/route.ts` e de `src/server/lista.ts`. Todos os B-1 a B-7 caem por esse motivo, e nenhum por número errado.

## Rótulos
Nenhum rótulo de tela muda nesta folha. Os tipos e os campos de resposta são nomes de contrato, em português sem acento, como o resto da API.

## Bordas
- entrada: tipo, período ou parte desconhecidos dão 400; sem período, a semana (eval_1)
- legado: `/api/dashboard` e `/api/quadro` não mudam de resposta; os totais são comparados com elas (eval_2)
- colisao: a mesma sessão aparece uma vez por lista; uma folha com duas tentativas conta só a primeira (eval_1)
- tempo: sessão e tarefa fora do período não entram; tarefa em andamento não entra em Concluída (eval_1)
- falha: sem linha, zero de verdade; factory sem dado, `null` na parte "só no total" (eval_1)
- real: a cena com quatro execuções, três factories e Sem factory, nos períodos dia e semana (eval_2)

## Success Criteria

```bash
# eval_1: tipos, a rota nova e as listas com o número do cartão
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/lista-dados.spec.ts --maxWorkers=2
}
# eval_2: os números do Dashboard continuam os mesmos, e as proibições de src continuam valendo
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && timeout 120 nice -n 10 npx vitest run tests/unit/dashboard.spec.ts tests/unit/factory-nas-contas-dashboard.spec.ts tests/unit/static.spec.ts --maxWorkers=2
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "GET /api/lista: cada total igual ao número do cartão, por período e factory; 400 nos inválidos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "números do Dashboard e proibições de src inalterados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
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
eval_1
eval_2
```

## Papéis
- supervisor: Iara | agentspec:architect:genai-architect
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
