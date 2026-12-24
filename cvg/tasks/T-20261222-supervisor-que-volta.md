---
id: T-20261222-supervisor-que-volta
title: "Supervisor que volta depois de encerrar aparece em andamento"
titulo: "Supervisor que volta: em andamento, com a falha no histórico"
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
  - src/server/estados.ts
  - src/server/tarefas.ts
  - src/server/quadro.ts
creates_paths:
  - src/server/volta.ts
  - tests/unit/supervisor-que-volta.spec.ts
source_note: "F18a supervisor-que-volta"
created: 2026-12-24T02:55:01Z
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
accepted_at: 2026-12-24T03:13:01Z
evidence_refs: []

tests:
  paths:
    - tests/unit/supervisor-que-volta.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T03:00:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2d1db7b3dd73472319d969ba21171cdd9903bc26770121600bf58245c74b7abf
accepted_tier: 1
accepted_attempt_id: 4bcdf3bf-5c5c-4589-a6b0-519af1a19f89
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2d1db7b3dd73472319d969ba21171cdd9903bc26770121600bf58245c74b7abf
acceptance_record_digest: sha256:d6ca1a50e17db4f6029e7dbcece68f4733e2c6541ef335ff5616c3adc604d879
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.

# SUPERVISOR que volta a trabalhar depois de encerrar aparece em andamento

## Pedido do dono
Aprovado em 23/12, 23h16: "SUPERVISOR que volta depois de encerrar aparece Em andamento, com a falha anterior no histórico: no quadro, em Tarefas, em Factories e na arquitetura." Medido em 23/12: o estado do despacho no Orca vence a atividade da sessão, e 10 de 437 despachos fechados tiveram resposta do SUPERVISOR mais de 2 min depois do fim, 3 deles com falha.

## Behavior
- **B-1** — O despacho fechado (`completed`, `failed` ou `stopped`) voltou quando o SUPERVISOR respondeu mais de 2 min depois do `settledAt` e a última resposta dele ou dos descendentes por spawn tem no máximo 10 min, ou no máximo 30 min com o turno dele aberto [pedido: "SUPERVISOR que volta depois de encerrar aparece Em andamento"]
- **B-2** — O despacho que voltou vale `working` para o estado do SUPERVISOR: a caixa da arquitetura e a página da tarefa não dizem "Concluído" nem "Com erro" [pedido: "na arquitetura"]
- **B-3** — A tarefa `planned`, `in_progress` ou `waiting` com despacho que voltou fica em andamento, com a mesma situação no quadro, em Tarefas e em Factories. Na `waiting`, só se a última resposta for depois do começo da espera [pedido: "no quadro, em Tarefas, em Factories e na arquitetura"]
- **B-4** — `done`, `canceled` e `needs_you` continuam como o Orca diz [pedido: "SUPERVISOR que volta depois de encerrar aparece Em andamento"]
- **B-5** — A falha fica no histórico: `Despacho.estado`, `fim` e `motivo` não mudam, e o cartão em andamento diz "A última tentativa falhou" ou a frase de parada que já existe [pedido: "com a falha anterior no histórico"]
- **B-6** — O cartão conta os WORKERS do despacho que voltou como conta os do despacho `working` [pedido: "SUPERVISOR que volta depois de encerrar aparece Em andamento"]

## Onde mexer (arquivo e função)
1. `src/server/volta.ts` (novo): `voltas(db, fechados, agora)`, com `fechados` = lista de `{ supervisor, execucoes, settledAt }`, devolve `Map<supervisor, instante da última resposta>` só com quem voltou (B-1). Uma consulta em `usage` (índice `usage_run`) para todos, e uma em `run` para o turno; nenhuma quando a lista é vazia. O teste chama esta função direto.
2. `src/server/estados.ts`: `estadosDoOrca` guarda também o `settledAt`; em `estadosDe`, `despachoDe` devolve `working` para quem está em `voltas`. Não mexa na montagem de `entrada`: outra folha escreve ali ao mesmo tempo.
3. `src/server/tarefas.ts`: `Despacho.voltou: boolean`; `tarefasDoOrca` monta os despachos antes de `situacao`, chama `voltas` uma vez para todos os itens `planned`, `waiting` ou `in_progress`, e `situacao` trata quem voltou como `working` (B-3).
4. `src/server/quadro.ts`: um predicado `vivo = (d) => d.estado === "working" || d.voltou` em `colunaDe`, `desdeDe` e no filtro de `quemTrabalha`. Sem despacho `working`, com um que voltou de `failed` ou `stopped`, o `motivo` é o `MOTIVO_FALHA` dele. Não mude o que `quemTrabalha` devolve nem a montagem do cartão: outra folha escreve ali.

