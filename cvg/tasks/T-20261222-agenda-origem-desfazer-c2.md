---
id: T-20261222-agenda-origem-desfazer-c2
title: "Agenda desfaz na factory de origem"
titulo: "Preserva a factory do aviso de ritual"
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
  - src/components/AgendaDaSprint.tsx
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T21:40:19Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:28:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a466b55f258dadca2a38d1fe0e39edc88661e1832c960b79ed2277a1d5582529
accepted_tier: 1
accepted_attempt_id: eb7f4d86-468c-424f-8b1e-8f26eaf177a5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a466b55f258dadca2a38d1fe0e39edc88661e1832c960b79ed2277a1d5582529
acceptance_record_digest: sha256:dd2df1fe97f26a1d3b123f152cfb4ffa41ef7d102f18778c66e8fd5cbd190d4c
---
Papel: worker Eva | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
A prova focal reproduziu o defeito no SHA da suíte com uma fixture temporária.

## Ciclo anterior

- causa: O eval de navegador exportava um caminho com 042 literal e Chromium não encontrava a biblioteca
- correcao: Corrigir a string do ambiente e recuperar o patch cuja prova dirigida passou
- skill: factory-licoes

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
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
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
