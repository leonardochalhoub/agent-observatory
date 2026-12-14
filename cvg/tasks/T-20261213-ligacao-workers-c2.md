---
id: T-20261213-ligacao-workers-c2
title: "Workers e juízes no grafo de quem chamou"
status: ready
signed_off: true
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/server/derive.ts
  - src/server/metrics.ts
  - src/components/Runs.tsx
  - src/components/Graph.tsx
  - tests/unit/dispatch.spec.ts
creates_paths:
  - tests/unit/dispatch.spec.ts
source_note: "Pedido direto do dono."
created: 2026-12-14T01:26:00Z
evidence_refs: []
tags: [v1]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T01:48:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:deef6300de5908e4f253a581ce170115f684df11152d07c9306eb5d53008d801
---

# "Workers e juízes no grafo de quem chamou"

> **Why:** cada worker da Orca e cada juiz codex aparece como execução solta.

---

## Goal

O grafo de quem chamou mostra os workers e os juízes; a lista não os mostra à parte.

---

## Context

Só prova real liga; nunca inventar ligação. Julgue só este diff.

---

## Pedido do dono

"O dono está há horas esperando ver workers no grafo." "O grafo de quem chamou mostra os workers e os juízes; a lista não os mostra à parte." "Juiz REFUTED por 3 casos-limite: (1) 'orca' entre aspas; (2) fallback com ||; (3) pasta cvg-judge não excluída de deriveDispatch." "A ligação inferida dos juízes está estacionada: fica fora."

## Behavior

- **B-1** — Worker: o `--dispatch-id` do preâmbulo (primeira mensagem) casado com a resposta de `orchestration worker-start`/`dispatch` de chamada anterior ao nascimento do worker cria aresta spawn. Sem os dois lados, ou só citação posterior, não liga. Ligação por despacho vale sobre a pasta-mãe do Orca. [pedido: "ver workers no grafo"]
- **B-2** — O executável `orca` (nome, caminho ou `$O`/`$ORCA_CLI_COMMAND`) conta com ou sem aspas; comando citado em texto ou heredoc não conta. [pedido: "'orca' entre aspas"]
- **B-3** — Comando com `||` não serve de prova: um dos lados pode não ter rodado. [pedido: "fallback com ||"]
- **B-4** — Sessão codex em pasta `cvg-judge-*` é juiz: não é worker, não é chamador por despacho nem participante; não se cria ligação inferida com ele. [pedido: "pasta cvg-judge não excluída de deriveDispatch"]
- **B-5** — A lista (e `?run=`) não mostra quem foi criado por outra execução nem juiz (mesmo sem ligação). Bot sem criador é mostrado. [pedido: "a lista não os mostra à parte"]

---

## Bordas

- entrada: preâmbulo sem id, id sem chamada, citação posterior (tests/unit/dispatch.spec.ts)
- legado: arestas são refeitas a partir do banco a cada ciclo (tests/unit/derive.spec.ts)
- colisao: dois ids na mesma saída ou dois chamadores não ligam (tests/unit/dispatch.spec.ts)
- tempo: chamada depois do nascimento não liga (tests/unit/dispatch.spec.ts)
- falha: fallback `||` e corpo cortado não ligam (tests/unit/dispatch.spec.ts)
- real: eval_1 e cópia do banco real: 78 ligações antes e depois

## Ciclo anterior

- causa: casos-limite do mecanismo (aspas, `||`, juiz) sem teste; folha longa chegou a 198k de contexto
- correcao: um teste negativo/positivo por caso, varredura por grep de quem cria aresta
- skill: fabrica-licoes, fatiar antes e testar cada forma do shell

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4 B-5
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/dispatch.spec.ts && npm run build && npx vitest run && npx playwright test tests/e2e/juiz-tela.spec.ts tests/e2e/grafo-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de ligacao-workers
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 90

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

Reverter o PR.

## Observability Hooks

Arestas com origin `dispatch`.

## Anti-Patterns

Ligar por semelhança sem prova.

## Do-Not-Touch

src/server/db.ts e os adaptadores.

## Open Questions

Nenhuma.
