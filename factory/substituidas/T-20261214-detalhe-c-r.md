---
id: T-20261214-detalhe-c-r
title: "Painel detail: abas Decisões (com a fonte) e Tokens (por chamada, com procedência)"
status: parked
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-detalhe-b-c2]
supersedes: T-20261214-detalhe-c

touches_paths:
  - tests/e2e/app.ts
  - src/components/Detail.tsx
  - src/server/detail.ts
  - src/app/api/runs/[id]/agentes/[agente]/route.ts
creates_paths:
  - tests/unit/detalhe-c.spec.ts
  - tests/e2e/detalhe-c.spec.ts
tests:
  paths:
    - tests/unit/detalhe-c.spec.ts
    - tests/e2e/detalhe-c.spec.ts
source_note: "(none)"
created: 2026-12-14T19:45:00Z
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
signed_off: false
evidence_refs: []
---

# "Painel detail: abas Decisões (com a fonte) e Tokens (por chamada, com procedência)"

> **Why:** o painel detail já tem Contexto e Entrada e saída; faltam as abas que mostram as escolhas registradas do agente e os tokens e o custo próprio dele, cada número com a sua fonte.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: detalhe | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No painel `detail` (de `Detail.tsx`), acrescentar as abas `detail-tab-decisoes` ("Decisões") e `detail-tab-tokens` ("Tokens"), depois de Contexto e Entrada e saída. A aba Decisões lista as decisões do próprio agente, cada uma com a fonte. A aba Tokens mostra entrada, saída, escrita e leitura de cache, total, custo próprio e o modelo de cada chamada, cada número com procedência. Pronto quando `eval_1`, `eval_2`, `eval_3` e `eval_4` passam.

---

## Context

- Dados: tabela `decision` (quem, o quê, porquê, `evidence_ref` = fonte, instante) e tabela `usage` (uma linha por chamada: modelo e tokens). O agente próprio é `own` do nó em `runTree` (`src/server/metrics.ts`), já com `tokens` e `nanoUsd`; o `missing` conta chamadas sem dado.
- Procedência: o componente `Num` de `src/components/Provenance.tsx` (botão com `data-metric`, `aria-description="ver a fonte"`); o `field` de procedência é o nome do `data-field` (`input`, `output`, `cache_write`, `cache_read`, `total`, `usd`), como na tabela e no cartão.
- Redação e corte: `redact` e o `truncated` gravado na ingestão (32768 bytes), como no `agentDetail` da folha detalhe-b. Não criar outra regra.
- Não mexer em `AgentCard.tsx`, `Provenance.tsx`, `Finops.tsx`, `Spans.tsx`, `spans.ts`, `metrics.ts`, `redact.ts`: o que a tela precisa vem de funções novas em `src/server/detail.ts`.
- Testes de contrato que já existem e devem passar nesta folha: `tests/e2e/detalhe.spec.ts` (E-HISTUI, tokens do `solo-main`) e `tests/e2e/idioma.spec.ts` (rótulos).

---

## Pedido do dono

"Abas `detail-tab-decisoes` e `detail-tab-tokens`."
"Decisões: as escolhas registradas, com a fonte de cada uma."
"Tokens: entrada, saída, escrita e leitura de cache, custo próprio e o modelo de cada chamada, com procedência."
"Cada número usa o mesmo componente de procedência do cartão, com 'ver a fonte'."
"Use a mesma redação de segredos e o mesmo limite de 32 KiB por mensagem que o Detalhe dos Passos já usa."
"Não repita no painel um dado que já está na mesma tela."

---

## Behavior

