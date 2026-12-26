---
id: T-20261222-orca-derive-pendente
title: "Atualização pendente dos vínculos Orca"
titulo: "preservar recálculo adiado após atualização Orca"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/ingest.ts
creates_paths: []
source_note: "F18a orca-derive-pendente"
created: 2026-12-26T21:58:26Z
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
accepted_at: 2026-12-26T22:06:52Z
evidence_refs: []

tests:
  na: "provas do supervisor já commitadas antes da assinatura"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T22:01:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:37f2b9285be361df1ad5b14aed03dca2c2af22acefbe164aebd1dbea9c448a19
accepted_tier: 1
accepted_attempt_id: 548c0769-e2ea-4658-8762-8f7f9c8cd736
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:37f2b9285be361df1ad5b14aed03dca2c2af22acefbe164aebd1dbea9c448a19
acceptance_record_digest: sha256:d61316790b82019632a65a7e325d7148b5ad88e2957fc15d2792ff20fd270e01
---
Papel: worker Rui | especialista-dados-ts.

## Pedido do dono

> os defeitos confirmados foram corrigidos

## Context

O ciclo completo guarda o estado Orca antes de decidir se roda derive. Se a deriva anterior foi cara, uma mudança de pasta pode cair na janela. A volta seguinte então relê o mesmo estado. A prova usa banco temporário, saída Orca fictícia e relógio controlado.

## Goal

Preservar a derivação pendente quando as ligações mudam durante a janela.

## Behavior

- **B-1** — Detectar mudança exclusiva de ligações Orca durante a janela, guardar o estado novo e aplicar a derivação na primeira volta elegível mesmo que o snapshot não mude de novo. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — As voltas idênticas seguintes não derivam de novo. Preserve o intervalo e a decisão sobre mudanças que envolvam somente tarefas. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas

- entrada: primeira volta com snapshot vazio e banco temporário. (eval_1)
- legado: o estado retido não requer mudança de schema. (eval_1)
- colisao: a volta seguinte depois da janela relê o mesmo snapshot. (eval_1)
- tempo: 400 ms simulados abrem 1600 ms de janela; a terceira volta ocorre depois de 5000 ms. (eval_1)
- falha: releitura igual durante a janela não pode apagar a obrigação de derivar. (eval_1)
- real: ingestAll e derive executam sobre SQLite temporário, com snapshot fictício. (eval_1)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run tests/unit/derive-orca-pendente.spec.ts tests/unit/derive-leve.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

Do-Not-Touch
Preserve o formato de persistência, a política de janela, o observador e a ingestão de tarefas.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Derivação adiada por estado e guardas da janela
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 80
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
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
- worker: Rui | especialista-dados-ts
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
