---
id: T-20261215-execucoes-filtros-rotulo
title: "Execuções: rótulo Buscar inteiro a 390 px"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/app/globals.css
  - tests/e2e/execucoes-filtros.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/execucoes-filtros.spec.ts
source_note: "(none)"
created: 2026-12-16T03:45:18Z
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
signed_off_at: 2026-12-16T03:47:43Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T04:04:59Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:aca98fdc9111a6e5b28400c8f6dd4974aca91fd86b0e2ba7d0ff6f22bda61ec1
accepted_tier: 1
accepted_attempt_id: 07e3e315-e5fd-4665-805b-88b6826ce591
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:aca98fdc9111a6e5b28400c8f6dd4974aca91fd86b0e2ba7d0ff6f22bda61ec1
acceptance_record_digest: sha256:721377c8f7ebf1b2a27fb0e528cae697b1dc2afd9c405df5c85e8d9ffc1b3ded
---

# "Execuções: rótulo Buscar inteiro a 390 px"

> **Why:** A 390 px o rótulo Buscar do bloco de filtros quebra no meio da palavra.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No bloco `.run-filtros`, o rótulo Buscar fica numa linha só a 390 e a 1440 px, com o campo ocupando o resto da largura. Pronto quando eval_1 passa.

## Context

- Só CSS em `src/app/globals.css` (regras `.run-filtros`): a 390 o `input[type=search]` com `width: 100%` espreme o texto do label. O texto não deve quebrar e o campo deve encolher (flex, min-width 0).
- O teste `tests/e2e/execucoes-filtros.spec.ts` (R-1) já existe e está vermelho na base a 390; não o edite. Nenhum texto ou componente muda.

## Pedido do dono

"cartões"
"1440 e 390"

## Behavior

- **B-1** [pedido: "1440 e 390"] — GIVEN a tela Execuções a 390 ou 1440 px WHEN aberta THEN o texto do rótulo Buscar ocupa uma linha só, o campo tem pelo menos 120 px e não há rolagem horizontal (R-1).

## Testes por comportamento

B-1: R-1 (`execucoes-filtros.spec.ts`). Regressão: `execucoes-lista.spec.ts`, `visual-geral.spec.ts`.

## Bordas

- entrada: 390 e 1440 px (tests/e2e/execucoes-filtros.spec.ts)
- legado: a caixa Só com workers e o alvo de toque seguem (tests/e2e/execucoes-lista.spec.ts)
- colisao: n/a — só CSS
- tempo: n/a — só CSS
- falha: n/a — só CSS
- real: tests/e2e/execucoes-filtros.spec.ts (servidor de produção)

## Rótulos

- (nenhum)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/execucoes-filtros.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucoes-filtros.spec.ts tests/e2e/execucoes-lista.spec.ts tests/e2e/visual-geral.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: R-1 e regressão da lista
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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

- Não mude texto, componente ou API.
- Não esconda o rótulo.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components
- src/server
- .cvg/
- factory/

## Open Questions

(none)
