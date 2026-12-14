---
id: T-20261214-detalhe-decisoes-r
title: "Detalhe: a aba Decisões lista as decisões estruturais do agente, cada uma com a fonte"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-detalhe-b-c2]

touches_paths:
  - src/server/detail.ts
  - src/components/Detail.tsx
  - tests/unit/detalhe-c.spec.ts
  - tests/e2e/detalhe-c.spec.ts
  - tests/unit/detalhe-decisoes.spec.ts
  - tests/e2e/detalhe-decisoes.spec.ts
creates_paths: []
tests:
  paths:
    - tests/unit/detalhe-decisoes.spec.ts
    - tests/e2e/detalhe-decisoes.spec.ts
source_note: "(none)"
created: 2026-12-14T23:00:00Z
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
signed_off_at: 2026-12-14T23:22:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8acddcb87d388d7e99a67275e724e77a98d3fccc3e0250583a0bd00981ca1744
---

# "Detalhe: a aba Decisões lista as decisões estruturais do agente, cada uma com a fonte"

> **Why:** a aba Decisões mostra "Nenhuma decisão registrada pela fonte" para um supervisor que delegou a 3 workers e foi avaliado 8 vezes. As decisões estão nos dados (arestas, juízes, uso por chamada); só não são lidas.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: detalhe | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A aba `detail-tab-decisoes` do painel `detail` lista, em ordem de hora, as decisões estruturais do agente: delegações, pedidos de julgamento, veredito (no juiz), modelo (na primeira chamada e a cada troca), compactação do contexto, e as decisões registradas pela fonte. Cada linha tem a fonte (arquivo e linha, ou o evento). A lista mostra no máximo 30 linhas, com o botão `detail-decisoes-mais` ("mais N"). Pronto quando `eval_1` a `eval_4` passam.

---

## Context

- Árvore: `runTree(db, root)` (`src/server/metrics.ts`) já dá `nodes` (com `papel`, `own`, `startedAt`, `name`, `title` via `run`), `edges` (`spawn`, `handoff`, `participated`) e a relação de juiz. A aresta `evaluation` não está na tabela `edge` como tipo tipado; `src/lib/graph-layout.ts:56-68` liga juiz ao chamador. Use a mesma relação.
- Usos: tabela `usage` (`model`, `ts`, `input`, `output`, `cache_write_short`, `cache_write_long`, `cache_read`, `purpose`, `src_path`, `src_line`). `purpose = 'compact'` é a chamada de compactação (`src/server/spans.ts`, mapa `PURPOSE`).
- Julgamento: tabela `judgment` (`verdict`, `passes`, `judge_type`). Fonte do julgamento: `src_path:src_line` da execução de juiz (tabela `run`).
- Decisões registradas: tabela `decision` (`who`, `what`, `why`, `evidence_ref`, `ts`), já lidas por `decisoesDoAgente` em `src/server/detail.ts`.
- Esforço não existe nos dados deste ramo (a folha de esforço por chamada ainda não entrou). Por isso a linha de modelo mostra "esforço não registrado". Quando a coluna `usage.effort` existir, ela entra aqui.
- Redação e corte: `redact` e `truncate` com 32768 bytes, como hoje em `src/server/detail.ts`. Não criar outra regra.
- A rota `src/app/api/runs/[id]/agentes/[agente]/route.ts` junta `agentDetail`, `decisoesDoAgente` e `tokensDoAgente`. Mantenha a forma: `decisoes` continua sendo a chave.

---

## Pedido do dono

