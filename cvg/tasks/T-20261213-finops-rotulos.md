---
id: T-20261213-finops-rotulos
title: "Rótulos da FinOps: ano no dia e projeto Todos"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/components/Finops.tsx
  - tests/e2e/reconexao.spec.ts
creates_paths: []
source_note: "Ordem 28. Aprovado pelo dono em 2026-12-12."
created: 2026-12-13T06:00:00Z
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
signed_off_at: 2026-12-13T23:09:29Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-13T23:21:27Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:92ce3e8e398a9ba651b5177a46244ad71bdc8fed59317c6bcc94494b4d3d1f30
accepted_tier: 1
accepted_attempt_id: 03f235a5-048b-4e38-91ec-af602f3be05b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:92ce3e8e398a9ba651b5177a46244ad71bdc8fed59317c6bcc94494b4d3d1f30
acceptance_record_digest: sha256:b8614f96e89417cc084482b184389663d3eddfa49b9fa2c6133575da48d326aa
---

# "Rótulos da FinOps: ano no dia e projeto Todos"

> **Why:** dois defeitos confirmados pelo juiz na FinOps.

---

## Goal

Corrigir os dois rótulos. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia `src/components/Finops.tsx`. O resto da FinOps é de outra folha, já julgada: julgue só este diff.

---

## Behavior

- **B-1** — (a) Quando o recorte mostrado (datas de início e fim, ou o começo de alguma semana dele) cai em anos diferentes, o rótulo de dia ou semana das tabelas e gráficos leva o ano (dd/mm/aaaa); no mesmo ano continua dd/mm; rótulo de hora não muda. (b) Um projeto chamado "Todos" aparece na lista com texto diferente da opção sem filtro "Todos" e de qualquer outro projeto; o valor enviado à consulta continua sendo o nome real do projeto.

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx playwright test tests/e2e/reconexao.spec.ts -g "Todos não|cruza anos" --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de tela-b-finops
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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

- **Não mude os testes já escritos; corrija o código**. Não mude testes, gates, fixtures ou specs fora do seu escopo — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
