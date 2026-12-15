---
id: T-20261215-execucoes-custo-passada
title: "Lista de Execuções: custo em uma passada só"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/server/metrics.ts
  - tests/
creates_paths: []
tests:
  paths:
    - tests/integration/exec-custo-passada.spec.ts
    - tests/integration/exec-custo.spec.ts
    - tests/unit/juiz-sessao.spec.ts
source_note: "(none)"
created: 2026-12-15T23:03:18Z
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
signed_off_at: 2026-12-15T23:04:03Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T23:15:04Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:d1471f590cee99aa73b4adb254a73d537b0d041afb8a51070288c701bc0491e5
accepted_tier: 1
accepted_attempt_id: c56815e9-56b7-445f-9e36-cc7442073bcc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d1471f590cee99aa73b4adb254a73d537b0d041afb8a51070288c701bc0491e5
acceptance_record_digest: sha256:fd53a3870a08531b8d838b0de9155cd9d7b36c1d2f208713071e1f614eaa03ad
---

# "Lista de Execuções: custo em uma passada só"

> **Why:** O campo nanoUsd da folha anterior chama `metricOfRuns` por item: a tabela de preços é lida 46 vezes na fixture (250+ nos dados reais, onde /api/runs já leva 10 s).

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

`listRuns` calcula o custo de todos os itens com no máximo uma leitura da tabela de preços e uma consulta de chamadas, com os mesmos valores. Pronto quando eval_1 passa.

## Context

- Só `src/server/metrics.ts`. Em `listRuns`, carregue as chamadas uma vez (a função `calls(db)` já existe), agrupe por `runId` e some por alcance (`metric(...)` de `metricOfRuns`), sem chamar `metricOfRuns` por item. `null` sem chamada continua igual.
- Os testes `tests/integration/exec-custo-passada.spec.ts` (P-1, P-2) já existem; P-1 está vermelho na base. `tests/unit/juiz-sessao.spec.ts` já foi ajustado pelo supervisor (define `OBS_PRICES`). Não os edite.

## Pedido do dono

"Data e custo ficam à direita."

## Behavior

- **B-1** [pedido: "Data e custo ficam à direita."] — GIVEN a fixture com muitas execuções WHEN `listRuns` roda THEN a tabela de preços é lida no máximo uma vez (P-1).
- **B-2** [pedido: "Data e custo ficam à direita."] — GIVEN a mesma fixture WHEN os valores são comparados THEN cada `nanoUsd` é igual ao de `metricOfRuns` do alcance da execução (P-2, C-1, C-2) e a regressão do medidor por outra pasta passa (juiz-sessao).

## Testes por comportamento

B-1: P-1; B-2: P-2, C-1, C-2 e `tests/unit/juiz-sessao.spec.ts`.

## Bordas

- entrada: execução sem chamada: null (tests/integration/exec-custo.spec.ts C-2)
- legado: mesmos valores da folha anterior (tests/integration/exec-custo-passada.spec.ts P-2)
- colisao: n/a — um valor por execução
- tempo: n/a — total sem recorte
- falha: n/a — leitura do banco
- real: tests/integration/exec-custo-passada.spec.ts (ingestão real da fixture)

## Rótulos

- (nenhum)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/integration/exec-custo-passada.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/integration/exec-custo-passada.spec.ts tests/integration/exec-custo.spec.ts tests/integration/metrics.spec.ts tests/unit/juiz-sessao.spec.ts tests/unit/exec-lista.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: P-1, P-2 e regressão
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 900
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
  timeout_minutes: 25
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

- Screenshots da prévia (1440 e 390, claro e escuro).

## Anti-Patterns

- Não mude nenhum número existente nem a ordem dos itens.
- Não use 0 no lugar de null.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
