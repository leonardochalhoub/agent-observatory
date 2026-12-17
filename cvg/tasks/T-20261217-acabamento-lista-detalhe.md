---
id: T-20261217-acabamento-lista-detalhe
title: "Rótulo Buscar numa linha e contexto máximo uma vez só"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Detail.tsx
  - src/components/Runs.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, entram junto do bind"
source_note: "(none)"
created: 2026-12-17T07:00:00Z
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
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-17T11:49:57Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T12:24:45Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:2829237104e6bbf9f68f1fa34c6e7dd59cf93a8e464138300ea96ed56db488d0
accepted_tier: 1
accepted_attempt_id: 71313673-b1ab-485f-81e5-cc205f21d484
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2829237104e6bbf9f68f1fa34c6e7dd59cf93a8e464138300ea96ed56db488d0
acceptance_record_digest: sha256:56e250990f92aca1056bc0da84b833d777c5b4af33446f624f8d6baf6ffbdbe0
---

# "Rótulo Buscar numa linha e contexto máximo uma vez só"

> **Why:** Na coluna de 320 px da lista, o rótulo "Buscar" quebra em duas linhas (o texto parte no meio), e o painel de detalhe mostra o "contexto máximo" duas vezes: no resumo "Só este agente" e de novo na aba Contexto, o que fere a regra do dono de não repetir dado.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O rótulo "Buscar" ocupa uma linha só, acima do campo, a 1440 (coluna de 320 px) e a 390; o painel de detalhe mostra o "contexto máximo" uma vez só, no resumo "Só este agente" (o `AgentCard`), em qualquer aba. Pronto quando eval_1 passa.

## Context

Leia `src/components/Runs.tsx` (o `<label>` do campo de busca em `.run-filtros`), `src/components/Detail.tsx` (o painel da aba `contexto`, que repete "Contexto máximo:") e `src/app/globals.css` (`.run-filtros`). Não edite testes; não rode npm nem npx.

1. **Runs.tsx**: o `<label>` que contém "Buscar" e o campo de busca ganha `className="busca"`.
2. **globals.css**: `.run-filtros label.busca { flex: 1 1 100%; flex-direction: column; align-items: stretch; gap: 4px; white-space: nowrap; }` e `.run-filtros label.busca input[type="search"] { width: 100%; min-width: 0; }`: o rótulo vai acima do campo e nunca quebra.
3. **Detail.tsx**: na aba `contexto`, apague o parágrafo `Contexto máximo: …` (com o `Num` do campo `contexto` e o selo de `marcaContexto`); fica só a lista de partes. Remova o import `marcaContexto` se ele não for mais usado. O `AgentCard` (resumo "Só este agente") não muda: é lá que o contexto máximo fica, com a procedência e o selo >200k.

## Pedido do dono

"fica numa linha só na coluna de 320 px" "nada de dado duplicado" "a aba Contexto não o repete"

## Behavior

- **B-1** [pedido: "fica numa linha só na coluna de 320 px"] — THEN a 1440 (com a execução aberta e a lista em 320 px) e a 390, o texto do rótulo "Buscar" ocupa uma linha e o campo continua acessível pelo nome "Buscar" (A-1).
- **B-2** [pedido: "nada de dado duplicado"] — THEN com o detalhe aberto em qualquer aba o texto "contexto máximo" aparece uma vez só no painel, no resumo "Só este agente" (A-2), e sem contexto registrado esse texto diz "não registrado" uma vez só (A-3).
- **B-3** [pedido: "a aba Contexto não o repete"] — THEN a aba Contexto não tem o campo `contexto` clicável: ele existe uma vez só no painel, no `card-own` (A-2).

## Testes por comportamento

Base (mensagem medida em 2771c3c): A-1 1440 (run) `expect(received).toBe(expected)`, Expected 1, Received 2; A-2 `aba contexto`, Expected length 1, Received length 2 (["contexto máximo", "Contexto máximo"]); A-3 `toHaveLength`, Expected length 1, Received length 2. A-1 a 390 e a 1440 só na lista passam na base (regressão). Verdes no protótipo: acabamento-lista-detalhe (5).

Migração dos e2e antigos (no patch de testes): `contexto-fonte` C2 ("o contexto máximo da aba Contexto aponta a chamada") passa a provar a procedência do número do `card-own` com o painel na aba Contexto (a aba não tem mais o número); `detalhe-b` B-4 (marca "acima de 200k") passa a conferir a marca `>200k` no `card-own` e a ausência dela na aba Contexto. Sem a migração, no protótipo C2 falhava com `Expected: "30.640"` (element(s) not found) e B-4 com `Expected substring: "acima de 200k"`; os dois testes migrados passam também na base (regressão).

## Bordas

- entrada: título e projeto enormes não estouram a coluna de 320 px (tests/e2e/execucoes-lista.spec.ts)
- legado: sem contexto registrado o resumo diz "não registrado" (tests/e2e/contexto-fonte.spec.ts)
- colisao: n/a — só apresentação
- tempo: n/a — sem E/S nova
- falha: n/a — sem E/S nova
- real: tests/e2e/acabamento-lista-detalhe.spec.ts

## Rótulos

- run-filtros
- card-own

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/acabamento-lista-detalhe.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/acabamento-lista-detalhe.spec.ts tests/e2e/contexto-fonte.spec.ts tests/e2e/detalhe-b.spec.ts tests/e2e/detalhe-abas.spec.ts tests/e2e/execucoes-filtros.spec.ts tests/e2e/visual-geral.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Observability Hooks

- Screenshot da execução 77 a 1440 com o detalhe aberto: o rótulo Buscar numa linha e o contexto máximo uma vez.

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.
- Não remova o contexto máximo do `AgentCard`.

## Do-Not-Touch

- tests/
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)

