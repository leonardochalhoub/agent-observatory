---
id: T-20261217-finops-leve
title: "FinOps leve e rápido"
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
  - src/app/api/finops/route.ts
  - src/components/Finops.tsx
creates_paths:
  - src/components/CappedRemoto.tsx
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T18:10:00Z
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
signed_off_at: 2026-12-17T18:20:51Z
signed_off_sig: hmac-sha256-v3:705d1b9b:10bdfe0788124c57849a2cfda1b28697d4727ef5dfcadb35688c13f070fd1b99
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T18:41:19Z
accepted_tier: 1
accepted_attempt_id: 645dbbd6-5850-43d1-ab7b-2ebc7a9e2c39
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:10bdfe0788124c57849a2cfda1b28697d4727ef5dfcadb35688c13f070fd1b99
acceptance_record_digest: sha256:ed768af0eecb2381ab91f4a910637208ff8c86fcbf58d554cc040d67e0f1037d
---


# "FinOps leve e rápido"

> **Why:** Na base real `/api/finops` leva de 4 a 10 s e tem 1,46 MB sem gzip (byAgent 980 KB, costState 565 KB). Medido numa cópia da base: o tempo é cálculo (5,5 s), a serialização leva 6 ms. Quase tudo é a reconciliação com o cost-state, que faz 4 consultas SQL por execução (1.429 execuções), duas delas com `OR` e subconsulta sem índice, e a refaz duas vezes. A tela só mostra 30 linhas de cada tabela longa.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Fazer o cálculo do FinOps rodar em menos de 1 s com 2.000 execuções e a primeira carga levar só o que a tela mostra: 30 agentes e 30 linhas do cost-state, com o resto sob demanda. Os números não mudam. Pronto quando eval_1 e eval_2 passam.

## Context

1. **Cálculo (`src/server/metrics.ts`).** Hoje `costStateChecks(db)` e `costStateDiff(...)` fazem, por execução com cost-state, `calls(db, "run_id = ? OR run_id IN (SELECT id FROM run WHERE source = 'claude-code' AND parent_ext = ?)")`, e `costStateDiff` ainda faz `SELECT * FROM run WHERE id = ?`, uma soma de tokens, a menor linha do cost-state e a primeira chamada por `ORDER BY ts, id`, tudo por execução. Troque por consultas únicas, mantendo cada valor idêntico:
   - uma função interna que devolve, numa só consulta de `usage` (as chamadas das execuções com cost-state, `cost_usd IS NOT NULL`, mais as dos filhos `source = 'claude-code'` cujo `parent_ext` é o `external_id` de uma delas), as chamadas agrupadas por execução dona (a própria e os filhos), ordenadas por `id` da chamada; `costStateChecks` e `costStateDiff` usam o mesmo resultado (o `costStateChecks` aceita esse resultado como parâmetro opcional; sem ele, calcula o seu; a assinatura pública continua `costStateChecks(db)`);
   - as execuções, a soma de tokens e a menor linha do cost-state (`ORDER BY src_path, abs(src_line)`) de todas de uma vez, em `Map` por `run_id`;
   - a primeira chamada de cada execução escolhida em memória (menor `ts`, sem `ts` antes, empate pelo `id`) e só então `SELECT origins FROM usage WHERE id = ?`.
   Não mude nenhum campo, ordem nem arredondamento: `finops(...)` devolve exatamente o mesmo objeto.
