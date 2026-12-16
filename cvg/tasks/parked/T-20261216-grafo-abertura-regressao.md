---
id: T-20261216-grafo-abertura-regressao
title: "Grafo: a abertura usa as alturas medidas e mostra os workers"
status: parked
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
  na: "usa teste que já existe e falha na base (grafo-abertura)"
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
signed_off_at: 2026-12-16T07:29:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:88ef0b7ec7775053dc247e0436062f898ad9b678239d3e4ab6e353dbab948fda
---

# "Grafo: atualização ao vivo não move nós e o papel volta ao texto original"

> **Why:** A altura medida move os nós a cada atualização ao vivo e o rótulo em maiúsculas trocou o texto do papel.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na abertura o grafo é posicionado com as alturas medidas (não com a altura padrão), e a 1600x900 pelo menos 4 workers da primeira fileira ficam inteiros na caixa. Pronto quando eval_1 passa.

## Context

- `tests/e2e/grafo-abertura.spec.ts` falha a 1600x900 (linha 52: 0 workers inteiros). Desde a última folha, `Graph.tsx` mantém as primeiras posições enquanto não há sobreposição; assim as fileiras ficam espaçadas pela altura padrão. A regra certa: a primeira medição sempre reposiciona (e o enquadramento usa essas posições); só depois disso as atualizações ao vivo mantêm as posições.
- `tests/e2e/ao-vivo.spec.ts` e `grafo-layout.spec.ts` continuam verdes. Não edite testes.

## Pedido do dono

"supervisor com borda strong e o rótulo SUPERVISOR;"
"outro vermelho novo vira uma folha de correção dentro da F4."

## Behavior

- **B-1** [pedido: "outro vermelho novo vira uma folha de correção dentro da F4."] — GIVEN o grafo grande a 1600x900 WHEN abre THEN mostra o supervisor, juízes e 4 ou mais workers (abertura).

## Testes por comportamento

B-1: grafo-abertura 1600x900.

## Bordas

- entrada: n/a — sem entrada nova
- legado: ao vivo não move nós (tests/e2e/ao-vivo.spec.ts)
- colisao: nenhum par se sobrepõe (tests/e2e/grafo-layout.spec.ts)
- tempo: primeira medição x atualizações (tests/e2e/ao-vivo.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-abertura.spec.ts

## Rótulos

- supervisor

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-layout.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: E-LIVE, papel e layout
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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
