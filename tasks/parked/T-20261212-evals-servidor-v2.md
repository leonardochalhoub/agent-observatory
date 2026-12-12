---
id: T-20261212-evals-servidor-v2
title: "Fechar as cinco lacunas restantes dos evals (substitui evals-servidor, esgotada)"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-fixtures-oraculo-v3]
supersedes: (none)
touches_paths:
  - tests/unit/
  - tests/integration/
creates_paths: []
source_note: "Ordem 6. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T17:59:15Z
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
signed_off_at: 2026-12-12T17:59:33Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-12T18:04:53Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:c5fcbf5368d94ef45621181b3d2a9c4cfcd835c302776e9ec940d51e6ffc3184
accepted_tier: 1
accepted_attempt_id: 7b895e08-5afc-4d5d-b8e5-69d691e8dd87
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c5fcbf5368d94ef45621181b3d2a9c4cfcd835c302776e9ec940d51e6ffc3184
acceptance_record_digest: sha256:e58cca0da19ac7307ed07b9904c36f8115275c0e8669053c0d3336e9d39efe8c
---

# "Fechar as cinco lacunas restantes dos evals (substitui evals-servidor, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Fechar as cinco lacunas restantes dos evals (substitui evals-servidor, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — GIVEN os testes da tarefa anterior WHEN corrigidos THEN (a) E-SAME e o total geral contam todas as chamadas conforme o CONTRACT e o finops informa quality.undatedCalls; (b) E-SEC-2 só encerra o stream depois de ver o evento da linha acrescentada e o conteúdo servido; (c) E-RO cobre também a reconciliação; (d) E-HOST recusa Host e Origin locais diferentes entre si; (e) E-FIN-SUM confere chaves e parcelas de byAgent. Escopo do juiz: só estes cinco itens e regressões que causem

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && node factory/gates/coverage.mjs server && ! npx vitest run >/dev/null 2>&1 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de evals-servidor-v2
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
