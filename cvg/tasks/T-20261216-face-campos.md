---
id: T-20261216-face-campos
title: "Grafo: face do nó enxuta"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Graph.tsx
  - src/components/AgentCard.tsx
creates_paths: []
tests:
  na: "testes do supervisor, entram depois do bind (grafo-face e migrados)"
source_note: "(none)"
created: 2026-12-16T18:30:00Z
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
signed_off_at: 2026-12-16T18:46:09Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T19:35:32Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:32aa85b88e1935bf988f3404709b2b5d1df1e9d3f690ac774106418484585e6f
accepted_tier: 1
accepted_attempt_id: 4a32fd43-15ed-43b8-a2d4-c06d86136b07
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:32aa85b88e1935bf988f3404709b2b5d1df1e9d3f690ac774106418484585e6f
acceptance_record_digest: sha256:7e7ccb45d44a1ad1fb9b8eec1c50e7974aa73f399ff66cd22387cc72b4159bbc
---


# "Grafo: face do nó enxuta"

> **Why:** A face do nó tem texto demais e fica ilegível.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A face do nó mostra só o essencial; o que sai dela fica no cartão do mouse. Pronto quando eval_1 passa.

## Context

Só dois arquivos: `src/components/Graph.tsx` (função `card` dentro de `build`, e o uso de `<AgentCard>` no fim de `Graph`) e `src/components/AgentCard.tsx`. Não edite testes nem outros arquivos. Sem npm: não tente rodar testes.

1. Face (`card` em Graph.tsx): mantenha o papel em negrito (juiz: "Juiz · tipo"), o título (`firstLine(fullName(n))`) e o custo como está (`node-own-usd`, `node-subtree-usd`, "sem workers"). Entre o título e o custo ficam só duas linhas: `{n.model ?? NONE} · {esforcoTexto(n.effort)}` (importe `esforcoTexto` de `@/lib/esforco`) e `<span aria-hidden="true">{ICONE[n.status]}</span> estado: {STATE[n.status]}{n.statusInferred && " (inferido)"}` com `const ICONE = { done: "✓", failed: "✕", running: "▶", idle: "○", unknown: "?" }`. Sai da face: especialista, temperatura, contexto máximo, veredito, passes, início, duração, tipo, ligação. Apague o que ficar sem uso (`tempLine`, imports de `temperature`, `Source`, `EspecialistaLinha`, `dateTime`, `duration`).
2. Cartão (`AgentCard.tsx`): DENTRO da `<section data-testid="card-own">`, depois de `<Fields .../>`, um `<p>contexto máximo: ...</p>` igual ao que a face tinha (`<Num text=... src={{ field: "contexto", runs: String(node.id) }} field="contexto" />`, sem valor "não registrado" sem botão, selo `<strong> &gt;200k</strong>` acima de 200000). Depois do `div.columns`, só se `node.role === "judge"`: veredito, passes, tipo, início, duração (mesmas expressões da face) e "ligação: inferida" (prop nova `inferida: boolean`; em Graph.tsx: `tree.edges.some((e) => e.inferred && e.to === carded.id)`).

"sem dado" e "não registrado" continuam como estão. O arquivo `factory/patches/grafo-face-c2.patch` não existe neste branch; não o procure.

## Pedido do dono

"A face do nó mostra só título, papel, modelo · esforço, estado, com ícone e texto, custo; os outros campos passam para o cartão que já existe no mouse. Nada se perde."

## Behavior

- **B-1** [pedido: "A face do nó mostra só"] — GIVEN um nó THEN a face traz só papel, título, modelo · esforço, estado com ícone e custo (F-1).
- **B-2** [pedido: "Nada se perde"] — GIVEN o que saiu da face THEN está no cartão do agente (F-2, contexto-fonte, juiz-tela, procedencia).

## Testes por comportamento

Base: F-1 falha em `not.toContainText(/temperatura|contexto|especialista|.../)`; F-2 falha em "contexto máximo" ausente do cartão.

## Bordas

- entrada: agente sem contexto não tem botão (tests/e2e/contexto-fonte.spec.ts)
- legado: juiz sem tipo mostra "tipo: não registrado" (tests/e2e/juiz-tela.spec.ts)
- colisao: n/a — sem mudança de layout
- tempo: n/a — sem estado novo
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-face.spec.ts

## Rótulos

- contexto máximo
- veredito:
- especialista:

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/grafo-face.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/{grafo-face,cartao,cartao-a,cartao-b,cartao-c,cartao-agente,cartao-papel,cartao-temperatura,contexto-fonte,juiz-tela,papel-estrutural-r,grafo-abertura,procedencia}.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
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

- Screenshots da prévia.

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.

## Do-Not-Touch

- tests/
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
