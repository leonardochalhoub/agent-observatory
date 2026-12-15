---
id: T-20261215-finops-grafico
title: "FinOps: gráficos de 240 px com legenda em botões e tabelas em cartões"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: [T-20261215-finops-kpis]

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
created: 2026-12-15T18:46:37Z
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
signed_off_at: 2026-12-15T18:47:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:29332b8750409dcdd35c847318396c9914dfe4bb36bc2549d812283f62a7fa0b
accepted_by: leochalhoub
accepted_at: 2026-12-15T19:18:39Z
accepted_tier: 1
accepted_attempt_id: d7f2e7d2-5928-417d-9afe-ee2761662225
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:29332b8750409dcdd35c847318396c9914dfe4bb36bc2549d812283f62a7fa0b
acceptance_record_digest: sha256:a5c5289fb0c4991d9a7ff92f3d3bee151a128e2c1cd6b82ab8bc2f4f41681a88
---

# "FinOps: gráficos de 240 px com legenda em botões e tabelas em cartões"

> **Why:** a SPEC_FRONTEND_PAINEL_V1 (tela E) pede o gráfico com eixo y em 0, balão por barra, legenda como botões, altura de 240, cores var(--chart-N) e a tabela abaixo com 30 itens e o resto em <details>; boa parte já existe, falta a altura, a legenda em grupo com alvo de toque, os cartões e a cobertura do visual-geral.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No FinOps, os dois gráficos têm 240 px e ficam em cartões (`finops-grafico-usd`, `finops-grafico-tokens`), a legenda é um grupo de botões (`Séries`) com as cores `var(--chart-N)`, as tabelas ficam em cartões com 30 linhas e o resto recolhido, e `visual-geral` cobre a página inteira. Pronto quando `eval_1` passa.

## Context

- Hoje `src/components/Finops.tsx` tem `Chart` (Recharts, `ResponsiveContainer height={220}`, legenda `<ul className="legend">` de botões com `aria-pressed`, tooltip por faixa, eixo y com domínio a partir de 0, cores `var(--chart-N)`) e `Rows` (tabela com `Capped`: 30 linhas e o resto num `<details>`), usados em quatro `<section>` de tabelas por forma de cobrança, modelo, agente e projeto e em duas seções com gráfico (equivalente em API e tokens). Eixo em 0, balão por barra, cores e `Capped` já existem e os testes de `grafico-interativo.spec.ts` e `finops-tabela.spec.ts` os fixam: não os quebre.
- Mudanças: (1) `height={240}` no `ResponsiveContainer`. (2) A seção do gráfico de equivalente vira `<section className="card" data-testid="finops-grafico-usd">` e a de tokens `<section className="card" data-testid="finops-grafico-tokens">`; as quatro seções de tabela viram `<section className="card" data-testid={`finops-tabela-${param}`}>` (param = billing, model, agent, project). (3) A legenda: envolva o `<ul className="legend">` do `Chart` num `<div role="group" aria-label="Séries">` (os botões e o `aria-pressed` ficam como estão). (4) Nada mais muda em dado, texto, cálculo, tooltip ou tabela.
- CSS em `src/app/globals.css` (só `var(--...)`, nenhuma cor fixa, sem animação nem transição): `.legend button` com `display:inline-flex; align-items:center; gap:8px; min-height:32px; padding:4px 12px` e, a 900 px ou menos (`@media (max-width: 900px)`), `min-height:44px; min-width:44px`; a amostra `.legend span` de 12 x 12 px (a cor vem do `style` inline já existente); `details > summary` com `min-height:32px; display:flex; align-items:center` e `min-height:44px` a 900 px ou menos; margem entre as seções (`.card + .card`/gap de 16 px). Os títulos `h2` das seções em `font-size:14px; font-weight:500; color: var(--color-muted)`. Texto de tabela em `var(--color-body)`; célula com `.num` fica fora do requisito de alvo de toque (é texto de dado).
- Os testes já existem e não se editam: `tests/e2e/finops-grafico.spec.ts` (G-1 a G-4) e `tests/e2e/visual-geral.spec.ts` (V7 a V9 agora cobrem também as seções de gráfico e de tabela). Regressão: `grafico-interativo.spec.ts`, `finops.spec.ts`, `finops-tabela.spec.ts`, `finops-kpis.spec.ts`.
- Nada de dado, API ou cálculo muda.