"Decisões estruturais, cada uma com a fonte (arquivo e linha, ou o evento), em ordem de hora:"
"Decisões: mostra "Nenhuma decisão registrada pela fonte". Esse supervisor delegou a 3 workers e foi avaliado 8 vezes por juízes. As decisões estão nos dados; só não são lidas."
"delegou | aresta "delegou" (chamada de Agent, worker-start ou handoff) | "delegou a <nome do filho>: <título da tarefa>""
"pediu julgamento | aresta "avalia" | "pediu julgamento · veredito <UPHELD/REFUTED/…>""
"modelo e esforço | primeira chamada, ou troca no meio | "modelo <id> · esforço <x>", só se mudou ou na primeira"
"compactou | evento de compactação | "compactou o contexto (<antes> → <depois> tokens)""
"decisão registrada pela fonte | o que já existe hoje | como hoje"
"Regra do dono: no máximo 30 linhas visíveis em qualquer lista ou tabela, com "mais N" para abrir o resto."
"Não repetir um dado que já está na mesma tela."
"Os dados reais têm conteúdo pessoal. Nunca copie texto de mensagem para PR, commit, relatório ou fixture: só fixtures sintéticas no git."

---

## Behavior

- **B-1** [pedido: "Decisões estruturais, cada uma com a fonte (arquivo e linha, ou o evento), em ordem de hora"] — `decisoesDoAgente(db, root, agente)` devolve `{ decisoes }`, uma lista de `{ tipo, texto, fonte, instante, cortada }`, ordenada por instante; linha sem instante vai para o fim, na ordem de criação. `tipo` é um de `delegou`, `pediu julgamento`, `veredito`, `modelo`, `compactou`, `registrada`. Fora da árvore ou inexistente, `undefined`.
- **B-2** [pedido: "delegou a <nome do filho>: <título da tarefa>"] — `delegou`: uma linha por aresta `spawn` ou `handoff` que sai do agente para um filho que não é juiz; texto `delegou a <nome do filho>: <título da tarefa>`; o título é `run.title` do filho, e `sem título` quando ausente; fonte é a `evidence` da aresta; instante é o início do filho.
- **B-3** [pedido: "pediu julgamento · veredito <UPHELD/REFUTED/…>"] — `pediu julgamento`: uma linha por execução de juiz ligada ao agente pela relação de `graph-layout.ts`; texto `pediu julgamento · veredito <V>`, com `<V>` = `judgment.verdict` ou `sem veredito`; fonte é `src_path:src_line` do juiz. Quando o agente for o próprio juiz, a linha é `veredito`, com texto `deu veredito <V>` e a fonte do próprio juiz.
- **B-4** [pedido: "modelo <id> · esforço <x>"] — `modelo`: a primeira chamada com modelo e cada troca de modelo, na ordem de `usage`; texto `modelo <id> · esforço não registrado`; fonte é `src_path:src_line` da chamada. Chamadas com o mesmo modelo seguido não geram linha.
- **B-5** [pedido: "compactou o contexto (<antes> → <depois> tokens)"] — `compactou`: uma linha por chamada de `usage` com `purpose = 'compact'`; texto `compactou o contexto (<antes> → <depois> tokens)`; `antes` = soma de `input`, `cache_read`, `cache_write_short` e `cache_write_long` (sem dado quando todos forem nulos); `depois` = `output` (sem dado quando nulo). `purpose` nulo não é compactação.
- **B-6** [pedido: "decisão registrada pela fonte"] — `registrada`: uma linha por `decision` do agente, com texto `<quem>: <oque>` e, quando houver, ` · porquê: <porque>`; fonte é `evidence_ref`. Sem nenhuma linha dos tipos acima, a aba mostra `Nenhuma decisão registrada pela fonte`.
- **B-7** [pedido: "no máximo 30 linhas visíveis em qualquer lista ou tabela"] — a aba Decisões mostra as 30 primeiras; com mais linhas, o botão `detail-decisoes-mais` com o texto `mais N` (N = total − 30) mostra o resto. Caso e2e `D-5`.
- **B-8** [pedido: "Não repetir um dado que já está na mesma tela."] — nenhuma linha de Decisões repete o total com os filhos, o custo ou os tokens que já estão na aba Tokens. O custo do próprio agente aparece só na aba Tokens.
- **B-9** [pedido: "Os dados reais têm conteúdo pessoal."] — todo texto e fonte sai com `redact` e corte de 32 KiB; `cortada: true` quando cortou. Caso unit `segredo e 32 KiB` já existe e segue valendo.

