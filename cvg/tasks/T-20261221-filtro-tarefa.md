---
id: T-20261221-filtro-tarefa
title: "A lista de Execuções filtra por tarefa, com `?tarefa=<n>`, pílula e contador"
titulo: "Filtro Tarefa na lista de Execuções"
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
  - src/components/Runs.tsx
  - src/app/globals.css
creates_paths:
  - tests/e2e/filtro-tarefa.spec.ts
source_note: "F11 folha 2b2: filtro Tarefa na lista de Execuções (API já aceita ?tarefa= desde a 2a)"
created: 2026-12-21T14:00:00Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T20:42:52Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T21:37:04Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/filtro-tarefa.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:da3e8e7d3a40b3adb7af455809a114ce0bf2aa77da04cb0288e0617a10ca8941
accepted_tier: 1
accepted_attempt_id: 1bfc2fa7-b320-4302-8445-5daab2806e76
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:da3e8e7d3a40b3adb7af455809a114ce0bf2aa77da04cb0288e0617a10ca8941
acceptance_record_digest: sha256:3beb365719bfd93efc5872aeeeb31970bb18a0751d8d4169848b28b336eb64e6
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Filtro Tarefa na lista de Execuções

## Pedido do dono
eu quero ver a nível de task a arquitetura completa. Posso olhar execuções separadas, sim. Mas também quero visão por task

## Behavior
- **B-1** — A lista de Execuções ganha o filtro `Tarefa` (`<select>` com label "Tarefa", em `run-filtros`): a opção "Todas as tarefas" e uma por tarefa de `GET /api/tarefas` (o título como texto), em ordem da API [pedido: "visão por task"]
- **B-2** — Escolher uma tarefa pede `/api/runs?...&tarefa=<n>`, põe `?tarefa=<n>` na URL (sem recarregar a página; "Todas as tarefas" tira o parâmetro), mostra a pílula `filtro-tarefa-pilula` com o título e o botão "Limpar filtro de tarefa", e o contador `run-count` diz "N execuções desta tarefa" (singular com 1); a busca e "Só com workers" valem junto [pedido: "Posso olhar execuções separadas"]
- **B-3** — Abrir `/?tarefa=<n>` direto já vem filtrado, com a opção marcada e a pílula; sem resultado, o vazio diz "Nenhuma execução para esta tarefa." com o botão de limpar [pedido: "visão por task"]
- **B-4** — O select e a pílula cumprem o piso de toque (44 px a 390, 24 px a 1440), só tokens de cor existentes, e a lista sem `?tarefa=` segue idêntica à de hoje (sem a pílula; contador como antes) [pedido: "Posso olhar execuções separadas"]

## Context
`src/components/Runs.tsx` monta `/api/runs?limit&q&workers` com `useBusca` e usa `useSearchParams` só para `?run=`; a API já aceita `?tarefa=<n>` (2a) e `GET /api/tarefas` devolve `{ tarefas: [{ numero, titulo, ... }] }` (como `src/components/Tarefas.tsx` lê). O select pode seguir o padrão dos filtros de `Tarefas.tsx` e as regras de `.run-filtros` em `globals.css`. A URL se atualiza com `window.history.replaceState` (sem `router.push`, para não recarregar). Com `tarefa`, `all` já vem filtrado pelo servidor: o contador usa `count`.

## Goal
O dono sai de um cartão de tarefa direto para as execuções dela, e filtra por tarefa na lista.

## Mensagens esperadas na base (medidas antes do bind)
- `filtro-tarefa` FT-1..FT-5 falham na base: `getByLabel('Tarefa')` não existe (`Error: element(s) not found`) e `?tarefa=102` direto mostra 8 execuções em vez de 1.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: `?tarefa=` com valor que não é número ou tarefa que não existe mostra o vazio "Nenhuma execução para esta tarefa." com limpar (tests/e2e/filtro-tarefa.spec.ts, eval_1)
- legado: a lista, a busca e os testes antigos da lista seguem como eram (tests/e2e/execucoes-paginada.spec.ts, eval_2)
- colisao: n/a — a UI só lê; uma tarefa por vez
- tempo: n/a — leitura da API, sem relógio
- falha: n/a — se `/api/tarefas` falhar, o select fica só com "Todas as tarefas" e a lista segue
- real: n/a — conferido pelo supervisor na prévia

## Success Criteria

```bash
# eval_1: o filtro
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/filtro-tarefa.spec.ts && npm run build >/dev/null 2>&1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/filtro-tarefa.spec.ts; }
# eval_2: guarda da lista e do visual (a base já cumpre)
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/filtro-tarefa.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucoes-paginada.spec.ts tests/e2e/exec-lista.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/totais.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o filtro Tarefa, a URL, a pílula e o contador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 150
  - id: eval_2
    description: "guarda: lista, visual-geral e totais seguem como eram"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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
- worker: Fio | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/e2e/filtro-tarefa.spec.ts` ou qualquer outro teste
- mudar `src/server/*`, o texto ou a ordem dos filtros que já existem, ou cor fixa nova

## Do-Not-Touch
- `src/server/*`, `src/components/Tarefas.tsx`, os testes

## Open Questions
(none)
