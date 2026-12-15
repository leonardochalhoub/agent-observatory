---
id: T-20261214-detalhe-chamadas
title: "Detalhe: cada chamada com hora, modelo, tokens, custo e fonte"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-detalhe-decisoes-r]

touches_paths:
  - src/server/detail.ts
  - src/server/metrics.ts
  - src/components/Detail.tsx
  - tests/e2e/detalhe.spec.ts
  - tests/unit/detalhe-c.spec.ts
  - tests/unit/detalhe-chamadas.spec.ts
  - tests/e2e/detalhe-chamadas.spec.ts
creates_paths: []
tests:
  paths:
    - tests/unit/detalhe-chamadas.spec.ts
    - tests/e2e/detalhe-chamadas.spec.ts
source_note: "(none)"
created: 2026-12-14T23:00:00Z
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
signed_off_at: 2026-12-14T23:45:17Z
signed_off_sig: hmac-sha256-v3:705d1b9b:25478c2aed0c5272f01d3752f2ed28865fdd6edb96c79c8b33292c61feb3ab36
---

# "Detalhe: cada chamada com hora, modelo, tokens, custo e fonte"

> **Why:** a aba Tokens lista só o nome do modelo de cada chamada.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: detalhe | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A aba Tokens do painel `detail` lista cada chamada do agente com hora, modelo, os quatro tokens, custo e "ver a fonte". A soma das chamadas é igual ao total. Pronto quando `eval_1` e `eval_2` passam.

## Context

- `tokensDoAgente` (`src/server/detail.ts`) devolve hoje `chamadas: {modelo}[]`. As chamadas precificadas estão em `calls(db, where, ...)` de `src/server/metrics.ts` (`tokens` com cacheWriteShort/Long, `nanoUsd`); `callSpans` é o exemplo de exportação. A fonte é `usage.src_path:src_line`.
- `int()`, `dolar`, `dateTime`, `NO_DATA` em `src/components/format`.
- A lista NÃO usa `data-field` (os totais já usam); cada valor usa `data-col` = input, output, cache_write, cache_read, usd.

## Pedido do dono

"cada chamada mostra hora, modelo, os quatro tokens, custo e \"ver a fonte\""
"a soma das chamadas é igual ao total"
"\"sem dado\" quando falta usage"
"no máximo 30 linhas, com \"mais N\""
"a asserção da linha 27 do E-HISTUI passa a esperar \"sem dado\""

## Behavior

- **B-1** [pedido: "cada chamada mostra hora, modelo, os quatro tokens, custo"] — `chamadas` é `{instante, modelo, input, output, cacheWrite, cacheRead, usd, fonte}[]` em ordem de hora (sem hora no fim); `cacheWrite` soma curto e longo. Na tela, cada uma é `<li data-testid="detail-chamada">` com hora (`dateTime`), modelo (`sem modelo` quando nulo), os quatro valores e o custo em `<span data-col="...">` (`int()`; custo `≈ US$`), e `<details><summary>ver a fonte</summary><code>fonte</code></details>`.
- **B-2** [pedido: "a soma das chamadas é igual ao total"] — a soma de cada categoria e do custo das chamadas é igual ao total do agente.
- **B-3** [pedido: "quando falta usage"] — valor ausente é `null` na rota e `sem dado` na tela, nunca zero.
- **B-4** [pedido: "no máximo 30 linhas"] — 30 visíveis; com mais, botão `detail-chamadas-mais` com `mais N`.

## Testes por comportamento

B-1: tests/unit/detalhe-chamadas.spec.ts e H-1, H-4 de tests/e2e/detalhe-chamadas.spec.ts; B-2: unit; B-3: unit e H-2; B-4: H-3.

## Bordas

- entrada: `tests/unit/detalhe-chamadas.spec.ts` (fora da árvore)
- legado: `tests/unit/detalhe-chamadas.spec.ts` (chamada com todos os tokens nulos)
- colisao: `tests/unit/detalhe-chamadas.spec.ts` (duas chamadas no mesmo agente)
- tempo: `tests/unit/detalhe-chamadas.spec.ts` (ordem de hora e sem hora)
- falha: `tests/unit/detalhe-chamadas.spec.ts` (fora da árvore devolve undefined)
- real: `tests/e2e/detalhe-chamadas.spec.ts` (H-4, rota real)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/detalhe-chamadas.spec.ts && npm run typecheck && npx vitest run tests/unit/detalhe-chamadas.spec.ts && npx vitest run tests/unit/detalhe-c.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/detalhe-chamadas.spec.ts && npm run build && npx playwright test tests/e2e/detalhe-chamadas.spec.ts && npx playwright test tests/e2e/detalhe-c.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: chamadas pelo servidor (campos, soma, sem dado, fora da árvore) e regressão do detalhe-c
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: DOM das chamadas H-1 a H-4 e regressão do detalhe-c
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4]
    terminal: true
    expected_duration_sec: 480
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
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha. Só leitura.

## Observability Hooks

- "ver a fonte" em cada chamada.

## Anti-Patterns

- Não mostrar 0 para dado ausente.
- Não usar data-field na lista de chamadas.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components/Graph.tsx
- src/components/Tabela.tsx
- .cvg/
- factory/

## Open Questions

(none)
