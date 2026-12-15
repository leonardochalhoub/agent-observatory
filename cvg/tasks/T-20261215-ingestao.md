---
id: T-20261215-ingestao
title: "Ingestão: quatro KPIs em cartões, tabela de problemas com 30 itens e vazio com ✓"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: [T-20261215-finops-grafico]

touches_paths:
  - src/components/Ingest.tsx
  - src/app/globals.css
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/ingestao.spec.ts
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-15T19:43:23Z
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
signed_off_at: 2026-12-15T19:44:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8591adcb08891c9d97d68665f1d90391cf7fecd991cd592cb457f09b86f64b92
accepted_by: leochalhoub
accepted_at: 2026-12-15T20:09:30Z
accepted_tier: 1
accepted_attempt_id: c0a39ffc-0726-476e-95b6-dca12d95303d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8591adcb08891c9d97d68665f1d90391cf7fecd991cd592cb457f09b86f64b92
acceptance_record_digest: sha256:2a5969e944a63712b4e11c9d0014d0e492ed6eed5ee34bca3301995f47262e27
---

# "Ingestão: quatro KPIs em cartões, tabela de problemas com 30 itens e vazio com ✓"

> **Why:** a SPEC_FRONTEND_PAINEL_V1 (tela G) pede 4 KPIs em cartões, tabela de problemas com 30 itens e o resto recolhível, o vazio "Nenhuma linha ignorada" com ✓ e o Estado da F1 para carregando e erro; hoje a tela é uma lista de campos e uma lista de texto.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A Ingestão mostra quatro KPIs em cartões (`ingest-kpis`), os problemas numa tabela dentro de um cartão (`ingest-problemas`) com 30 linhas e o resto num `<details>`, o vazio com ✓ e o `Estado` para carregando e erro, e `visual-geral` cobre a tela. Pronto quando `eval_1` passa.

## Context

- Hoje `src/components/Ingest.tsx` mostra um `<dl className="fields wide">` com quatro `<div><dt/><dd/></div>` (Arquivos lidos, Linhas lidas, Linhas ignoradas, Última leitura), o título `<h2>Problemas</h2>`, um `<Capped items={data.issues}>` que renderiza `<ul className="events">` com `<code>path:line</code> reason` e, sem problema, `<p>Nenhuma linha ignorada.</p>`. Carregando e erro já usam `Estado` (F1) e continuam assim.
- KPIs: `<section className="kpis" data-testid="ingest-kpis">` com quatro `<article className="card kpi">` de testids `kpi-arquivos`, `kpi-linhas`, `kpi-ignoradas`, `kpi-ultima`; cada um com `<h3>` igual ao rótulo de hoje (Arquivos lidos, Linhas lidas, Linhas ignoradas, Última leitura) e o seu próprio `<dl><div><dt/><dd/></div></dl>` (mantenha `dl > div > dt/dd`: `reconexao.spec.ts` lê `dl > div` com o texto "Linhas ignoradas" e o `dd`). O `dd` com o número em fonte grande tabular (28 px, peso 600, `font-variant-numeric: tabular-nums`); o da última leitura (data e hora) pode ser menor (18 px), também tabular. As classes `.kpis`, `.kpi`, `.card` já existem em `globals.css` (F2); reuse, e ajuste só o que faltar (o `.kpis` do FinOps tem 4 colunas a 1440 e 2 a 900 px ou menos: a Ingestão usa o mesmo).
- Problemas: `<section className="card" data-testid="ingest-problemas">` com `<h2>Problemas</h2>` e, quando há problema, uma tabela (`<div className="scroll"><table>`) com `thead` Arquivo, Linha, Motivo e uma linha por problema (`<code>` no arquivo, número em tabular), via `Capped` (30 linhas visíveis; o resto num `<details>` fechado com `summary` "Mais N itens", cada parte com a mesma tabela). Sem problema: `<Estado tipo="vazio" texto="✓ Nenhuma linha ignorada" />` dentro do cartão e nenhuma tabela. Carregando e erro: `Estado` como hoje.
- CSS em `src/app/globals.css` (só `var(--...)`, nenhuma cor fixa, sem animação nem transição): `summary` e botões do cartão de problemas com `min-height:32px` e, a 900 px ou menos, `min-height:44px; min-width:44px`; texto em `var(--color-body)` ou `var(--color-muted)`; célula com `<code>` em Geist Mono (já é pelo `code`).
- Os testes já existem e não se editam: `tests/e2e/ingestao.spec.ts` (I-1 a I-5) e `tests/e2e/visual-geral.spec.ts` (V7 a V9 agora cobrem também os dois blocos da Ingestão). Regressão: `reconexao.spec.ts`, `estado.spec.ts`, `totais.spec.ts`, `casca.spec.ts`.
- Nada de dado, API ou cálculo muda.

