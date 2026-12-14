---
id: T-20261214-cartao-c-r-c2
title: "Valor com os filhos como métrica do nó e do cartão"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []

touches_paths:
  - src/components/Graph.tsx
  - src/components/AgentCard.tsx
  - src/server/metrics.ts
  - tests/e2e/cartao-c.spec.ts
creates_paths: []
source_note: "refação de cartao-c (estacionada por processo; ver factory/HANDOFF-cartao-c.md; referência: PR 30)"
created: 2026-12-14T12:30:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T13:22:08Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-14T13:55:47Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:2dbf5641e928cc89f0ada1982c4061e8a4fd03256744512b9e8f1579b2e3d273
accepted_tier: 1
accepted_attempt_id: c8bb6f6b-efbc-4d9d-b4c2-fcd054000a30
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2dbf5641e928cc89f0ada1982c4061e8a4fd03256744512b9e8f1579b2e3d273
acceptance_record_digest: sha256:2d6593146e7db2ac3a21c01742204c6b8a3950957a4138d75c01ded6efba0e88
---

# "Valor com os filhos como métrica do nó e do cartão"

> **Why:** "com os filhos" é texto solto no nó e falta no cartão: não abre a fonte.

---

## Goal

Fazer o valor "com os filhos" virar métrica com fonte no nó (`node-subtree-usd`) e coluna `card-subtree` no cartão. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Refação de `cartao-c` (PR 30, branch `cartao-c`), que parou por processo, não por código: a espera com `pgrep -f` casava consigo mesma, o preflight rodou depois do gate, o aceite caiu em `BLAST_RADIUS` e o teste do achado ficou fora de `touches_paths`. O código do PR 30 é referência (`git diff origin/painel-v1...origin/cartao-c`); o executor pode reaproveitá-lo, mas o escopo é este spec.

- `src/server/metrics.ts` (`runTree`): `subtree` de cada nó passa a vir com `subtreeRuns` (ids do recorte), para `Num` abrir a fonte (`/api/provenance?field=usd&runs=...`). Juiz fica fora de filhos e de subárvore.
- `src/components/Graph.tsx`: uma só regra, `withSubtree(n)` (= `hasChildren && role !== "judge"`), decide o texto "com os filhos" no nó, no fallback sem fonte e no resumo de totais. O achado do último juiz (judge com filho não-juiz em `layer` diferente de 0 ganhava "com os filhos") é coberto por essa regra única, e o teste 3 do `tests/e2e/cartao-c.spec.ts` o prova.
- `src/components/AgentCard.tsx`: `card-subtree` ao lado de `card-own`, mesmos campos, cada um com fonte no mesmo recorte; sem filhos (e juiz) não há coluna. Com filhos o cartão tem `style={{ width: "min(400px, calc(100vw - 16px))" }}` e as duas colunas em `<div className="columns">` (como em `git show origin/cartao-c:src/components/AgentCard.tsx`). Não trocar por flex inline: o eval mede corte de número.
- `tests/e2e/cartao-c.spec.ts` já existe (3 testes) e é a régua: não afrouxar asserção.

Fora: cartão no nó compacto do juiz (fatia própria: troca o `judge-detail`); esforço.

---

## Pedido do dono

"com os filhos" como métrica no nó e no cartão
sem coluna em agente sem filhos
valor "com os filhos" como métrica do cartão
quando o agente não tem filhos, não mostre coluna "com os filhos"

---

## Ciclo anterior

- causa: o executor do ciclo 1 (haiku, medium) reescreveu o cartão em `div` com flex inline e tirou a largura `min(400px, calc(100vw - 16px))` e a classe `columns`; sem elas os números cortam e `inteiro na tela` falha em cartao-a, cartao-b e cartao-c (teste 1). O código de referência (PR 30) passa 3/3.
- correcao: o Context e o B-2 dizem a largura e a classe exatas do cartão com filhos; a lista de escopo continua a mesma.
- skill: fabrica-licoes, "Layout do cartão que o eval mede"

---

## Behavior

- **B-1** [pedido: "como métrica no nó e no cartão"] — em agente com filhos, que não é juiz, o valor com os filhos do nó fica em `node-subtree-usd`, num `data-metric` com `data-field="usd"` cuja fonte são as linhas do agente e de todos os descendentes somados (juízes fora, como já é o valor).
- **B-2** [pedido: "como métrica do cartão"] — o cartão do mesmo agente tem a coluna `card-subtree`, título "Com os filhos", com os mesmos campos de `card-own`, lado a lado em `<div className="columns">`, com `style={{ width: "min(400px, calc(100vw - 16px))" }}` quando há filhos (sem essa largura os números cortam: `inteiro na tela`), cada um com fonte no mesmo recorte; "fim" diz "em andamento" se algum agente do recorte está em andamento.
- **B-3** [pedido: "não mostre coluna"] — agente sem filhos não tem `card-subtree`, nem `node-subtree-usd`, nem o texto "com os filhos"; juiz também não tem, mesmo com filho não-juiz e em qualquer `layer`, no nó, no fallback sem fonte e no resumo.

---

## Bordas

- entrada: eval_1 (hover, teclado, toque; clique no valor)
- legado: n/a — sem coluna nova
- colisao: eval_1 (troca de cartão entre pai e folha)
- tempo: n/a — lido da árvore a cada atualização
- falha: eval_1 (valor parcial com os filhos, tree-main)
- real: prévia em :4400 (tests/e2e/cartao-c.spec.ts)

---

## Papéis

- supervisor: Ceres | agentspec:architect:genai-architect
- worker: Hermes | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Success Criteria

Checkout limpo não tem build: o eval roda `npm run build` antes de qualquer teste.

```bash
# eval_1: B-1 B-2 B-3
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npm test && npx playwright test cartao-c.spec.ts cartao-b.spec.ts cartao-a.spec.ts juiz-tela.spec.ts cartao-agente.spec.ts grafo-um-no.spec.ts grafo-zoom.spec.ts --max-failures=2 && npx playwright test cartao.spec.ts -g E-CARD-2 --max-failures=1 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de cartao-c-r (build, tipos, unitários e e2e dos cartões)
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 600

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
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: haiku
    effort: medium
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha, pelo `folha.py fim`.

---

## Anti-Patterns

- **Não apague nem afrouxe teste.** O `tests/e2e/cartao-c.spec.ts` é a régua.
- **Não mude os testes já escritos; corrija o código.**
- **Só dado sintético em fixtures.**
- **Não faça commit, push nem remoto** (o commit é do supervisor, por caminho explícito).

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
