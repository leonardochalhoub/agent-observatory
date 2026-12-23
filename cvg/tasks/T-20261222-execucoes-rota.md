---
id: T-20261222-execucoes-rota
title: "A lista de execuções ganha endereço próprio"
titulo: "Endereço da lista de execuções"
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
  - src/components/ThemeButton.tsx
  - src/components/RunTabs.tsx
  - src/components/Timeline.tsx
  - src/components/Graph.tsx
  - tests/e2e/filtro-tarefa.spec.ts
  - tests/e2e/casca.spec.ts
creates_paths:
  - src/app/execucoes/page.tsx
  - tests/e2e/execucoes-rota.spec.ts
source_note: "F18a execucoes-rota"
created: 2026-12-23T04:01:49Z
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
accepted_at: 2026-12-23T04:53:09Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/execucoes-rota.spec.ts
    - tests/e2e/filtro-tarefa.spec.ts
    - tests/e2e/casca.spec.ts
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-23T04:17:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:de366e4addbb23062f1ce3711003e2778eafc46569a533341c3b0a81e0d4abcb
accepted_tier: 1
accepted_attempt_id: fe97bb90-4f1b-42f4-9fec-4e192845a87f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:de366e4addbb23062f1ce3711003e2778eafc46569a533341c3b0a81e0d4abcb
acceptance_record_digest: sha256:254f2ef7626b3adcc87b0fbd44cd7e832e3135c582bb7caa1fd23c917b2e69c8
---
Papel: worker Ugo | especialista-telas; leia a definição dela e atue como tal.

# A lista de execuções ganha endereço próprio

## Pedido do dono
"e uma main page que abre padrão ou se clicar no nome agent-observatory, com um dashboard bem completo sobre as métricas" (20/12). A raiz do site vai ser do Dashboard, que vem na folha seguinte. Esta folha só muda a lista de execuções para `/execucoes`.

## Behavior
- **B-1** — A rota nova `/execucoes` mostra o que a raiz mostra hoje sem `run`: o título "Execuções", o aviso ao vivo e a lista, com os mesmos filtros, inclusive `?tarefa=` [pedido: "uma main page que abre padrão"]
- **B-2** — A aba Execuções leva a `/execucoes` e fica marcada em `/execucoes` e com uma execução aberta (`/?run=…`). A ordem e o nome das abas não mudam [pedido: "uma main page que abre padrão"]
- **B-3** — "← Execuções" e "Voltar às execuções" levam a `/execucoes`, nos três componentes que os têm [pedido: "uma main page que abre padrão"]
- **B-4** — A raiz não muda: sem `run`, segue com a lista até a folha seguinte. Não mexa em `src/app/page.tsx` [pedido: "uma main page que abre padrão"]

## Onde mexer (arquivo e função)
- novo: `src/app/execucoes/page.tsx`, com `<main>`, `h1`, `LiveStatus` e `Runs`, como o ramo sem `run` de `src/app/page.tsx`
- `src/components/ThemeButton.tsx`: `ABAS` e `ativa`. Em `/` (que inclui `/?run=`), a aba marcada é Execuções
- `src/components/RunTabs.tsx` (linhas 88 e 122), `src/components/Timeline.tsx` (linha 53) e `src/components/Graph.tsx` (linha 491): só o `href`

`Runs.tsx` já guarda os filtros no endereço da página em que está: nada a mudar nele.

## Context
Os testes já estão no repositório: `tests/e2e/execucoes-rota.spec.ts` é novo, e os que abriam a lista em `/` já abrem em `/execucoes`. Rode-os primeiro.

## Goal
A lista de execuções abre em `/execucoes`, e a raiz fica livre para o Dashboard.

## Mensagens esperadas na base (medidas em 22/12)
- ER-1 e ER-2: o endereço esperado é `/execucoes`, e o recebido é `/` ou uma página 404
- ER-3: não acha "Tentar de novo" (a página é 404)

## Rótulos
- texto novo: nenhum

## Bordas
- entrada: `/?run=` com número que não existe segue com "Execução não encontrada." e a volta certa (tests/e2e/execucoes-rota.spec.ts, eval_2)
- legado: `/?run=<id>`, usado em links guardados, segue abrindo a execução (tests/e2e/execucoes-rota.spec.ts, eval_2)
- colisao: a aba Execuções é a única marcada com uma execução aberta (tests/e2e/execucoes-rota.spec.ts, eval_2)
- tempo: n/a — nenhuma conta de tempo muda
- falha: a lista sem resposta segue com "Tentar de novo" no endereço novo (tests/e2e/execucoes-rota.spec.ts, eval_2)
- real: n/a — nenhum dado muda, só o endereço

## Success Criteria

```bash
# eval_1: typecheck
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/execucoes-rota.spec.ts && npm run typecheck; }
# eval_2: a rota nova, a aba marcada e o filtro por tarefa no endereço novo
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucoes-rota.spec.ts tests/e2e/filtro-tarefa.spec.ts tests/e2e/casca.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a rota nova compila (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "a lista em /execucoes, a aba marcada, as voltas e o filtro por tarefa (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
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
  timeout_minutes: 75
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
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Ugo | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
