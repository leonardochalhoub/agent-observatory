---
id: T-20261213-juiz-sessoes
title: "Sessão casada de juiz e executor"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/server/sessions.ts
  - src/server/metrics.ts
  - src/components/Graph.tsx
  - tests/unit/juiz-sessoes.spec.ts
  - tests/e2e/juiz-sessoes.spec.ts
creates_paths:
  - src/server/sessions.ts
  - tests/unit/juiz-sessoes.spec.ts
  - tests/e2e/juiz-sessoes.spec.ts
source_note: "TASKPLAN folha 8."
created: 2026-12-14T00:26:00Z
signed_off: true
accepted: false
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
signed_off_at: 2026-12-14T00:51:47Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f0f51f7019b9aec00e7892989de85ffcd56b787b7c86cc48fc6960169c4f99f4
---

# "Sessão casada de juiz e executor"

> **Why:** o dono quer ver modelo, tokens e custo do juiz e do worker, sem número de sessão errada.

---

## Goal

Cada registro de juiz e de executor do ledger mostra os números da sessão Codex/Claude casada, ou "não registrado" com o motivo. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

O ledger não traz id de sessão; as sessões já estão no banco. Julgue só este diff.

---

## Behavior

- **B-1** — Casa só sessão do motor do registro (codex ou claude), com chamada de modelo, contida na janela de início e fim do registro (folga de 60 s), e que tenha o mesmo task_id (com ou sem sufixo numérico do loop) ou, sem task_id, esteja no repositório (a pasta dele ou abaixo) ou em worktree do Orca dele, que é só `<pasta-mãe do repositório>/orca/workspaces/<nome do repositório>/…`. Qualquer outro caminho, mesmo com o mesmo nome de pasta, não casa de propósito: atribuir a sessão de outro projeto é pior que não registrar. task_id igual vence; sem ele a sessão é marcada "inferida".
- **B-2** — Mais de uma candidata, nenhuma, motor não lido ou registro sem janela: não casa e diz o motivo. A mesma sessão nunca vale para dois registros.
- **B-3** — O cartão mostra, da sessão casada, se é inferida, modelo, tokens, custo e effort "não registrado"; sem casamento, "não registrado" e o motivo. Totais e FinOps não mudam (nada é somado duas vezes).

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run tests/unit/juiz-sessoes.spec.ts tests/unit/juiz-ledger.spec.ts && npx playwright test tests/e2e/juiz-sessoes.spec.ts tests/e2e/juiz-tela.spec.ts tests/e2e/grafo-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de juiz-sessoes
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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

Descartar as mudanças nos caminhos declarados; não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude os testes já escritos; corrija o código**.
- **Não grave nem leia dados reais em fixtures** — só sintético.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
