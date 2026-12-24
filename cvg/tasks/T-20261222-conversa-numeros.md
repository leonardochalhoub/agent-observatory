---
id: T-20261222-conversa-numeros
title: "Conversa: números arredondados e no padrão do idioma"
titulo: "Conversa: números"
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
  - src/lib/conversa.ts
  - src/components/Conversa.tsx
  - tests/unit/conversa-na-tarefa.spec.ts
creates_paths: []
source_note: "F18a conversa-numeros"
created: 2026-12-24T15:26:16Z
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
accepted_at: 2026-12-24T15:38:16Z
evidence_refs: []

tests:
  paths:
    - tests/unit/conversa-na-tarefa.spec.ts
signed_off: true
signed_off_by: supervisor:Lúcia
signed_off_at: 2026-12-24T15:30:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ae699bf87d70eb9f4b1b6d327e1c656d0cd04de8603458e484c1d128466c7142
accepted_tier: 1
accepted_attempt_id: 4338da15-7b3c-4425-bd51-caaf1b5f3518
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ae699bf87d70eb9f4b1b6d327e1c656d0cd04de8603458e484c1d128466c7142
acceptance_record_digest: sha256:93ad1d1319b92821e7178fc71ce757c1d0d3e6f47425c5b68b4a8c215eead694
---
Papel: worker Enzo | especialista-telas; leia a definição dela e atue como tal.

# Os números da aba Conversa saem arredondados e no padrão do idioma

## Goal
Na aba Conversa nenhum número aparece cru: minutos arredondados e contagens com o separador do idioma.

## Context
Em Detalhes aparece "medido: 21 partes, 16.857142857142858 min cada, em média"; a aba Agile já mostra o mesmo dado arredondado (`Agile.tsx`, perto da linha 207). As contas estão em `src/lib/conversa.ts`.

## Pedido do dono
"um número sem arredondar em Detalhes": o certo é "17 min cada, em média".

## Behavior
- **B-1** — Os minutos dos pontos saem arredondados (`Math.round`) e, como a contagem de partes, no padrão do idioma; "1 parte" contra "{n} partes" continua escolhido pelo número [pedido: "17 min cada, em média"]
- **B-2** — Os números de "Mostrar mais {n} de {total}", ", {n} vezes" e "Mostrar os {n}" saem no padrão do idioma: 1500 é "1.500" em pt e es e "1,500" em inglês [pedido: "um número sem arredondar em Detalhes"]

## Onde mexer (arquivo e função)
1. `src/lib/conversa.ts`: `textoDosPontos` e `rotuloMais`. Siga o que os vizinhos de `src/lib` já fazem para número (`toLocaleString(localAtual(), { useGrouping: "always" })`, como em `src/lib/dias.ts`); não crie função nova sem precisar.
2. `src/components/Conversa.tsx`: ", {n} vezes" e "Mostrar os {n}" passam por `int` de `@/components/format`.

## Bordas
- entrada: minutos com casas (16.857142857142858 e 12.4) arredondam (tests/unit/conversa-na-tarefa.spec.ts)
- legado: medido sem as partes continua sem texto (tests/unit/conversa-na-tarefa.spec.ts)
- colisao: n/a — não há nome nem chave nova
- tempo: n/a — não há data nem ordem
- falha: n/a — conta pura, sem I/O
- real: n/a — a SUPERVISORA confere a tarefa na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 120 npx vitest run tests/unit/conversa-na-tarefa.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: o caso de Detalhes que já existe
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && set -o pipefail && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/conversa-na-tarefa.spec.ts -g "A-8:" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "números arredondados e no padrão do idioma (tipos e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "o caso de Detalhes na tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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
  timeout_minutes: 10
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

## Papéis
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Enzo | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
