---
id: T-20261214-detalhe-b-c2
title: "Painel detail ao clicar no nó ou na linha: abas Contexto e Entrada e saída"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-tabela-b]
supersedes: (none)

touches_paths:
  - src/components/RunTabs.tsx
  - src/components/Graph.tsx
  - src/components/Tabela.tsx
creates_paths:
  - src/components/Detail.tsx
  - src/lib/detalhe.ts
  - src/server/detail.ts
  - "src/app/api/runs/[id]/agentes/[agente]/route.ts"
  - tests/unit/detalhe-b.spec.ts
  - tests/e2e/detalhe-b.spec.ts
tests:
  paths:
    - tests/unit/detalhe-b.spec.ts
    - tests/e2e/detalhe-b.spec.ts
source_note: "(none)"
created: 2026-12-14T18:55:00Z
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
evidence_refs: []
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T18:51:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:db37b1d8d6fbec64257c585dd05b83ed86f1835c1e67747c16242ac4163e0ac6
---

# "Painel detail ao clicar no nó ou na linha: abas Contexto e Entrada e saída"

> **Why:** o detalhe da execução ainda não abre por agente: os testes e2e de detalhe, idioma, hostil e vazamento esperam o painel `detail` com abas.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: detalhe | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Clicar (ou Enter/espaço) num nó do grafo ou numa linha da aba Tabela abre o painel `detail` com as abas `detail-tab-contexto` ("Contexto") e `detail-tab-io` ("Entrada e saída"). Esc fecha e devolve o foco ao nó ou à linha. Pronto quando `eval_1`, `eval_2`, `eval_3` e `eval_4` passam.

---

## Ciclo anterior

- causa: (1) eval_4 comparava com a ponta viva de `origin/painel-v1`, que andou depois do corte (PR 53 e 54 mexem em `Finops.tsx` e `metrics.ts`); o diff dava vazio só por isso. (2) eval_3: a aba "Entrada e saída" mostrava só a primeira entrada e a última saída do agente; o contrato e2e `E-HISTUI` (`tests/e2e/detalhe.spec.ts`) exige o histórico do agente em ordem (mensagens, chamadas e resultados de ferramenta, pensamento).
- correcao: (1) eval_4 compara com `git merge-base HEAD origin/painel-v1`, a base do corte. (2) B-7 passa a ser o histórico completo do agente, na ordem, com papel (entrada, saída, pensamento); `agentDetail` devolve `passos`, não `entrada`/`saida`. Testes unitários reescritos para o formato novo.
- skill: lição para a `fabrica-licoes` (sem editar a skill nesta folha): eval de "fora da folha" compara com o merge-base do corte, nunca com o tip vivo do base; e a Pedido do dono deve citar o contrato e2e que já existe no repositório (`tests/e2e/*.spec.ts`), não só o pedido em frases.
- trabalho do ciclo 1 (WIP, commit antes do bind deste ciclo): `Detail.tsx`, `lib/detalhe.ts`, `server/detail.ts`, rota `agentes/[agente]`, ajustes em `Graph.tsx`, `RunTabs.tsx`, `Tabela.tsx`. Passaram eval_1 (exceto a forma nova) e eval_2; eval_3 passou em 3 de 4 testes.

## Context

- Servidor: `src/server/spans.ts` tem `spanDetail(db, root, "a<id>")`, que já devolve entrada (primeira mensagem do usuário) e saída (última do assistente) redigidas e com `truncated`. Esse é o "Detalhe" dos Passos: reuso, não regra nova (limite `max_body_bytes` = 32768, redação em `src/server/redact.ts`).
- Contexto: eventos `type = 'context'` do run (Claude: `system` e `blob`; Codex: `base_instructions` e os demais papéis). `maxContext` já existe por nó em `runTree` (`src/server/metrics.ts`).
- Grafo: `src/components/Graph.tsx` já tem `onNodeClick` (cartão). Só se acrescenta o clique e a tecla; o texto do cartão não muda (outro worker está nele).
- Tabela: `src/components/Tabela.tsx` tem linhas com `tabIndex=0` e Enter ainda não faz nada (ver `tests/unit/tabela-b.spec.ts`).
- O painel é o estado de `RunTabs` (`selected` com o id do run e o elemento de volta). Abas de decisões e tokens são a folha `detalhe-c`.