---

## Tabela de casos (um teste por célula, escrito antes do bind)

Testes unitários em `tests/unit/detalhe-decisoes.spec.ts` (servidor, banco sintético); e2e em `tests/e2e/detalhe-decisoes.spec.ts`.

| Caso | Entrada | Esperado | Onde |
|---|---|---|---|
| supervisor com 3 delegações e 2 julgamentos | raiz com 3 `spawn` (workers com `title`) e 2 juízes ligados à raiz, com `judgment` | 3 linhas `delegou a …` com título, 2 linhas `pediu julgamento · veredito …`, tudo na ordem de hora, com fonte em cada uma | unit |
| worker sem filhos e sem juiz | run único com uma chamada de modelo | uma linha `modelo <id> · esforço não registrado`, sem outra | unit |
| juiz | execução de juiz com `judgment` UPHELD e uma rodada | linha `veredito` com `deu veredito UPHELD` e a fonte do juiz | unit |
| agente sem nenhum dado | run sem aresta, uso nem decisão | `decisoes: []` | unit |
| agente sem nenhum dado (tela) | mesmo run | aba mostra `Nenhuma decisão registrada pela fonte` | e2e |
| mais de 30 decisões | 31 decisões registradas | 30 linhas visíveis e `detail-decisoes-mais` com `mais 1` | e2e |
| troca de modelo | duas chamadas com modelos diferentes | duas linhas `modelo`, uma por troca | unit |
| compactação | chamada `purpose = 'compact'` com `input` nulo e `output` 500 | `compactou o contexto (sem dado → 500 tokens)` | unit |
| compactação não é uso comum | chamada com `purpose` nulo | nenhuma linha `compactou` | unit |
| registrada | uma decisão com `porque` | linha `registrada` com `quem: oque · porquê: …` e a fonte | unit |
| fora da árvore | run de outra árvore ou id inexistente | `undefined` | unit |
| supervisor na tela | fixture sintética com 3 delegações e 2 juízes | aparecem as 5 linhas na ordem, cada uma com `ver a fonte` ou fonte textual | e2e |

---

## Bordas

- entrada: `tests/unit/detalhe-decisoes.spec.ts` caso "fora da árvore" (id inexistente)
- legado: `tests/unit/detalhe-decisoes.spec.ts` caso "compactação não é uso comum" (`purpose` nulo em banco antigo)
- colisao: `tests/unit/detalhe-decisoes.spec.ts` caso "supervisor com 3 delegações e 2 julgamentos" com dois filhos de mesmo título (`sem título` e nome igual ficam separados)
- tempo: `tests/unit/detalhe-decisoes.spec.ts` caso "linha sem instante" (vai para o fim)
- falha: `tests/unit/detalhe-decisoes.spec.ts` caso "fora da árvore"
- real: `tests/e2e/detalhe-decisoes.spec.ts` (D-1 a D-5)

---

## Success Criteria

