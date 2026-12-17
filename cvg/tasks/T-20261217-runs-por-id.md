---
id: T-20261217-runs-por-id
title: "Execução por id sem calcular a base inteira"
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
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T18:50:00Z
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
signed_off_at: 2026-12-17T19:41:50Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0ba1642eca0c19e0640d918318f73750c6492fcc101169f4b5c254b127502297
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T19:53:42Z
accepted_tier: 1
accepted_attempt_id: f9af1d7c-8382-4539-b69b-b1c27f7b6d4e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0ba1642eca0c19e0640d918318f73750c6492fcc101169f4b5c254b127502297
acceptance_record_digest: sha256:29adbe329c4bebffcf74d0de11fd53e3370de838e65639be25322d805919c6d1
---


# "Execução por id sem calcular a base inteira"

> **Why:** `/api/runs?id=N&limit=1` ainda monta o resumo de todas as execuções (nome, alcance pelas arestas, modelos, custo da página) para devolver uma só: cerca de 350 ms na base real (3.188 execuções, 178 mil eventos). Medido na fixture sintética de 2.000 execuções: o banco devolve 12 mil linhas ao motor para responder uma execução; a resposta só precisa da linha dela, do alcance dela e de contagens.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Fazer `GET /api/runs?id=N&limit=1` buscar a execução pelo id e ler do banco só o que a resposta usa. A resposta fica idêntica à de antes. Pronto quando eval_1 e eval_2 passam.

## Context

Só `src/server/metrics.ts`. Hoje `listRuns(db, { project, page })` monta `base` para todas as execuções e filtra depois pelo `id` em `page`. Faça o caminho com `page.id` definido ser outro:

1. No começo de `listRuns`, `if (f.page?.id !== undefined) return runPorId(db, f.project, f.page);` e crie `runPorId` (função interna) com a mesma saída `{ runs, count, all }`.
2. `all` (quantas execuções abríveis há, no filtro de projeto, se houver) sai de um `SELECT count(*)` que reproduz `openable` em SQL: `kind IN ('main','bot')` ou `source = 'fabrica' AND role = 'supervisor'`, e não é filho (`role IS NOT 'judge'` e `id NOT IN (SELECT to_id FROM edge WHERE kind = 'spawn')`), mais `AND project = ?` (com `redact(project)`) quando há filtro.
3. A execução vem de `SELECT * FROM run WHERE id = ?` (mais `AND project = ?` quando há filtro). Sem linha: `{ runs: [], count: 0, all }`.
4. O alcance (`runIds`) é o mesmo de hoje: a execução e o que ela alcança pelas arestas, na ordem em que o laço sobre `edge` as acha (a ordem da tabela, `ORDER BY rowid`), com uma consulta `SELECT to_id FROM edge WHERE from_id = ?` por nó. Os juízes do alcance saem de `SELECT id FROM run WHERE role = 'judge' AND id IN (...)`; `workers` e `judges` contam como hoje.
5. Os modelos da linha saem de `SELECT model, count(*) FROM usage WHERE run_id = ? GROUP BY model`; o julgamento, de `judgments(db, id)` (parâmetro novo opcional que filtra por `run_id`); `child` é `spawned` (só se a execução é alvo de spawn) ou juiz; o pedido (nome da lista) vem de `primeiroPedido(db, id)` (parâmetro novo opcional que filtra as mensagens por `run_id`, com a mesma ordem e a mesma regra do Codex).
6. As execuções acima de 200k (`over200k`) saem de `BIG_CONTEXT` restrito ao alcance; o custo (`nanoUsd`, `missing`) soma as chamadas do alcance (`calls` restrito por `inRuns`).
7. Depois de montada a linha, os mesmos filtros de hoje valem: `openable(row)`, `workers` (só com worker), busca `q` (nome, repo, branch, tarefa); se não passa, `{ runs: [], count: 0, all }`; se passa, `{ runs: [linha], count: 1, all }`.
8. A rota, a página sem `id` e a lista sem `limit` não mudam. Não edite testes nem a rota. Não rode npm nem npx.

