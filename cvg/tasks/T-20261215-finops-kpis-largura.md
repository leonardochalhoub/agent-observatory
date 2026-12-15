---
id: T-20261215-finops-kpis-largura
title: "FinOps: números enormes nos KPIs não estouram a largura do cartão nem da página"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: [T-20261215-ingestao]

touches_paths:
  - src/app/globals.css
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/finops-kpis.spec.ts
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-15T20:27:02Z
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
signed_off_at: 2026-12-15T20:29:06Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2d296c0efc3a194559bb38ed69d398f53c8e735ea3a7936d4a78f9cb9ea02189
accepted_by: leochalhoub
accepted_at: 2026-12-15T20:41:07Z
accepted_tier: 1
accepted_attempt_id: 182eec31-987c-4222-bdf0-7236028dfe72
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2d296c0efc3a194559bb38ed69d398f53c8e735ea3a7936d4a78f9cb9ea02189
acceptance_record_digest: sha256:90fa26a8e8137ff6ca4e341d95cdd66a7cb6a4b39eada5b488e71d3c4fb8d1bc
---

# "FinOps: números enormes nos KPIs não estouram a largura do cartão nem da página"

> **Why:** os screenshots da prévia com dados reais mostraram o FinOps com scrollWidth 415 a 390 px: o cartão de tokens leva números de dezenas de bilhões e o botão do número não quebra; a fixture tem números pequenos e não pegou.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Com números enormes (bilhões de tokens, milhões de chamadas), nenhum cartão de KPI do FinOps rola por dentro nem tem conteúdo fora da borda, e a página não rola na horizontal, a 390 e a 1440 px. Pronto quando `eval_1` passa.

## Context

- A causa medida na prévia a 390 px: `.kpis` tem 2 colunas a 900 px ou menos (cartões de ~150 px) e o número de tokens vira um `button.num` com `overflow-wrap: normal` (regra global) que não quebra; o conteúdo passa da borda do cartão e puxa a página para 415 px.
- Só CSS, em `src/app/globals.css`: a 900 px ou menos `.kpis` passa a 1 coluna (`grid-template-columns: minmax(0, 1fr)`); `.kpis > *`, `.kpi dd` e `.kpi button.num` com `min-width: 0` e `overflow-wrap: anywhere` (o número pode quebrar em qualquer caractere se não couber, mas nunca estoura); `.kpi` com `overflow: hidden` NÃO (esconderia dado). Os números normais seguem com 24 px ou mais e tabulares (K-1).
- O teste `tests/e2e/finops-kpis.spec.ts` (K-7, números enormes por mock da API) já existe e está vermelho na base; é o alvo. Não o edite. Nada de dado, texto ou componente muda.

## Pedido do dono

"A página não rola na horizontal."
"4 KPIs em cartões (custo, tokens, chamadas, agentes), com número grande tabular."

## Behavior

- **B-1** [pedido: "A página não rola na horizontal"] — GIVEN totais com dezenas de bilhões de tokens, milhões de chamadas e centenas de milhares de agentes WHEN o FinOps abre a 390 e a 1440 px THEN `scrollWidth <= innerWidth` e nenhum cartão de KPI rola por dentro nem tem conteúdo fora da borda.
- **B-2** [pedido: "com número grande tabular"] — GIVEN números normais (fixture) WHEN o FinOps abre THEN o número de cada KPI segue com 24 px ou mais e `tabular-nums` (K-1).

## Testes por comportamento

B-1: K-7 (`finops-kpis.spec.ts`, vermelho na base); B-2: K-1 (`finops-kpis.spec.ts`) e V6 a V9 (`visual-geral.spec.ts`).

## Bordas

- entrada: números enormes por mock da API a 390 e a 1440 px (tests/e2e/finops-kpis.spec.ts K-7)
- legado: números pequenos da fixture seguem com 24 px ou mais (tests/e2e/finops-kpis.spec.ts K-1)
- colisao: n/a — só CSS
- tempo: n/a — só CSS
- falha: n/a — só CSS
- real: tests/e2e/finops-kpis.spec.ts e visual-geral.spec.ts (servidor de produção real com a fixture)

## Rótulos

- Tokens

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-kpis.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-kpis.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/finops-filtros.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: K-1 a K-7 e visual-geral
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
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

- Não esconda dado (overflow hidden, reticências) nem mude texto.
- Não crie cor fixa nem animação.
- Não reduza a fonte dos números normais abaixo de 24 px.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
