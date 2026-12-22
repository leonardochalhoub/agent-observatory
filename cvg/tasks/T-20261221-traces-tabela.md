---
id: T-20261221-traces-tabela
title: "A aba Traces lista os agentes numa tabela, depois de Execuções, com ordenação e Mostrar mais"
titulo: "Aba Traces com a lista dos agentes"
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
  - src/components/ThemeButton.tsx
  - src/app/globals.css
creates_paths:
  - src/app/traces/page.tsx
  - src/app/traces/[id]/page.tsx
  - src/components/Traces.tsx
  - tests/e2e/traces-tabela.spec.ts
source_note: "F15a folha 3: aba Traces (rota /traces, tabela, ordenação, Mostrar mais, página simples /traces/<id>)"
created: 2026-12-21T23:00:00Z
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
accepted_at: 2026-12-22T03:16:46Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/traces-tabela.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T02:19:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a7a19c1e2f9878fe5bc25ef6a6779a8c5ea812a871344517f36034094643f14f
accepted_tier: 1
accepted_attempt_id: 855b400a-6c4e-4aac-ad7e-f10ae1b0ae2e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a7a19c1e2f9878fe5bc25ef6a6779a8c5ea812a871344517f36034094643f14f
acceptance_record_digest: sha256:83e483be07ee823eaf54368f427c329bb441257d8848f0bb389f601c236e631d
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Aba Traces com a lista dos agentes

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — A barra do topo (`src/components/ThemeButton.tsx`, `ABAS`) ganha `Traces` (`/traces`) entre Execuções e FinOps: Tarefas, Execuções, Traces, FinOps, Ingestão. `aria-current="page"` vale na aba da rota atual e também em `/traces/<id>` (rota que começa com `<href>/`; `/` continua só exata). `/` segue abrindo Execuções [pedido: "como uma aba"]
- **B-2** — Rota `/traces` (`src/app/traces/page.tsx`, `<main>` com `<h1>Traces</h1>` e o componente `Traces` de `src/components/Traces.tsx`, cliente) mostra uma tabela com `aria-label="Traces"` e 30 linhas (`data-testid="trace-linha"`) lidas de `GET /api/traces?sort=…&dir=…&limit=30&offset=…` (resposta `{ total, count, rows, stats }`, linhas com `id, name, papel, especialista, project, model, effort, startedAt, durationMs, tokens, nanoUsd, spans, tools, errors, status`). Cabeçalhos, nesta ordem: Agente, Tarefa / Projeto, Modelo · esforço, Início, Duração, Tokens, Custo, Spans, Ferramentas, Erros, Estado (`th scope="col"`). Acima da tabela, `data-testid="traces-contador"` diz `N de M traces` (N = linhas na tela, M = `count`) [pedido: "de todas as atividades de todos os agentes"]
- **B-3** — Cada linha: o nome em negrito (um `<a href="/traces/<id>">`) e o selo de papel em texto (`data-testid="trace-papel"`: supervisor, worker, sub-worker, juiz ou agente; o símbolo ✦ ⚙ ⚖ é só decoração); embaixo `especialista: <x>` ou `sem especialista`; projeto; `<modelo> · <esforço>` (`modelo não registrado` e `sem esforço` quando null); início (`dataCurta`), duração (`duration`), tokens (`data-testid="trace-tokens"`, `int(tokens)` e `title` com o valor completo), custo `≈ ` + `usd(nanoUsd)`, spans, ferramentas, erros (`data-testid="trace-erros"`: `✕ N` quando N > 0, senão `0`), estado. Números à direita, `tabular-nums` [pedido: "estatísticas, o que mais você achar útil"]
- **B-4** — Ordenação: Agente (`nome`), Início (`inicio`), Duração (`duracao`), Tokens (`tokens`), Custo (`custo`), Spans (`spans`), Ferramentas (`ferramentas`) e Erros (`erros`) têm um `<button>` no `th`; o clique pede `sort=<chave>&dir=desc`, o 2º clique `dir=asc`. Só o `th` ordenado leva `aria-sort` (`descending`/`ascending`); o padrão é Início decrescente [pedido: "filtrável, útil"]
- **B-5** — `Mostrar mais N` (botão; N = o menor entre 30 e as linhas que faltam) pede `offset=<linhas na tela>`, soma as linhas e atualiza o contador; some quando todas estão na tela [pedido: "útil"]
- **B-6** — Clicar em qualquer ponto da linha, ou Enter no link do nome, vai a `/traces/<id>`. A página (`src/app/traces/[id]/page.tsx`, componente `TraceId` em `Traces.tsx`) mostra `← Traces` (`/traces`), `Voltar à arquitetura` (`/?run=<id>`) e o nome do agente como `<h1>` (de `GET /api/runs/<id>`, campo `run.name`; sem ele, `trace não encontrado`). É só o começo: a página completa é de outra folha [pedido: "de todas as atividades de todos os agentes"]
- **B-7** — A 390 (largura até 600 px) a tabela some e cada trace vira um cartão (`<a data-testid="trace-cartao" href="/traces/<id>">`, altura mínima de 44 px) com nome, papel, especialista, modelo · esforço e duração · tokens · custo · spans. A barra de 5 abas cabe a 390 e 360 sem rolar (padding das abas menor a 600 px se for preciso). Só tokens de cor que já existem (`var(--color-…)`), nenhuma cor fixa nova, e o contraste passa no axe nos 2 temas [pedido: "clara e estruturada"]

