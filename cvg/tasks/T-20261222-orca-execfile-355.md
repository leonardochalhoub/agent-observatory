---
id: T-20261222-orca-execfile-355
title: "Preservar o portão estático da consulta Orca"
titulo: "Consulta Orca com execFile"
status: ready
format_version: 3
profile: lite
effort: S
budget_iterations: 2
agent: any
execution_backend: any
depends_on: []
source_note: "Tarefa 355, prioridade das tarefas 356 e 360"
created: 2026-12-26T17:51:00Z
touches_paths:
  - src/server/adapters/orca-worker-show.ts
  - tests/
creates_paths: []
signed_off: true
accepted: true
tests:
  paths:
    - tests/unit/orca-worker-show.spec.ts
signed_off_by: supervisor:Ada
signed_off_at: 2026-12-26T18:31:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3f1e9e472895e51b89278f26a16f01a231547a835665fc0688d592a4d2a5bc5e
accepted_by: leochalhoub
accepted_at: 2026-12-26T18:33:06Z
accepted_tier: 1
accepted_attempt_id: 55efb050-c8bd-41df-a322-c6042b86dcc8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3f1e9e472895e51b89278f26a16f01a231547a835665fc0688d592a4d2a5bc5e
acceptance_record_digest: sha256:5d9201e23f86fea12a4713e6263fef81eb9d5f58051aff9d5e684437f8cfc865
---

# Consulta Orca com execFile

## Pedido do dono

O portão fixo E-NOHTML deve passar sem alterar o teste.
A consulta Orca deve preservar o uso de execFile e os vínculos existentes.

## Goal

Preservar o uso de execFile na consulta Orca e aprovar o portão estático.

## Behavior

- **B-1** — GIVEN o adapter Orca WHEN o portão E-NOHTML avalia o código THEN o teste fica verde sem mudar suas regras. [pedido: "O portão fixo E-NOHTML deve passar sem alterar o teste."]
- **B-2** — GIVEN um despacho Orca válido WHEN o adapter consulta a CLI THEN preserva a chamada execFile com argumentos separados e as provas de vínculo e custo. [pedido: "A consulta Orca deve preservar o uso de execFile e os vínculos existentes."]

## Context

A chamada de um helper local chamado exec aciona a regra que detecta chamadas de shell.

## Bordas

- entrada: execute o portão E-NOHTML fixo (eval_1).
- legado: preserve a consulta de despacho e os vínculos comprovados (eval_1).
- colisao: identidades incompatíveis continuam recusadas (eval_1).
- tempo: n/a — a correção muda apenas o nome do helper.
- real: portão executado no código de painel-v1 que falhou (eval_1).
- falha: preserve a recusa de resultados conflitantes (eval_1).

## Success Criteria

```bash
eval_1() {
  npx vitest run tests/unit/static.spec.ts tests/unit/orca-worker-show.spec.ts --maxWorkers=2
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "valida portão estático e consulta Orca"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 40
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 10
  sandbox_type: host
  emit: [pass, fail, retry_with_reason, parked_with_context]
```

## Exit Check

```bash
eval_1
```

## Papéis

- supervisor: Ada | agentspec:architect:genai-architect
- worker: Luna | agentspec:python:python-developer
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan

Reverta o commit de implementação.

## Observability Hooks

Registre o resultado do portão fixo e da regressão de vínculo.
