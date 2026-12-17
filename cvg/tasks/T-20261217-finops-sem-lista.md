---
id: T-20261217-finops-sem-lista
title: "FinOps sem a lista inteira de execuções"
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
  - src/components/Finops.tsx
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T16:23:06Z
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
signed_off_at: 2026-12-17T16:24:25Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T16:38:19Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:03cc6fcaeea9a052e6be3b9bae21e38d548eec135a77a008ea93ca8255443967
accepted_tier: 1
accepted_attempt_id: 2764fc8c-1929-458a-8441-d51d7cc59f9b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:03cc6fcaeea9a052e6be3b9bae21e38d548eec135a77a008ea93ca8255443967
acceptance_record_digest: sha256:654f162bd83ec1a7749925bbccd219594d52b71ec0a1b9cf1274208a67a43b4d
---

# "FinOps sem a lista inteira de execuções"

> **Why:** Abrir o FinOps pede a lista inteira de `/api/runs` (2,3 MB na base real) só para montar as opções do filtro Projeto (usa só o campo `repo`). A tela deve pegar os nomes de projeto do próprio `/api/finops`.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Fazer `/api/finops` devolver `projects` (os nomes de projeto do filtro) e a tela FinOps parar de pedir `/api/runs`. Pronto quando eval_1 e eval_2 passam.

## Context

Hoje `src/components/Finops.tsx` faz `Promise.all([get(`/api/finops?...`), get("/api/runs")])` e monta o filtro com `snapshot.runs.map((r) => r.repo)`. O nome é `projetoCurto(r)` (a regra da lista de Execuções: workspace do Orca, bot, "cópia temporária", pasta ou projeto), já definida em `src/server/metrics.ts`.

1. Em `src/server/metrics.ts`, no objeto devolvido por `finops(...)`, logo depois de `range`, acrescente `projects: [...new Set([...runs.values()].map(projetoCurto).filter(Boolean))].sort(),` (`runs` já existe nessa função e tem todas as execuções, sem o filtro de período nem de projeto). Comente numa linha: o filtro Projeto não encolhe a si mesmo.
2. Em `src/components/Finops.tsx`: o efeito passa a pedir só `/api/finops?...` (um `get`, sem `Promise.all`); tire `runs` do tipo `Snapshot` e do `setSnapshot`; `projects` vem de `snapshot?.data?.projects ?? []` (o `?? []` é obrigatório: testes devolvem respostas mockadas sem `projects`) mais o `project` escolhido, sem repetir, ordenado, como hoje. O resto da tela não muda.
3. Não edite testes, `data.ts` nem a rota. Não rode npm nem npx.

## Pedido do dono

"A lista de projetos e o que mais o FinOps precisar vêm do `/api/finops`" "abrir o FinOps não faz nenhuma chamada a `/api/runs` sem `limit`" "a primeira carga do FinOps transfere ≤ 300 KB de JSON" "os números do FinOps não mudam: totais, gráfico e tabelas iguais aos de antes na mesma fixture"

## Behavior

- **B-1** [pedido: "A lista de projetos e o que mais o FinOps precisar vêm do `/api/finops`"] — THEN `/api/finops` devolve `projects`: um nome por projeto de todas as execuções (cópias temporárias juntas em "cópia temporária"), ordenado, sem caminho, e o filtro `project` não o encolhe.
- **B-2** [pedido: "abrir o FinOps não faz nenhuma chamada a `/api/runs` sem `limit`"] — THEN a tela FinOps não faz nenhum pedido a `/api/runs`, nem ao abrir nem ao escolher um projeto, e as opções do filtro são os `projects` do servidor.
- **B-3** [pedido: "a primeira carga do FinOps transfere ≤ 300 KB de JSON"] — THEN com 2.000 execuções a resposta de `/api/finops` transfere até 300 KB (gzip, como o `next start` serve).
- **B-4** [pedido: "os números do FinOps não mudam: totais, gráfico e tabelas iguais aos de antes na mesma fixture"] — THEN totais, gráfico e tabelas ficam iguais: `total.calls` da fixture de 2.000 execuções é o mesmo e os e2e finops* seguem verdes.

## Testes por comportamento

B-1 e B-3: `tests/unit/finops-projetos.spec.ts` (FP-1, FP-2, FP-3). B-2: `tests/e2e/finops-sem-lista.spec.ts` (FL-1, FL-2), `tests/e2e/finops-sobras.spec.ts` (FS-1, migrado) e `tests/e2e/reconexao.spec.ts` ("F1 projeto chamado Todos" e "F2 o projeto escolhido continua selecionado", migrados; o F2 passa na base: é guarda). B-4: FP-2 (total.calls) e os e2e `finops*.spec.ts`.

Base (mensagens medidas): FP-1 `expected undefined to deeply equal [ 'cópia temporária', 'proj-0', …(19) ]`; FP-3 `projects em /api/finops: expected undefined to be an instance of Array`; FL-1 e FL-2 `projects em /api/finops: Expected: true Received: false`; FS-1 `toHaveCount(expected) failed Expected: 1 Received: 0`; reconexao F1 `toHaveText Expected: "Todos (projeto)"` (elemento não achado). FP-2 já passa na base (guarda do tamanho e do total). Protótipo descartável (fora do repositório): todos verdes.

Migração dos e2e antigos (feita antes do bind, nenhuma asserção de dado perdida): FS-1 (finops-sobras), "F1 projeto chamado Todos" e "F2 o projeto escolhido continua selecionado" (reconexao) mockavam `/api/runs`; agora mockam `projects` em `/api/finops` e as mesmas asserções de opções valem; o agrupamento das cópias temporárias passou para FP-1 (servidor). Consumidores de `/api/runs` na tela FinOps: só `Finops.tsx` (`git grep`); `src/components/data.ts` só cuida da lista e de `/api/runs/<id>/tree|spans`.

Nota (gap declarado): sem gzip o `/api/finops?period=mes` da base real tem 1,46 MB (byAgent e costState); com gzip, 271 KB. Paginar esses blocos fica fora desta folha.

## Bordas

- entrada: n/a — nenhum parâmetro novo
- legado: resposta mockada de `/api/finops` sem `projects` não quebra a tela (tests/e2e/grafico-interativo.spec.ts, tests/e2e/finops-tabelas.spec.ts)
- colisao: projeto chamado "Todos" não se confunde com a opção sem filtro (tests/e2e/reconexao.spec.ts)
- tempo: n/a — sem E/S nova
- falha: erro ou timeout do `/api/finops` continua mostrando o estado de erro com "Tentar de novo" (tests/e2e/estado.spec.ts)
- real: tests/e2e/finops-sem-lista.spec.ts

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/unit/finops-projetos.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/finops-projetos.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-sem-lista.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-sem-lista.spec.ts tests/e2e/finops-sobras.spec.ts tests/e2e/finops-filtros.spec.ts tests/e2e/finops.spec.ts tests/e2e/estado.spec.ts --max-failures=3 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/reconexao.spec.ts -g "projeto chamado Todos|F2 o projeto escolhido" --max-failures=1; }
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
    expected_duration_sec: 90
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

- Medida da primeira carga do FinOps: bytes de `/api/finops?period=mes` com gzip.

## Anti-Patterns

- Não crie rota nova nem cache; não pagine `byAgent` nem `costState` nesta folha.
- Não mude o filtro `project` do servidor nem os números.

## Do-Not-Touch

- tests/
- src/app
- src/components/data.ts
- src/server/runtime.ts
- .cvg/
- factory/

## Open Questions

(none)
