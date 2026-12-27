---
id: T-20261227-percurso-consertos-420
title: "consertar os defeitos da revisão no percurso da pergunta"
titulo: "Consertar o percurso da pergunta: releitura, registro e balão"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)
touches_paths:
  - src/components/TesteSimples.tsx
  - src/components/Fluxo.tsx
  - src/components/fluxo.css
creates_paths:
  - tests/e2e/teste-simples-percurso-consertos.spec.ts
source_note: "tarefa 420, revisão do WORKER Vera; o teste é escrito antes do bind e não muda no laço"
created: 2026-12-27T16:30:00Z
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
signed_off: true
evidence_refs: []
tests:
  paths:
    - tests/e2e/teste-simples-percurso-consertos.spec.ts
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-27T16:07:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a0e7f4bdbe7b6f7763117bb2012adb302308a173f3abb1d542caeb0cbdda0856
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T16:22:06Z
accepted_tier: 1
accepted_attempt_id: 8242d678-3187-4148-a0f6-6c2bd0af15f7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a0e7f4bdbe7b6f7763117bb2012adb302308a173f3abb1d542caeb0cbdda0856
acceptance_record_digest: sha256:fc57f60634c248336858026307df99c64019a114c8421c6a54e87a7ee715e8fc
---
Papel: worker Rui | frontend-developer.

## Pedido do dono
"Teste Simples DEVE mostrar o mapa da Factory com a pergunta andando etapa por etapa, pelos registros reais, e a escolha entre ver tudo ou só o teste."

## Behavior
- **B-1** — Sem envio em curso nesta tela, um registro "em andamento" com `em` há mais de 16 minutos não é relido. Com envio em curso, a releitura de 2 s segue como está. [pedido: "pelos registros reais"]
- **B-2** — O percurso nunca usa registro de estado "ocupado". [pedido: "pelos registros reais"]
- **B-3** — Com envio em curso, o percurso só usa registro da pergunta enviada com estado "em andamento"; sem ele, "Aguardando registro". [pedido: "a pergunta andando etapa por etapa"]
- **B-4** — A lista de uma etapa só diz "sem registro nesta pergunta" para Pedido, Plano, Implementa e Release, que têm fonte; nas outras etapas essa frase não aparece. [pedido: "pelos registros reais"]
- **B-5** — O balão "?" tem `aria-hidden="true"` e não cobre o título do mapa nem é cortado (encoste-o no canto da própria caixa da etapa). [pedido: "mostrar o mapa da Factory"]

## Context
`TesteSimples.tsx` escolhe o registro do percurso e relê o GET; `Fluxo.tsx` desenha o balão e a lista da etapa; `fluxo.css` posiciona o balão. Mudança mínima, sem texto novo e sem arquivo novo em `src`. O teste novo já está escrito: leia-o primeiro. `tests/e2e/teste-simples-percurso.spec.ts` tem de continuar verde.

## Goal
O percurso mostra só o registro certo, com prova, sem releitura eterna.

## Bordas
- entrada: n/a — sem entrada nova
- legado: eval_2 — os testes anteriores do percurso e do mapa seguem verdes
- colisao: tests/e2e/teste-simples-percurso-consertos.spec.ts — registro ocupado de outra aba
- tempo: tests/e2e/teste-simples-percurso-consertos.spec.ts — registro velho
- falha: tests/e2e/teste-simples-percurso-consertos.spec.ts — registro que ficou preso
- real: n/a — GET e POST simulados; a tela é conferida depois

## Vermelho na base
`tests/e2e/teste-simples-percurso-consertos.spec.ts`: os defeitos que a folha conserta.

## Success Criteria

```bash
# eval_1: tipos
eval_1() {
  test -f tests/e2e/teste-simples-percurso-consertos.spec.ts && npm run typecheck
}

# eval_2: telas tocadas
eval_2() {
  npm run build && npx playwright test tests/e2e/teste-simples-percurso-consertos.spec.ts tests/e2e/teste-simples-percurso.spec.ts tests/e2e/teste-simples-desligado.spec.ts tests/e2e/fluxo.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "consertos na tela e testes anteriores"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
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

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Duda | agentspec:test:test-generator
- worker: Rui | frontend-developer
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes para passarem
- marcar etapa sem registro

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
