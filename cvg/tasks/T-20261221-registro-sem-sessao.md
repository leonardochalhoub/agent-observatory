---
id: T-20261221-registro-sem-sessao
title: "o registro da fábrica sem título se chama 'Registro da fábrica sem sessão' no detalhe"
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
  - src/server/label.ts
  - tests/unit/exec-lista.spec.ts
creates_paths: []
source_note: "F12b: sem sessão real o registro da fábrica aparece no detalhe, não como linha"
created: 2026-12-21T05:53:55Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T07:07:44Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T07:11:51Z
evidence_refs: []

tests:
  paths:
    - tests/unit/exec-lista.spec.ts
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a68ab4a4dd840994e1f4fc3eb9b4cf77f84b3b217c7e7a261966e7e1714f24ed
signed_off_sig: hmac-sha256-v3:705d1b9b:a68ab4a4dd840994e1f4fc3eb9b4cf77f84b3b217c7e7a261966e7e1714f24ed
accepted_tier: 1
accepted_attempt_id: eacbeb76-a58f-4f8b-bd78-93ea234dffcc
acceptance_record_digest: sha256:9520cd1ab3997a306ed624e24b79ad4d4513832f3d5bd310a1235ec7b3a137db
---

Papel: worker Nina | agentspec:python:python-developer; leia a definição dele e atue como tal.

# o registro da fábrica sem título se chama "Registro da fábrica sem sessão" no detalhe

## Pedido do dono
temos muitos workers soltos, e modelo não declarado. está estranho isso. sua orientação é usar um supervisor que receba tarefas e envie para workers especialistas, que podem chamar outros workers especialistas

## Behavior
- **B-1** — em `labelOf` (`src/server/label.ts`), o supervisor da Fábrica (`source: "fabrica"` e `name: "supervisor"`) sem título nem pedido leva "Registro da fábrica sem sessão" no lugar de "Fábrica" no nome de reserva (`Registro da fábrica sem sessão · <repo> · <data>`); o supervisor com título segue com o título, e executor e juiz da Fábrica, Claude e Codex seguem com o nome de reserva de antes [pedido: "modelo não declarado"]

## Testes antigos
`tests/unit/exec-lista.spec.ts` esperava "Fábrica · p · 13/12/2026 23:30:00" para o supervisor da Fábrica sem título (linha 29); a asserção já foi migrada para o texto novo, e uma nova prova que executor da Fábrica segue "Fábrica · …" (nenhuma asserção de dado foi retirada). Nenhum e2e cita o nome de reserva da Fábrica.

## Context
A folha anterior (PR 209) tirou a linha `fabrica_role` da lista; ela só abre por id (detalhe). Sem sessão real a ligar, o detalhe mostrava "Fábrica · repo · data", sem dizer o que era. Esta folha dá o nome que o coordenador pediu. Limite conhecido: a linha, quando a sessão real existe, também só abre por id e leva o mesmo nome; o painel não a mostra na lista.

## Goal
O detalhe do registro da fábrica diz o que é: registro sem sessão.

## Bordas
- entrada: n/a — função pura sobre campos já lidos
- legado: nome de reserva de executor, juiz, Claude e Codex igual ao de antes (tests/unit/exec-lista.spec.ts)
- colisao: n/a — o título da Fábrica continua vencendo o nome de reserva (tests/unit/exec-lista.spec.ts)
- tempo: n/a — o nome não depende de tempo
- falha: n/a — sem data o nome de reserva já não leva a data (tests/unit/exec-lista.spec.ts)
- real: n/a — a prévia mostra o texto no detalhe, no relatório da F12b

## Success Criteria

```bash
# eval_1: o teste migrado da folha. Na base falha na asserção do rótulo (esperava "Registro da fábrica sem sessão · p · …", veio "Fábrica · p · …").
eval_1() {
  test -f tests/unit/exec-lista.spec.ts && npx vitest run tests/unit/exec-lista.spec.ts
}
# eval_2: guarda da área (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/fabrica.spec.ts tests/unit/fabrica-absorvido.spec.ts tests/unit/dados.spec.ts tests/unit/tree.spec.ts tests/unit/papel.spec.ts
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
    description: "supervisor da Fábrica sem título leva o nome Registro da fábrica sem sessão; os demais nomes de reserva não mudam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "guarda: testes da área seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
  - id: eval_3
    description: "guarda: typecheck"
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
  produce: [code, tests]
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
eval_1
eval_2
eval_3
```

## Rollback Plan

Reverter `label.ts`; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- mudar o título da Fábrica, o nome de executor e juiz ou a ordem do rótulo
- cor nova fixa ou texto de mensagem real em fixture

## Do-Not-Touch
- os demais testes existentes

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