```bash
# eval_1: unitário das decisões estruturais e regressão do detalhe-c e do detalhe-b
eval_1() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && test -f tests/unit/detalhe-decisoes.spec.ts && npm run typecheck && npx vitest run tests/unit/detalhe-decisoes.spec.ts && npx vitest run tests/unit/detalhe-c.spec.ts && npx vitest run tests/unit/detalhe-b.spec.ts)
}

# eval_2: a aba Decisões tem o botão "mais N" e a aplicação compila
eval_2() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && grep -q 'detail-decisoes-mais' src/components/Detail.tsx && npm run build)
}

# eval_3: DOM da aba Decisões (D-1 a D-5) e regressão do detalhe-c
eval_3() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && test -f tests/e2e/detalhe-decisoes.spec.ts && npm run build && npx playwright test tests/e2e/detalhe-decisoes.spec.ts && npx playwright test tests/e2e/detalhe-c.spec.ts)
}

# eval_4: nada fora da folha mudou (base = ponto de partida no painel-v1); nenhuma chamada de rede nova
eval_4() {
  local top base changed
  top="$(git rev-parse --show-toplevel)" || return 1
  base="$(git -C "$top" merge-base HEAD origin/painel-v1)"
  test -f "$top/tests/e2e/detalhe-decisoes.spec.ts" || return 1
  changed="$(cd "$top" && git diff --name-only "$base" -- src/components/AgentCard.tsx src/components/Finops.tsx src/components/Provenance.tsx src/components/Spans.tsx src/components/Graph.tsx src/components/Tabela.tsx src/server/spans.ts src/server/metrics.ts src/server/redact.ts)"
  [ -z "$changed" ] || { echo "fora da folha: $changed"; return 1; }
  ! (cd "$top" && git diff "$base" -- src/components/Detail.tsx src/server/detail.ts "src/app/api/runs" | grep -E '^\+.*(fetch\(|https?://)') || { echo "rede fora do computador"; return 1; }
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: unitário das decisões estruturais (casos da tabela), fora da árvore, e regressão do detalhe-c e do detalhe-b
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-9]
    terminal: false
    expected_duration_sec: 240
  - id: eval_2
    description: botão "mais N" presente na aba e build da aplicação
    runnable: bash
    check_type: deterministic
    verifies: [B-7]
    terminal: false
    expected_duration_sec: 300
  - id: eval_3
    description: DOM da aba Decisões (sem dado, mais de 30, supervisor na tela) e regressão do detalhe-c
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6, B-7]
    terminal: false
    expected_duration_sec: 480
  - id: eval_4
    description: cartão, grafo, tabela, finops e servidor de passos como estavam no ponto de partida; nenhuma chamada de rede nova
    runnable: bash
    check_type: deterministic
    verifies: [B-8]
    terminal: true
    expected_duration_sec: 30

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 25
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
eval_1 && eval_2 && eval_3 && eval_4
```

---

## Rollback Plan

Reverter o commit da folha. Nenhum dado é apagado: as funções só leem o banco.

---

## Observability Hooks

- Fonte de cada linha da aba Decisões, no próprio DOM (`ver a fonte` ou texto `Fonte:`).

---

## Anti-Patterns

- Não ler a tabela `decision` como única fonte: as linhas estruturais vêm da árvore, do uso e dos juízes.
- Não mostrar `0` para dado ausente: `sem dado` ou `não registrado`.
- Não copiar texto real de mensagem para fixture: só dados sintéticos.

---

## Do-Not-Touch

- Os testes já escritos (tests/unit/detalhe-decisoes.spec.ts, tests/e2e/detalhe-decisoes.spec.ts, detalhe-c): o código é que muda para eles.

- src/components/AgentCard.tsx
- src/components/Finops.tsx
- src/components/Provenance.tsx
- src/components/Spans.tsx
- src/components/Graph.tsx
- src/components/Tabela.tsx
- src/components/RunTabs.tsx
- src/server/spans.ts
- src/server/metrics.ts
- src/server/redact.ts
- tests/unit/detalhe-b.spec.ts
- tests/e2e/detalhe-b.spec.ts
- cvg/ (exceto este spec)
- .cvg/
- factory/

---

## DOM

Cada linha é um elemento `data-testid="detail-decisao"` com o texto e `Fonte: <code>`; o botão é `detail-decisoes-mais`.

## Testes por comportamento

B-1 a B-6 e B-9: tests/unit/detalhe-decisoes.spec.ts; B-6 e B-7: tests/e2e/detalhe-decisoes.spec.ts; B-8: eval_4.

---

## Open Questions

(none — esforço não registrado e a relação de compactação são decisões desta folha, ditas em Context e B-4/B-5)
