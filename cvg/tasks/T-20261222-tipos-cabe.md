---
id: T-20261222-tipos-cabe
title: "Fazer a tela de tipos caber na janela"
titulo: "Tipos de Tarefas cabe na tela"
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
  - src/components/tipos-de-tarefas.css
  - src/components/TiposDeTarefas.tsx
  - tests/e2e/tipos-tela.spec.ts
creates_paths: []
source_note: "F18a tipos-cabe"
created: 2026-12-25T17:47:31Z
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
accepted_at: 2026-12-25T17:55:16Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tipos-tela.spec.ts
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-25T17:50:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:bec6f8bad13039ef8dc460b150ae201bd023d06430acbbae9843b031a90b9404
accepted_tier: 1
accepted_attempt_id: e35fe82f-fe63-4012-b88a-8efcf73ba01c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bec6f8bad13039ef8dc460b150ae201bd023d06430acbbae9843b031a90b9404
acceptance_record_digest: sha256:34639c68964952a2e5bb0535c43c6322d8686447f50e438743d9959611cf2d70
---
Papel: worker Davi | especialista-telas.

# Tipos de Tarefas cabe na tela

## Pedido do dono
- "você fala sobre tipo de tarefa. não temos uma tabela para isso. Crie, já com metadados completos, e adicione uma opção Tipos de Tarefas dentro do menu"

## Contrato
- Só `src/components/tipos-de-tarefas.css` (e, se preciso, `src/components/TiposDeTarefas.tsx`). O teste TT-10 já está escrito.

## Context
- A tela entrou no PR 504; com 17 tipos a página passa de 900 px. Há um botão de mostrar mais em `tipos-mais`.

## Behavior
- **B-1** — Com 17 tipos, a 1272 × 649 a página não rola: a lista e o detalhe rolam por dentro, e o último tipo se alcança (spec R-6) [pedido: "Tipos de Tarefas dentro do menu"]

## Bordas
- entrada: n/a — só estilo
- legado: os testes TT-1 a TT-9 seguem passando (eval_2)
- colisao: n/a — só estilo
- tempo: n/a — sem data
- falha: n/a — sem gravação
- real: n/a — conferido na prévia com 17 tipos, depois da entrega

## Goal
A tela cabe em 1272 × 649 com a tabela real.

## Success Criteria

```bash
# eval_1: tipos
eval_1() {
  set -o pipefail
  timeout 120 npx vitest run tests/unit/tipos-tela.spec.ts 2>&1 | tail -20 || return 1
}
# eval_2: tela (B-1)
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tipos-tela.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "unidade da tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "com 17 tipos a página não rola a 1272 x 649"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Rollback Plan
- Reverter o CSS. Nada grava.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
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
