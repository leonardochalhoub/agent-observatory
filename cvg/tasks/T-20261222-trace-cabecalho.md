---
id: T-20261222-trace-cabecalho
title: "Página do trace com pai, filhos e estatísticas"
titulo: "Página do trace: cabeçalho e estatísticas"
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
  - src/server/traces.ts
  - src/components/Traces.tsx
  - src/app/globals.css
  - src/app/traces/[id]/page.tsx
creates_paths:
  - src/app/api/traces/[id]/route.ts
  - src/components/TraceDetalhe.tsx
  - tests/unit/traces-detalhe.spec.ts
  - tests/e2e/trace-cabecalho.spec.ts
source_note: "F15b trace-cabecalho"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-22T09:25:24Z
evidence_refs: []

tests:
  paths:
    - tests/unit/traces-detalhe.spec.ts
    - tests/e2e/trace-cabecalho.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T08:55:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b2c674d079e26ffd09a2d8b5448f014e52b283ae1b967d04e22a20ec05e5875d
accepted_tier: 1
accepted_attempt_id: affb2b82-7dea-4175-8a53-f10533967fe0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b2c674d079e26ffd09a2d8b5448f014e52b283ae1b967d04e22a20ec05e5875d
acceptance_record_digest: sha256:f00eee007e5ec6c506e22c9a6ef50e6c8484d6ff6a7ca8dc9f5ac132409bdaa5
---
Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# A página do trace: cabeçalho, pai, filhos e estatísticas

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — `src/server/traces.ts` exporta `traceDetail(db, id, now?)`: `{ trace, pai, filhos }` ou `undefined` para id desconhecido. `trace` é a mesma linha de `listTraces` (mesmos `name`, `project`, `tarefa`, `tokens`, `nanoUsd`, `spans`, `errors`...; monte só esta sessão, sem varrer todas) mais `tokensBy: { input, output, cacheWriteShort, cacheWriteLong, cacheRead }` (soma das chamadas; a soma dos cinco é `tokens`), `turnos` (mensagens `user` da sessão), `chamadas` (chamadas ao modelo) e `contextoMax` (maior contexto de uma chamada, ou `null`). `pai` é `{ id, name, papel }` de quem a chamou (aresta `spawn` ou `participated` que chega nela) ou `null`; `filhos` é a lista `{ id, name, papel }` dos que ela chamou, por id. Nomes e papéis são os da lista [pedido: "de todas as atividades de todos os agentes"]
- **B-2** — Nova rota `GET /api/traces/[id]` (`src/app/api/traces/[id]/route.ts`) devolve o `traceDetail` em JSON; id que não é inteiro positivo ou desconhecido dá 404 `{ "error": "nao_encontrado" }` (mesmo estilo de `src/app/api/runs/[id]/route.ts`) [pedido: "de todas as atividades de todos os agentes"]
- **B-3** — `/traces/<id>` (`src/app/traces/[id]/page.tsx`, componente novo `src/components/TraceDetalhe.tsx`; o `TraceId` simples sai de `Traces.tsx`) mostra, em `data-testid="trace-cabecalho"`: `← Traces` (`/traces`) e `Voltar à arquitetura` (`/?run=<id>`) como links; `<h1>` com o nome; o selo de papel em texto (`data-testid="trace-papel"`, o mesmo `PapelSelo` da lista); `especialista: <X>` ou `sem especialista`; a tarefa (ou `tarefa não identificada` / `sem tarefa da fábrica`, como na lista) e o projeto; o link `Pai: <nome> · <papel>` para `/traces/<pai>` (ou o texto `Sem pai`); e `data-testid="trace-filhos"` com `Filhos: N` e um link por filho (`<nome> · <papel>`, para `/traces/<id>`) [pedido: "clara e estruturada"]
- **B-4** — `<section aria-label="Estatísticas">` (região `Estatísticas`) com 5 grupos `data-testid="trace-grupo"`, na ordem **Tempo** (Início, Fim, Duração), **Tokens** (Entrada, Saída, Escrita de cache, Leitura de cache, Total; escrita de cache = curta + longa), **Custo** (`≈ US$ …` e o texto `equivalente em API`), **Modelo** (Modelo, Esforço, Temperatura) e **Atividade** (Turnos, Chamadas ao modelo, Ferramentas, Erros; Contexto máximo quando houver). Cada par é `data-testid="trace-par"` com rótulo e valor; valor sem dado diz `não registrado` (nunca vazio); a temperatura vem de `temperature` da linha e nunca fica vazia; números com separador de milhar pt-BR e a duração como `1 min 30 s` (use `duration` de `format.ts`) [pedido: "estatísticas, o que mais você achar útil"]
- **B-5** — Carregando mostra `Carregando…`; falha ou 404 mostra `<div role="alert">Não foi possível ler este trace.</div>` e o botão `Tentar de novo` (refaz o pedido). A 390 px os grupos empilham em uma coluna, a página não rola na horizontal, alvos de 44 px; só tokens de cor; axe sem violação grave nos 2 temas [pedido: "clara e estruturada"]