## Pedido do dono

"Gráfico: y começa em 0; balão por barra; legenda como botões; altura de 240; cores `var(--chart-N)`."
"A tabela abaixo mostra 30 itens e recolhe o resto em `<details>`; total igual à soma das linhas; custo em US$ com 2 casas."
"Os números não mudam: só a apresentação."
"Em cada folha, `visual-geral` passa a cobrir a tela tocada: largura, contraste com axe, foco, toque ≥ 44 px a 390 e cor fixa = 0."

## Behavior

- **B-1** [pedido: "altura de 240"] — GIVEN o FinOps WHEN abre a 1440 e a 390 px THEN cada gráfico tem 240 px de altura e fica numa seção `finops-grafico-usd` ou `finops-grafico-tokens` com borda e raio de 8 px.
- **B-2** [pedido: "y começa em 0"] — GIVEN os dois gráficos WHEN lidos THEN o menor rótulo do eixo y é 0 (ou 0,00 no gráfico de equivalente).
- **B-3** [pedido: "legenda como botões"] — GIVEN o gráfico de tokens WHEN lido THEN a legenda é `role=group` de nome Séries com 4 botões `aria-pressed`, e a amostra de cada um tem a cor computada de `var(--chart-N)` da série; o clique desliga a série.
- **B-4** [pedido: "a tabela abaixo mostra 30 itens e recolhe o resto em `<details>`"] — GIVEN o período mês com mais de 30 baldes WHEN abre THEN cada tabela mostra 30 linhas e um `<details>` fechado "Mais N itens" com as N restantes; o total da API é a soma dos baldes.
- **B-5** [pedido: "balão por barra"] — GIVEN o hover em uma barra WHEN o ponteiro entra THEN o balão do dia aparece com custo e tokens como hoje (`grafico-interativo.spec.ts` segue verde).
- **B-6** [pedido: "`visual-geral` passa a cobrir a tela tocada: largura, contraste com axe, foco, toque ≥ 44 px a 390 e cor fixa = 0"] — GIVEN as seções de gráfico e de tabela WHEN medidas nos dois temas e tamanhos THEN axe color-contrast tem 0 violações, todo controle tem anel de 2 px, os alvos têm 44 px a 390 e 24 px a 1440, a página não rola na horizontal e não há cor fixa em src.

## Testes por comportamento

B-1: G-1 (`finops-grafico.spec.ts`); B-2: G-2; B-3: G-3; B-4: G-4; B-5: `grafico-interativo.spec.ts` (regressão); B-6: V5 a V9 (`visual-geral.spec.ts`). Regressão: `finops.spec.ts`, `finops-tabela.spec.ts`, `finops-kpis.spec.ts`.

## Bordas

- entrada: período mês com 31 baldes: 30 visíveis e 1 recolhido (tests/e2e/finops-grafico.spec.ts)
- legado: tooltip, clique no dia, eixo e tabelas seguem (grafico-interativo.spec.ts, finops-tabela.spec.ts, finops.spec.ts)
- colisao: n/a — não há estado compartilhado novo
- tempo: n/a — só apresentação
- falha: n/a — só apresentação; carregando e erro seguem (estado.spec.ts)
- real: tests/e2e/finops-grafico.spec.ts e visual-geral.spec.ts (servidor de produção real com a fixture)

## Rótulos

- Séries
- Mais
- Equivalente em API

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-grafico.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-grafico.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/grafico-interativo.spec.ts tests/e2e/finops.spec.ts tests/e2e/finops-tabela.spec.ts tests/e2e/finops-kpis.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: G-1 a G-4, V1 a V9 do visual-geral e a regressão do FinOps
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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

- Não mude texto de número, dado, cálculo, tooltip nem o comportamento do gráfico.
- Não crie cor fixa: só var(--...).
- Não use animação nem transição.
- Não remova testids, data-field nem o Capped.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server
- src/middleware.ts
- .cvg/
- factory/
- Outros componentes além de Finops.tsx

## Open Questions

(none)