- **B-1** [pedido: "Abas `detail-tab-decisoes` e `detail-tab-tokens`."] — o `tablist` do painel tem quatro abas, nesta ordem: Contexto, Entrada e saída, Decisões (`detail-tab-decisoes`), Tokens (`detail-tab-tokens`). Caso e2e `C-1`.
- **B-2** [pedido: "Decisões: as escolhas registradas, com a fonte de cada uma."] — `decisoesDoAgente(db, root, runId)` devolve as decisões do próprio run, em ordem de instante, cada uma com `{ quem, oque, porque, fonte, cortada }`; `fonte` é `evidence_ref` redigido. Sem decisão, a aba mostra "Nenhuma decisão registrada pela fonte". Casos unit e e2e `C-4`.
- **B-3** [pedido: "Tokens: entrada, saída, escrita e leitura de cache, custo próprio e o modelo de cada chamada, com procedência."] — `tokensDoAgente(db, root, runId)` devolve `tokens` (`input`, `output`, `cacheWrite`, `cacheRead`, `total`, `usd`, `missing`) do próprio agente e `chamadas: [{ modelo }]`, uma por chamada, na ordem. A aba Tokens mostra linhas com `data-field` `input`, `output`, `cache_write`, `cache_read`, `total` e `usd`, e o modelo de cada chamada. Casos unit e e2e `C-2`.
- **B-4** [pedido: "Cada número usa o mesmo componente de procedência do cartão, com 'ver a fonte'."] — cada número da aba Tokens é o componente `Num` (`data-metric`, "ver a fonte"); o valor ausente mostra "sem dado" no próprio campo, nunca zero. Casos e2e `C-2` e `C-3`.
- **B-5** [pedido: "Use a mesma redação de segredos e o mesmo limite de 32 KiB por mensagem que o Detalhe dos Passos já usa."] — o texto da decisão (`oque`, `porque`, `fonte`) sai com `redact`; o texto acima de 32768 bytes sai cortado, com `cortada: true`. Casos unit (`segredo no texto` e `mensagem acima de 32 KiB`).
- **B-6** [pedido: "Não repita no painel um dado que já está na mesma tela."] — a aba Tokens não mostra o total com os filhos, nem veredito, temperatura ou modelo do cartão de juiz. O custo próprio aparece nos dois lugares por pedido explícito e é o único repetido. Verificado no `C-2` (sem "com os filhos") e no `eval_4`.

---

## Tabela de casos (um teste por célula, escrito antes do bind)

Os testes estão em `tests/unit/detalhe-c.spec.ts` (servidor) e `tests/e2e/detalhe-c.spec.ts` (DOM).

| Caso | Entrada | Esperado | Onde |
|---|---|---|---|
| agente sem dado | run sem decisão nem uso | `decisoes: []`; `tokens` com `null` em tudo e `missing: 0`; `chamadas: []` | unit |
| juiz | run de papel juiz ligado por `evaluation`, com decisão e uso em cada run | decisões e tokens são os do juiz, não os do principal | unit |
| mensagem acima de 32 KiB | decisão com 37768 bytes | `oque` com 32768 bytes e `cortada: true` | unit |
| segredo no texto | decisão com chave `sk-ant-…` em `oque` e `porque` | saem como `[REDIGIDO:anthropic]`; o segredo não aparece no JSON | unit |
| agente em andamento | run sem `ended_at`, com uso gravado e sem decisão | `decisoes: []`; tokens do uso já gravado | unit |
| execução de 1 agente | run único com uma decisão e uma chamada | uma decisão com a fonte; `chamadas` com um modelo; tokens exatos (100, 1000, 7000, 65000, 73100) | unit |
| fora da árvore | run de outra árvore ou id inexistente | `undefined` nas duas funções | unit |
| abas | painel aberto | quatro abas na ordem; labels Decisões e Tokens | e2e |
| tokens do solo | `solo-main` | linhas input 100, output 1000, cache_write 7000, cache_read 65000, total 73100; modelo na aba; sem "com os filhos" | e2e |
| tokens ausentes | `agent-tree-w2` | cada linha de tokens é "sem dado" | e2e |
| decisões na tela | decisão injetada pela rota | quem, o quê, o porquê e a fonte aparecem | e2e |

---

## Bordas

- entrada: n/a — as funções só leem o banco; nenhuma entrada nova
- legado: n/a — `evidence_ref` é obrigatório no banco; uso antigo sem tokens cai em "sem dado"
- colisao: `tests/unit/detalhe-c.spec.ts` caso "juiz" (dois runs com decisão e uso)
- tempo: `tests/unit/detalhe-c.spec.ts` caso "agente em andamento"
- falha: `tests/unit/detalhe-c.spec.ts` caso "fora da árvore"
- real: `tests/e2e/detalhe-c.spec.ts` (C-1 a C-4)

---

## Ciclo anterior

