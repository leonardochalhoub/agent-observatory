---
id: T-20261222-trace-json-literal
title: "Preservar números no JSON do Trace"
titulo: "Formatação JSON sem perder dígitos"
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
  - src/components/PassoPainel.tsx
creates_paths: []
source_note: "F18a trace-json-literal"
created: 2026-12-26T21:35:44Z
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
accepted_at: 2026-12-26T21:45:47Z
evidence_refs: []

tests:
  na: "Prova do supervisor commitada antes da assinatura"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:38:08Z
signed_off_sig: hmac-sha256-v3:705d1b9b:bf11146783b81c52f635cf5586eb787c197a9820696aa46a7de2e715ca67afc7
accepted_tier: 1
accepted_attempt_id: 4762917b-f5ff-4d7d-ba48-c0183f9de7a7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bf11146783b81c52f635cf5586eb787c197a9820696aa46a7de2e715ca67afc7
acceptance_record_digest: sha256:0abfde6433d7fc2b58ed58643c16c491dc052733634a8699e130ba4f6aa97591
---
Papel: worker Lia | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
TJL-1 renderiza a entrega pelo componente Inteiro. A classificação JSON passa na base e a representação do inteiro sai arredondada ao formatar.

## Goal
Formatar JSON sem alterar o valor ou a representação numérica do documento.

## Behavior
- **B-1** — Nos blocos JSON e em Argumentos (JSON), o recuo pode mudar e cada token numérico é preservado exatamente, incluindo zeros e expoentes. O trecho continua marcado como JSON. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — Preserve a classificação de texto, Markdown e código, e o fluxo de cópia e higienização dos blocos. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas
- entrada: objeto JSON sintético com inteiro grande e expoente. (eval_1)
- legado: mantenha o recuo e a marca do bloco JSON. (eval_1)
- colisao: pontuação estrutural dentro de uma string permanece literal. (eval_1)
- tempo: n/a — prova SSR síncrona.
- falha: TJL-1 falha se o painel trocar dígitos ou perder a representação. (eval_1)
- real: n/a — conteúdo fictício em memória.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run --maxWorkers=2 tests/unit/trace-json-literal.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Formatação JSON em SSR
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
- worker: Lia | especialista-telas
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