2. **Primeira carga.** Em `src/server/metrics.ts`, exporte `A_VISTA = 30`, `paginaFinops(r)` e o tipo `FinopsPagina = ReturnType<typeof paginaFinops>`. `paginaFinops` devolve o resultado de `finops` com `byAgent` limitado às 30 primeiras linhas, `byAgentTotal` (a contagem inteira) e, em `quality.costState`, `rows` limitado às 30 primeiras e `rowsTotal` (a contagem inteira); `quality.costStateDiffs` e todo o resto ficam iguais.
3. **Rota (`src/app/api/finops/route.ts`).** Sem `more`, devolve `paginaFinops(finops(...))`. `more=agent` devolve `{ rows }` com as linhas de `byAgent` depois das 30 primeiras; `more=costState` devolve `{ rows }` com as de `quality.costState.rows` depois das 30 primeiras; qualquer outro valor de `more` é `badRequest()` (antes de calcular). Os demais parâmetros valem como hoje.
4. **Tela.** Crie `src/components/CappedRemoto.tsx` (`"use client"`; o `Capped.tsx` não muda, porque o servidor o usa): props `items`, `total`, `more: () => Promise<T[]>`, `render`; mostra `render(items.slice(0, 30))` e, se `total > 30`, um `<details>` com `<summary>Mais {total - 30} itens</summary>`; na primeira vez que o `details` abre (`onToggle` com `open`), chama `more()` uma vez e mostra `render(resto)`; enquanto não chega, um `<p className="muted">Carregando…</p>`, e se falhar, "Não foi possível carregar o resto.". Em `src/components/Finops.tsx`: `Result` passa a ser `FinopsPagina`; a tabela "Por agente" usa `CappedRemoto` (as outras três seguem no `Capped`) com `total = data.byAgentTotal`; a lista do "ver a fonte" usa `CappedRemoto` com `total = rowsTotal`; o aviso do cost-state aparece quando `rowsTotal > 0` (no lugar de `rows.length > 0`, nos dois pontos). O resto vem de `fetch("/api/finops?" + params)` com os parâmetros do recorte que a carga resolveu (`src()`, período `intervalo` com as datas) mais `more=agent` ou `more=costState`, e usa `.rows` da resposta; erro de rede ou status diferente de 200 vira rejeição.
5. Não edite testes, `data.ts`, `runtime.ts` nem o `Capped.tsx`. Não rode npm nem npx.

## Pedido do dono

"com uma fixture sintética grande a primeira carga do FinOps transfere ≤ 300 KB de JSON" "/api/finops responde em < 1 s (mediana de 5)" "os números não mudam: totais, gráfico, tabelas e reconciliação iguais aos de antes na mesma fixture, comparados campo a campo" "a tabela por agente vem com os 30 primeiros e o resto sob demanda" "o detalhe da reconciliação com o cost-state vem só quando o dono abre ver a fonte"

## Behavior

- **B-1** [pedido: "com uma fixture sintética grande a primeira carga do FinOps transfere ≤ 300 KB de JSON"] — THEN com 2.000 execuções (2.100 agentes e 2.000 diferenças de cost-state) a resposta de `/api/finops` tem até 300.000 bytes de JSON, sem gzip.
- **B-2** [pedido: "/api/finops responde em < 1 s (mediana de 5)"] — THEN a mediana de 5 chamadas a `/api/finops` na mesma fixture é menor que 1.000 ms.
- **B-3** [pedido: "a tabela por agente vem com os 30 primeiros e o resto sob demanda"] — THEN a primeira carga traz 30 linhas de `byAgent` e `byAgentTotal`; a tela mostra 30 linhas e "Mais N itens"; abrir o recolhido pede `more=agent` uma vez e mostra as N linhas.
- **B-4** [pedido: "o detalhe da reconciliação com o cost-state vem só quando o dono abre ver a fonte"] — THEN a primeira carga traz 30 linhas do cost-state e `rowsTotal`; abrir o "Mais N itens" da lista de "ver a fonte" pede `more=costState` uma vez e mostra as N linhas; `more` desconhecido é 400.
- **B-5** [pedido: "os números não mudam: totais, gráfico, tabelas e reconciliação iguais aos de antes na mesma fixture, comparados campo a campo"] — THEN as 30 primeiras mais o `more` são iguais, campo a campo, ao cálculo inteiro, e o hash de cada bloco do cálculo inteiro é o medido antes da folha; os e2e finops* seguem verdes.

## Testes por comportamento

