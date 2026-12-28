---
id: T-AAAAMMDD-ola-mundo
title: "criar o arquivo ola.txt com a frase combinada"
titulo: "Criar o arquivo ola.txt com a frase combinada"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths: []
creates_paths:
  - ola.txt
  - tests/ola.sh
source_note: "exemplo mínimo da Factory"
created: AAAA-MM-DDT00:00:00Z
tags: []
owner: (none)
priority: P2
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: false
evidence_refs: []

tests:
  paths:
    - tests/ola.sh
---

# Criar o arquivo ola.txt com a frase combinada

## Pedido do dono
quero um arquivo ola.txt com a frase "olá, mundo"

## Behavior
- **B-1** — GIVEN o projeto sem `ola.txt` WHEN a folha termina THEN `ola.txt` existe e tem a linha `olá, mundo` [pedido: "um arquivo ola.txt com a frase"]

## Context
Exemplo mínimo para conferir que a Factory está montada. Nenhum código de produto.

## Goal
`ola.txt` com a frase combinada, conferido por `tests/ola.sh`.

## Bordas
- entrada: n/a — sem entrada
- legado: n/a — arquivo novo
- colisao: n/a — nome novo
- tempo: n/a — sem datas
- falha: tests/ola.sh sai diferente de 0 se a frase faltar
- real: n/a — sem serviço externo

## Success Criteria

```bash
# eval_1: ola.txt existe com a frase combinada
eval_1() {
  test -f tests/ola.sh && bash tests/ola.sh
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "ola.txt existe e tem a frase combinada"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 5
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 10
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Rollback Plan

Apagar `ola.txt` e `tests/ola.sh`.

## Papéis
- supervisor: <Nome> | <especialista da biblioteca>
- worker: <Nome> | <especialista da biblioteca>
- juiz: <Nome> | <especialista da biblioteca>

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/ola.sh` para o teste passar sem o arquivo

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
