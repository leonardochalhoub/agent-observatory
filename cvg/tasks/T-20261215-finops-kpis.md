---
id: T-20261215-finops-kpis
title: "FinOps: quatro KPIs em cartões e avisos de qualidade num cartão com aviso"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: [T-20261215-finops-filtros]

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
created: 2026-12-15T18:10:24Z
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
signed_off_at: 2026-12-15T18:12:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7a622d818d3df99bd98955a8e22978014109c82eb0b7b4358ed4dd6ad5f1c3fc
accepted_by: leochalhoub
accepted_at: 2026-12-15T18:39:39Z
accepted_tier: 1
accepted_attempt_id: 0181c4e0-add1-4cae-8d0c-46743a82f01c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7a622d818d3df99bd98955a8e22978014109c82eb0b7b4358ed4dd6ad5f1c3fc
acceptance_record_digest: sha256:5a16b81fbc48f7311cb4491049f45d56a754aac8eb0e4322f290e154b657cba1
---

# "FinOps: quatro KPIs em cartões e avisos de qualidade num cartão com aviso"

> **Why:** a SPEC_FRONTEND_PAINEL_V1 (tela E) pede 4 KPIs em cartões (custo, tokens, chamadas, agentes) com número grande tabular e os avisos de qualidade num cartão com ⚠, texto curto e detalhe recolhível; hoje são um parágrafo grande e listas soltas.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No FinOps, custo, tokens, chamadas e agentes aparecem em quatro cartões (`finops-kpis`, com `kpi-custo`, `kpi-tokens`, `kpi-chamadas` e `kpi-agentes`) com o número grande e tabular; os avisos de qualidade ficam num cartão (`finops-avisos`) com ⚠, o texto longo do cost-state recolhido num `<details>` e o cartão some quando não há aviso. Os números e os campos de antes não mudam. Pronto quando `eval_1` passa.

## Context

- Hoje `src/components/Finops.tsx` mostra `<p className="big" data-testid="finops-total">`, dois `<dl className="fields wide">` (campos input, output, cache_write, cache_read, total, calls, agents e a duração) e `<ul className="quality" aria-label="Qualidade do dado">` com as linhas de aviso e o componente `CostState`.
- KPIs: `<section className="kpis" data-testid="finops-kpis">` com quatro `<article className="card kpi" data-testid="kpi-...">` (kpi-custo, kpi-tokens, kpi-chamadas, kpi-agentes), cada um com `<h3>` (Custo, Tokens, Chamadas, Agentes). Custo leva o `<p className="big" data-testid="finops-total">` de hoje (mesmo texto, inclusive "nenhuma execução · US$ 0,00"). Tokens leva um `<dl className="fields">` com os campos total (o número grande, via CSS no `dd` de `[data-field=total]`), input, output, cache_write e cache_read, cada um mantendo `div[data-field]`, `dt`, `dd` e o `<Num>` de hoje. Chamadas e Agentes levam cada um um `dl` com `div[data-field=calls]` e `div[data-field=agents]` (número grande). Sem execução no recorte (o caso que hoje esconde os campos de tokens), o cartão de tokens não é renderizado; os outros três seguem. A duração (`data-field=duracao`) fica como linha de apoio abaixo dos cartões, fora deles, com o mesmo texto. Testids, `data-field`, `Num` e textos não mudam.
- Avisos: `<section className="card avisos" data-testid="finops-avisos">` só quando há ao menos uma linha de aviso (a mesma condição de hoje para cada `li`); dentro, o título "Qualidade do dado" e o `ul.quality` de hoje (mantenha `ul.quality` e o `aria-label`). Cada `li` ganha `<span data-aviso-icone aria-hidden="true">⚠</span>` antes do texto. A frase longa do cost-state (as três frases over, behind e above do `CostState`) vai dentro de `<details>` fechado cujo `summary` é "Detalhe", antes do botão "ver a fonte" e da tabela de hoje. Sem aviso nenhum, o cartão não existe.
- CSS em `src/app/globals.css` (só `var(--...)`, nenhuma cor fixa, sem animação nem transição): `.kpis` em grade de 4 colunas a 1440 e 2 colunas a 900 px ou menos (`@media (max-width: 900px)`), gap de 16 px; `.kpi` herda `.card` (já existe: borda, raio 8, padding 16); `.kpi h3` text-sm, peso médio, `var(--color-muted)`; o número grande com `font-size: 28px`, `font-variant-numeric: tabular-nums`, peso 600, `var(--color-ink)`; os campos de tokens menores (`font-size: 14px`); `.avisos` herda `.card` com `var(--color-warn)` só no ícone. `summary` e botões do cartão de avisos com `min-height: 32px` e, a 900 px ou menos, `min-height: 44px; min-width: 44px`. Texto sempre em `var(--color-body)` ou `var(--color-muted)` (contraste).
- Os testes já existem e não se editam: `tests/e2e/finops-kpis.spec.ts` (K-1 a K-6) e `tests/e2e/visual-geral.spec.ts` (V7 a V9 agora cobrem também `finops-kpis`). Regressão: `finops.spec.ts`, `finops-tabela.spec.ts` (usa `ul.quality`, `dl [data-field=...] dd`, "ver a fonte"), `grafico-interativo.spec.ts`, `sem-dado.spec.ts`.
- Nada de dado, API, cálculo ou texto de número muda.

