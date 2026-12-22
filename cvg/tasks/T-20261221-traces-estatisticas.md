---
id: T-20261221-traces-estatisticas
title: "A aba Traces mostra os totais do recorte em 6 cartões que acompanham o filtro"
titulo: "Totais do recorte na aba Traces"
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
  - src/components/Traces.tsx
  - src/app/globals.css
creates_paths:
  - tests/e2e/traces-estatisticas.spec.ts
source_note: "F15a folha 5: bloco Recorte atual (6 cartões a partir de stats da API)"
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
accepted_at: 2026-12-22T05:20:38Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/traces-estatisticas.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T04:39:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:73a99b909518273208499d60d8c5f49e96f51ebc0f8087b1685ca7817b8e5026
accepted_tier: 1
accepted_attempt_id: e7be6504-2bd3-4483-83f9-5ec319824ced
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:73a99b909518273208499d60d8c5f49e96f51ebc0f8087b1685ca7817b8e5026
acceptance_record_digest: sha256:9f365c3a165d4070662b0cf28936c173424e7021c4229e407a376fa7ab50c0a8
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Totais do recorte na aba Traces

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — `src/components/Traces.tsx` guarda também o `stats` da resposta de `/api/traces` (`{ traces, spans, tokens, nanoUsd, durationMs, tools, errors }`, o total do recorte inteiro, não da página) e, acima do contador, mostra `<section aria-label="Estatísticas">` com `<h2>Recorte atual</h2>` e 6 cartões (`data-testid="trace-stat"`, rótulo e valor, nesta ordem): Traces, Spans, Tokens, Custo, Tempo total, Taxa de erro [pedido: "de forma clara e estruturada as estatísticas"]
- **B-2** — O valor de cada cartão está num elemento `data-testid="stat-<chave>"` (chaves `traces`, `spans`, `tokens`, `custo`, `tempo`, `erro`): `traces` e `spans` por `int`; `tokens` abreviado (`Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 })`, ex.: `9,7 bi`) com `title` = o número completo por `int`; `custo` por `usd(nanoUsd)` (`≈ US$ …`); `tempo` por `duration(durationMs)`; `erro` = `errors / tools` em porcentagem com 1 casa (`5,0 %`), ou `sem dado` quando `tools` é 0 [pedido: "estatísticas, o que mais você achar útil"]
- **B-3** — Os cartões acompanham o filtro e a ordem: trocar filtro, busca ou ordem troca o `stats` junto com as linhas (vêm da mesma resposta, então o cartão Traces e o `M` do contador `N de M traces` são o mesmo número). `Mostrar mais` não muda os cartões [pedido: "filtrável"]
- **B-4** — Layout: a 1440 os 6 cartões ficam numa linha, de mesma altura (±1 px); até 984 px em 3 colunas; até 600 px em 2 colunas; a página não rola de lado a 390. Só tokens de cor existentes (`var(--color-…)`), números com `tabular-nums`, texto de 12 px ou mais; axe sem violação de contraste nos 2 temas [pedido: "clara e estruturada"]

## Context
`Traces.tsx` já guarda a lista (`chave`, `count`, `rows`) por resposta; `TracePage` de `src/server/traces.ts` já traz `stats` calculado no servidor como a soma das linhas do recorte (testado em tests/unit/traces-api.spec.ts TR-5). `src/components/format.ts` tem `int`, `usd` e `duration`. Mediana e p95 da duração dos spans e as ferramentas que mais tomam tempo pedem um dado novo da API (duração por span) e ficam para outra folha.

## Goal
O dono vê, no topo da aba Traces, quantos traces, spans, tokens, quanto custo e tempo e qual a taxa de erro do que está filtrado.

## Mensagens esperadas na base (medidas antes do bind)
- `traces-estatisticas` TE-1..TE-6 falham na base: `Error: expect(locator).toBeVisible() failed` / `Expected: visible` (região Estatísticas), `toHaveText` com `Expected: "40"` / `element(s) not found`, `toHaveCount` com `Expected: 6`.

## Rótulos
- nenhum rótulo existente muda (o contador `N de M traces` segue igual)

## Bordas
- entrada: `tools` 0 mostra `sem dado` na taxa de erro (TE-3, eval_1); `tokens` null mostra `sem dado` (conferido pelo supervisor na prévia)
- legado: tabela, filtros, ordem e Mostrar mais seguem iguais (tests/e2e/traces-tabela.spec.ts, traces-filtros.spec.ts; eval_2)
- colisao: n/a — os cartões vêm da mesma resposta que as linhas
- tempo: n/a — sem relógio
- falha: n/a — se a API falhar não há `stats` e o bloco não aparece
- real: tests/e2e/traces-estatisticas.spec.ts TE-6 (axe) e capturas do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: os cartões
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-estatisticas.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-estatisticas.spec.ts; }
# eval_2: guarda da tabela e dos filtros, mais typecheck
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-estatisticas.spec.ts && npm run typecheck && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-tabela.spec.ts tests/e2e/traces-filtros.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "6 cartões, valores, filtro, 1440 numa linha, 390 em 2 colunas e axe"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 150
  - id: eval_2
    description: "guarda: tabela, filtros e typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 150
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
- editar `tests/e2e/traces-estatisticas.spec.ts` ou qualquer outro teste
- mudar `src/server/*`, os filtros, a tabela ou cor fixa nova

## Do-Not-Touch
- `src/server/*`, `src/lib/*`, os testes

## Open Questions
(none)