## Pedido do dono

"4 KPIs em cartões."
"Tabela de problemas com 30 itens e o resto recolhível."
"Vazio "Nenhuma linha ignorada", com ✓."
"Componente `Estado` (F1) para carregando e erro."
"Os números não mudam: só a apresentação."
"Em cada folha, `visual-geral` passa a cobrir a tela tocada: largura, contraste com axe, foco, toque ≥ 44 px a 390 e cor fixa = 0."

## Behavior

- **B-1** [pedido: "4 KPIs em cartões"] — GIVEN a Ingestão WHEN abre THEN há quatro cartões na ordem arquivos, linhas, ignoradas e última leitura em `ingest-kpis`, cada um com título, borda, raio de 8 px e padding de 16 px ou mais, número tabular (24 px ou mais, exceto a data) e o mesmo valor da API.
- **B-2** [pedido: "tabela de problemas com 30 itens e o resto recolhível"] — GIVEN 35 problemas WHEN abre THEN `ingest-problemas` mostra uma tabela Arquivo, Linha e Motivo com 30 linhas e um `<details>` fechado "Mais 5 itens" com as 5 restantes; o total (30 + 5) é o KPI de linhas ignoradas.
- **B-3** [pedido: "com ✓"] — GIVEN nenhum problema WHEN abre THEN o cartão mostra o `Estado` vazio com "✓" e "Nenhuma linha ignorada", sem tabela.
- **B-4** [pedido: "componente `Estado` (F1) para carregando e erro"] — GIVEN a API lenta ou com erro WHEN abre THEN aparece o `Estado` de carregando (esqueleto) e depois o de erro com "Tentar de novo", que recarrega.
- **B-5** [pedido: "`visual-geral` passa a cobrir a tela tocada: largura, contraste com axe, foco, toque ≥ 44 px a 390 e cor fixa = 0"] — GIVEN a Ingestão com e sem problemas WHEN medida nos dois temas e tamanhos THEN axe color-contrast tem 0 violações, os alvos têm 44 px a 390 e 24 px a 1440, a página não rola na horizontal e não há cor fixa em src.

## Testes por comportamento

B-1: I-1 (`ingestao.spec.ts`); B-2: I-2; B-3: I-3; B-4: I-4 e `estado.spec.ts`; B-5: I-5, V5 a V9 (`visual-geral.spec.ts`). Regressão: `reconexao.spec.ts`, `estado.spec.ts`, `totais.spec.ts`, `casca.spec.ts`.

## Bordas

- entrada: 35 problemas (30 + 5 recolhidos), nenhum problema e API com erro (tests/e2e/ingestao.spec.ts)
- legado: o `dl > div` com "Linhas ignoradas" e o texto dos rótulos seguem (reconexao.spec.ts, totais.spec.ts)
- colisao: n/a — não há estado compartilhado novo
- tempo: carregando antes do erro e recarga no "Tentar de novo" (tests/e2e/ingestao.spec.ts I-4)
- falha: API com erro 500: Estado de erro com botão (tests/e2e/ingestao.spec.ts I-4)
- real: tests/e2e/ingestao.spec.ts e visual-geral.spec.ts (servidor de produção real com a fixture)

## Rótulos

- Arquivos lidos
- Linhas lidas
- Linhas ignoradas
- Última leitura
- Problemas
- Nenhuma linha ignorada

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/ingestao.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ingestao.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/reconexao.spec.ts tests/e2e/estado.spec.ts tests/e2e/totais.spec.ts tests/e2e/casca.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: I-1 a I-5, V1 a V9 do visual-geral e a regressão da Ingestão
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

- Não mude texto de número, dado nem cálculo.
- Não crie cor fixa: só var(--...).
- Não use animação nem transição.
- Não remova o `dl > div > dt/dd` dos KPIs.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server
- src/middleware.ts
- .cvg/
- factory/
- Outros componentes além de Ingest.tsx

## Open Questions

(none)
