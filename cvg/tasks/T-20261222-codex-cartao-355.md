---
id: T-20261222-codex-cartao-355
title: "Exibir o supervisor Codex e o worker vinculado no painel"
titulo: "Cartão do supervisor Codex"
status: ready
format_version: 3
profile: lite
effort: S
budget_iterations: 2
agent: any
execution_backend: any
depends_on: []
source_note: "Tarefa 355, spec v4, requisitos R-4 e R-5"
created: 2026-12-26T16:45:00Z
touches_paths:
  - src/server/
  - tests/
creates_paths: []
signed_off: true
accepted: true
tests:
  paths:
    - tests/unit/supervisor-codex-nascimento.spec.ts
    - tests/unit/dispatch-escaped.spec.ts
    - tests/e2e/supervisor-codex.spec.ts
signed_off_by: supervisor:Ada
signed_off_at: 2026-12-26T16:54:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2dd4d223be32bf84ee40a8975c2ce33cf2ea4d902ebc2454758eaa6f9dc44022
accepted_by: leochalhoub
accepted_at: 2026-12-26T17:27:47Z
accepted_tier: 1
accepted_attempt_id: 9bceee68-1cba-4f62-9423-07036ccb3a12
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2dd4d223be32bf84ee40a8975c2ce33cf2ea4d902ebc2454758eaa6f9dc44022
acceptance_record_digest: sha256:cba5e4a01a13352c04bb27886dd99e22c171e2a934b1937c0c16819caa54f4e9
---

# Cartão do supervisor Codex

## Pedido do dono

"só tem supervisor, sem worker. está errado, fora do nosso padrão e lição /factory".

"o cartão do SUPERVISOR está ruim".

"tem um supervisor escrito que ele não tem workers, e ele de fato tem e estão rodando".

## Goal

O cartão mostra o SUPERVISOR registrado pela Factory e os seus WORKERS do Orca, com o custo de cada sessão.

## Behavior

- **B-1** — GIVEN uma sessão principal Codex com registro da Factory WHEN o painel ingere a sessão THEN o cartão mostra o papel de SUPERVISOR, o nome e a especialidade registrados [pedido: "o cartão do SUPERVISOR está ruim"].
- **B-2** — GIVEN um WORKER Luna lançado pelo SUPERVISOR WHEN o painel confirma o despacho e recebe o uso de tokens THEN o cartão mostra o vínculo e o custo próprio enquanto o WORKER está rodando [pedido: "tem um supervisor escrito que ele não tem workers, e ele de fato tem e estão rodando"].

## Context

Use o identificador de sessão gravado em `nascimentos.jsonl` para a identidade do SUPERVISOR. O recibo do despacho liga o WORKER. Os únicos arquivos de produção desta folha são `src/server/derive.ts` e `src/server/papel.ts`. Os únicos testes novos são os três declarados acima.

## Bordas

- entrada: recibo de despacho com aspas escapadas (eval_1).
- legado: nascimentos Claude sem motor continuam reconhecidos (eval_1).
- colisao: id e estado precisam vir do mesmo recibo (eval_1).
- tempo: sessão Luna em andamento tem custo visível (eval_2).
- falha: registro Codex não identifica sessão Claude (eval_1).
- real: valide a sessão do piloto em banco isolado (tests/unit/supervisor-codex-nascimento.spec.ts).

## Success Criteria

```bash
eval_1() {
  npx vitest run tests/unit/supervisor-codex-nascimento.spec.ts tests/unit/dispatch-escaped.spec.ts --maxWorkers=2
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/supervisor-codex.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "identidade, despacho e compatibilidade"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "cartão de supervisor e worker em andamento"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 160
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
eval_1 && eval_2
```

## Papéis

- supervisor: Ada | agentspec:architect:genai-architect
- worker: Luna | agentspec:python:python-developer
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan

Reverta a derivação do papel e do despacho pelos dois commits da folha.

## Observability Hooks

Confira o vínculo e o custo no grafo das sessões reais com SQLite isolado e na tela com WORKER em andamento.