---

## Pedido do dono

"Clicar num nó do grafo, ou numa linha da Tabela, abre o painel `detail`."
"Enter e espaço também abrem; Esc fecha e devolve o foco ao nó."
"Abas `detail-tab-contexto` e `detail-tab-io`."
"Contexto: prompt de sistema, skills e arquivos carregados, mais o contexto máximo."
"Marque quando o contexto passa de 200 mil, com o texto 'acima de 200k'."
"Entrada e saída: o que o agente recebeu e o que devolveu."
"Use a mesma redação de segredos e o mesmo limite de 32 KiB por mensagem que o Detalhe dos Passos já usa."
"Não crie outra regra."
"Nada de dado pessoal fora do computador."
"Não mexa no texto do cartão do nó."
"Não repita no painel um dado que já está na mesma tela."

---

## Behavior

- **B-1** [pedido: "Clicar num nó do grafo, ou numa linha da Tabela, abre o painel `detail`."] — GIVEN a aba Arquitetura WHEN clico num nó THEN `data-testid="detail"` fica visível com a aba Contexto selecionada. Caso e2e `B-1`.
- **B-2** [pedido: "Enter e espaço também abrem; Esc fecha e devolve o foco ao nó."] — GIVEN o nó focado WHEN Enter ou espaço THEN abre; WHEN Esc THEN fecha e o foco volta ao nó (`.react-flow__node`). Caso e2e `B-2`.
- **B-3** [pedido: "Enter e espaço também abrem; Esc fecha e devolve o foco ao nó."] — GIVEN uma linha da aba Tabela focada WHEN Enter THEN abre; WHEN Esc THEN a linha recebe o foco. Caso e2e `B-3`.
- **B-4** [pedido: "Abas `detail-tab-contexto` e `detail-tab-io`."] — GIVEN o painel aberto WHEN clico em "Entrada e saída" THEN o tabpanel de `detail-tab-io` mostra a entrada e a saída do agente. Caso e2e `B-1`.
- **B-5** [pedido: "Contexto: prompt de sistema, skills e arquivos carregados, mais o contexto máximo."] — o servidor devolve, por agente, as partes de contexto (`Prompt de sistema` para `system` e `base_instructions`; `Skills e arquivos carregados` para os demais) e o `maximo`. Casos unit (`agentDetail`, `rotuloParte`).
- **B-6** [pedido: "Marque quando o contexto passa de 200 mil, com o texto 'acima de 200k'."] — `marcaContexto(maximo)` devolve "acima de 200k" só acima de 200000; a aba Contexto mostra a marca. Casos unit e e2e `B-4`.
- **B-7** [pedido: "Entrada e saída: o que o agente recebeu e o que devolveu."] — a aba "Entrada e saída" lista o histórico do agente em ordem de instante: mensagem do usuário e resultado de ferramenta são `entrada`; mensagem do assistente e chamada de ferramenta (com o nome) são `saida`; pensamento é `pensamento`. Pensamento sem texto mostra "Não registrado pela fonte" (`textoDoPasso`). Sem saída e com o agente ainda rodando, a aba mostra "em andamento" (`rodape`). Casos unit e e2e `B-1`.
- **B-8** [pedido: "Use a mesma redação de segredos e o mesmo limite de 32 KiB por mensagem que o Detalhe dos Passos já usa."] — o texto sai redigido (`[REDIGIDO:anthropic]`) e a mensagem de 32 KiB chega com `truncated: true`. Casos unit.
- **B-9** [pedido: "Nada de dado pessoal fora do computador."] — a rota nova só lê o banco local; nenhum `fetch` para fora. Verificado por `eval_4`.
- **B-10** [pedido: "Não mexa no texto do cartão do nó."] — no `Graph.tsx` nenhuma linha removida traz rótulo de cartão ("estado:", "modelo:", "temperatura", "contexto máximo", "próprio", "com os filhos", "sem workers", "veredito", "passes", "início", "duração", "tipo:", "ligação"). Verificado por `eval_4`. `AgentCard.tsx`, `Provenance.tsx`, `Finops.tsx`, `Spans.tsx`, `spans.ts`, `metrics.ts` ficam como estão.
- **B-11** [pedido: "Não repita no painel um dado que já está na mesma tela."] — a aba Contexto não repete custo, tokens, modelo, estado nem temperatura (esses ficam no cartão); o `maximo` aparece só no painel, na aba Contexto. Caso e2e `B-4` (o texto da aba não tem "US$" nem "temperatura").