## Context
`src/components/Tarefas.tsx` e `src/app/tarefas/page.tsx` são o molde de lista com página. `src/components/format.ts` tem `int`, `usd`, `duration` e `dataCurta`. O tema usa `--color-body`, `--color-muted`, `--color-border`, `--color-subtle`, `--color-expense`; botões de cabeçalho podem usar a classe `ghost`. A API `/api/traces` já existe (ordenação `sort` em `inicio|duracao|tokens|custo|spans|ferramentas|erros|nome`). Os testes mockam `/api/traces*` e `/api/runs/9001` com `page.route`, então não dependem de dado real. Filtros e estatísticas são de outras folhas: aqui só tabela, ordenação e Mostrar mais. Os testes antigos de abas já foram migrados para 5 abas (menu-390, casca, lista-de-tarefas, visual-geral).

## Goal
O dono abre a aba Traces e vê todos os agentes (supervisor, worker, sub-worker, juiz) numa lista clara, com papel e especialista, ordenável, e abre cada um.

## Mensagens esperadas na base (medidas antes do bind)
- `traces-tabela` TT-1..TT-8 falham na base: `Error: expect(locator).toHaveText(expected) failed` (abas sem Traces), `toHaveCount` `Expected: 30 / Received: 0`, `toHaveAttribute` `Expected: "descending"` e `element(s) not found`; TT-5, TT-6, TT-7 acabam em `TimeoutError: locator.click/focus/evaluate` porque o elemento da folha ainda não existe. TT-9 passa na base e é guarda. Migrados e vermelhos na base: `menu-390` MN-1 e MN-3, `lista-de-tarefas` LT-1 (`toHaveText` com Traces) e `casca`.

## Rótulos
- a barra do topo passa de 4 para 5 abas: `tests/e2e/menu-390.spec.ts`, `tests/e2e/casca.spec.ts`, `tests/e2e/lista-de-tarefas.spec.ts` e `tests/e2e/visual-geral.spec.ts` já foram migrados (itens da barra, ordem do Tab, abas por tela)

## Bordas
- entrada: `/traces/<id>` de agente que não existe mostra `trace não encontrado`; lista com `count` 0 mostra `0 de 0 traces` sem `Mostrar mais` (tests/e2e/traces-tabela.spec.ts TT-5 cobre o botão; o resto o supervisor confere na prévia, eval_1)
- legado: abas, casca, menu a 390 e visual-geral seguem verdes com 5 abas (eval_2)
- colisao: n/a — a ordem e a página só leem
- tempo: n/a — sem relógio
- falha: n/a — se `/api/traces` falhar a tabela fica vazia e o contador diz `0 de 0 traces`, sem quebrar a página; sem teste próprio nesta folha
- real: tests/e2e/traces-tabela.spec.ts TT-8 (axe nos 2 temas, 1440 e 390) e capturas do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: a aba, a tabela, a ordem, Mostrar mais, a página simples, os cartões e o axe
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-tabela.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-tabela.spec.ts; }
# eval_2: guarda das abas, da casca, do menu a 390, da lista de tarefas, do visual-geral e do typecheck
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-tabela.spec.ts && npm run typecheck && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/menu-390.spec.ts tests/e2e/casca.spec.ts tests/e2e/lista-de-tarefas.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/idioma.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "aba Traces: abas, tabela, selos, ordenação, Mostrar mais, página simples, cartões a 390 e axe"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 200
  - id: eval_2
    description: "guarda: abas e casca com 5 abas, menu a 390, lista de tarefas, visual-geral, idioma e typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-7]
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
- editar `tests/e2e/traces-tabela.spec.ts` ou qualquer outro teste
- mudar `src/server/*`, `src/components/Runs.tsx`, `Tarefas.tsx` ou o texto das outras abas; cor fixa nova

## Do-Not-Touch
- `src/server/*`, `src/lib/*`, os testes

## Open Questions
(none)