B-1, B-3 (API), B-4 (API e 400), B-5: `tests/unit/finops-leve.spec.ts` (FLE-1, FLE-3, FLE-4, FLE-5, FLE-6; fixture em `tests/unit/finops-leve-fixture.ts`). B-2: FLE-2 (guarda: na base a mediana de 5 já é menor que 1 s depois de aquecer; a medida fria, na base real, foi de 5,5 s). B-3 e B-4 (tela): `tests/e2e/finops-leve.spec.ts` (FLV-1, FLV-2). B-5: FLE-4 e FLE-5 (guardas: passam na base) e os e2e finops*.

Base (mensagens medidas): FLE-1 `bytes da primeira carga: expected 1047318 to be less than or equal to 300000`; FLE-3 `expected [ { key: 'f0', …(2) }, …(2099) ] to have a length of 30 but got 2100`; FLE-4 falha na base por `body.byAgentTotal`/`rowsTotal` ausentes (`expected … to deeply equal …`); FLE-6 `expected 200 to be 400`; FLV-1 `Expected length: 30 / Received length: 82` em `byAgent`; FLV-2 `recolhido 'Mais 5 itens': Expected: 1 / Received: 0`. Fixture: 2.000 execuções, 3 chamadas cada, 2.000 com cost-state, 100 subagentes; na base o cálculo fria leva 1,5 s e no protótipo 0,3 s.

Migração dos e2e antigos (feita antes do bind, nenhuma asserção de dado perdida): `finops-kpis.spec.ts` (K-4 e a montagem do mock em `comAvisos`) e `finops-tabela.spec.ts` (CA-1) mockam `quality.costState` com `rows` e passam a trazer `rowsTotal` (1; K-5 traz 0), porque o aviso agora olha `rowsTotal`. Consumidores de `/api/finops` e do que muda (`git grep "api/finops" src tests`, `byAgent`, `costState`): `src/components/Finops.tsx` (único consumidor de produto), `tests/unit/dados.spec.ts`, `finops-projetos.spec.ts`, `custo-acabamento.spec.ts` (chamam `finops()` ou a rota, que não mudam o cálculo; `finops-projetos` FP-2 segue verde), `tests/integration/{finops,finops-nomes,metrics,oracle,guard,paths}.spec.ts` e e2e `estado, finops-eixos, finops-grafico, finops-kpis, finops-sem-lista, finops-sobras, grafico-interativo, reconexao, tempo, totais, procedencia` (rodados contra o protótipo: só K-4 e CA-1 mudaram).

## Bordas

- entrada: `more` fora de `agent` e `costState` é 400 (tests/unit/finops-leve.spec.ts)
- legado: resposta mockada de `/api/finops` sem `byAgentTotal` ou sem `rowsTotal` não pode quebrar a tela: use `?? rows.length` onde o total faltar (tests/e2e/grafico-interativo.spec.ts, tests/e2e/finops-tabelas.spec.ts)
- colisao: n/a — nenhum nome novo de rota
- tempo: o resto pede o recorte que a carga resolveu (`src()`), nunca o período relativo (tests/e2e/finops-leve.spec.ts)
- falha: erro do `more` mostra "Não foi possível carregar o resto." sem derrubar a tela; erro da carga segue como hoje (tests/e2e/estado.spec.ts)
- real: tests/e2e/finops-leve.spec.ts

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/unit/finops-leve.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/finops-leve.spec.ts tests/unit/finops-projetos.spec.ts tests/unit/dados.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-leve.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-leve.spec.ts tests/e2e/finops-kpis.spec.ts tests/e2e/finops-tabela.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5]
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

- Medida: tempo de `/api/finops?period=mes` na base real (cópia só leitura) e bytes da primeira carga.

## Anti-Patterns

- Não crie cache nem rota nova; não mude nenhum número, ordem ou arredondamento do `finops(...)`.
- Não passe o `useState` para o `Capped.tsx` (o servidor o importa).

## Do-Not-Touch

- tests/
- src/components/data.ts
- src/components/Capped.tsx
- src/server/runtime.ts
- .cvg/
- factory/

## Open Questions

(none)
