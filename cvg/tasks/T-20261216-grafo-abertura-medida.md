---
id: T-20261216-grafo-abertura-medida
title: "Grafo: a primeira medição reposiciona e enquadra; depois o ao vivo não move nós"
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
  - src/lib/graph-layout.ts
creates_paths: []
tests:
  na: "usa testes que já existem (grafo-abertura falha na base; ao-vivo protege o ao vivo)"
source_note: "(none)"
created: 2026-12-16T08:18:36Z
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
signed_off_at: 2026-12-16T08:22:39Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T08:47:26Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:37d8d2f0b1a9b947c5bde906e6614031b563a994c20d15c28bd7f4ce8594e96a
accepted_tier: 1
accepted_attempt_id: 392cf142-1678-4c3b-8df5-4fad2539a86c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:37d8d2f0b1a9b947c5bde906e6614031b563a994c20d15c28bd7f4ce8594e96a
acceptance_record_digest: sha256:84e086eb179fec573659456962f62bb64ce212f87b0f2559bb9ac9cd0faa97b1
---

# "Grafo: a primeira medição reposiciona e enquadra; depois o ao vivo não move nós"

> **Why:** A 1600x900 a abertura deixa os workers fora da caixa porque as fileiras usam a altura reservada e não a medida.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na abertura o grafo é posicionado e enquadrado com as alturas medidas; a 1600x900 ao menos 4 workers da primeira fileira ficam inteiros na caixa. Depois da abertura, uma linha ao vivo não move nenhum nó na tela. Pronto quando eval_1 passa.

## Context

- A base deste spec já traz o código parcial de um ciclo anterior (`src/components/Graph.tsx` e `src/lib/graph-layout.ts`): `manter()`, `medido()`, `sobrepoe()` e `DEFAULT_H`. Com ele, `tests/e2e/grafo-abertura.spec.ts` passa.
- O que falta: `tests/e2e/ao-vivo.spec.ts` (E-LIVE, linha 31) falha. Depois da linha nova, as posições NA TELA mudam, e a distância horizontal entre os nós também muda: o zoom mudou, ou seja, o enquadramento foi refeito (ou o ReactFlow remontado) depois da abertura. Ache a causa e faça o enquadramento de abertura acontecer uma única vez, com as alturas medidas; atualização ao vivo nunca chama `setViewport`.
- Se um cartão que cresce ao vivo passar a sobrepor o de baixo, só então as posições são refeitas. Uma linha a mais num cartão não pode causar sobreposição (há 24 px de folga entre fileiras).
- `tests/unit/graph-layout.spec.ts` continua verde.
- Não edite testes.

## Pedido do dono

"a primeira medição reposiciona e enquadra tudo; depois disso, o ao vivo não move nós."

## Behavior

- **B-1** [pedido: "a primeira medição reposiciona e enquadra tudo"] — GIVEN o grafo grande a 1600x900 WHEN abre THEN o supervisor, os juízes e 4 ou mais workers aparecem na caixa (grafo-abertura).
- **B-2** [pedido: "depois disso, o ao vivo não move nós."] — GIVEN o grafo aberto WHEN chega uma linha nova THEN nenhum nó muda de posição na tela (ao-vivo E-LIVE).

## Testes por comportamento

B-1: tests/e2e/grafo-abertura.spec.ts (1600x900); B-2: tests/e2e/ao-vivo.spec.ts (E-LIVE).

## Bordas

- entrada: n/a — sem entrada nova
- legado: 1920x1080 segue verde (tests/e2e/grafo-abertura.spec.ts)
- colisao: nenhum par se sobrepõe (tests/e2e/grafo-layout.spec.ts)
- tempo: primeira medição x atualizações (tests/e2e/ao-vivo.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-abertura.spec.ts

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/graph-layout.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-layout.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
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

- Os testes já escritos.
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
