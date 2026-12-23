---
id: T-20261222-estado-ligacao-c2
title: "O estado verdadeiro de cada agente chega à caixa e ao topo da tarefa"
titulo: "Estado verdadeiro no servidor"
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
  - src/server/tarefas.ts
  - src/server/estado.ts
  - src/app/tarefas/[numero]/page.tsx
creates_paths:
  - src/server/estados.ts
source_note: "F18a estado-ligacao"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-23T01:16:54Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-23T00:23:26Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d5afe838cb04f634eb2ff7429d8f7f473a9bee7d462e36fb037fa5ae355b961e
accepted_tier: 1
accepted_attempt_id: 852cd89d-7c43-44c2-99d7-9f6c9b064254
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d5afe838cb04f634eb2ff7429d8f7f473a9bee7d462e36fb037fa5ae355b961e
acceptance_record_digest: sha256:63456224ee006efcc4b4f701051bfd05bda388cc8fdf4b2beae1c166ca9ec96e
---
Papel: worker Fio | especialista-dados-ts; leia a definição dela e atue como tal.

# O estado verdadeiro de cada agente chega à caixa e ao topo da tarefa

## Pedido do dono
"deve ter brilho de uma cor para ocioso, outro para em andamento, outro para finalizado com sucesso etc. cada status uma leitura visual clara" (22/12).

## Behavior
- **B-1** — Módulo novo `src/server/estados.ts`, com uma função exportada: `estadosDe(db, ids, contexto)`, que devolve `Map<number, EstadoAgente>` com uma entrada por id. Ela junta as provas do banco e chama `calcularEstado` (de `src/server/estado.ts`, que já existe). Cada prova é lida em uma consulta para todos os ids, nunca uma por execução [pedido: "cada status uma leitura visual clara"]
- **B-2** — **Executor da Fábrica:** `kind = 'main'`, pasta com `cvg-wt-`, com `task_id`, e que não é juiz. A folha é o `task_id` sem o número final (`/-\d+$/`: o loop acrescenta o número do processo; o registro não o tem). As tentativas da mesma folha seguem a ordem de `started_at` (empate: id). Só a última recebe `aceita`; as anteriores recebem `superada: true` [pedido: "outro para finalizado com sucesso"]
- **B-3** — **Resultado da folha:** eventos `type = 'gate'` e `name = 'run'` da execução `fabrica` com o mesmo `task_id`; o corpo é JSON com `accepted`. Se algum for `true`, a folha foi aceita; senão, se algum for `false`, recusada; senão, `null`. Corpo que não é JSON é ignorado [pedido: "outro para finalizado com sucesso"]
- **B-4** — **Linha do registro** (`source = 'fabrica'`): `outcome = 'done'` dá `aceita: true`. Nas outras, folha aceita por outra linha dá `superada: true`; folha recusada dá `aceita: false`; sem resultado, `null`. O turno dela nunca está aberto [pedido: "cada status uma leitura visual clara"]
- **B-5** — **Supervisor despachado pela Orca:** `idDoDespacho(primeiro pedido)` achado em `ref` ou `latest` dos despachos de `meta.orca`; `despacho` é o `state` dele. Valor fora dos quatro conhecidos vira `null` [pedido: "outro para finalizado com sucesso"]
- **B-6** — **Agente aberto por outro** (`tool_use_id` preenchido): o primeiro `tool_result` com esse `ref`. Com `error`, `resultadoPai: "erro"`; corpo que começa com "Async agent launched" não é resultado, `null`; o resto, `"ok"` [pedido: "cada status uma leitura visual clara"]
- **B-7** — **Demais entradas:** `turnoAberto` é `outcome` nulo e `source` diferente de `fabrica`; `ultimaEscrita` é `mtime` ou, sem ele, `ended_at`; `respondeu` é ter chamada em `usage` ou o turno já encerrado; `filhosAtivos` é haver, entre os descendentes por `spawn` que não são juízes, um com o turno aberto e escrita nos últimos 30 min; `veredito` é "aceito" para `UPHELD`, "refutado" para `REFUTED`, senão `null`; `nascido` é sempre verdadeiro; `podeContinuar` é `despacho === "working"`, ou `kind = 'bot'`, ou sessão Claude `main` sem pai, sem despacho, sem folha e que não é juiz [pedido: "brilho de uma cor para ocioso, outro para em andamento"]
- **B-8** — `origem` diz de onde veio, em português simples e sem código: "veredito do juiz no registro da Fábrica", "registro da Fábrica", "registro da Orca", "resposta recebida por quem o chamou" ou "transcrição da sessão", conforme a prova que decidiu [pedido: "cada status uma leitura visual clara"]
- **B-9** — `runTree(...).nodes[]` ganha `estado: EstadoAgente`, e `Node` ganha o campo. Nenhum campo de hoje muda, nem `status` [pedido: "cada status uma leitura visual clara"]
- **B-10** — `tarefaArquitetura(...).despachos[]` ganha `estadoAgente: EstadoAgente | null`: o mesmo objeto da caixa do supervisor daquele despacho; sem sessão, `null`. O topo do bloco, na página da tarefa (`estadoDo`), mostra o ícone (`ICONE_ESTADO`), o texto e, embaixo, o motivo desse objeto. Assim o topo e a caixa nunca se contradizem. Sem sessão, continua a regra de hoje, e `working` passa a dizer "Em andamento" [pedido: "cada status uma leitura visual clara"]
- **B-11** — O texto de quem está calado usa a unidade que cabe: "Sem sinal há 45 min" até 90 min; depois "há 13 h"; a partir de 48 h, "há 3 dias" (sempre para baixo) [pedido: "cada status uma leitura visual clara"]

