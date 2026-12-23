---
id: T-20261222-dashboard-numeros
title: "Os números do alto da página principal, num endpoint só"
titulo: "Números da página principal"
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
  - src/lib/anterior.ts
  - src/server/dashboard.ts
  - src/app/api/dashboard/route.ts
  - tests/unit/anterior.spec.ts
  - tests/unit/dashboard.spec.ts
source_note: "F18a dashboard-numeros"
created: 2026-12-23T03:00:18Z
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
accepted_at: 2026-12-23T03:12:49Z
evidence_refs: []

tests:
  paths:
    - tests/unit/anterior.spec.ts
    - tests/unit/dashboard.spec.ts
signed_off: true
signed_off_by: supervisor:Lígia
signed_off_at: 2026-12-23T03:02:27Z
signed_off_sig: hmac-sha256-v3:705d1b9b:622dd09df60a122121b83abd3d22163c101c66f205fe3618b3e54dcc7599c0f4
accepted_tier: 1
accepted_attempt_id: 19cacdaf-02a4-4db4-ba09-d08be30b4e30
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:622dd09df60a122121b83abd3d22163c101c66f205fe3618b3e54dcc7599c0f4
acceptance_record_digest: sha256:2a6356f0487c40b4dce2391f22db9d7639f99b5601b5fdb8c4b9f51658ae765e
---
Papel: worker Ivo | especialista-dados-ts; leia a definição dela e atue como tal.

# Os números do alto da página principal, num endpoint só

## Pedido do dono
"na main page com dashboards que te pedi, e indicadores, quero um quadro kanban ao vivo" (22/12). Esta folha entrega os números dos indicadores; a tela vem noutra folha.

## Behavior
- **B-1** — `src/lib/anterior.ts` exporta `trechoAnterior(chave, agora)` para `dia`, `semana`, `mes` e `6meses`: `{ from, to, rotulo }` do mesmo trecho do período de calendário anterior, no horário de São Paulo. Hoje até as 19h se compara com ontem até as 19h; `to` é exclusivo e nunca passa do início do período atual. Rótulos: "ontem", "a semana anterior", "1 a 22/11" (ou "1/11" no primeiro dia do mês) e "os 6 meses anteriores". O período anterior sai do próprio `periodRange`, chamado com o instante logo antes do início do atual [pedido: "e indicadores"]
- **B-2** — `src/server/metrics.ts` exporta `resumoDoPeriodo(db, { from, to })`: `{ metric, modelosSemPreco }`, com as mesmas contas de `finops()` (reuse `calls`, `metric` e `clippedRuns`; não copie), sem montar as quebras. `finops()` não muda [pedido: "e indicadores"]
- **B-3** — `src/server/dashboard.ts` exporta `dashboard(db, periodo, agora)`, com `periodo` (chave, de, ate, rotulo), `anterior` (de, ate, rotulo), `semComparacao`, `custo` (nanoUsd, antes, semPreco, modelosSemPreco), `execucoes` (total, antes), `tempo` (ms, antes), `aceite` (aceitas, total, antes) e `leitura` (em, orcaForaDesde, arquivosComErro). Os instantes são ISO, e `antes` é o valor do trecho anterior [pedido: "e indicadores"]
- **B-4** — Se o primeiro dado do banco é posterior ao início do trecho anterior, não há comparação: `anterior` e todo `antes` são `null`, e `semComparacao` diz "os dados começam em 16/11/2026" (ou "ainda não há dados", com o banco vazio). Havendo comparação, `semComparacao` é `null` [pedido: "e indicadores"]
- **B-5** — Aceite na 1ª tentativa: cada folha conta uma vez, na hora da primeira linha dela no registro da fábrica (evento `gate`, nome `run`, da execução `fabrica` de papel `supervisor`), e é aceita se essa linha traz `accepted: true`. `-c2`, `-v2`, `-d` e `-r` no fim do nome, juntos ou não, são repetições da mesma folha; `-a` e `-b` são folhas próprias. O mesmo nome em outro repositório (`cwd`) é outra folha. Linha sem hora não entra [pedido: "e indicadores"]
- **B-6** — `leitura.em` é a última ingestão (`ingestStatus`), `orcaForaDesde` vem de `meta.orca_error_since`, e `arquivosComErro` conta os arquivos de `ingest_issue` com `ignored = 0`, cada um uma vez [pedido: "e indicadores"]
- **B-7** — `GET /api/dashboard?periodo=`: sem parâmetro, `semana`; `dia`, `semana`, `mes` e `6meses` valem; qualquer outro, inclusive `intervalo`, é 400. A lista dos quatro sai de `PERIODOS`, exportada por `src/server/dashboard.ts` (o quadro usa a mesma). Relógio e respostas por `now`, `reply` e `badRequest` de `runtime` [pedido: "e indicadores"]

## Onde mexer
- novos: `src/lib/anterior.ts`, `src/server/dashboard.ts`, `src/app/api/dashboard/route.ts`
- `src/server/metrics.ts`: só acrescenta `resumoDoPeriodo`, logo depois de `clippedRuns`

Na consulta das folhas, comece por `run` e entre em `event` pelo índice de `run_id` (`FROM run r CROSS JOIN event e ON e.run_id = r.id`): `event` tem centenas de megabytes e não tem índice por tipo. Leia `accepted` com `json_extract`.

## Context
Os testes já estão no repositório: `tests/unit/anterior.spec.ts` e `tests/unit/dashboard.spec.ts`. Rode-os primeiro. As tarefas concluídas não entram aqui: saem do quadro, noutra folha.

## Goal
Um pedido devolve os números da página, iguais aos do FinOps e do registro, com a comparação certa.

## Mensagens esperadas na base (medidas em 22/12)
- AN-1 a AN-3: `src/lib/anterior.ts exporta trechoAnterior: expected 'undefined' to be 'function'`
- DB-1 a DB-5: `src/server/dashboard.ts exporta dashboard: expected 'undefined' to be 'function'`
- DB-6: `src/app/api/dashboard/route.ts exporta GET: expected 'undefined' to be 'function'`

## Rótulos
- texto novo: "ontem", "a semana anterior", "1 a 22/11", "os 6 meses anteriores", "os dados começam em 16/11/2026", "ainda não há dados"

## Bordas
- entrada: período desconhecido, `intervalo` e `__proto__` são 400 (tests/unit/dashboard.spec.ts, eval_1)
- legado: banco sem folha e sem uso devolve zeros e nulos, nunca erro (tests/unit/dashboard.spec.ts, eval_1)
- colisao: mesmo nome de folha em dois projetos (tests/unit/dashboard.spec.ts, eval_1)
- tempo: virada de semana, mês e ano, e mês anterior mais curto (tests/unit/anterior.spec.ts, eval_1)
- falha: Orca fora do ar e arquivo que não abriu aparecem em `leitura` (tests/unit/dashboard.spec.ts, eval_1)
- real: na cópia do banco real, dia e semana em menos de 500 ms, mês e 6 meses em menos de 1,5 s (tests/unit/dashboard.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, os testes da folha e os do FinOps
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/dashboard.spec.ts && npm run typecheck && npx vitest run --maxWorkers=3 tests/unit/anterior.spec.ts tests/unit/dashboard.spec.ts tests/unit/finops-projetos.spec.ts tests/unit/finops-leve.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "números iguais aos do FinOps, comparação no mesmo trecho e aceite por folha (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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
```

## Papéis
- supervisor: Lígia | agentspec:architect:genai-architect
- worker: Ivo | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
