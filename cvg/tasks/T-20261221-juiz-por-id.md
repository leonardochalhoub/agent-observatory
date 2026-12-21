---
id: T-20261221-juiz-por-id
title: "O juiz abre por id também quando o pai vem por `participated`"
titulo: "Juiz abre por id com pai por participated"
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
  - src/server/metrics.ts
creates_paths:
  - tests/unit/juiz-por-id.spec.ts
source_note: "F11 folha 3c: pendência da F9a (juiz com pai só por participated não abria por id)"
created: 2026-12-21T14:00:00Z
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
signed_off_at: 2026-12-21T22:15:11Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T22:23:32Z
evidence_refs: []

tests:
  paths:
    - tests/unit/juiz-por-id.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:7005f65f069454f545a1e6c2a6c5159c63a23664dfc9ef6dad97f043dadf3105
accepted_tier: 1
accepted_attempt_id: 3cf3e70a-a2dc-4732-b994-4c00db07f6dd
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7005f65f069454f545a1e6c2a6c5159c63a23664dfc9ef6dad97f043dadf3105
acceptance_record_digest: sha256:c4a3d345e728b1b80a4f868c9eac4f9973567fc959e3b31c05e0da125253898e
---

Papel: worker Juca | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Juiz abre por id com pai por participated

## Pedido do dono
eu quero ver a nível de task a arquitetura completa. Posso olhar execuções separadas, sim. Mas também quero visão por task

## Behavior
- **B-1** — `listRuns(db, { page: { id } })` abre o juiz cujo pai vem só por aresta `participated` (sem `spawn`): devolve a linha do juiz com `parte` apontando o pai (`id`, `root`, `label`), como já faz com a filha por `spawn`; a aresta `participated` vale em qualquer direção entre o pai e o juiz [pedido: "Posso olhar execuções separadas"]
- **B-2** — Nada mais muda: juiz sem aresta nenhuma e id inexistente seguem devolvendo vazio; a lista paginada não ganha o juiz; a filha por `spawn` segue com `parte` como antes [pedido: "a arquitetura completa"]

## Context
`coordenadora(db, id, fabrica)` em `src/server/metrics.ts` acha o pai só por `SELECT from_id FROM edge WHERE kind = 'spawn' AND to_id = ?`; o juiz (`role = 'judge'`) tem `child` verdadeiro, mas sem `spawn` a `parte` fica indefinida e `runPorId` devolve vazio. `src/lib/graph-layout.ts` (perto da linha 128) já trata `participated` do juiz nos dois sentidos (`e.from === judge ? e.to : e.from`). Na raiz da cadeia (`root`) continue seguindo só `spawn`.

## Goal
O juiz aparece no grafo e abre por id mesmo quando só participou do supervisor.

## Mensagens esperadas na base (medidas antes do bind)
- `juiz-por-id` JI-1 falha na base: `AssertionError: expected [] to deeply equal [ 1 ]`; JI-2 já passa na base (guarda).

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: id inexistente e juiz sem aresta seguem vazios (tests/unit/juiz-por-id.spec.ts, eval_1)
- legado: a filha por spawn segue com `parte` (tests/unit/abrir-filho.spec.ts, eval_2)
- colisao: n/a — leitura do banco, sem escrita
- tempo: n/a — sem relógio
- falha: n/a — sem pai achado devolve vazio como antes
- real: n/a — conferido pelo supervisor na prévia

## Success Criteria

```bash
# eval_1: o juiz abre por id
eval_1() {
  test -f tests/unit/juiz-por-id.spec.ts && npx vitest run tests/unit/juiz-por-id.spec.ts
}
# eval_2: guardas da abertura por id e dos totais
eval_2() {
  test -f tests/unit/juiz-por-id.spec.ts && npx vitest run tests/unit/abrir-filho.spec.ts tests/unit/runs-por-id.spec.ts tests/unit/runs-id-rapido.spec.ts tests/unit/tree.spec.ts
}
# eval_3: tipos
eval_3() {
  npm run typecheck
}
eval_1 && eval_2 && eval_3
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o juiz com pai por participated abre por id"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "guarda: abertura por id e árvores seguem como eram"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 120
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
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Juca | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/juiz-por-id.spec.ts` ou qualquer outro teste
- mudar a lista paginada, `count`, `all` ou totais

## Do-Not-Touch
- `src/components/*.tsx`, `src/lib/*`, os testes

## Open Questions
(none)
