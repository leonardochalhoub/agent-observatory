---
id: T-20261222-spec-espera-detalhe
title: "Aguardar detalhe antes de buscar Spec"
titulo: "a Spec espera o detalhe"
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
  - src/components/Spec.tsx
  - src/app/tarefas/[numero]/page.tsx
creates_paths:
  - tests/unit/spec-espera-detalhe.spec.ts
source_note: "F18a spec-espera-detalhe"
created: 2026-12-28T10:23:30Z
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
accepted_at: 2026-12-28T10:52:11Z
evidence_refs: []

tests:
  paths:
    - tests/unit/spec-espera-detalhe.spec.ts
signed_off: true
signed_off_by: supervisor:Davi
signed_off_at: 2026-12-28T10:39:59Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e31a2e374d57b27084bd3fed39f50270e96d2377a8defae15a40c05e597d0733
accepted_tier: 1
accepted_attempt_id: cf2c66e7-dfe0-498a-829b-487f1979809d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e31a2e374d57b27084bd3fed39f50270e96d2377a8defae15a40c05e597d0733
acceptance_record_digest: sha256:0d41bd8e53e66deb8d6bce0b3d7c778b76294057596b6702c5985d4ab2f00dec
---
Papel: worker Lina | especialista-telas.

## Pedido do dono
A aba Spec só busca depois que o detalhe chegou, e a tela fica igual. O call site deve usar `useSpec(numero, carga.estado === "ok")`, sem parâmetro padrão.

## Goal
Adiar a busca da Spec até a carga do detalhe estar concluída, preservando a tela existente.

## Context
O detalhe da tarefa possui `carga.estado` e a Spec é carregada por `useSpec`. A ativação explícita no call site deve depender de `carga.estado === "ok"`; a assinatura não deve inferir habilitação por padrão.

## Behavior
- **B-1** [pedido: "useSpec(numero, carga.estado ==="] O call site fornece `carga.estado === "ok"` como segundo argumento de `useSpec(numero, ...)`.
- **B-2** [pedido: "sem parâmetro padrão"] A função `useSpec` exige o argumento habilitador, sem valor padrão.
- **B-3** [pedido: "só busca depois que o detalhe chegou"] Enquanto o detalhe não está em estado `ok`, não ocorre busca da Spec.
- **B-4** [pedido: "só busca depois que o detalhe chegou"] Quando o detalhe chega a `ok`, a Spec é buscada e seus dados são apresentados como antes.
- **B-5** [pedido: "a tela fica igual"] A tela da aba Spec mantém conteúdo, estados visíveis e apresentação atuais.
- **B-6** [pedido: "O call site deve usar"] A implementação toca somente os caminhos `src/components/Spec.tsx` e `src/app/tarefas/[numero]/page.tsx`.

## Bordas
- entrada: [pedido: "a aba Spec só busca depois que o detalhe chegou"] (eval_1) Render inicial sem detalhe pronto não dispara busca.
- legado: [pedido: "a tela fica igual"] (eval_1) Apresentação e dados existentes continuam iguais.
- colisao: [pedido: "useSpec(numero, carga.estado ==="] (eval_1) A chamada habilitadora corresponde ao estado do detalhe da tarefa corrente.
- tempo: [pedido: "só busca depois que o detalhe chegou"] (eval_1) A busca só começa após o detalhe estar pronto.
- falha: [pedido: "sem parâmetro padrão"] (eval_1) A habilitação não tem default e estado não pronto não busca.
- real: [pedido: "a aba Spec só busca depois que o detalhe chegou"] (eval_1) O Vitest estático verifica o código-fonte, o call site e as condições de busca; não renderiza fixture nem comprova aparência. A aparência exige prova visual separada, conforme [pedido: "a tela fica igual"].

## Success Criteria
```bash
eval_1() {
  npx vitest run tests/unit/spec-espera-detalhe.spec.ts --maxWorkers=1
}
eval_1
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Busca Spec somente após detalhe pronto e preserva a tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 20
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/Spec.tsx, src/app/tarefas/[numero]/page.tsx]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1() {
  npx vitest run tests/unit/spec-espera-detalhe.spec.ts --maxWorkers=1
}
eval_1
```

## Papéis
- supervisor: Davi | agentspec:architect:genai-architect
- worker: Lina | especialista-telas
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
