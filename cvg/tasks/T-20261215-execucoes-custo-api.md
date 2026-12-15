---
id: T-20261215-execucoes-custo-api
title: "Lista de Execuções: custo de cada execução na API"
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
  - tests/integration/
creates_paths: []
tests:
  paths:
    - tests/integration/exec-custo.spec.ts
    - tests/integration/metrics.spec.ts
source_note: "(none)"
created: 2026-12-15T22:52:41Z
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
signed_off_at: 2026-12-15T22:53:22Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T22:58:14Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:de46ed00efdcaee4111dfeff8bb69a2a1fe56583d54d6b8f7c10a7c37d45cdef
accepted_tier: 1
accepted_attempt_id: 8167ddd1-0a3b-448c-aa83-29c317185816
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:de46ed00efdcaee4111dfeff8bb69a2a1fe56583d54d6b8f7c10a7c37d45cdef
acceptance_record_digest: sha256:c17e5e03bea81690fe9ee52b753e974ee00324bb76e828bad830529c55d192eb
---

# "Lista de Execuções: custo de cada execução na API"

> **Why:** A lista de Execuções em cartões mostra data e custo à direita, mas `listRuns` não devolve o custo; o dado existe e só falta o campo.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Cada item de `listRuns` ganha `nanoUsd`: o custo da execução somado ao de tudo que ela chamou (workers e juízes), `null` quando não há chamada. Nenhum outro campo ou número muda. Pronto quando eval_1 passa.

## Context

- Só `src/server/metrics.ts`, na função `listRuns`: dentro do `map`, `nodes` já é o alcance da execução (ela e tudo que ela chamou). O custo é `metricOfRuns(db, nodes).nanoUsd` (já existe; `null` sem chamada). Acrescente o campo ao tipo `ListedRun` (`nanoUsd: number | null`).
- Os testes `tests/integration/exec-custo.spec.ts` (C-1 a C-3) já existem; C-1 e C-2 estão vermelhos na base; não os edite. Evite uma consulta por item se `metricOfRuns` ficar lento com 250 execuções: se necessário, uma consulta só agrupada por execução, com o mesmo resultado.

## Pedido do dono

"Data e custo ficam à direita."

## Behavior

- **B-1** [pedido: "Data e custo ficam à direita."] — GIVEN a fixture ingerida WHEN `listRuns` roda THEN cada item tem `nanoUsd` igual ao de `metricOfRuns` sobre a execução e tudo que ela chamou, e `null` (nunca 0) sem chamada (C-1, C-2).
- **B-2** [pedido: "Data e custo ficam à direita."] — GIVEN a mesma lista WHEN os campos são lidos THEN rótulo, projeto curto, selos e status continuam como antes (C-3).

## Testes por comportamento

B-1: C-1 e C-2; B-2: C-3 e a regressão de `metrics.spec.ts` e `exec-lista.spec.ts` (unit).

## Bordas

- entrada: execução sem chamada: nanoUsd null (tests/integration/exec-custo.spec.ts C-2)
- legado: campos existentes iguais (tests/integration/exec-custo.spec.ts C-3)
- colisao: n/a — um valor por execução
- tempo: n/a — o custo é o total, sem recorte de período
- falha: n/a — leitura do banco sem escrita
- real: tests/integration/exec-custo.spec.ts (ingestão real da fixture)

## Rótulos

- (nenhum)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/integration/exec-custo.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/integration/exec-custo.spec.ts tests/integration/metrics.spec.ts tests/unit/exec-lista.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: C-1 a C-3 e regressão da lista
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