## Context
`TraceRow` e a montagem de cada linha estão em `src/server/traces.ts` (função em `listTraces`: extraia a parte por sessão para uma função usada pelas duas, sem mudar o resultado de `listTraces`). `callDetails(db, id)` (metrics.ts) devolve tokens por tipo e custo por chamada; `papeisDoGrafo` o papel. `PapelSelo`, `especialista`, `temperatura` e `modelo` já existem em `Traces.tsx` (exporte o que precisar; não duplique). A cascata dos spans e o painel de entrada e saída são de outras folhas: esta página só tem o cabeçalho e as estatísticas.

## Goal
Quem abre um trace vê, no alto, quem é o agente, de que tarefa, quem o chamou e quem ele chamou, e todas as estatísticas da sessão em grupos claros, com a temperatura sempre presente.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/traces-detalhe.spec.ts` TD-1..TD-4 falham na base com `AssertionError: traceDetail exportada: expected 'undefined' to be 'function'`.
- `tests/e2e/trace-cabecalho.spec.ts` TC-1..TC-5 falham com `Error: expect(locator).toContainText(expected) failed … Expected substring: "Worker sintético"` (a página simples só lê `/api/runs/<id>`), `toHaveAttribute … Expected: "/traces/9300"`, `element(s) not found`.

## Rótulos
- `← Traces` e `Voltar à arquitetura` não mudam; `tests/e2e/traces-tabela.spec.ts` TT-6 foi migrado no commit do spec (a rota mockada ganhou `/api/traces/<id>` e `/api/runs/<id>/spans`; as asserções são as mesmas)

## Bordas
- entrada: id não inteiro ou desconhecido na rota e na página (TC-4, eval_2; 404 em eval_1 `traceDetail` undefined, TD-4)
- legado: `/?run=<id>` segue abrindo a arquitetura (link de `Voltar à arquitetura`, TT-6, eval_2); a lista não muda (eval_1 guarda `traces-api`)
- colisao: n/a — leitura de uma sessão
- tempo: n/a — o detalhe lê só uma sessão e não varre as outras (a rota não chama `listTraces`)
- falha: tests/e2e/trace-cabecalho.spec.ts TC-4 (o 404 e o erro de rede mostram o alerta e `Tentar de novo`)
- real: tests/e2e/trace-cabecalho.spec.ts TC-5 (axe, 390) e a conferência do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: o detalhe (unidade) e a guarda da lista
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/traces-detalhe.spec.ts && npm run typecheck && npx vitest run tests/unit/traces-detalhe.spec.ts tests/unit/traces-api.spec.ts tests/unit/traces-nomes.spec.ts tests/unit/traces-opcoes.spec.ts tests/unit/traces-rapida.spec.ts; }
# eval_2: a página (e2e) e as telas antigas da aba
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/trace-cabecalho.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-cabecalho.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/traces-filtros-mais.spec.ts tests/e2e/traces-nomes.spec.ts tests/e2e/abrir-trace.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "traceDetail: estatísticas, pai e filhos (unidade) e guarda da lista"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 70
  - id: eval_2
    description: "página do trace: cabeçalho, links, estatísticas, erro, 390 e axe (e2e) e as telas antigas"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 220
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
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
- editar qualquer teste existente ou os testes da folha
- mudar o resultado de `listTraces`, `runSummaries`, a lista de Execuções ou o FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
