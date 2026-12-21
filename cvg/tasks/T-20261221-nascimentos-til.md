---
id: T-20261221-nascimentos-til
title: "O registro de nascimento é lido do caminho padrão na máquina real"
titulo: "O registro de nascimento passa a ser lido no caminho padrão"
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
  - src/server/config.ts
  - tests/unit/nascimentos-til.spec.ts
creates_paths: []
source_note: "F10b: o padrão de nascimentos fica com til, a leitura dá ENOENT e o registro vale vazio na máquina real"
created: 2026-12-21T13:05:28Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T13:05:47Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T13:07:46Z
evidence_refs: []


tests:
  paths:
    - tests/unit/nascimentos-til.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:d2807b923853e9c3c26925ecc3a86638e8a6fa60abdeab81c30a7ffec3fe7890
accepted_tier: 1
accepted_attempt_id: dc13906c-65ec-4adf-88f6-acffb7444035
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d2807b923853e9c3c26925ecc3a86638e8a6fa60abdeab81c30a7ffec3fe7890
acceptance_record_digest: sha256:aa15eccff777b52671c952621f70d45522a1a749013556f15b24ea5a626b5c62
---

Papel: worker Eva | agentspec:python:python-developer; leia a definição dela e atue como tal.

# O registro de nascimento passa a ser lido no caminho padrão

## Pedido do dono
nenhum agente fica sem nome e sem papel; do jeito que está é linguagem de máquina, não dá pra entender o que é cada execução; se for preciso que outras fontes ajustem seus textos, use a /fabrica, monte spec e faça atualização global

## Behavior
- **B-1** — O caminho padrão de `nascimentos` sai de `loadConfig` com `~` expandido para a pasta do usuário, como o valor dado no arquivo; `null` segue desligando [pedido: "faça atualização global"]
- **B-2** — Os outros padrões opcionais (`codex_state` nulo, `orca_bin` = `orca`) não mudam [pedido: "faça atualização global"]

## Context
`optional` (src/server/config.ts) aplica `home()` só ao valor dado, não ao padrão; o padrão de `nascimentos` é `~/.local/state/fabrica/nascimentos.jsonl`. Na máquina real o til ficava, `lerNascimentos` dava ENOENT e valia vazio: o nascimento não ligava nem dava especialista.

## Goal
O padrão do registro de nascimento aponta para a pasta real do usuário.

## Mensagens esperadas na base (medidas antes do bind)
- `nascimentos-til` N-1: `expected '~/.local/state/fabrica/nascimentos.js…' to be '/home/…/.local/state/fabrica/nascimentos.jsonl'`; N-2 é guarda (já passa).

## Bordas
- entrada: valor dado com til e `null` (tests/unit/nascimentos-til.spec.ts, eval_1)
- legado: config sem a chave usa o padrão (nascimentos-til.spec.ts, eval_1)
- colisao: n/a — um só caminho
- tempo: n/a — leitura de config
- falha: arquivo ausente segue valendo vazio (ligar-por-nascimento.spec.ts, eval_2)
- real: n/a — conferido pelo supervisor na prévia, contando executores sem especialista

## Success Criteria

```bash
# eval_1: padrão expandido
eval_1() {
  test -f tests/unit/nascimentos-til.spec.ts && npx vitest run tests/unit/nascimentos-til.spec.ts
}
# eval_2: guarda do nascimento e da config (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/ligar-por-nascimento.spec.ts tests/unit/especialista-do-registro.spec.ts
}
# eval_3: tipos
eval_3() {
  npm run typecheck
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o padrão de nascimentos sai sem til"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 20
  - id: eval_2
    description: "guarda: nascimento e config seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 30
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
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
eval_2
eval_3
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Eva | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter config.ts; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/nascimentos-til.spec.ts`
- mudar a leitura do registro (derive.ts) ou outros campos da config

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, os testes e2e antigos

## Open Questions
(none)