---

## Tabela de casos (um teste por célula, escrito antes do bind)

Os testes estão em `tests/unit/detalhe-b.spec.ts` (servidor e funções puras) e `tests/e2e/detalhe-b.spec.ts` (DOM).

| Caso | Entrada | Esperado | Onde |
|---|---|---|---|
| agente sem dado | run sem eventos nem uso | `contexto: []`, `passos: []`, `maximo: null` | unit |
| juiz | run de papel juiz ligado por `evaluation` | contexto e passos são os do juiz, não os do principal | unit |
| mensagem acima de 32 KiB | mensagem de 32768 bytes com `truncated` | passo `entrada` com o texto inteiro e `cortada: true`; ≤ 32 KiB | unit |
| segredo no texto | contexto e mensagem com chave `sk-ant-…` | saem como `[REDIGIDO:anthropic]`; o segredo não aparece no JSON | unit |
| agente em andamento | run sem `ended_at` com pedido e sem resposta | só passo `entrada`; `rodape(passos, true)` = "em andamento"; `rodape(passos, false)` = `null` | unit |
| execução de 1 agente | run único com contexto, pedido e resposta | uma parte de contexto "Prompt de sistema"; passos `entrada` e `saida` na ordem | unit |
| pensamento vazio | mensagem `thinking` sem texto | passo `pensamento`; texto "Não registrado pela fonte" | unit |
| fora da árvore | run de outro conjunto ou id inexistente | `undefined` (a rota responde 404) | unit |
| marca 200k | `maximo` 200000, 200001, `null` | sem marca, com marca "acima de 200k", sem marca | unit |
| rótulos | `system`, `base_instructions`, `blob` | Prompt de sistema, Prompt de sistema, Skills e arquivos carregados | unit |
| clique no nó | nó `solo-main` | `detail` visível, `detail-tab-contexto` selecionada | e2e |
| teclado no nó | Enter, espaço, Esc | abre, abre, fecha e foco volta ao nó | e2e |
| teclado na linha | Enter, Esc | abre, fecha e foco volta à linha | e2e |
| acima de 200k na tela | `maximo` 250000 pela rota | aba Contexto mostra "acima de 200k" | e2e |

---

## Bordas

- entrada: n/a — a rota só lê o banco; nenhuma entrada nova do usuário
- legado: n/a — nenhuma coluna nova; banco antigo sem contexto mostra "não registrada" (unit "agente sem dado")
- colisao: `tests/unit/detalhe-b.spec.ts` caso "juiz" (dois runs ligados, o contexto não se mistura)
- tempo: `tests/unit/detalhe-b.spec.ts` caso "agente em andamento" (sem `ended_at`)
- falha: `tests/unit/detalhe-b.spec.ts` caso "fora da árvore" (id inexistente ou de outro run)
- real: `tests/e2e/detalhe-b.spec.ts` (B-1 a B-4)

---

## Success Criteria

