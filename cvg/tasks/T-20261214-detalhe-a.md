---
id: T-20261214-detalhe-a
title: "Primeira aba do detalhe da execução e três repetições a menos"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []

touches_paths:
  - src/app/page.tsx
  - src/components/Spans.tsx
  - src/components/Runs.tsx
creates_paths: []
source_note: "(none)"
created: 2026-12-14T09:00:00Z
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
signed_off_at: 2026-12-14T09:00:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3d55b67a18b1a002021051f8a20fbb10186a59cba83df42c69c6c75831e3ef94
accepted: true
accepted_by: converge-loop
accepted_at: 2026-12-14T09:06:43Z
accepted_tier: 1
accepted_attempt_id: 656519fa-9b6e-4dc4-a61e-4728f3fae03c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3d55b67a18b1a002021051f8a20fbb10186a59cba83df42c69c6c75831e3ef94
acceptance_record_digest: sha256:6832db733ae13dd598e64c0a01aa6929292558964ac155c17a55e4e540d40043
---

# "Primeira aba do detalhe da execução e três repetições a menos"

> **Why:** os testes de tela param em `tab-arquitetura`, que não existe; e três textos repetem dado.

---

## Goal

Primeira fatia do detalhe com abas. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

`src/app/page.tsx`, `src/components/Spans.tsx`, `src/components/Runs.tsx`. Testes já escritos (`detalhe-abas`, `span-kinds`). Só a aba Arquitetura nesta folha; linha do tempo, tabela e painel do nó são folhas seguintes (não criar abas vazias). Uma aba só não tem navegação por setas. O cartão do nó mostra o custo próprio do agente e, no juiz, veredito e temperatura; a API de passos não muda.

---

## Pedido do dono

"a primeira fatia do detalhe da execução com abas", "o passo julgamento repete veredito e temperatura do cartão do juiz", "execução de uma chamada repete no passo o custo do cartão" e "a lista escreve \"1 execuções\""

---

## Behavior

- **B-1** [pedido: "a primeira fatia do detalhe da execução com abas"] — a página `/?run=` tem um `tablist` com uma aba `tab-arquitetura` ("Arquitetura"), `aria-selected="true"`, cujo `aria-controls` aponta um `tabpanel` rotulado por ela que contém o grafo e os passos.
- **B-2** [pedido: "o passo julgamento repete veredito e temperatura do cartão do juiz"] — o passo de julgamento mostra só "julgamento: <tipo>".
- **B-3** [pedido: "execução de uma chamada repete no passo o custo do cartão"] — quando o agente tem uma só chamada de modelo, o passo dela mostra duração e tokens, sem custo (o cartão já mostra); com duas ou mais, o custo continua em cada passo.
- **B-4** [pedido: "a lista escreve"] — a contagem da lista usa "1 execução" no singular e "execuções" nos demais números.

---

## Bordas

- entrada: n/a — nenhuma entrada nova
- legado: n/a — sem coluna nova
- colisao: eval_1 (agente de uma chamada ao lado de agente com duas)
- tempo: n/a — recalculado a cada leitura
- falha: n/a — a leitura já existe
- real: prévia em :4400 (tests/e2e/detalhe-abas.spec.ts)

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx playwright test detalhe-abas.spec.ts span-kinds.spec.ts spans.spec.ts grafo-um-no.spec.ts juiz-tela.spec.ts exec-lista.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de detalhe-a
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120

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
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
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
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha.

---

## Anti-Patterns

- **Não apague nem afrouxe teste.**
- **Não mude os testes já escritos; corrija o código.**
- **Só dado sintético em fixtures.**
- **Não faça commit, push nem remoto.**

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