- causa: corrida do apoio e2e `openCard` (também na base: 8/30 sob carga): Esc antes de tirar o mouse do nó deixava o cartão reaberto
- correcao: ponto de partida atualizado com o painel-v1 (PR 59) ; `openCard` tira o ponteiro antes do Esc (30/30 sob carga); sem código de produto novo
- skill: fabrica-licoes (comparar conjuntos de vermelhos com a mesma base atual)

---

## Success Criteria

```bash
# eval_1: unitário das funções novas e regressão do detalhe-b
eval_1() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run typecheck && test -f tests/unit/detalhe-c.spec.ts && npx vitest run tests/unit/detalhe-c.spec.ts && npx vitest run tests/unit/detalhe-b.spec.ts)
}

# eval_2: a aplicação compila com as abas novas
eval_2() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run build)
}

# eval_3: DOM das abas Decisões e Tokens (C-1 a C-4) e regressão do detalhe-b
eval_3() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && test -f tests/e2e/detalhe-c.spec.ts && npm run build && npx playwright test tests/e2e/detalhe-c.spec.ts && npx playwright test tests/e2e/detalhe-b.spec.ts)
}

# eval_4: nada de cartão, Graph, Tabela ou servidor de passos mudou (B-6); nenhuma chamada de rede nova
eval_4() {
  local top base changed
  top="$(git rev-parse --show-toplevel)" || return 1
  base="$(cd "$top" && git merge-base HEAD origin/painel-v1)" || return 1
  changed="$(cd "$top" && git diff --name-only "$base" -- src/components/AgentCard.tsx src/components/Finops.tsx src/components/Provenance.tsx src/components/Spans.tsx src/components/Graph.tsx src/components/Tabela.tsx src/server/spans.ts src/server/metrics.ts src/server/redact.ts)"
  [ -z "$changed" ] || { echo "fora da folha: $changed"; return 1; }
  ! (cd "$top" && git diff "$base" -- src/components/Detail.tsx src/server/detail.ts src/lib/detalhe.ts "src/app/api/runs" | grep -E '^\+.*(fetch\(|https?://)') || { echo "rede fora do computador"; return 1; }
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: unitário das funções de decisões e tokens (seis casos da tabela, fora da árvore) e regressão do detalhe-b
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-5]
    terminal: false
    expected_duration_sec: 180
  - id: eval_2
    description: build da aplicação com as abas novas
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 300
  - id: eval_3
    description: DOM das abas Decisões e Tokens, procedência com ver a fonte, sem dado, decisão injetada; regressão do detalhe-b
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6]
    terminal: false
    expected_duration_sec: 420
  - id: eval_4
    description: cartão, grafo, tabela e servidor de passos como estavam; nenhuma chamada de rede nova
    runnable: bash
    check_type: deterministic
    verifies: [B-6]
    terminal: true
    expected_duration_sec: 10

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
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1 && eval_2 && eval_3 && eval_4
```

---

## Rollback Plan

1. `git revert --no-commit HEAD` se houve commit da folha
2. remover as mudanças em `src/components/Detail.tsx`, `src/server/detail.ts`, `src/lib/detalhe.ts` e a rota que não foram commitadas
3. marcar a folha como `parked` com `blocked_reason`

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't mudar os testes para passar** — `tests/unit/detalhe-c.spec.ts`, `tests/e2e/detalhe-c.spec.ts`, e os de detalhe-b são contrato.
- **Don't mudar `agentDetail`** — ele tem o contrato da folha detalhe-b; as funções novas são `decisoesDoAgente` e `tokensDoAgente`.
- **Don't criar outra regra de redação ou de limite** — reuse `redact` e o corte de 32768 bytes.
- **Don't mexer no cartão do nó, no grafo ou na tabela** — só o painel e o servidor.

---

## Do-Not-Touch

- src/components/AgentCard.tsx
- src/components/Finops.tsx
- src/components/Provenance.tsx
- src/components/Spans.tsx
- src/components/Graph.tsx
- src/components/Tabela.tsx
- src/components/RunTabs.tsx
- src/server/spans.ts
- src/server/metrics.ts
- src/server/redact.ts
- tests/unit/detalhe-b.spec.ts
- tests/e2e/detalhe-b.spec.ts
- cvg/ (exceto este spec)
- .cvg/
- factory/

---

## Open Questions

(none — this task is fully specified)
