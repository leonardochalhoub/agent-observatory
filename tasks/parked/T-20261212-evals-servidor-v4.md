---
id: T-20261212-evals-servidor-v4
title: "Cinco propriedades restantes dos evals do servidor (substitui v3, esgotada)"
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
source_note: "Ordem 8. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T18:16:05Z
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
signed_off_at: 2026-12-12T18:16:25Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:9b51fbb45456959c770b01858b57975a032754e8708ec5a7b47b9a906e467309
---

# "Cinco propriedades restantes dos evals do servidor (substitui v3, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Cinco propriedades restantes dos evals do servidor (substitui v3, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Lista fechada de propriedades: P16 E-CX-ORACLE exige em `checked` TODAS as sessões do state_5.sqlite, com app, reference e diff de cada uma. P17 E-FIN-SUM confere, em cada um dos cinco períodos SEM filtro de projeto, o total contra valores declarados à mão. P18 nenhuma linha de balde ou quebra com calls 0 pode ter tokens ou valor: confira antes de descartar (ou exija que não existam). P19 E-RO falha se a reconciliação sair com código diferente do esperado ou imprimir erro de permissão em qualquer língua ou formato (Permission denied, EACCES, EPERM, EROFS, PermissionError). P20 métricas own e subtree de TODOS os nós de cada árvore conferidas, inclusive nós intermediários vistos a partir de uma raiz acima. P1 a P15 do spec v3 (em tasks/parked/) já foram provadas; refute sobre elas só por regressão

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
    description: gate eval_1 de evals-servidor-v4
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
