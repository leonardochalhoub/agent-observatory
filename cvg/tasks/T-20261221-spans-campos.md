---
id: T-20261221-spans-campos
title: "Cada passo de um trace traz papel, modelo, esforço, temperatura e tokens por tipo"
titulo: "Passos do trace com modelo, esforço e temperatura"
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
  - src/server/spans.ts
  - src/server/metrics.ts
creates_paths:
  - tests/unit/spans-campos.spec.ts
source_note: "F15a folha 1a: campos dos spans (papel, modelo, esforço, temperatura, tokens por tipo, ferramenta, erro)"
created: 2026-12-21T22:00:00Z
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
signed_off_at: 2026-12-22T00:41:49Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-22T00:47:59Z
evidence_refs: []

tests:
  paths:
    - tests/unit/spans-campos.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:6d2ecb8197b135beaa940e72a6fd95170723c94d48f251e35a6ec1b9b54954af
accepted_tier: 1
accepted_attempt_id: c04bfa1d-4f5c-496a-82f4-eb3d964ba432
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6d2ecb8197b135beaa940e72a6fd95170723c94d48f251e35a6ec1b9b54954af
acceptance_record_digest: sha256:cba6532011e7dfa1097815fd94b6421ff0a923180ff5f3430ef9a9072e7508b0
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Passos do trace com modelo, esforço e temperatura

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — Cada passo de `agente` (de `runSpans`, em `src/server/spans.ts`) ganha `papel` (o `papel` do nó: supervisor, worker, sub-worker, juiz...), `model` (o modelo do nó, ou null), `effort` (o esforço do nó, ou null) e `temperature`: texto de `temperature(model, provider)` de `src/lib/temperature.ts` (provider "codex" quando a fonte da execução é `codex`), nunca vazio ("não registrado" sem modelo) [pedido: "de todas as atividades de todos os agentes"]
- **B-2** — Cada passo de `modelo` ganha `model` (redigido, ou null), `effort` (o da chamada, null quando a fonte não trouxe: nunca presumido), `tokensBy` `{ input, output, cacheWrite, cacheRead }` (cacheWrite = escrita curta + longa; null só quando as duas são null) e `fonte` (`arquivo:linha` da chamada), e `temperature` (texto, como em B-1). Para isso `callSpans` em `src/server/metrics.ts` devolve também `effort`, `fonte` e `tokensBy` [pedido: "as estatísticas, o que mais você achar útil"]
- **B-3** — Cada passo de `ferramenta` ganha `tool` (o nome redigido, ou null) e `error` (true quando o resultado pareado tem erro; false nos demais). `status` e o resto do passo não mudam [pedido: "de todas as atividades de todos os agentes"]
- **B-4** — A soma de `tokensBy` (input + output + cacheWrite + cacheRead) dos passos de modelo de `passos(db, raiz)` é igual a `total.tokens.total`, e a soma de `nanoUsd` é igual a `total.nanoUsd`; nenhum campo existente dos passos muda de valor, de nome ou de tipo (`temperature` do passo de julgamento segue o número que era) [pedido: "estatísticas"]

## Context
`runSpans` monta a lista a partir de `runTree` (cada nó já traz `papel`, `model`, `effort`, `source`) e de `callSpans`, que hoje devolve só `id, ts, model, purpose, tokens, nanoUsd`. O tipo `Call` (metrics.ts) já tem `effort`, `fonte` e `tokens` por categoria (`input, output, cacheWriteShort, cacheWriteLong, cacheRead`). `src/lib/temperature.ts` é puro e só lido. Os campos novos são todos opcionais no tipo `Span`; nada na interface (src/components) muda nesta folha. A API `/api/runs/<id>/spans` já devolve o que `passos` devolve.

## Goal
Todo agente (supervisor, worker, sub-worker, juiz) e cada chamada de modelo ou ferramenta de um trace têm os dados que a aba Traces mostra, e a soma bate com a execução.

## Mensagens esperadas na base (medidas antes do bind)
- `spans-campos` SC-1..SC-5 falham na base com asserção: `expected [ …(4) ] to deeply equal` com `undefined` nos campos novos (papel, model, effort, temperature, tokensBy, tool, error).

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: modelo null no agente ou na chamada: `temperature` "não registrado" e `model` null (SC-5, eval_1)
- legado: os testes de spans seguem verdes (tests/unit/spans.spec.ts, span-kinds, span-detail, span-bars, span-filter, abrir-trace; eval_2)
- colisao: n/a — função pura de leitura
- tempo: n/a — sem relógio
- falha: n/a — campo ausente na fonte vira null, nunca inventado (SC-2: esforço null)
- real: n/a — conferido pelo supervisor na prévia

## Success Criteria

```bash
# eval_1: os campos novos e a soma
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/spans-campos.spec.ts && npx vitest run tests/unit/spans-campos.spec.ts; }
# eval_2: guarda dos testes de passos e tipos
eval_2() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/spans-campos.spec.ts && npx vitest run tests/unit/spans.spec.ts tests/unit/span-kinds.spec.ts tests/unit/span-detail.spec.ts tests/unit/span-detail-run.spec.ts tests/unit/span-bars.spec.ts tests/unit/span-filter.spec.ts tests/unit/abrir-trace.spec.ts tests/unit/total-handoff.spec.ts tests/unit/custo-compactacao.spec.ts && npm run typecheck; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "campos novos dos passos e soma igual à da execução"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "guarda: testes de passos antigos e typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 120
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
- worker: Fio | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/spans-campos.spec.ts` ou qualquer outro teste
- mexer em `src/components/*`, em `src/lib/temperature.ts` ou renomear campo que já existe

## Do-Not-Touch
- `src/components/*`, `src/lib/*`, os testes

## Open Questions
(none)