## Pedido do dono

"`/api/runs?id=N` responde em < 100 ms (mediana de 5)" "Ele passa a buscar a execução pelo id, com um `SELECT` por id" "a resposta é igual à de antes para os mesmos ids, comparada campo a campo"

## Behavior

- **B-1** [pedido: "Ele passa a buscar a execução pelo id, com um `SELECT` por id"] — THEN `?id=N&limit=1` lê do banco menos de 500 linhas com 2.000 execuções, 40 mil chamadas e 6 mil mensagens (hoje, 12 mil).
- **B-2** [pedido: "`/api/runs?id=N` responde em < 100 ms (mediana de 5)"] — THEN a mediana de 5 chamadas a `/api/runs?id=500&limit=1` na fixture é menor que 100 ms.
- **B-3** [pedido: "a resposta é igual à de antes para os mesmos ids, comparada campo a campo"] — THEN a resposta (texto JSON) de 16 casos (raiz com workers e juiz, com neto, sem título, comum, contexto acima de 200k, viva, worker, juiz, id inexistente, malformado, com projeto certo e errado, com busca que casa e que não casa, com `workers=1`) tem o mesmo hash de antes; a página `?limit=50` e a lista sem `limit` não mudam.

## Testes por comportamento

B-1: `tests/unit/runs-id-rapido.spec.ts` (RR-4). B-2: RR-2 (guarda: nesta máquina a base já fica abaixo de 100 ms na fixture; na base real, com 3.188 execuções e 178 mil eventos, são 350 ms). B-3: RR-1 e RR-3 (guardas: passam na base) e `tests/unit/runs-por-id.spec.ts` (RI-1 a RI-4) e `runs-pagina.spec.ts`.

Base (mensagem medida): RR-4 `linhas lidas do banco por ?id=1: expected 12072 to be less than 500`. RR-1, RR-2, RR-3 passam na base.

Migração dos e2e antigos: nenhuma contradição (a forma da resposta não muda). Consumidores de `/api/runs?id=` (`git grep -n "api/runs" src tests`): `RunTabs`, `Graph`, `Timeline` (um pedido `id=N&limit=1`), os e2e `execucao-sem-lista`, `execucao-cabecalho`, `grafo*` e `runs*`, e os unitários `runs-por-id` e `runs-pagina`; rodados contra o protótipo na conferência.

## Bordas

- entrada: id inexistente ou malformado devolve `{ runs: [], count: 0, all }` sem erro (tests/unit/runs-id-rapido.spec.ts)
- legado: sem `id` a página e a lista sem `limit` seguem iguais (tests/unit/runs-id-rapido.spec.ts)
- colisao: n/a — o id é a chave da tabela
- tempo: execução viva (sem desfecho, mtime recente) volta `running` como antes (tests/unit/runs-id-rapido.spec.ts)
- falha: banco sem a tabela `judgment` segue sem julgamento, sem erro (tests/unit/dados.spec.ts)
- real: tests/e2e/execucao-sem-lista.spec.ts

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/runs-id-rapido.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/runs-id-rapido.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build && test -f tests/e2e/execucao-sem-lista.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/runs-id-rapido.spec.ts tests/unit/runs-por-id.spec.ts tests/unit/runs-pagina.spec.ts tests/unit/exec-lista.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucao-sem-lista.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3]
    terminal: true
    expected_duration_sec: 120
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

- Medida: tempo de `/api/runs?id=N&limit=1` na base real (cópia só leitura) e linhas lidas do banco.

## Anti-Patterns

- Não crie cache nem rota nova; não mude nenhum campo, ordem ou arredondamento da resposta.
- Não leia `SELECT * FROM run` sem `WHERE id` no caminho do id.

## Do-Not-Touch

- tests/
- src/app
- src/server/runtime.ts
- .cvg/
- factory/

## Open Questions

(none)
