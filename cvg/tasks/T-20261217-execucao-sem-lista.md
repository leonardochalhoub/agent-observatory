---
id: T-20261217-execucao-sem-lista
title: "Execução aberta sem a lista inteira de execuções"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/server/metrics.ts
  - src/app/api/runs/route.ts
  - src/components/Graph.tsx
  - src/components/RunTabs.tsx
  - src/components/Timeline.tsx
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T17:05:24Z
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
signed_off_at: 2026-12-17T17:07:13Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T17:30:03Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:cc6c053139d44bc327d38dbd8237246b44918eb51b2b46a76df0505735bb7369
accepted_tier: 1
accepted_attempt_id: 7baca31e-c977-4394-bbe2-88cc9871c04e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cc6c053139d44bc327d38dbd8237246b44918eb51b2b46a76df0505735bb7369
acceptance_record_digest: sha256:910f6e8b55c25a3440d15de11ebe1a21642962e361bfb9bdd66becb3f6d90fd4
---

# "Execução aberta sem a lista inteira de execuções"

> **Why:** A execução aberta (cabeçalho, grafo, linha do tempo e Tabela) pede a lista inteira de `/api/runs` (2,3 MB na base real, cerca de 1,1 s) só para achar a própria linha e checar se o id é abrível.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Dar a `/api/runs` uma busca por id (`?id=N&limit=1`, uma execução no formato da lista) e trocar os 4 pedidos da lista inteira da execução aberta por ela. Pronto quando eval_1 e eval_2 passam.

## Context

Hoje `Graph.tsx`, `Timeline.tsx` e `RunTabs.tsx` (duas vezes: `Cabecalho` e `TabelaDaExecucao`) fazem `useBusca<{ runs: ... }>("/api/runs")` e depois `list.runs.some/find((r) => String(r.id) === run && openable(r))`. `src/server/metrics.ts` já tem `listRuns(db, { page })` com `Pagina = { limit; q?; workers? }` e a rota `src/app/api/runs/route.ts` já valida `limit`.

1. `src/server/metrics.ts`: acrescente `id?: number` a `Pagina`, leia-o junto de `limit, q, workers` e some `(id === undefined || row.id === id) &&` no começo do filtro `passam` (só execuções abríveis entram em `passam`, então worker e inexistente dão lista vazia). `count` e `all` seguem como hoje.
2. `src/app/api/runs/route.ts`: depois de validar `limit`, `const raw = params.get("id"); const id = raw === null ? undefined : (runId(raw) ?? -1);` (`runId` vem de `@/server/runtime`; id malformado vira -1, que não casa nada: a tela diz "Execução não encontrada", como antes) e passe `id` em `page`. Sem `limit` a rota continua devolvendo a lista inteira (outros consumidores e testes usam).
3. Em `Graph.tsx`, `Timeline.tsx` e nos dois lugares de `RunTabs.tsx`, troque só a URL `"/api/runs"` por `` `/api/runs?id=${encodeURIComponent(run)}&limit=1` ``. O resto fica igual; `data.ts` já trata `/api/runs?...` como a lista (avisos ao vivo refazem o pedido).
4. Não edite testes nem `data.ts`. Não rode npm nem npx.

## Pedido do dono

"Ela passa a usar só `/api/runs/[id]` e as sub-rotas que já existem, ou uma busca por id." "abrir `/?run=<id>` não faz nenhuma chamada a `/api/runs` sem `limit`" "com a fixture de 2.000 execuções, o grafo aparece em < 1,5 s" "os e2e do grafo, da linha do tempo, da Tabela e do detalhe continuam verdes"

## Behavior

- **B-1** [pedido: "Ela passa a usar só `/api/runs/[id]` e as sub-rotas que já existem, ou uma busca por id."] — THEN `GET /api/runs?id=N&limit=1` devolve só a execução abrível N no formato da lista (label, repo, workers, judges, custo), em menos de 1 s com 2.000 execuções; worker, inexistente e id malformado devolvem lista vazia com status 200; sem `id` a página não muda e sem `limit` a lista inteira continua igual.
- **B-2** [pedido: "abrir `/?run=<id>` não faz nenhuma chamada a `/api/runs` sem `limit`"] — THEN abrir a execução e passar pelas abas Arquitetura, Linha do tempo e Tabela não faz pedido a `/api/runs` sem `limit` (a execução aberta pede `?id=<id>&limit=1`); execução inexistente ou id malformado também não, e mostra "Execução não encontrada".
- **B-3** [pedido: "com a fixture de 2.000 execuções, o grafo aparece em < 1,5 s"] — THEN com 2.000 execuções no banco o nó da raiz aparece em menos de 1,5 s depois de abrir a execução.
- **B-4** [pedido: "os e2e do grafo, da linha do tempo, da Tabela e do detalhe continuam verdes"] — THEN cabeçalho, grafo, linha do tempo, Tabela e detalhe mostram o mesmo de antes (e2e grafo*, linha*, tabela*, detalhe*, execucao* verdes).