## Armadilhas
- `agora` vem de fora, em milissegundos; nada de `Date.now()`.
- Com o turno do SUPERVISOR encerrado, a volta deixa a caixa na leitura normal de quem tem despacho `working` ("Ocioso" ou "Esperando worker"), e a tarefa em andamento. Na `waiting` que voltou, o motivo do cartão continua o texto da espera.
- Use `usage.ts`, não `run.mtime`, para a hora da resposta. O turno aberto é `run.outcome IS NULL`.
- O relatório final chega segundos depois do `settledAt`: por isso os 2 min, e 2 min cravados ainda não é volta.
- WORKER que responde depois do fim, sem resposta do SUPERVISOR, não é volta.
- `settledAt` nulo ou inválido nunca é volta. Estado do Orca gravado antes pode não ter o campo.
- Não mexa em `estado.ts`, `Quadro.tsx`, `src/i18n`, `adapters`, `runtime.ts`, `relogio.ts`, nem nos testes.

## Context
Testes já no repositório: `tests/unit/supervisor-que-volta.spec.ts` (SV-1 a SV-7). A mudança é só no servidor.

## Goal
O dono vê em andamento quem está trabalhando, mesmo que o Orca já tenha fechado a tentativa, e ainda acha a falha no histórico.

## Mensagens esperadas na base
Medido na base (pasta-c, `npx vitest run tests/unit/supervisor-que-volta.spec.ts`): 7 de 7 testes vermelhos, 11 linhas de volta vermelhas e 17 controles verdes.
- SV-1 `falhou há 60 min`: coluna esperada `andamento`, recebida `erro`. `terminou há 60 min`: tarefa esperada `in_progress`, recebida `planned`. `parou há 60 min`: coluna esperada `andamento`, recebida `erro`. Verde: controle com resposta de antes do fim.
- SV-2 `2 min e 1 s depois do fim: volta`: coluna esperada `andamento`, recebida `erro`. Verdes: 2 min cravados e 1 s antes.
- SV-3 `turno encerrado, 10 min cravados`, `turno aberto, 30 min cravados` e `descendente respondeu há 1 min, SUPERVISOR há 55 min`: esperado `andamento`, recebido `erro`. Verdes: 10 min e 1 s, 20 min, 30 min e 1 s, descendente com resposta de antes do fim, descendente sem resposta do SUPERVISOR.
- SV-4 `em espera, resposta depois do começo da espera`: tarefa esperada `in_progress`, recebida `waiting`. `planejada, com a volta`: tarefa esperada `in_progress`, recebida `planned`. Verdes: concluída, cancelada, espera o dono, em espera sem resposta, em espera com resposta de antes, planejada sem volta.
- SV-5 `aberto, escrevendo há 1 min`: workers esperado 1, recebido 0. Verdes: encerrado e calado há 2 h (0).
- SV-6: vermelho antes das afirmações, `src/server/volta.ts exporta voltas` (módulo ausente, `undefined` em vez de `function`). As demais afirmações (settledAt, espião de `usage`) só rodam com o módulo.
- SV-7 `respondeu há 1 min depois do fim`: `agora` esperado `true`, recebido `false`; factory esperada `trabalhando`, recebida `parada`; quadro esperado `andamento`, recebido `erro`. Verde: sem resposta depois do fim.
- Typecheck (`npx tsc --noEmit`): sem erros.

## Rótulos
- nenhum texto novo

## Bordas
- entrada: despacho sem `settledAt`, SUPERVISOR sem resposta (tests/unit/supervisor-que-volta.spec.ts, eval_1)
- legado: estado do Orca sem `settledAt` não vira volta (tests/unit/supervisor-que-volta.spec.ts, eval_1)
- colisao: tarefa com um despacho que voltou e outro `working` (tests/unit/supervisor-que-volta.spec.ts, eval_1)
- tempo: 2, 10 e 30 min, no limite e um segundo depois (tests/unit/supervisor-que-volta.spec.ts, eval_1)
- falha: a falha anterior segue no despacho e no cartão (tests/unit/supervisor-que-volta.spec.ts, eval_1)
- real: n/a — medido à mão numa cópia do banco real, no branch da folha, antes de fechar

## Success Criteria

```bash
# eval_1: typecheck, a volta e o que lê as mesmas funções
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/supervisor-que-volta.spec.ts && npm run typecheck && npx vitest run tests/unit/supervisor-que-volta.spec.ts tests/unit/situacao.spec.ts tests/unit/quadro.spec.ts tests/unit/estado-verdadeiro.spec.ts tests/unit/estados-ligacao.spec.ts tests/unit/factories.spec.ts tests/unit/tarefas-lista.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o SUPERVISOR que volta conta como trabalhando no estado, na tarefa e no quadro (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Nina | especialista-dados-ts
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