## Onde mexer (arquivo e função)
- `src/server/estados.ts` (novo): B-1 a B-8
- `src/server/metrics.ts`: `Node` e `runTree` (o papel já sai de `papelOf`; passe também `subtreeRuns`, que já é calculado e já exclui juízes); exporte o que faltar (`judgments`), sem copiar
- `src/server/tarefas.ts`: `DespachoArquitetura` e `tarefaArquitetura`. O estado do supervisor sai de `estadosDe` com o mesmo contexto da árvore, sem montar a árvore inteira
- `src/server/estado.ts`: só o texto de B-11
- `src/app/tarefas/[numero]/page.tsx`: `estadoDo` e o bloco `despacho-estado`

`contexto` leva o que a árvore já sabe, para não ler de novo: `agora`, `papel` por id e `descendentes` por id. `ferramentaPendente` vai `false`: a regra de hoje não a usa.

## Context
Os testes já estão no repositório: `tests/unit/estados-ligacao.spec.ts` e os migrados. Rode-os primeiro. Nenhum total muda (FinOps, execuções, tarefas): a folha só acrescenta campos. A caixa que desenha o estado é outra folha; não toque em `Graph.tsx`, `Balao.tsx` nem `globals.css`.

## Ciclo anterior

- causa: teto de tempo estourado por falha de processo; código aprovado no eval, nenhum defeito
- correcao: refazer o ciclo repondo o código verde do c1
- skill: fabrica-licoes

## Goal
A caixa de cada agente e o topo da tarefa dizem a mesma coisa, e só dizem "Concluído" quando um registro prova o sucesso.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/estados-ligacao.spec.ts` casos 1 a 15 falham na base com `AssertionError: expected undefined to match object { codigo: 'falhou', … }` (ou `expected undefined to be 'concluido'`): `nodes[].estado` e `despachos[].estadoAgente` não existem. O caso 16 passa na base: é a guarda de desempenho.
- `tests/e2e/arquitetura-da-tarefa.spec.ts` AT-1 falha na base em `expect(locator).toContainText("✕ Com erro")`: o topo ainda diz "Parado".

## Rótulos
- texto novo: os de `TEXTO_ESTADO` no topo da tarefa; `Sem sinal há N h`; `Sem sinal há N dias`; os cinco de `origem`
- texto que sai: `Parado`, `Falhou` e o valor cru (`working`) no topo da tarefa, quando há sessão

## Bordas
- entrada: corpo do registro que não é JSON, `meta.orca` ausente e `mtime` nulo não quebram (tests/unit/estados-ligacao.spec.ts, eval_1)
- legado: banco sem a tabela `judgment` e execução antiga sem prova dão "Sem resultado", nunca "Concluído" (tests/unit/estados-ligacao.spec.ts, eval_1)
- colisao: duas folhas com o mesmo começo de nome não se misturam; `-c2` é outra folha (tests/unit/estados-ligacao.spec.ts, eval_1)
- tempo: 45 min, 13 h e 3 dias, com `OBS_NOW` fixo (tests/unit/estados-ligacao.spec.ts, eval_1)
- falha: n/a — só lê o banco; sem dado, `null`
- real: contagens da prévia iguais às de `medir-ligacao-F18.py`, e o topo igual à caixa em todas as tarefas de 22/12 (tests/unit/estados-ligacao.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck e unidade (testes novos, os do estado e os da tarefa)
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/estados-ligacao.spec.ts && npm run typecheck && npx vitest run tests/unit/estados-ligacao.spec.ts tests/unit/estado-verdadeiro.spec.ts tests/unit/tarefa-arquitetura.spec.ts tests/unit/tarefas-do-orca.spec.ts tests/unit/papel-estrutural-r.spec.ts; }
# eval_2: só o e2e da página da tarefa
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/arquitetura-da-tarefa.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "estado verdadeiro no servidor e na arquitetura da tarefa (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "topo da página da tarefa mostra ícone, texto e motivo do estado (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-10]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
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
eval_2
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | especialista-dados-ts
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
