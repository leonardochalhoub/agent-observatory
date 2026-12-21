---
id: T-20261221-arquitetura-da-tarefa
title: "A página da tarefa mostra o pedido, o bot e um contêiner por despacho com o grafo, o total e a lista de execuções"
titulo: "Página da tarefa com a arquitetura despacho por despacho"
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
  - src/app/globals.css
  - tests/e2e/arquitetura-da-tarefa.spec.ts
creates_paths:
  - src/app/tarefas/[numero]/page.tsx
source_note: "F11 folha 3b: /tarefas/<n> com contêiner por despacho (grafo da execução), total e lista"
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
signed_off_at: 2026-12-21T18:14:34Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T19:41:25Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/arquitetura-da-tarefa.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:3e2cf92ce586b25f6e99b5dd967647c1df8ff08ea975ae18f81e8237c5fa114d
accepted_tier: 1
accepted_attempt_id: 836639da-c976-428c-abeb-25a848e85315
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3e2cf92ce586b25f6e99b5dd967647c1df8ff08ea975ae18f81e8237c5fa114d
acceptance_record_digest: sha256:4a9fb44222fa8bb5a3b0723b7e7af0d8e8fb2bd83d8798fcefdb4d62463b2253
---

Papel: worker Sol | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Página da tarefa com a arquitetura despacho por despacho

## Pedido do dono
eu quero ver a nível de task a arquitetura completa. Posso olhar execuções separadas, sim. Mas também quero visão por task

## Behavior
- **B-1** — `/tarefas/<numero>` (página nova) lê `GET /api/tarefas/<numero>` e mostra `<h1>` com o título, `tarefa-resumo` com o resumo, `tarefa-pedido` ("Pedido do dono" com o título) e `tarefa-bot` (nome do bot, "N despachos" e o rótulo "sessão compartilhada entre tarefas", sem custo) [pedido: "visão por task"]
- **B-2** — Um contêiner `<section data-testid="despacho">` por despacho, em ordem de início (a ordem da API), com cabeçalho `<h2>` "Despacho N · <título>", `despacho-estado` (texto e ícone: concluído "✓ Concluído", parado "⏸ Parado", falhou "✕ Falhou", em andamento "▶ Em andamento"), `despacho-total` ("≈ US$ x") e, no despacho parado, `despacho-parado-ha` ("parado há <tempo> (último evento em <data>)") com borda tracejada (`border-style: dashed`); os outros têm borda sólida; despacho sem sessão diz "sem sessão registrada" e não tem grafo [pedido: "a arquitetura completa"]
- **B-3** — Cada contêiner com supervisor embute o `Graph` da execução desse supervisor (o mesmo da aba Arquitetura) e o clique num nó abre o `Detail` (o mesmo da visão por execução, com "Abrir o trace"); um só detalhe aberto por vez na página [pedido: "arquitetura completa"]
- **B-4** — `tarefa-total` diz "Total da tarefa: ≈ US$ x · y tokens · z (inclui despachos parados)" com o total que a API devolve; tokens abreviados ("1,5 mi"), o custo com "≈ US$" e vírgula decimal [pedido: "visão por task"]
- **B-5** — `tarefa-execucoes` ("Execuções desta tarefa") traz um link por despacho com supervisor, com o título do despacho, para `/?run=<id>`; os links `/?run=<id>` seguem abrindo o que abriam [pedido: "Posso olhar execuções separadas"]
- **B-6** — Tarefa desconhecida (404): `tarefa-nao-achada` diz "Tarefa não encontrada" com o link "Voltar às tarefas"; a 390 os contêineres empilham sem sobrepor, sem rolagem lateral e com texto de 12 px ou mais; só tokens de cor existentes [pedido: "visão por task"]

## Context
`/api/tarefas/<n>` existe (folha 3a): `{ tarefa, despachos[] }` com, por despacho, `titulo`, `estado`, `inicio`, `parado`, `supervisor`, `semSessao`, `total` (Metric) e `ultimoEvento`. `Graph` (`src/components/Graph.tsx`, props `run`, `abrir`, `agente`) e `Detail` (`src/components/Detail.tsx`, props `run`, `agente`, `vez`, `onClose`) são os de `RunTabs.tsx`, que mostra o uso: o estado do detalhe aberto fica na página e cada `Graph` recebe um `abrir` que grava o `run` do contêiner. Formatadores em `src/components/format.ts` (`usd`, `dateTime`, `duration`) e a abreviação de tokens de `Tarefas.tsx` (folha 2b). O contêiner é uma `<section>` empilhada, uma por despacho (não um canvas único): decisão de custo do desenho, registrada no relatório; a coluna lado a lado a 1440 e o "Recolher/Expandir todos" ficam para uma folha seguinte.

## Goal
Quem abre uma tarefa vê o pedido, o bot e cada despacho com a sua arquitetura, o total certo e o caminho para cada execução.

## Mensagens esperadas na base (medidas antes do bind)
- `arquitetura-da-tarefa` AT-1 a AT-6: a rota `/tarefas/101` dá 404, então `expected locator ... Tarefa sintética cento e um` não aparece e `tarefa-nao-achada`/`despacho` não existem (`element(s) not found`).

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: tarefa sem resumo, sem despacho e despacho sem sessão (tests/e2e/arquitetura-da-tarefa.spec.ts, eval_1)
- legado: `/?run=<id>` abre a execução como antes (tests/e2e/arquitetura-da-tarefa.spec.ts, eval_1)
- colisao: n/a — tela só de leitura
- tempo: despachos em ordem de início; o parado diz há quanto tempo (tests/e2e/arquitetura-da-tarefa.spec.ts, eval_1)
- falha: 404 da API vira "Tarefa não encontrada" (tests/e2e/arquitetura-da-tarefa.spec.ts, eval_1)
- real: n/a — conferido pelo supervisor na prévia com as tarefas dos itens 125 e 134

## Success Criteria

```bash
# eval_1: a página da tarefa
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/arquitetura-da-tarefa.spec.ts && npm run build >/dev/null 2>&1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/arquitetura-da-tarefa.spec.ts; }
# eval_2: guarda do grafo e do detalhe (a base já cumpre)
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/arquitetura-da-tarefa.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/abrir-trace.spec.ts tests/e2e/lista-de-tarefas.spec.ts; }
# eval_3: tipos
eval_3() { npm run typecheck; }
eval_1 && eval_2 && eval_3
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "página da tarefa: topo, contêineres, total, lista e 390"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "guarda: abrir o trace e a lista de tarefas"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-5]
    terminal: true
    expected_duration_sec: 60
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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
eval_3
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Sol | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/e2e/arquitetura-da-tarefa.spec.ts`
- cor fixa nova (só tokens de globals.css); criar canvas novo do React Flow
- mexer em `Graph.tsx`, `Detail.tsx`, `RunTabs.tsx` ou `Tarefas.tsx`

## Do-Not-Touch
- `src/components/Graph.tsx`, `src/components/Detail.tsx`, `src/components/RunTabs.tsx`, `src/components/Tarefas.tsx`, `src/server/*`, os testes e2e antigos

## Open Questions
(none)
