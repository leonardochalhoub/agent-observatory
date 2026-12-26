---
id: T-20261222-executor-codex-355
title: "Vincular executor Codex pelo nascimento CVG"
titulo: "Especialidade do executor Codex no Painel"
status: ready
format_version: 3
profile: lite
effort: S
budget_iterations: 2
agent: any
execution_backend: any
depends_on: []
source_note: "Tarefa 355, spec v5, requisitos R-8 e R-9"
created: 2026-12-26T17:37:00Z
touches_paths:
  - src/server/
  - tests/
creates_paths: []
signed_off: true
accepted: true
tests:
  paths:
    - tests/unit/supervisor-codex-nascimento.spec.ts
signed_off_by: supervisor:Ada
signed_off_at: 2026-12-26T17:44:11Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e88930e72d7932bdb21cd677759ca3ce8867d011db0c68b61bf2f079535b5b02
accepted_by: leochalhoub
accepted_at: 2026-12-26T17:50:20Z
accepted_tier: 1
accepted_attempt_id: cf830f22-a17e-47ff-afa8-f549917ccede
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e88930e72d7932bdb21cd677759ca3ce8867d011db0c68b61bf2f079535b5b02
acceptance_record_digest: sha256:60b550e16b6aaa9a466fedef825d6816c9651033ff0d7619ba0aa4836f169207
---

# Especialidade do executor Codex no Painel

## Pedido do dono

"vi um problema aqui: como assim executor sem especialista? isso é 100% proibido".

"aqui até agora não vejo os workers".

## Goal

O Painel mostra o executor CVG Codex com especialidade, vínculo e custo quando existe prova de nascimento.

## Behavior

- **B-1** — GIVEN um executor CVG Codex com nascimento contendo o especialista e pai identificado no registro WHEN o Painel deriva a arquitetura THEN liga a sessão ao SUPERVISOR e mostra a especialidade e o custo [pedido: "aqui até agora não vejo os workers"].
- **B-2** — GIVEN um executor Codex sem nascimento correspondente ou com atribuições ambíguas WHEN o Painel deriva a arquitetura THEN preserva a ausência de registro e não cria vínculo por mera sobreposição de horários [pedido: "executor sem especialista? isso é 100% proibido"].

## Context

A sessão do SUPERVISOR fica no nascimento. Seu identificador Orca também é usado como pai nas linhas CVG. A prova pelo nascimento exige supervisor e executor distintos e registros coerentes. A sessão de teste do piloto sem nascimento tem prova de comando em outro recorte.

## Bordas

- entrada: nascimento de executor Codex associado a pai e especialista (eval_1).
- legado: registros Claude antigos continuam válidos (eval_1).
- colisao: nascimentos ou pais incompatíveis não atribuem (eval_1).
- tempo: a simples janela de um comando não vincula outro executor Codex (eval_1).
- falha: sem nascimento, preserva a ausência de registro (eval_1).
- real: confronte os dois executores da tarefa 356 em cópia SQLite isolada (tests/unit/supervisor-codex-nascimento.spec.ts).

## Success Criteria

```bash
eval_1() {
  npx vitest run tests/unit/supervisor-codex-nascimento.spec.ts --maxWorkers=2
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "confere nascimento, vínculo e ausência de prova"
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

Reverta a derivação dos nascimentos de executor Codex no Painel.

## Observability Hooks

Confira a quantidade de descendentes e o custo da tarefa com backup SQLite. Os testes do Git usam registros sintéticos.
