---
id: T-20261215-finops-filtros
title: "FinOps: filtros num cartão, períodos em grupo e nada estoura a largura"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: [T-20261215-visual-geral]

touches_paths:
  - src/components/Finops.tsx
  - src/app/globals.css
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/finops-filtros.spec.ts
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-15T17:24:56Z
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
execution_backend: claude
signed_off: true
accepted: true
evidence_refs: []
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T17:26:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a499ed28a7910a98a200e6ec0e40e4f87bce4f36e885e389508d69c478bce80e
accepted_by: leochalhoub
accepted_at: 2026-12-15T17:56:19Z
accepted_tier: 1
accepted_attempt_id: 00339c2e-cb21-41c4-b058-b57a90fb10c9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a499ed28a7910a98a200e6ec0e40e4f87bce4f36e885e389508d69c478bce80e
acceptance_record_digest: sha256:b61546e23c0c42b983d3a468b9e3d6958e7648fd7de9b763ba93af03aa9cdf00
---

# "FinOps: filtros num cartão, períodos em grupo e nada estoura a largura"

> **Why:** a SPEC_FRONTEND_PAINEL_V1 (tela E) pede os filtros do FinOps num cartão, períodos como grupo de botões com aria-pressed, datas e projeto na mesma linha (duas a 390 px) e nenhuma rolagem horizontal; hoje o select Projeto estoura a largura (scrollWidth 1545 a 1440 px e 1375 a 390 px).

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No FinOps, o bloco de filtros é um cartão (`data-testid="finops-filtros"`), os quatro períodos são um grupo `role="group"` de nome Período com `aria-pressed`, De, Até e Projeto ficam na mesma linha a 1440 px (De e Até numa linha e Projeto na de baixo a 390 px) e a página não rola na horizontal, mesmo com um nome de projeto muito longo. `visual-geral` passa a cobrir largura, contraste, foco e toque desse bloco. Pronto quando `eval_1` passa.

## Context

- Hoje `src/components/Finops.tsx` renderiza `<div className="filters">` solto (botões `period-*`, labels De/Até/Projeto com `period-from`, `period-to`, `finops-project`, e `finops-refresh`). Troque por um cartão: `<section className="card filtros" data-testid="finops-filtros" aria-label="Filtros">`, com os quatro botões de período dentro de `<div role="group" aria-label="Período">` (cada um mantém `aria-pressed` e o `data-testid`), e as datas e o projeto numa `<div className="campos">`. Os testids, os rótulos e o comportamento (callbacks, estado) não mudam; só a estrutura e o estilo.
- CSS em `src/app/globals.css` (CSS simples, só `var(--...)`, nenhuma cor fixa, sem animação nem transição): `.card` = fundo `var(--color-subtle)`, borda de 1 px `var(--color-border)`, raio `var(--radius-lg)` (8 px), padding 16 px; `.filtros` com `display:flex; flex-wrap:wrap; gap:12px 16px; align-items:end` ; `.campos` em linha com `flex-wrap`; a 390 px (`@media (max-width: 900px)`) `.campos` vira grade de 2 colunas (De, Até) e o Projeto ocupa a linha de baixo inteira (`grid-column: 1 / -1`); `select` e `input` com `min-width:0; max-width:100%` e o select com `width:100%` dentro do seu rótulo, com texto cortado por reticências (`text-overflow: ellipsis`). Nome longo de projeto nunca alarga a página.
- Alvos de toque: botões, inputs e select do cartão com `min-height: 32px` e `min-width: 32px` a 1440 e `min-height: 44px` e `min-width: 44px` a 390 (`@media (max-width: 900px)`). O anel de foco global (`:focus-visible`) já existe; não o remova.
- `tests/e2e/visual-geral.spec.ts` já foi estendido (V6 inclui o FinOps com um projeto de nome longo; V7, V8 e V9 cobrem o cartão de filtros) e `tests/e2e/finops-filtros.spec.ts` (F-1 a F-4) já existe: o código é que muda para eles. Não os edite.
- Nada de dado, API, cálculo ou texto muda. Se algo parecer pedir isso, pare e reporte.

