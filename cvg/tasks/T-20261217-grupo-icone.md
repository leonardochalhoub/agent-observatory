---
id: T-20261217-grupo-icone
title: "Ícone do veredito na lista do grupo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Detail.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, entram junto do bind"
source_note: "(none)"
created: 2026-12-17T07:00:00Z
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
signed_off_at: 2026-12-17T08:17:41Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T08:33:47Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:9e8aa798c1838b981232fac8988e64230e146afa81d48c1c47c3ebb2109783ee
accepted_tier: 1
accepted_attempt_id: 327ee30d-1291-4aa4-b35e-b12daf71e527
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9e8aa798c1838b981232fac8988e64230e146afa81d48c1c47c3ebb2109783ee
acceptance_record_digest: sha256:441df0eb110856b8c7cd4b541678ab0e2200d96b8141c4c660f6caf862062212
---

# "Ícone do veredito na lista do grupo"

> **Why:** Na lista do grupo (F5c grupo-lista) a linha de um juiz REFUTED mostra o ícone ✓ (o do estado "concluído") ao lado do texto REFUTED, e a lista aparece com marcadores. O dono pediu "veredito (ícone e texto)": o ícone tem de ser o do veredito.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na lista do grupo, a linha de juiz mostra o ícone do veredito (REFUTED ✕, UPHELD ✓, qualquer outro ou sem veredito ?), a linha de worker segue com o ícone do estado, e a lista não tem marcadores. Pronto quando eval_1 passa.

## Context

Leia a função `Grupo` em `src/components/Detail.tsx` (a `linha` usa `ICONE[n.status]` para todos) e a função `veredito`. Não edite testes; não rode npm nem npx.

1. **Detail.tsx**: na `linha`, o `<span aria-hidden="true">` ganha `data-testid="grupo-icone"`; para juiz (`n.role === "judge"`) o texto é `✕` se o veredito é `REFUTED`, `✓` se é `UPHELD` e `?` nos demais; para os outros, `ICONE[n.status]` como hoje.
2. **globals.css**: `.zona-detalhe [data-testid="grupo-lista"], .zona-detalhe details ul { list-style: none; margin: 0; padding: 0; }` e um espaço de 4 px entre as linhas (`li + li { margin-top: 4px }` dentro dela).

## Pedido do dono

"Cada linha mostra veredito (ícone e texto), modelo, hora e custo. REFUTED vem primeiro."

## Behavior

- **B-1** [pedido: "Cada linha mostra veredito (ícone e texto)"] — THEN a linha de juiz REFUTED tem o ícone ✕ e a de UPHELD ✓, e a lista não tem marcadores (G-7).

## Testes por comportamento

Base (mensagem medida): G-7 "expect(received).toEqual(expected) — Expected: [[\"✕\",\"REFUTED\"], …] Received: [[undefined,\"REFUTED\"], …]" (a linha não tem `grupo-icone`). Verdes no protótipo: grupo-lista (8) e grafo-face; no código mergeado, as 8 de antes passam (395 e2e verdes em c16170f).

## Bordas

- entrada: veredito ausente ou diferente de REFUTED e UPHELD mostra "?" (tests/e2e/grupo-lista.spec.ts)
- legado: a linha de worker mantém o ícone do estado (tests/e2e/grafo-face.spec.ts)
- colisao: n/a — só apresentação
- tempo: n/a — sem E/S nova
- falha: n/a — sem E/S nova
- real: tests/e2e/grupo-lista.spec.ts

## Rótulos

- grupo-icone
- grupo-lista

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/grupo-lista.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grupo-lista.spec.ts tests/e2e/grafo-face.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 180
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

- Screenshot da execução 77 a 1440 com a lista do grupo de juízes.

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

