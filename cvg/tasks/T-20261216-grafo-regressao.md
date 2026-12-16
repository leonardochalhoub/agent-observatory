---
id: T-20261216-grafo-regressao
title: "Grafo: atualização ao vivo não move nós e o papel volta ao texto original"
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
  - src/app/globals.css
  - src/lib/graph-layout.ts
creates_paths: []
tests:
  na: "usa testes que já existem e falham na base (ao-vivo, papel-estrutural-r)"
source_note: "(none)"
created: 2026-12-16T03:00:00Z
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
acceptance_record_digest: sha256:0cd7263b2d2aa4012f79e2b376eeceecbc68a47c8456dcd074abd957bcf5dd2f
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-16T06:44:50Z
signed_off_sig: hmac-sha256-v3:705d1b9b:af639b01db41c00210822de348634be0d52b66a85805912ca4ea2cf50fddfd51
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T07:03:32Z
accepted_tier: 1
accepted_attempt_id: 1d8e18c4-1c66-4d14-b692-ec842ca74a99
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:af639b01db41c00210822de348634be0d52b66a85805912ca4ea2cf50fddfd51
---

# "Grafo: atualização ao vivo não move nós e o papel volta ao texto original"

> **Why:** A altura medida move os nós a cada atualização ao vivo e o rótulo em maiúsculas trocou o texto do papel.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Uma linha nova ao vivo não move nenhum nó, e o `<strong>` do papel volta a ter o texto `supervisor` (maiúsculas só por CSS). Pronto quando eval_1 passa.

## Context

- `tests/e2e/ao-vivo.spec.ts` (linha 31) compara as posições dos nós antes e depois de uma linha nova: hoje o nó cresce (ex.: número maior) e o layout refaz as posições. Mantenha as posições enquanto o conjunto de nós e arestas for o mesmo e nenhum par passar a se sobrepor; refaça só quando a altura nova causar sobreposição ou mudar o conjunto. Se o crescimento for de uma linha, reserve folga na fileira.
- `tests/e2e/papel-estrutural-r.spec.ts`: `toHaveText("supervisor")` lê o textContent. Deixe o texto como veio do papel e use `text-transform: uppercase` só no `<strong>` do nó supervisor.
- `tests/e2e/grafo-layout.spec.ts` continua verde (L-4 lê o innerText `SUPERVISOR`).
- Não edite testes.

## Pedido do dono

"supervisor com borda strong e o rótulo SUPERVISOR;"
"outro vermelho novo vira uma folha de correção dentro da F4."

## Behavior

- **B-1** [pedido: "outro vermelho novo vira uma folha de correção dentro da F4."] — GIVEN o grafo aberto WHEN chega uma linha nova THEN nenhum nó muda de posição (E-LIVE).
- **B-2** [pedido: "supervisor com borda strong e o rótulo SUPERVISOR;"] — GIVEN o supervisor THEN o texto do papel é o original e aparece em maiúsculas (papel-estrutural-r e L-4).

## Testes por comportamento

B-1: ao-vivo E-LIVE; B-2: papel-estrutural-r e grafo-layout L-4.

## Bordas

- entrada: n/a — sem entrada nova
- legado: papel dos demais nós inalterado (tests/e2e/papel-estrutural-r.spec.ts)
- colisao: nenhum par se sobrepõe (tests/e2e/grafo-layout.spec.ts)
- tempo: atualização ao vivo (tests/e2e/ao-vivo.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/ao-vivo.spec.ts

## Rótulos

- supervisor

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo.spec.ts tests/e2e/papel-estrutural-r.spec.ts tests/e2e/grafo-layout.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: E-LIVE, papel e layout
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

- Não troque de biblioteca.
- Não crie cor fixa nem animação.

## Do-Not-Touch

- Os testes já escritos.
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
