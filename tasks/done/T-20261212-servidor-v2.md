---
id: T-20261212-servidor-v2
title: "Duas provas restantes do servidor (substitui servidor, esgotada)"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-nucleo-dados-v7]
supersedes: (none)
touches_paths:
  - next.config.ts
  - src/middleware.ts
  - src/app/api/
  - src/app/layout.tsx
  - src/app/finops/
  - src/app/ingestao/
  - src/server/watch.ts
  - src/server/runtime.ts
  - src/instrumentation.ts
  - tests/unit/watch.spec.ts
creates_paths: []
source_note: "Ordem 23. Aprovado pelo dono em 2026-12-12."
created: 2026-12-13T00:09:04Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-13T00:12:16Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-13T00:19:45Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:0f4517e4ee1f9b658ecb19541e2c867749f6d32ed42d8f884cb89812db4ba338
accepted_tier: 1
accepted_attempt_id: c0b1fba5-adfb-48fb-926a-1f398400997a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0f4517e4ee1f9b658ecb19541e2c867749f6d32ed42d8f884cb89812db4ba338
acceptance_record_digest: sha256:401e73ca1997babb67fcd7b6fd2039f0602cdeb58df9cd59c7c4bb476c92b0a1
---

# "Duas provas restantes do servidor (substitui servidor, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Duas provas restantes do servidor (substitui servidor, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Lista fechada de propriedades, provada em tests/unit/watch.spec.ts: T1 mudança só do Orca que cria uma aresta avisa exatamente as execuções ligadas: a aresta está no banco no instante do aviso e uma execução sem relação não é avisada. T2 com a CLI do Orca travada e comprovadamente em execução, a linha nova é avisada em até 3 s nos intervalos de produção, e a chamada já está no banco no instante do aviso. O restante do servidor (guarda, CSP, rotas, SSE, somente leitura, vazamento) já foi revisado nos três passes anteriores; refute sobre ele só por regressão

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npm run build && npx vitest run --exclude '**/docs.spec.ts' )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de servidor-v2
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 300

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 60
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

Descartar as mudanças nos caminhos declarados (`git checkout`/remoção); não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude testes, gates, fixtures ou specs fora do seu escopo** — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