```bash
# eval_1: unitário do servidor e das funções puras (B-5 a B-8, tabela de casos)
eval_1() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run typecheck && npx vitest run tests/unit/detalhe-b.spec.ts)
}

# eval_2: a aplicação compila com o painel
eval_2() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run build)
}

# eval_3: DOM do painel (B-1 a B-4, B-6 e B-11)
eval_3() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npx playwright test tests/e2e/detalhe-b.spec.ts)
}

# eval_4: nada de cartão mudou (B-9, B-10), contra o merge-base do corte (não contra a ponta viva do painel-v1)
eval_4() {
  local top removed changed
  top="$(git rev-parse --show-toplevel)" || return 1
  base="$(cd "$top" && git merge-base HEAD origin/painel-v1)" || return 1
  changed="$(cd "$top" && git diff --name-only "$base" -- src/components/AgentCard.tsx src/components/Finops.tsx src/components/Provenance.tsx src/components/Spans.tsx src/server/spans.ts src/server/metrics.ts src/server/redact.ts)"
  [ -z "$changed" ] || { echo "fora da folha: $changed"; return 1; }
  removed="$(cd "$top" && git diff -U0 "$base" -- src/components/Graph.tsx | grep '^-' | grep -v '^---' | grep -E 'estado:|modelo:|temperatura|contexto máximo|próprio|com os filhos|sem workers|veredito|passes|início|duração|tipo:|ligação' || true)"
  [ -z "$removed" ] || { echo "texto do cartão removido: $removed"; return 1; }
  ! (cd "$top" && git diff "$base" -- src/components/Detail.tsx src/server/detail.ts src/lib/detalhe.ts "src/app/api/runs" | grep -E '^\+.*(fetch\(|https?://)') || { echo "rede fora do computador"; return 1; }
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: unitário do servidor (agentDetail) e das funções puras: seis casos da tabela, marca 200k e rótulos
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-6, B-7, B-8]
    terminal: false
    expected_duration_sec: 180
  - id: eval_2
    description: build da aplicação com o painel e a rota nova
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 300
  - id: eval_3
    description: DOM do painel por clique e teclado, abas, Esc com foco, marca 200k na aba
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-11]
    terminal: false
    expected_duration_sec: 420
  - id: eval_4
    description: cartão intacto (sem linha removida de rótulo), arquivos de cartão e passos como estavam, nenhuma chamada de rede nova
    runnable: bash
    check_type: deterministic
    verifies: [B-9, B-10]
    terminal: true
    expected_duration_sec: 10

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
  backend_metadata:
    model: haiku
    effort: high
```

---

## Exit Check

```bash
eval_1 && eval_2 && eval_3 && eval_4
```

---

## Rollback Plan

1. `git revert --no-commit HEAD` se houve commit da folha
2. `git checkout -- src/components/RunTabs.tsx src/components/Graph.tsx src/components/Tabela.tsx` e remover os arquivos criados para o que não foi commitado
3. marcar a folha como `parked` com `blocked_reason`

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't tocar no texto do cartão do nó** — só clique e tecla (B-10).
- **Don't mudar os testes para passar** — `tests/unit/detalhe-b.spec.ts` e `tests/e2e/detalhe-b.spec.ts` são contrato.
- **Don't criar outra regra de redação ou de limite** — reuse `redact` e o `truncated` gravado na ingestão (B-8).
- **Don't abrir as abas decisões e tokens** — são da folha `detalhe-c`; aqui só as duas abas pedidas.
- **Don't repetir no painel custo, tokens, modelo, temperatura ou estado** — já estão no cartão (B-11).

---

## Do-Not-Touch

- src/components/AgentCard.tsx
- src/components/Finops.tsx
- src/components/Provenance.tsx
- src/components/Spans.tsx
- src/server/spans.ts
- src/server/metrics.ts
- src/server/redact.ts
- tests/unit/tabela-a.spec.ts
- tests/unit/tabela-b.spec.ts
- tests/e2e/tabela-b.spec.ts
- cvg/ (exceto este spec)
- .cvg/
- factory/

---

## Open Questions

(none — this task is fully specified)
