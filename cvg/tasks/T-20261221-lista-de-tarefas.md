---
id: T-20261221-lista-de-tarefas
title: "A aba Tarefas lista cada pedido do dono em cartão, com custo, estado e filtros"
titulo: "Aba Tarefas com um cartão por pedido e filtros"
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
  - src/app/tarefas/page.tsx
  - src/components/Tarefas.tsx
  - tests/e2e/lista-de-tarefas.spec.ts
source_note: "F11 folha 2b: aba Tarefas (/tarefas), cartões e filtros de estado, bot e período"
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
signed_off_at: 2026-12-21T15:06:38Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T16:03:52Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/lista-de-tarefas.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:48f98f65f25832cf19176d75923efa8a77ee6bd5b199cf7f3c2bf57612b68f94
accepted_tier: 1
accepted_attempt_id: f677ebf4-95a0-4747-ab35-507a74f241bc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:48f98f65f25832cf19176d75923efa8a77ee6bd5b199cf7f3c2bf57612b68f94
acceptance_record_digest: sha256:8ad9987c6c1d21513c81a196b8e5c9b1e439dd10f12c4920de79d9a49f0340fe
---

Papel: worker Noa | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Aba Tarefas com um cartão por pedido e filtros

## Pedido do dono
eu quero ver a nível de task a arquitetura completa. Posso olhar execuções separadas, sim. Mas também quero visão por task

## Behavior
- **B-1** — `Abas` (ThemeButton.tsx) ganha "Tarefas" (`/tarefas`) antes de "Execuções"; a página `/tarefas` tem `<h1>Tarefas</h1>` e a aba leva `aria-current`; `/` e `/?run=…` seguem abrindo Execuções, e as abas continuam numa linha a 390 [pedido: "visão por task"]
- **B-2** — `Tarefas` (client) lê `GET /api/tarefas` e mostra um `<li data-testid="tarefa-cartao">` por tarefa, na ordem da API, com o cartão inteiro como link para `/tarefas/<numero>` (`tarefa-link`, alvo de 44 px ou mais): `tarefa-titulo` (negrito, `title` com o título inteiro, até 2 linhas), `tarefa-estado` (texto do estado, nunca só cor: done = "✓ Concluída", in_progress = "… Em andamento", needs_you = "! Precisa de você", waiting = "⏸ Aguardando", planned = "○ Planejada", canceled = "✕ Cancelada"), `tarefa-resumo` (até 2 linhas; sem resumo, "Sem resumo" em muted), `tarefa-meta` ("<bot> · <período> · N execuções", singular com 1), `tarefa-numeros` (custo "≈ US$ 6,98" com vírgula decimal, tokens abreviados "32,1 mi" / "850 mil" com o valor inteiro no `title`, tempo pela `formatDuration` existente) [pedido: "visão por task"]
- **B-3** — 30 cartões à vista e `tarefa-mais` ("Mostrar mais N") soma mais 30 [pedido: "visão por task"]
- **B-4** — `tarefa-filtros` tem selects com rótulo visível "Estado", "Bot" e "Período" (primeira opção = todos; períodos Dia, Semana, Mês e 6 meses de `periodRange`, a tarefa entra se qualquer despacho ou o intervalo criada-atualizada cruza o período), operáveis por teclado; `tarefa-count` diz "N tarefas" ou "N de M tarefas" com filtro; sem resultado, "Nenhuma tarefa neste filtro" com botão "Limpar filtros" [pedido: "visão por task"]
- **B-5** — Sem tarefas, `tarefa-lista` diz "Nenhuma tarefa registrada ainda." e `tarefa-filtros` segue visível; a 1440 e a 390 não há rolagem lateral e a fonte é de 12 px ou mais; só tokens de cor existentes, nenhuma cor nova fixa [pedido: "visão por task"]

## Context
`src/components/ThemeButton.tsx` tem `Abas`; `src/components/Runs.tsx` é o modelo de lista (useBusca, Capped, Estado, selos); `/api/tarefas` já existe (folha 2a) e devolve `{ tarefas }` com `numero`, `titulo`, `resumo`, `estado`, `bot`, `despachos[]` (`inicio`, `fim`) e `total` (Metric: `nanoUsd`, `tokens.total`, `durationMs`) por tarefa, mais nova primeiro. Formatadores em `src/components/format.ts` (`usd`, `int`, `dataCurta`, `duration`) e `src/lib/period.ts`. O link `/tarefas/<n>` é da folha seguinte. Testes antigos já migrados no spec: `casca.spec.ts`, `menu-390.spec.ts` e `visual-geral.spec.ts` (aba Tarefas e a tela `/tarefas`, com os blocos `tarefa-filtros` e `tarefa-lista` na cobertura de axe).

## Goal
Quem abre Tarefas vê cada pedido seu como um cartão claro, filtra por estado, bot e período e chega ao detalhe pelo teclado.

## Mensagens esperadas na base (medidas antes do bind)
- `lista-de-tarefas` LT-1: `Locator expected ... "Tarefas", "Execuções", "FinOps", "Ingestão"` (a aba não existe); LT-2 a LT-6: a rota `/tarefas` dá 404, então `tarefa-cartao`/`tarefa-lista` não aparecem (`element(s) not found`).
- Migrados antes do bind: `casca.spec.ts` (abas e Tab: Tarefas primeiro), `menu-390.spec.ts` (barra: Tarefas, Execuções, FinOps, Ingestão, Tema) e `visual-geral.spec.ts` (tela Tarefas e Tab); falham na base por falta da aba; nenhuma asserção de dado saiu.

## Rótulos
- `Execuções`, `FinOps` e `Ingestão` seguem com o mesmo texto; só entra `Tarefas` na frente

## Bordas
- entrada: sem tarefas, sem resumo, título e resumo muito longos (tests/e2e/lista-de-tarefas.spec.ts, eval_1)
- legado: `/` e `/?run=<id>` abrem o que abriam; as outras abas não mudam (tests/e2e/casca.spec.ts, eval_2)
- colisao: n/a — tela só de leitura
- tempo: tarefas de hoje, de 40 dias e de 400 dias no filtro de período (tests/e2e/lista-de-tarefas.spec.ts, eval_1)
- falha: API de tarefas vazia mostra estado vazio com os filtros (tests/e2e/lista-de-tarefas.spec.ts, eval_1)
- real: n/a — conferido pelo supervisor na prévia com as tarefas reais

## Success Criteria

```bash
# eval_1: aba, cartões, filtros e 390
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/lista-de-tarefas.spec.ts && npm run build >/dev/null 2>&1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-de-tarefas.spec.ts; }
# eval_2: abas da casca e barra a 390 (migrados)
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/lista-de-tarefas.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/casca.spec.ts tests/e2e/menu-390.spec.ts; }
# eval_3: tipos
eval_3() { npm run typecheck; }
eval_1 && eval_2 && eval_3
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "aba Tarefas, cartões, filtros e 390"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "abas da casca e barra a 390 com a aba nova"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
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
- worker: Noa | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/e2e/lista-de-tarefas.spec.ts`, `casca.spec.ts`, `menu-390.spec.ts` ou `visual-geral.spec.ts`
- cor fixa nova no CSS ou no TSX (só os tokens existentes de globals.css)
- mexer na lista de Execuções ou em `/`

## Do-Not-Touch
- `src/components/Runs.tsx`, `src/app/page.tsx`, `src/server/*`, os testes e2e antigos

## Open Questions
(none)
