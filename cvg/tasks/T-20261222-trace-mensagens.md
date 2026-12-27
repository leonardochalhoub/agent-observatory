---
id: T-20261222-trace-mensagens
title: "Mensagens no download integral do Trace"
titulo: "Pedido e entrega no arquivo integral"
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
  - src/server/trace-passos.ts
  - src/app/api/traces/[id]/json/route.ts
creates_paths: []
source_note: "F18a trace-mensagens"
created: 2026-12-26T21:29:28Z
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
accepted_at: 2026-12-26T21:38:12Z
evidence_refs: []

tests:
  na: "Provas do supervisor commitadas antes da assinatura"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:31:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d1930d1ad0dd47a273dd8e79ce790a03d8eab069982a04488b7bdf8711f2640c
accepted_tier: 1
accepted_attempt_id: 17537165-503d-4451-a4e1-a96902be5d78
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d1930d1ad0dd47a273dd8e79ce790a03d8eab069982a04488b7bdf8711f2640c
acceptance_record_digest: sha256:46db7d4756c3253e30af52dcf4b0d08546a4ce8af49cccc04c8d9aadb2acf9b3
---
Papel: worker Lia | especialista-dados-ts.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
TJ-INTEGRAL passou nas três asserções da tela e falhou no download integral da sessão sintética sem passos. Os oito casos antigos passaram.

## Goal
Incluir no download integral o pedido e a entrega exibidos na tela.

## Behavior
- **B-1** — O JSON integral inclui recebeu e entregou com texto, fonte e informação de corte já exibidos na tela, mesmo sem passos. Campos vazios seguem a semântica da tela. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — Preserve o tratamento dos marcadores redigidos, formato dos passos e comportamento do download de um passo. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas
- entrada: sessão Codex com duas mensagens e sem uso de modelo. (eval_1)
- legado: oito casos existentes no arquivo e guardas de download. (eval_1)
- colisao: mantenha contexto e passos em campos distintos. (eval_1)
- tempo: n/a — relógio fixo.
- falha: TJ-INTEGRAL falha se as mensagens visíveis faltarem no download. (eval_1)
- real: n/a — banco sintético temporário.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run --maxWorkers=2 tests/unit/trace-passos-pedido.spec.ts 2>&1 | tail -40 || return $?
  npx vitest run --maxWorkers=2 tests/unit/trace-json.spec.ts -t "TJ-[13456]" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Exportação sintética do Trace
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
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
- worker: Lia | especialista-dados-ts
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
