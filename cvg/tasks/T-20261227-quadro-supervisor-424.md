---
id: T-20261227-quadro-supervisor-424
title: "tarefa em andamento sempre numa etapa do fluxo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/fluxo.ts
  - src/lib/fluxo.ts
  - src/components/Fluxo.tsx
  - src/components/fluxo.css
  - src/i18n/fluxo.json
  - tests/unit/fluxo.spec.ts
  - tests/e2e/fluxo.spec.ts
  - tests/e2e/sigla.spec.ts
creates_paths:
  - tests/unit/fluxo-supervisor.spec.ts
source_note: "tarefa 424"
created: 2026-12-27T18:25:00Z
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
signed_off_by: supervisor:Gael
signed_off_at: 2026-12-27T18:12:39Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T18:20:14Z
evidence_refs: []

titulo: "Mostrar no fluxo a tarefa que está só com o SUPERVISOR"
tests:
  paths:
    - tests/unit/fluxo-supervisor.spec.ts
    - tests/unit/fluxo.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:fe3ae4723d1518e34a73fa86f14ee7dd1be322f01f3123d58cb7b13c2d865ff5
accepted_tier: 1
accepted_attempt_id: e0205f8a-b671-4675-b601-af8ecf5a4251
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fe3ae4723d1518e34a73fa86f14ee7dd1be322f01f3123d58cb7b13c2d865ff5
acceptance_record_digest: sha256:2e36f96bdb40bde1e89a6b472d606cddef9db0cad7c57395da5c5cbc89687656
---
Papel: worker Nina | especialista-telas.

## Pedido do dono
"a tarefa estã em andamento supervisor, mas sumiu do quadro em factories" (27/12).

## Behavior
- **B-1** — `src/lib/fluxo.ts`: `ETAPAS` ganha `"supervisor"`. `src/server/fluxo.ts`: o conjunto das tarefas em andamento é `contas.tarefas` com `estado === "in_progress"`, da factory pedida e que cruzam o período (`cruza(intervalos(t, agora.getTime()), from.getTime(), to.getTime())`, de `../lib/tarefas-lista`, a mesma conta do total em `server/factories.ts`; confira os argumentos lá). [pedido: "a tarefa estã em andamento supervisor"]
- **B-2** — Cada tarefa desse conjunto vai para UMA só entre `implementa`, `verifica`, `evidencia`, `pr` e `supervisor`; cada lista tem um item por tarefa e `n` é o tamanho dela. Os passos vêm de `agoraDasTarefas(db, lerPassos().passos)` (de `./agora`; não mais dos cartões do quadro, que tiram as tarefas em Revisão). Com passos em mais de uma etapa, vale a primeira na ordem `escrevendo`, `conferindo`, `testando`, `entregando`; o item leva o título do passo, o `desde` mais antigo e os nomes de `worker` e `especialista` daquela etapa sem repetir, juntos por ", " (`null` se nenhum). Passo de tarefa fora do conjunto não conta. [pedido: "sumiu do quadro"]
- **B-3** — Tarefa do conjunto sem passo, ou só com `fila`, vai para `supervisor` (item com o título da tarefa, `worker`, `especialista` e `desde` nulos). Com a pasta de passos `ausente`, `implementa` a `pr` seguem sem dado e `supervisor` leva todas; com registro `parcial`, `supervisor` segue a mesma regra `comFalha` das outras; sem tarefas do Orca, todas sem dado. [pedido: "em andamento supervisor"]
- **B-4** — `src/components/Fluxo.tsx`: botão `data-testid="fluxo-etapa-supervisor"`, classe `fluxo-supervisor`, FORA de `.fluxo-rola` (entre `.fluxo-cab` e o mapa), só sem `percurso` e com o mapa aberto e carregado. Mostra `t("Com o SUPERVISOR")`, `t("em andamento, sem passo gravado que diga a fase")` e o `Numero` com `["tarefa", "tarefas"]`; o clique abre a mesma lista das outras etapas, com o título "Com o SUPERVISOR" (hoje `nomeDaEtapa` cai em "Lições"). Unidades: implementa `["tarefa no laço", "tarefas no laço"]`, evidencia `["tarefa em teste", "tarefas em teste"]`. CSS em `fluxo.css`: largura total, borda `var(--fluxo-agente)`, texto que quebra em 390 px, altura mínima 44px, só tokens de cor. [pedido: "sumiu do quadro em factories"]

## Context
Textos novos em `src/i18n/fluxo.json` como `"pt": ["es", "en"]` (se a chave já existir em outro JSON de `src/i18n`, não repita; tire as chaves que ficarem sem uso). Teste novo `tests/unit/fluxo-supervisor.spec.ts` (vitest; reaproveite a cena de `tests/unit/fluxo.spec.ts`, dados inventados) cobre: sem passo vai para supervisor; só `fila` idem; duas folhas `escrevendo` e uma `testando` da mesma tarefa contam 1 em implementa e 0 nas outras; a soma das cinco etapas é o número de tarefas `in_progress` de `factories(...)`; pasta ausente; passo de tarefa `needs_you` não conta. Ajuste os números de `tests/unit/fluxo.spec.ts` à regra nova sem tirar casos. Nos e2e `fluxo.spec.ts` e `sigla.spec.ts` só acrescente "supervisor" às respostas inventadas e os textos novos; NÃO rode Playwright nem `npm run build`.

## Goal
A soma das etapas em andamento é o total "tarefas em andamento".

## Bordas
- entrada: tests/unit/fluxo-supervisor.spec.ts — sem passo e só fila
- legado: tests/unit/fluxo.spec.ts — cena antiga na regra nova
- colisao: eval_1 — chave de idioma sem repetição
- tempo: tests/unit/fluxo-supervisor.spec.ts — relógio fixo, período
- falha: tests/unit/fluxo-supervisor.spec.ts — pasta de passos ausente
- real: n/a — conferido uma vez no fim, em cópia temporária dos dados

## Success Criteria

```bash
# eval_1: tipos, unidade e idioma
eval_1() {
  test -f tests/unit/fluxo-supervisor.spec.ts && grep -q '"supervisor"' src/lib/fluxo.ts && grep -q 'fluxo-etapa-supervisor\|botao("supervisor")' src/components/Fluxo.tsx && npm run typecheck && npx vitest run tests/unit/fluxo-supervisor.spec.ts tests/unit/fluxo.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 12
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Gael | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- inventar fase para tarefa sem passo gravado

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