## Testes por comportamento

B-1: `tests/unit/runs-por-id.spec.ts` (RI-1 a RI-4). B-2: `tests/e2e/execucao-sem-lista.spec.ts` (EL-1, EL-2). B-3: EL-3 (mesmo arquivo). B-4: e2e `grafo*`, `linha*`, `tabela*`, `detalhe*`, `execucao*` e `execucao-cabecalho.spec.ts` (migrado).

Base (mensagens medidas): RI-1 `expected 2000 to be 1` (o id é ignorado e vem a página); RI-2 `expected [ [ 2000, +0 ] ] to deeply equal [ [ 1, 2 ] ]`; RI-3 `2001: expected [ { id: 2000, …(29) } ] to deeply equal []`; RI-4 passa na base (guarda); EL-1, EL-2 e EL-3 `pedidos a /api/runs sem limit: expected [] ... Received 6 itens` (a lista inteira é pedida 4 a 6 vezes). EL-3 mede 364 a 546 ms no protótipo e já passa de tempo na base: o critério de tempo é guarda e o que falha é o pedido sem limit. Protótipo descartável (fora do repositório): unit 4/4, EL-1 a EL-3 verdes e a suíte e2e inteira 414 verdes (sem contar os dois testes novos ainda não ajustados).

Migração dos e2e antigos (feita antes do bind, nenhuma asserção de dado perdida): `tests/e2e/app.ts` (`respostaDeLista` agora atende `?id=N&limit=1`, usado pelos mocks de lista que depois abrem uma execução) e `tests/e2e/execucao-cabecalho.spec.ts` (H-4 e H-5 mockavam `**/api/runs`, glob que não casa `?id=`; passam a mockar o pedido da execução com o predicado `daExecucao`). Consumidores do pedido da lista inteira na execução aberta (`git grep`): `Graph.tsx`, `Timeline.tsx` e `RunTabs.tsx` (2); `Detail.tsx`, `Spans.tsx` e `Finops.tsx` não usam `/api/runs` sem limit.

## Bordas

- entrada: id malformado ("123a") e inexistente (999999) mostram "Execução não encontrada" sem lista inteira (tests/e2e/execucao-sem-lista.spec.ts EL-2; tests/unit/runs-por-id.spec.ts RI-3)
- legado: sem `limit` a rota devolve a lista inteira como antes (tests/unit/runs-por-id.spec.ts RI-4)
- colisao: n/a — nenhuma escrita nova
- tempo: o aviso ao vivo refaz o pedido por id (tests/e2e/ao-vivo-casos.spec.ts)
- falha: o pedido por id que falha mostra "Tentar de novo" como antes (tests/e2e/execucao-cabecalho.spec.ts H-5)
- real: tests/e2e/execucao-sem-lista.spec.ts EL-3 (2.000 execuções)

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/unit/runs-por-id.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/runs-por-id.spec.ts && test -f tests/e2e/execucao-sem-lista.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucao-sem-lista.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/execucao-cabecalho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucao-cabecalho.spec.ts tests/e2e/grafo-tela.spec.ts tests/e2e/linha-r1.spec.ts tests/e2e/detalhe.spec.ts tests/e2e/ao-vivo-casos.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 200
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 200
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
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Tempo até o grafo aparecer com 2.000 execuções (EL-3).

## Anti-Patterns

- Não crie rota nem cache novos; não mude o formato de `ListedRun`.
- Não mude `Detail.tsx`, `Spans.tsx` nem `Finops.tsx`.

## Do-Not-Touch

- tests/
- src/components/data.ts
- src/components/Finops.tsx
- src/server/runtime.ts
- .cvg/
- factory/

## Open Questions

(none)
