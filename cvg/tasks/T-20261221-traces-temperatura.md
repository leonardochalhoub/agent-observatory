---
id: T-20261221-traces-temperatura
title: "A aba Traces mostra a temperatura de cada trace na linha e no cartão"
titulo: "Temperatura na aba Traces"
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
  - src/components/Traces.tsx
creates_paths:
  - tests/e2e/traces-temperatura.spec.ts
source_note: "F15a folha 7: temperatura sempre visível na lista de traces"
created: 2026-12-21T23:00:00Z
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
evidence_refs: []

tests:
  paths:
    - tests/e2e/traces-temperatura.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T06:04:55Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fa9a390fda59998fb41f026a4aa810f62f05256cb33ed2498412fdd9515316b3
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-22T06:48:46Z
accepted_tier: 1
accepted_attempt_id: c5bab380-bca0-415a-8855-3b258ebae978
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fa9a390fda59998fb41f026a4aa810f62f05256cb33ed2498412fdd9515316b3
acceptance_record_digest: sha256:5107981792fcc74b8c8be2e98814f4ed74d826ea7ffc3b03e54c7a850230e8da
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Temperatura na aba Traces

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes (e a temperatura sempre visível, de qualquer agente)

## Behavior
- **B-1** — Em `src/components/Traces.tsx`, a célula de modelo de cada linha da tabela e o cartão de 390 px mostram, além de `modelo · esforço`, um elemento `data-testid="trace-temperatura"` com o texto `temperatura: <t.temperature>` (o texto já vem pronto da API, inclusive `não registrado`) [pedido: "temperatura sempre visível"]
- **B-2** — Nada mais muda: o cabeçalho segue `Modelo · esforço`, `modelo · esforço` segue no mesmo texto, sem rolagem lateral a 390 [pedido: "temperatura sempre visível"]

## Context
`TraceRow.temperature` (string) já vem em `/api/traces`; a lista não o mostrava. `modelo(t)` em `Traces.tsx` monta `modelo · esforço` e é usado na linha e no cartão.

## Goal
O dono vê a temperatura de cada trace sem abrir nada.

## Mensagens esperadas na base (medidas antes do bind)
- `traces-temperatura` TTP-1 e TTP-2 falham na base: `Error: expect(locator).toHaveText(expected) failed` / `Expected: "temperatura: 1,0 · padrão fixo da API"` / `element(s) not found`.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: temperatura `não registrado` aparece como texto (TTP-1, eval_1)
- legado: tabela e filtros seguem iguais (eval_2)
- colisao: n/a — texto vindo da mesma linha
- tempo: n/a — sem relógio
- falha: n/a — o campo é sempre string na API
- real: tests/e2e/traces-temperatura.spec.ts TTP-2 (390 px) e capturas do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: a temperatura
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-temperatura.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-temperatura.spec.ts; }
# eval_2: guarda da tabela e dos filtros, mais typecheck
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-temperatura.spec.ts && npm run typecheck && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-tabela.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/traces-estatisticas.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "temperatura na linha e no cartão"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 150
  - id: eval_2
    description: "guarda: tabela, filtros, estatísticas e typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 150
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
- editar `tests/e2e/traces-temperatura.spec.ts` ou qualquer outro teste
- mudar `src/server/*`, os filtros, a tabela ou cor fixa nova

## Do-Not-Touch
- `src/server/*`, `src/lib/*`, os testes

## Open Questions
(none)
