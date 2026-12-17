---
id: T-20261217-tabela-fixa
title: "Tabela de agentes: cabeçalho e primeira coluna fixos, números à direita, selo >200k em warn"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Tabela.tsx
  - src/components/AgentCard.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, entram depois do bind (tabela-fixa.spec.ts)"
source_note: "(none)"
created: 2026-12-17T04:30:00Z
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
signed_off_at: 2026-12-17T04:44:58Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9db0169900ffcc3696315b8523e4c08fa0db32b866410c18196e68f0123dff07
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T05:01:04Z
accepted_tier: 1
accepted_attempt_id: dd3fe90e-e155-46f9-a151-237912147230
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9db0169900ffcc3696315b8523e4c08fa0db32b866410c18196e68f0123dff07
acceptance_record_digest: sha256:81d5c937a7ad1e61ac155e1c49d30a5b62f3b2facf20009759d44c627a8b5486
---

# "Tabela de agentes: cabeçalho e primeira coluna fixos, números à direita, selo >200k em warn"

> **Why:** Com 17 colunas e dezenas de agentes a Tabela perde o cabeçalho e o nome ao rolar; a spec 4.F pede cabeçalho e primeira coluna fixos, rolagem só dentro da tabela, números à direita e o selo ">200k" em warn.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na aba Tabela da execução, a tabela rola dentro de uma caixa (`data-testid="tabela-rolagem"`, até 70 vh) com o cabeçalho colado no topo e a primeira coluna (Papel) colada à esquerda; a página não rola. Números à direita e tabulares; a linha focada mostra anel de 2 px; Enter abre o detalhe (já existe); o selo ">200k" (cartão do agente e coluna Contexto da Tabela) usa a cor warn e leva texto. Pronto quando eval_1 passa.

## Context

Não edite testes. Não rode npm nem npx. Feito e medido num protótipo:

1. `src/components/Tabela.tsx`:
   - `import { acimaDe200k } from "@/lib/detalhe";`
   - cada linha de `linhas` ganha `acima: acimaDe200k(no.maxContext)` (`celulas()` não muda: o texto da célula Contexto continua o número, sem selo);
   - o `return` passa a ser `<div className="tabela-rolagem" data-testid="tabela-rolagem"><Capped ... /></div>` (o `Capped` inteiro dentro de uma caixa só);
   - cada `<th>` ganha `data-coluna={c.id}`;
   - na `<td>` logo depois do conteúdo atual: `{c.id === "contexto" && l.acima && <strong className="selo-warn"> ▲ &gt;200k</strong>}`.
2. `src/components/AgentCard.tsx`: `<strong> &gt;200k</strong>` vira `<strong className="selo-warn"> &gt;200k</strong>`.
3. `src/app/globals.css`, no fim (só `var(--...)`, sem animação nem transição):
```css
.tabela-rolagem { overflow: auto; max-width: 100%; max-height: 70vh; }
.tabela-rolagem table { border-collapse: separate; border-spacing: 0; }
.tabela-rolagem :is(th, td) { border-width: 0 1px 1px 0; }
.tabela-rolagem th { position: sticky; top: 0; z-index: 2; background: var(--color-subtle); }
.tabela-rolagem :is(th, td):first-child { position: sticky; left: 0; z-index: 1; background: var(--color-subtle); }
.tabela-rolagem th:first-child { z-index: 3; }
.tabela-rolagem :is(th, td):is([data-coluna="duracao"], [data-coluna="entrada"], [data-coluna="saida"], [data-coluna="total"], [data-coluna="cacheEscrita"], [data-coluna="cacheLeitura"], [data-coluna="custo"], [data-coluna="contexto"]) { text-align: right; font-variant-numeric: tabular-nums; }
.tabela-rolagem tbody tr:focus-visible { outline: 2px solid var(--color-strong); outline-offset: -2px; }
.selo-warn { color: var(--color-warn); }
```

## Pedido do dono

"Tabela: cabeçalho e primeira coluna fixos; a rolagem fica só dentro da tabela, nunca na página. Números alinhados à direita e tabulares. Foco visível na linha; Enter abre o detalhe. O selo '>200k' usa a cor warn e leva texto. A 1440 e a 390, ao rolar a tabela, o cabeçalho e a primeira coluna continuam visíveis e o scrollWidth da página fica no máximo na largura da janela."

## Behavior

- **B-1** [pedido: "cabeçalho e primeira coluna fixos"] — GIVEN a Tabela com 43 agentes a 1440 e a 390 THEN ao rolar a caixa o cabeçalho e a primeira coluna ficam a no máximo 2 px do topo e da esquerda dela (TF-1).
- **B-2** [pedido: "a rolagem fica só dentro da tabela, nunca na página"] — THEN `scrollY` e `scrollX` da janela ficam 0 e `scrollWidth` ≤ largura da janela (TF-1).
- **B-3** [pedido: "Números alinhados à direita e tabulares"] — THEN as colunas numéricas têm `text-align` right e `tabular-nums` (TF-2).
- **B-4** [pedido: "O selo '>200k' usa a cor warn e leva texto"] — THEN o selo mostra o texto ">200k" na cor `--color-warn` (TF-2, cartao-agente).
- **B-5** [pedido: "Foco visível na linha; Enter abre o detalhe"] — THEN a linha focada tem anel de 2 px e Enter abre o detalhe (TF-3, layout.spec E-UI).

## Testes por comportamento

Base (mensagem medida nos 4 testes): "Locator: getByTestId('tabela-rolagem') Expected: visible Error: element(s) not found" (tabela-fixa.spec.ts, TF-1 a 1440 e a 390, TF-2, TF-3). Verdes na base e no protótipo: tabela-b, tabela-nome, layout, cartao-agente, totais.

## Bordas

- entrada: tabela com 43 linhas rola na vertical e na horizontal dentro da caixa (tests/e2e/tabela-fixa.spec.ts)
- legado: ordenar, aria-sort, Tab nas linhas e o texto das células continuam (tests/e2e/tabela-b.spec.ts)
- colisao: o selo no cartão do agente continua com ">200k" uma vez só (tests/e2e/cartao-agente.spec.ts)
- tempo: n/a — sem E/S nova
- falha: n/a — sem E/S nova
- real: tests/e2e/tabela-fixa.spec.ts

## Rótulos

- tabela-rolagem

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/tabela-fixa.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tabela-fixa.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/tabela-nome.spec.ts tests/e2e/layout.spec.ts --max-failures=3 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao-agente.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 30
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

- Screenshots da prévia (Tabela da execução 77 rolada, 1440 e 390).

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.

## Do-Not-Touch

- tests/
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
