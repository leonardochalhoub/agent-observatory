---
id: T-20261222-agile-registros-legados
title: "Registros Agile válidos sem LF"
titulo: "Preserva eventos de sprints e rituais"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/agile/sprints.ts
  - src/server/agile/rituais.ts
creates_paths: []
source_note: "F18a agile-registros-legados"
created: 2026-12-26T20:57:52Z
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
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T21:07:01Z
evidence_refs: []

tests:
  na: "provas do supervisor já commitadas antes da assinatura"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:00:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:76e0660416dafa06a6b867e812891824323fb2bf0e8032a44f250fb0e1f86d3d
accepted_tier: 1
accepted_attempt_id: 6d1d54f5-22a4-4ee7-a017-2dbc7e24049f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:76e0660416dafa06a6b867e812891824323fb2bf0e8032a44f250fb0e1f86d3d
acceptance_record_digest: sha256:1ae73dc49319ef87f42553dd85029f59f02919759d9523caddc2c90a1fab43ed
---
Papel: worker Hugo | especialista-dados-ts.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
A prova focal reproduziu o defeito no SHA da suíte com uma fixture temporária.

## Goal
Preservar registros válidos de sprint e ritual ao acrescentar um evento a arquivos legados.

## Behavior
- **B-1** — Depois de fechar uma sprint cujo registro de início válido termina sem LF, os dois eventos devem ocupar linhas JSON distintas e a revisão deve continuar legível. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — Depois de desfazer um ritual cujo registro de aceite válido termina sem LF, os dois eventos devem ocupar linhas JSON distintas e o ritual deve ficar desfeito. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas
- entrada: último registro válido sem LF em ambos os arquivos. (eval_1)
- legado: arquivos ausentes, vazios ou já terminados por LF conservam o comportamento atual. (eval_1)
- colisao: preservar ordem e conteúdo dos registros, acrescentando apenas a separação necessária. (eval_1)
- tempo: fixtures fixam data e sprint. (eval_1)
- falha: manter os erros de escrita existentes. Preserve a gravação aditiva. (eval_1)
- real: n/a — a prova usa apenas dados fictícios.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run tests/unit/agile-registros-legados.spec.ts tests/unit/sprints.spec.ts tests/unit/agenda-edicao.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Prova unitária sintética focal do contrato
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 30
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Hugo | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
