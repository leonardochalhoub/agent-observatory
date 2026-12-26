---
id: T-20261222-gaveta-descricao
title: "Gaveta da história mostra a descrição formatada"
titulo: "Gaveta da história mostra a descrição formatada"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: especialista-telas
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Agile.tsx
  - src/components/Conversa.tsx
  - src/components/agile.css
creates_paths: []
source_note: "Gaveta da história, tarefa 249"
created: 2026-12-26T05:30:00Z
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
signed_off_by: supervisor:Heloísa
signed_off_at: 2026-12-26T05:35:26Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T05:42:18Z
evidence_refs: []

tests:
  na: "teste do supervisor (caso HG-12 em tests/e2e/historia-na-gaveta.spec.ts), commitado antes do bind"
signed_off_sig: hmac-sha256-v3:705d1b9b:dcdbf865a9678d5c04ce94e8c9346c52463d534672993e9bf2c1d0259d74234c
accepted_tier: 1
accepted_attempt_id: ef21e746-6ba7-4618-8c71-e12b79469888
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:dcdbf865a9678d5c04ce94e8c9346c52463d534672993e9bf2c1d0259d74234c
acceptance_record_digest: sha256:7e564b1b0ca51d70d0a0b22c08a3c4181d2accdadb2a42b3f6ddf1c609e9acac
---

Papel: worker Rui | especialista-telas.

# Gaveta da história mostra a descrição formatada

## Pedido do dono

> "Ela precisa sair formatada, como na página da tarefa"

## Behavior

- **B-1** — GIVEN uma descrição com negrito e lista WHEN a gaveta abre THEN ela sai formatada, sem asteriscos nem hífens crus, com o mesmo componente da conversa da página da tarefa (HG-12). [pedido: "Ela precisa sair formatada, como na página da tarefa"]

## Context

- `src/components/Conversa.tsx` já tem o componente `Texto` (negrito, listas, tabelas, código, "Mostrar tudo"). Exporte-o e use em `src/components/Agile.tsx`, no lugar do `<p className="g-descricao">`, com `termo=""`. O estilo `.conversa .texto-item` já vale dentro da gaveta; apague a regra `.g-descricao` de `agile.css`, que fica sem uso.

## Goal

A descrição da gaveta sai formatada como na página da tarefa.

## Bordas

- entrada: sem descrição, segue "sem dado" (eval_2)
- legado: n/a — nenhum dado gravado muda
- colisao: n/a — nada é gravado
- tempo: n/a — sem relógio
- falha: n/a — sem pedido novo ao servidor
- real: n/a — o texto do teste é inventado

## Success Criteria

```bash
# eval_1: tipos e varreduras do repositório
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: só a gaveta, no navegador; build antes e fora da trava
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/historia-na-gaveta.spec.ts -g "HG-(2|12)\b" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e varreduras"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "gaveta: descrição formatada (HG-12) e campos (HG-2)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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
  timeout_minutes: 30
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

- supervisor: Heloísa | agentspec:architect:genai-architect
- worker: Rui | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os três arquivos. A descrição volta a sair crua.

## Observability Hooks

(none)

## Anti-Patterns

- **Don't usar HTML cru** — o texto de fora sai só como elementos do React.
- **Don't escrever outro formatador** — reusar `Texto`.

## Do-Not-Touch

- src/components/TextoDoItem.tsx
- src/lib/tarefa.ts
- src/components/conversa.css

## Open Questions

(nenhuma)