## Pedido do dono

"Filtros num cartão: períodos como grupo de botões com `aria-pressed`; datas e projeto na mesma linha, que quebra em duas a 390 px; nada estoura a largura."
"Em cada folha, `visual-geral` passa a cobrir a tela tocada: largura, contraste com axe, foco, toque ≥ 44 px a 390 e cor fixa = 0."

## Behavior

- **B-1** [pedido: "Filtros num cartão"] — GIVEN o FinOps WHEN abre THEN os filtros estão em `[data-testid="finops-filtros"]` com borda de 1 px ou mais, raio de 8 px e padding de 16 px ou mais, e contêm períodos, De, Até, Projeto e Atualizar.
- **B-2** [pedido: "períodos como grupo de botões com `aria-pressed`"] — GIVEN o cartão WHEN lido THEN há `role="group"` de nome Período com 4 botões, exatamente um com `aria-pressed="true"` (Mês no início), e o clique em outro troca qual está ligado; De, Até e Projeto ficam fora do grupo.
- **B-3** [pedido: "datas e projeto na mesma linha, que quebra em duas a 390 px"] — GIVEN 1440 px WHEN abre THEN De, Até e Projeto têm o mesmo topo (±4 px); GIVEN 390 px THEN De e Até têm o mesmo topo, o Projeto fica abaixo e tem ao menos a largura de De, e todos os controles ficam dentro do cartão.
- **B-4** [pedido: "nada estoura a largura"] — GIVEN um projeto de 230 letras no select WHEN a página abre a 1440 e a 390 px, em claro e escuro THEN `scrollWidth <= innerWidth`, o cartão não rola e nenhum controle passa da borda dele.
- **B-5** [pedido: "`visual-geral` passa a cobrir a tela tocada: largura, contraste com axe, foco, toque ≥ 44 px a 390 e cor fixa = 0"] — GIVEN o cartão de filtros WHEN medido THEN axe color-contrast tem 0 violações, todo controle mostra anel sólido de 2 px ou mais com 3:1, os alvos têm 44 x 44 px a 390 e 24 x 24 px a 1440, e não há cor fixa em src.

## Testes por comportamento

B-1: F-1 (`finops-filtros.spec.ts`); B-2: F-2; B-3: F-3; B-4: F-4 e V6 (`visual-geral.spec.ts`); B-5: V7, V8, V9 e V5 (`visual-geral.spec.ts`). Regressão: `finops.spec.ts`, `finops-tabela.spec.ts`, `grafico-interativo.spec.ts`.

## Bordas

- entrada: projeto com nome de 230 letras (F-4 e V6); período já ativo continua sem recarregar (finops.spec.ts)
- legado: testids `period-*`, `period-from`, `period-to`, `finops-project`, `finops-refresh` e rótulos De, Até, Projeto seguem iguais (finops.spec.ts, grafico-interativo.spec.ts)
- colisao: n/a — não há estado compartilhado novo
- tempo: n/a — só apresentação
- falha: n/a — só apresentação; o estado de erro e o de carregamento do FinOps seguem iguais (estado.spec.ts)
- real: tests/e2e/finops-filtros.spec.ts e visual-geral.spec.ts (servidor de produção real com a fixture)

## Rótulos

- Atualizar
- Projeto
- Dia
- Semana
- 6 meses

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-filtros.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-filtros.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/finops.spec.ts tests/e2e/finops-tabela.spec.ts tests/e2e/grafico-interativo.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: F-1 a F-4, V1 a V9 do visual-geral e a regressão do FinOps
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 25
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Observability Hooks

- Screenshots da prévia (FinOps e Ingestão, 1440 e 390, claro e escuro).

## Anti-Patterns

- Não mude texto, dado, cálculo, KPI, aviso, gráfico nem tabela (outras folhas).
- Não crie cor fixa: só `var(--...)`.
- Não use animação nem transição.
- Não remova o anel de foco global nem os testids.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server
- src/middleware.ts
- .cvg/
- factory/
- Outros componentes além de Finops.tsx

## Open Questions

(none)
