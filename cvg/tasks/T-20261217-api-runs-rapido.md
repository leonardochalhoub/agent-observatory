---
id: T-20261217-api-runs-rapido
title: "Lista de execuções rápida: /api/runs pagina e filtra no servidor"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/app/api/runs/route.ts
  - src/server/metrics.ts
  - src/components/Runs.tsx
  - src/components/data.ts
creates_paths:
  - src/components/openable.ts
tests:
  na: "testes do supervisor, entram depois do bind (runs-pagina.spec.ts, execucoes-paginada.spec.ts e migrados)"
source_note: "(none)"
created: 2026-12-17T04:11:28Z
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
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-17T04:12:26Z
signed_off_sig: hmac-sha256-v3:705d1b9b:47607bd4cb45d12e388db8eb60640a85f2aa5c741298360baede32e2da6123e7
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T04:36:24Z
accepted_tier: 1
accepted_attempt_id: 2afadf96-c9ea-4147-8238-a8bda7e8b968
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:47607bd4cb45d12e388db8eb60640a85f2aa5c741298360baede32e2da6123e7
acceptance_record_digest: sha256:c7fedac0df1838a8496397e4659865d397d95823f1c01595b1858f1213eaf83e
---

# "Lista de execuções rápida: /api/runs pagina e filtra no servidor"

> **Why:** Com a base real (1.488 execuções abríveis) `GET /api/runs` devolve 2,3 MB e leva de 0,7 a 6,5 s (já 27 s, com erro na tela). Medido numa cópia: SQL ~0,24 s; `listRuns` calcula custo, alcance e `runIds` das 3.007 execuções (filhos incluídos) e `totalMetric` relê todo o uso. A tela só mostra 30 itens e ainda recalcula tudo a cada aviso ao vivo.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

`GET /api/runs?limit=N&q=…&workers=1` devolve só a página (as N execuções abríveis mais recentes que passam na busca e no filtro), com `count` (as que passam) e `all` (todas as abríveis), e só calcula custo e `runIds` das N. Sem `limit`, a resposta continua a de hoje (RunTabs, grafo, linha do tempo e FinOps procuram execuções por id). A lista de Execuções pede `limit=50`, mostra o total, "Carregar mais" aumenta o limite em 50, e busca e "Só com workers" valem para todas, porque quem filtra é o servidor. Pronto quando eval_1 passa.

## Context

Não edite testes. Não rode npm nem npx. Feito e medido num protótipo; faça estas edições:

1. `src/components/openable.ts` (novo): `export const openable = (r: Pick<RunSummary, "child" | "kind" | "source" | "role">) => !r.child && (r.kind === "main" || r.kind === "bot" || (r.source === "fabrica" && r.role === "supervisor"));` com `import type { RunSummary } from "@/server/metrics"`. É a regra que hoje está em `Runs.tsx`; `Runs.tsx` passa a fazer `export { openable } from "./openable"` (os outros componentes importam `openable` de `./Runs`) e apaga a definição e o `fold` locais.
2. `src/server/metrics.ts`: `listRuns(db, f?)` ganha `f.page?: { limit: number; q?: string; workers?: boolean }` (sobrecargas: sem `page` devolve `ListedRun[]` como hoje; com `page` devolve `{ runs, count, all }`). Para todas as execuções calcule só a parte barata (alcance pelas arestas, `label`/`repo`, `workers`, `summary`). Com `page`: filtre `openable`, ordene por `Date.parse(startedAt) || 0` decrescente (sort estável), `all` = tamanho disso; aplique `workers > 0` e a busca (sem acento nem caixa, em `label`, `repo`, `branch`, `taskId`; `fold` = `normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()`), `count` = o que sobrou, e fique com os `limit` primeiros. Só para as escolhidas leia as chamadas: `calls(db, ...inRuns(ids))` com a união dos `nodes` delas (sem `page`, `calls(db)` como hoje) e some `metric` por alcance, `judges`, `over200k` e `runIds` como hoje. `import { openable } from "../components/openable"`.
3. `src/app/api/runs/route.ts`:
```ts
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const project = params.get("project") || undefined;
  const limit = params.get("limit");
  if (limit === null) return reply((db) => ({ runs: listRuns(db, { project }), total: totalMetric(db, project) }));
  if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > 500) return badRequest();
  const q = params.get("q") ?? "";
  return reply((db) => listRuns(db, { project, page: { limit: Number(limit), q: q.slice(0, 200), workers: params.get("workers") === "1" } }));
}
```
(`badRequest` vem de `@/server/runtime`.)
4. `src/components/data.ts`, `alvoDaUrl`: a lista ao vivo também é `/api/runs?…`: `if (url === "/api/runs" || url?.startsWith("/api/runs?")) return null;`.
5. `src/components/Runs.tsx`, componente `Runs`: estados `search`, `onlyWorkers` e `limite` (começa em 50, constante `PAGINA`); `url = /api/runs?` + `URLSearchParams({ limit, q (só se a busca aparada não for vazia), workers: "1" (só se marcado) })`; `useBusca<{ runs: ListedRun[]; count: number; all: number }>(url)`. Os filtros (`run-filtros`) ficam sempre montados, mesmo carregando (nada de retorno antecipado antes deles: a caixa de busca não perde o foco ao digitar); mudar a busca ou o filtro volta `limite` a 50. `run-count` mostra `${filtering ? `${data.count} de ` : ""}${plural(data.all, ...)}` (vazio enquanto sem dado). Dentro de `run-list`: sem dado, erro ou esqueleto de 6 linhas como hoje; com dado e `runs` vazio, os mesmos dois estados vazios de hoje; senão `<Capped items={data.runs} render={items} />` e, se `data.count > data.runs.length`, `<button type="button" data-testid="run-mais" onClick={() => setLimite(limite + PAGINA)}>Carregar mais ({data.count - data.runs.length})</button>`. A lista não ordena mais no cliente (o servidor ordena). "Limpar filtros" também zera `limite`.