## Pedido do dono

"4 KPIs em cartões (custo, tokens, chamadas, agentes), com número grande tabular."
"Avisos de qualidade num cartão com ⚠, texto curto e detalhe recolhível."
"Os números não mudam: só a apresentação."
"Em cada folha, `visual-geral` passa a cobrir a tela tocada: largura, contraste com axe, foco, toque ≥ 44 px a 390 e cor fixa = 0."

## Behavior

- **B-1** [pedido: "4 KPIs em cartões (custo, tokens, chamadas, agentes), com número grande tabular"] — GIVEN o FinOps com dados WHEN abre THEN há quatro cartões na ordem custo, tokens, chamadas e agentes em `finops-kpis`, cada um com título, borda, raio de 8 px e padding de 16 px ou mais, e o número principal com 24 px ou mais e `tabular-nums`; chamadas mostra o mesmo número da API.
- **B-2** [pedido: "Os números não mudam"] — GIVEN o cartão de tokens WHEN lido THEN total, input, output, cache_write e cache_read seguem em `dl [data-field] dd` e a duração segue em `data-field=duracao`; o custo segue em `finops-total` com o mesmo texto.
- **B-3** [pedido: "Os números não mudam"] — GIVEN um recorte sem execução (projeto f-tree, período dia) WHEN abre THEN o cartão de custo diz "nenhuma execução · US$ 0,00", o de tokens não é renderizado e chamadas e agentes seguem visíveis.
- **B-4** [pedido: "Avisos de qualidade num cartão com ⚠, texto curto e detalhe recolhível"] — GIVEN avisos de qualidade WHEN a tela abre THEN eles estão em `finops-avisos` (raio 8 px), cada linha com ⚠ (`data-aviso-icone`), e a frase longa do cost-state fica num `details` fechado com `summary` "Detalhe" que abre no clique; "ver a fonte" segue funcionando.
- **B-5** [pedido: "Avisos de qualidade num cartão"] — GIVEN nenhum aviso WHEN a tela abre THEN o cartão de avisos não existe.
- **B-6** [pedido: "`visual-geral` passa a cobrir a tela tocada: largura, contraste com axe, foco, toque ≥ 44 px a 390 e cor fixa = 0"] — GIVEN os KPIs e os avisos WHEN medidos nos dois temas e tamanhos THEN axe color-contrast tem 0 violações, os alvos têm 44 px a 390 e 24 px a 1440, a página não rola na horizontal e não há cor fixa em src.

## Testes por comportamento

B-1: K-1 (`finops-kpis.spec.ts`); B-2: K-2; B-3: K-3; B-4: K-4; B-5: K-5; B-6: K-6, V6 a V9 e V5 (`visual-geral.spec.ts`). Regressão: `finops.spec.ts`, `finops-tabela.spec.ts`, `grafico-interativo.spec.ts`, `sem-dado.spec.ts`.

## Bordas

- entrada: recorte sem execução (K-3) e sem aviso (K-5); aviso com cost-state longo (K-4), tudo em tests/e2e/finops-kpis.spec.ts
- legado: testids finops-total, data-field, ul.quality, ver a fonte e os textos dos avisos seguem (finops-tabela.spec.ts, finops.spec.ts, sem-dado.spec.ts)
- colisao: n/a — não há estado compartilhado novo
- tempo: n/a — só apresentação
- falha: n/a — só apresentação; carregando e erro seguem (estado.spec.ts)
- real: tests/e2e/finops-kpis.spec.ts e visual-geral.spec.ts (servidor de produção real com a fixture)

## Rótulos

- Custo
- Tokens
- Chamadas
- Agentes
- Qualidade do dado
- ver a fonte

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-kpis.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-kpis.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/finops.spec.ts tests/e2e/finops-tabela.spec.ts tests/e2e/grafico-interativo.spec.ts tests/e2e/sem-dado.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: K-1 a K-6, V1 a V9 do visual-geral e a regressão do FinOps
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

- Não mude texto de número, dado, cálculo, gráfico nem tabela (outras folhas).
- Não crie cor fixa: só var(--...).
- Não use animação nem transição.
- Não remova testids, data-field nem ul.quality.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server
- src/middleware.ts
- .cvg/
- factory/
- Outros componentes além de Finops.tsx

## Open Questions

(none)
