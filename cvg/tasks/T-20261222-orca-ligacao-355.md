---
id: T-20261222-orca-ligacao-355
title: "Vincular WORKERS Codex pelo despacho oficial Orca"
titulo: "WORKERS do SUPERVISOR Codex na tarefa"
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
  - src/server/
  - tests/
creates_paths: []
signed_off: true
accepted: true
tests:
  paths:
    - tests/unit/orca-worker-show.spec.ts
signed_off_by: supervisor:Ada
signed_off_at: 2026-12-26T18:15:51Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2d9967f85cc75769599484dd56de92e022ed3b81010b212fe0b9382a62981c1f
accepted_by: leochalhoub
accepted_at: 2026-12-26T18:17:31Z
accepted_tier: 1
accepted_attempt_id: 9a134bbb-6356-48ee-9c24-4a72e02dc7a1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2d9967f85cc75769599484dd56de92e022ed3b81010b212fe0b9382a62981c1f
acceptance_record_digest: sha256:8b5f0560a8c2e3f0297b8c20da3b3f82f4f2e53ce0f647b30c7fb6e94dbd8ac6
---

# WORKERS do SUPERVISOR Codex na tarefa

## Pedido do dono

"aqui até agora não vejo os workers". A tarefa 360 mostra "ainda sem WORKER" quando o Orca já abriu dois.

## Goal

A arquitetura da tarefa mostra WORKERS Codex vinculados ao SUPERVISOR que os abriu, com custo individual e total correto.

## Behavior

- **B-1** — GIVEN um WORKER cujo preâmbulo identifica o despacho WHEN a fonte oficial do Orca comprova a sessão do WORKER e a do SUPERVISOR criador THEN o Painel vincula o WORKER na tarefa e soma o custo de cada sessão uma vez [pedido: "aqui até agora não vejo os workers"].
- **B-2** — GIVEN identidade conflitante, CLI indisponível ou prova já registrada WHEN o Painel atualiza os vínculos THEN conserva os válidos, recusa a associação ambígua e não cria vínculos por pasta ou horário [pedido: "aqui até agora não vejo os workers"].

## Context

Os recibos já reconhecidos têm precedência. Consulte o Orca fora da transação do derive, em rodadas limitadas, com reuso de evidência. Guarde somente identificadores necessários. A 356 tem nove despachos adicionais comprovados e a 360 tem dois casos abertos sob Codex.

## Bordas

- entrada: despacho da sessão filha e identidade do criador confirmados pelo Orca (eval_1).
- legado: vínculos comprovados por recibo continuam válidos (eval_1).
- colisao: registros com IDs incompatíveis não atribuem um pai incorreto (eval_1).
- tempo: ordem de horários não comprova criação do WORKER (eval_1).
- falha: indisponibilidade da CLI conserva as provas anteriores (eval_1).
- real: confira as tarefas 356 e 360 consultando uma cópia SQLite (eval_1).

## Success Criteria

```bash
eval_1() {
  npx vitest run tests/unit/orca-worker-show.spec.ts --maxWorkers=2
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "confere vínculo pelo despacho, custo e recusa de identidade incompatível"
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

Reverta a implementação desta folha para restaurar a derivação anterior. Os custos gravados em chamadas permanecem na origem.

## Observability Hooks

Use apenas contagens e custos agregados de uma cópia SQLite para provar as duas tarefas. Não registre conversas, argumentos ou resultados da CLI.
