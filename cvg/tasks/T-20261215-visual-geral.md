---
id: T-20261215-visual-geral
title: "visual-geral: teste transversal da casca e cor só por token"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: [T-20261215-estado]

touches_paths:
  - src/components/Finops.tsx
  - tests/e2e/visual-geral.spec.ts
  - tests/e2e/grafico-interativo.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-15T16:42:04Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T16:44:37Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T17:03:33Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:ba2d5364a7c36a868be1c4c96c0e39692cec5658bcb241578c141e4744e4b155
accepted_tier: 1
accepted_attempt_id: fb4f17b5-e920-482b-a816-49f90782fe06
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ba2d5364a7c36a868be1c4c96c0e39692cec5658bcb241578c141e4744e4b155
acceptance_record_digest: sha256:bea208abf9e12db85d277e4a8663464e9e26a8fa0255f8018b12fcc06ebfaea5
---

# "visual-geral: teste transversal da casca e cor só por token"

> **Why:** a SPEC_FRONTEND_PAINEL_V1 (seção 5) pede um teste transversal que cubra fonte, contraste, foco, movimento, largura e cor fixa em todas as telas; a F1 o cria para a casca e deixa a cor fixa em zero (hoje o FinOps ainda tem hex nas séries do gráfico).

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

`tests/e2e/visual-geral.spec.ts` existe e passa nas quatro telas (Execuções, execução, FinOps, Ingestão), a 1440 e a 390 px, nos dois temas. Para ele passar, nenhuma cor fixa (`#hex`, `rgb(`, `rgba(`, `hsl(`) fica em `src/components` nem em `src/app` fora de `globals.css`: as séries do gráfico do FinOps passam a usar `var(--chart-N)`. Pronto quando `eval_1` passa.

## Context

- O teste e o ajuste do seletor de `grafico-interativo.spec.ts` (de `#2a78d6` para `var(--chart-1)`) já estão commitados. O único caso vermelho hoje é V5 (cor fixa): `src/components/Finops.tsx` tem hex em `SERIES` e na série `usd`.
- Em `src/components/Finops.tsx`: `SERIES` vira `[["input", "var(--chart-1)"], ["output", "var(--chart-8)"], ["cache_write", "var(--chart-2)"], ["cache_read", "var(--chart-5)"]]` e a série `["usd", "#2a78d6"]` vira `["usd", "var(--chart-1)"]`. Nada mais muda no gráfico (eixo, balão, legenda, tabela ficam para a F2). Se o Recharts não aceitar `var()` num atributo de preenchimento, passe a cor por `style={{ fill: "var(--chart-N)" }}` (atributo `fill` ou style, o que funcionar); os e2e `grafico-interativo.spec.ts` e `finops*.spec.ts` têm de continuar verdes.
- A largura sem rolagem horizontal do FinOps (scrollWidth 1545 a 1440 px) fica para a F2; o teste V6 não a cobre ali de propósito. Não mexa nisso.

## Pedido do dono

"deixar todo o site bonito, profissional e funcional, nos moldes do Caixa Forte. Do jeito que está agora está muito feio, muito mal feito."
"visual-geral cobre: fonte computada Geist, axe color-contrast com 0 violações na casca, foco visível nas abas, movimento none e cor fixa fora de globals.css = 0 nos arquivos tocados"

## Behavior

- **B-1** [pedido: "fonte computada Geist"] — GIVEN as quatro telas, dois tamanhos e dois temas WHEN abrem THEN a fonte computada do body e da marca é Geist e o corpo tem 14 px ou mais.
- **B-2** [pedido: "axe color-contrast com 0 violações na casca"] — GIVEN as mesmas combinações WHEN o axe avalia a casca THEN há 0 violações de `color-contrast`.
- **B-3** [pedido: "foco visível nas abas"] — GIVEN as mesmas combinações WHEN as abas e o Tema recebem foco por teclado THEN o anel é sólido, de 2 px ou mais, com contraste de 3:1 contra a barra.
- **B-4** [pedido: "movimento none"] — GIVEN a casca e o cartão de conteúdo WHEN medidos THEN nenhum elemento tem `animation-name` diferente de none nem `transition-duration` maior que 0.
- **B-5** [pedido: "cor fixa fora de globals.css = 0 nos arquivos tocados"] — GIVEN `src/components` e `src/app` WHEN varridos por `#hex`, `rgb(`, `rgba(` e `hsl(` fora de `globals.css` THEN há 0 achados; as séries do gráfico do FinOps usam `var(--chart-N)`.
- **B-6** [pedido: "visual-geral cobre: fonte computada Geist"] — GIVEN Execuções e Ingestão WHEN abrem THEN o documento não rola na horizontal, e nenhum texto da casca tem menos de 12 px.

## Testes por comportamento

B-1: V1; B-2: V2; B-3: V3; B-4: V4; B-5: V5 (vermelho no início), mais `grafico-interativo.spec.ts`; B-6: V6. Todos em `tests/e2e/visual-geral.spec.ts`.

## Bordas

- entrada: n/a — nenhuma entrada nem URL nova
- legado: o gráfico e a legenda do FinOps seguem iguais (tests/e2e/grafico-interativo.spec.ts)
- colisao: n/a — não há estado compartilhado
- tempo: n/a — só cor
- falha: n/a — só apresentação
- real: `tests/e2e/visual-geral.spec.ts` (servidor de produção real com a fixture)

## Rótulos

- Tema

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/visual-geral.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/visual-geral.spec.ts tests/e2e/grafico-interativo.spec.ts tests/e2e/finops.spec.ts tests/e2e/finops-tabela.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: V1 a V6 do visual-geral mais a regressão do gráfico e do FinOps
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

Reverter o commit da folha. Só cor do gráfico.

## Observability Hooks

- Screenshots da prévia nas quatro telas, nos dois tamanhos e temas.

## Anti-Patterns

- Não afrouxe o regex de cor fixa nem exclua arquivos do teste.
- Não mude eixo, balão, legenda nem a tabela do FinOps (F2).
- Não crie cor nova: só os tokens `--chart-N`.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/app/globals.css
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