## Pedido do dono

"Lista de execuções lenta: GET /api/runs leva de 0,7 a 6,5 s com a máquina calma e já chegou a 27 s, com erro na tela. Ache a causa, corrija sem cache que esconda dado velho. Com 2.000 execuções, a primeira página responde em menos de 1 s e com no máximo 200 KB; a lista mostra o total, carrega mais sob demanda e nunca mostra erro de carga; 'Só com workers' e a busca valem para todas as execuções, não só para a página carregada; o ao vivo continua funcionando."

## Behavior

- **B-1** [pedido: "a primeira página responde em menos de 1 s e com no máximo 200 KB"] — GIVEN 2.000 execuções THEN `/api/runs?limit=50` tem 50 execuções, ≤ 200 KB e mediana de 5 chamadas < 1 s (P-1).
- **B-2** [pedido: "a lista mostra o total, carrega mais sob demanda"] — THEN `all` e `count` vêm na resposta; a tela mostra o total, 30 à vista e "Carregar mais" aumenta a página (P-2, PG-1).
- **B-3** [pedido: "'Só com workers' e a busca valem para todas as execuções, não só para a página carregada"] — THEN o servidor filtra antes de paginar e a tela pede `workers=1` e `q=` (P-3, P-4, PG-2).
- **B-4** [pedido: "nunca mostra erro de carga"] — THEN a lista nunca pede a lista inteira e a busca não derruba a tela nem o foco (PG-2, PG-3).
- **B-5** [pedido: "o ao vivo continua funcionando"] — THEN o aviso ao vivo atualiza a lista paginada (ao-vivo-casos, lista).
- **B-6** [pedido: "corrija sem cache que esconda dado velho"] — THEN sem `limit` a resposta é a de hoje e `limit` inválido é 400 (P-5).

## Testes por comportamento

Base (mensagens medidas): runs-pagina P-1 "expected 2010 to be 50", P-2 "expected undefined to be 2000", P-3 "expected undefined to be 5", P-4 "expected undefined to be 1", P-5 "expected 2010 to be 120"; execucoes-paginada PG-1 "Expected: 50 Received: 120" (run-item), PG-2 "Expected: true Received: false" (pedido com workers=1), PG-3 "Expected pattern: /limit=\d+/ Received string: """. Migrados e verdes na base: exec-lista, execucoes-lista, estado, detalhe-abas, ao-vivo-casos (glob `**/api/runs*` e `respostaDeLista` em app.ts).

## Bordas

- entrada: `limit` fora de 1 a 500 ou não numérico dá 400; busca cortada em 200 caracteres (tests/unit/runs-pagina.spec.ts)
- legado: sem `limit` a lista inteira com `total` continua para RunTabs, grafo e FinOps (tests/unit/runs-pagina.spec.ts)
- colisao: a busca digitada mantém o foco e os filtros montados (tests/e2e/execucoes-paginada.spec.ts)
- tempo: aviso ao vivo atualiza a lista paginada (tests/e2e/ao-vivo-casos.spec.ts)
- falha: erro 500 da lista mostra "Tentar de novo" (tests/e2e/estado.spec.ts)
- real: tests/e2e/execucoes-paginada.spec.ts

## Rótulos

- run-list
- run-count
- run-mais

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/runs-pagina.spec.ts && npx vitest run tests/unit/runs-pagina.spec.ts && npm run build && test -f tests/e2e/execucoes-paginada.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucoes-paginada.spec.ts tests/e2e/exec-lista.spec.ts tests/e2e/execucoes-lista.spec.ts tests/e2e/estado.spec.ts --max-failures=3 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/detalhe-abas.spec.ts tests/e2e/ao-vivo-casos.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 480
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

Reverter o commit da folha. Sem `limit` a rota é a de antes.

## Observability Hooks

- Mediana de 5 chamadas de `/api/runs?limit=50` e tamanho da resposta no relatório.

## Anti-Patterns

- Não crie cache de resposta nem de custo: o dado velho é o defeito que o dono proibiu.
- Não troque de biblioteca nem adicione dependência.

## Do-Not-Touch

- tests/
- src/lib
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
