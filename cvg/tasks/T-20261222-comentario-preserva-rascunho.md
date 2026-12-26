---
id: T-20261222-comentario-preserva-rascunho
title: "Preserva o rascunho novo de comentário"
titulo: "Preserva o rascunho novo de comentário"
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
  - src/components/ComentarioDono.tsx
  - tests/e2e/comentario-conversa.spec.ts
creates_paths: []
source_note: "F18a comentario-preserva-rascunho"
created: 2026-12-26T20:33:49Z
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
accepted_at: 2026-12-26T20:53:45Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/comentario-conversa.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T20:37:35Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ee809114c0b2192f3d6d7b84e6db025d8e1df22adec00fb7ae607522fda1be68
accepted_tier: 1
accepted_attempt_id: cf6ce999-9d2d-4bfc-8ffd-1d6940e1865d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ee809114c0b2192f3d6d7b84e6db025d8e1df22adec00fb7ae607522fda1be68
acceptance_record_digest: sha256:68267cccb64cef61da427a0495eee192441ee323436c861f90023b26e475c6f0
---
Papel: worker Eva | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
Conferência da versão 0.7 no commit da suíte. Os testes usam dados fictícios e já entram commitados na folha.

## Goal
Preservar a tela e as interações confirmadas pelas provas de regressão.

## Behavior

- **B-1** — Uma resposta confirma apenas o comentário enviado; texto digitado enquanto o envio está em curso permanece no campo. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — O sucesso normal continua limpando o texto já enviado e indicando Guardado. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas

- entrada: rascunho editado depois que o POST começou. (eval_2)
- legado: envio normal continua limpando o campo. (eval_2)
- colisao: confirmação anterior difere da edição mais recente. (eval_2)
- tempo: a resposta só é liberada depois da digitação. (eval_2)
- falha: anterior e novo rascunho são dados fictícios e o servidor falso não manda aviso. (eval_2)
- real: prova usa navegador e resposta interceptada sem dado pessoal. (eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/comentario-conversa.spec.ts -g "CD-P0:|A-1:" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos da folha
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Prova de tela e guardas diretamente ligados ao comportamento
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 480
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Eva | especialista-telas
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
