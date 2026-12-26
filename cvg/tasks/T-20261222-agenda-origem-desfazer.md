---
id: T-20261222-agenda-origem-desfazer
title: "Agenda desfaz na factory de origem"
titulo: "Preserva a factory do aviso de ritual"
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
  - src/components/AgendaDaSprint.tsx
  - tests/e2e/agenda.spec.ts
creates_paths: []
source_note: "F18a agenda-origem-desfazer"
created: 2026-12-26T20:57:52Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/agenda.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:03:17Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1a522278c8465ceed562231dce2ac59bc105ff0f525c18f6f0e6452c00e9ad45
---
Papel: worker Eva | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
A prova focal reproduziu o defeito no SHA da suíte com uma fixture temporária.

## Goal
O aviso de desfazer conserva a origem da ação de ritual após uma troca de factory na Agenda.

## Behavior
- **B-1** — Aceitar um ritual, trocar a factory e clicar em Desfazer deve enviar a mesma factory e a mesma chave da ação original. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — A Agenda continua exibindo o recorte atual depois de desfazer uma ação em outra factory. O aviso continua sujeito ao prazo existente. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas
- entrada: aceite normal de um ritual seguido de troca de factory na barra. (eval_2)
- legado: sem troca de factory, o aviso continua funcionando como antes. (eval_2)
- colisao: duas factories podem usar a mesma chave de ritual. (eval_2)
- tempo: relógio de teste fixo e prazo do aviso preservado. (eval_2)
- falha: erros de POST não devem comunicar sucesso. (eval_2)
- real: n/a — a prova usa apenas dados fictícios.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx tsc --noEmit 2>&1 | tail -40
}
eval_2() {
  export LD_LIBRARY_PATH=042$HOME/miniconda3/envs/dev-env/lib042
  set -o pipefail
  npm run build 2>&1 | tail -40 &&
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agenda.spec.ts -g 'AG-ORIGEM:|AG-3 B-4' 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos da aplicação
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: Origem do Desfazer e guarda de teclado
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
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
