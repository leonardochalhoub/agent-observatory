---
id: T-20261214-grafico-faixa-r2
title: "Gráficos da FinOps: faixa do dia, legenda, custo antes de tokens e tooltip com a tabela fechada de zero, nulo, parcial e oculto"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 3
agent: claude
parent: factory/TASKPLAN.md
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Finops.tsx
  - src/app/globals.css
  - tests/e2e/reconexao.spec.ts
  - tests/e2e/app.ts
creates_paths:
  - tests/e2e/grafico-interativo.spec.ts
tests:
  paths:
    - tests/e2e/grafico-interativo.spec.ts
    - tests/e2e/reconexao.spec.ts
    - tests/e2e/app.ts
source_note: "(none)"
created: 2026-12-14T14:21:28Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T14:25:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:02b25d817eba0603653665e77e9373be251370a5d019713b628fbbe7b3762611
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-14T14:41:17Z
accepted_tier: 1
accepted_attempt_id: 435b0cfc-31b6-41b2-bf7a-409771efbf9f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:02b25d817eba0603653665e77e9373be251370a5d019713b628fbbe7b3762611
acceptance_record_digest: sha256:a2f73c73891c6b9506bb4be088248c2949292044c38d050284725e436e02c56c
---

# Gráficos da FinOps: barras no tamanho real, faixa do dia, legenda, custo antes de tokens e dia sem dado

> **Why:** os gráficos de barra da FinOps precisam de hover, clique e legenda. A folha anterior (`T-20261214-grafico-faixa-r-c2`, estacionada) ficou verde, mas o tooltip somava o total só das séries registradas sem dizer que era parcial: faltava fechar o que mostrar com valor ausente.

---

## Goal

Nos dois gráficos de barra da FinOps (custo e tokens): barras no tamanho real; passar o mouse na faixa do dia abre o tooltip; clicar na faixa filtra o dia; a legenda liga e desliga séries; o eixo Y começa em 0; custo antes de tokens. O tooltip segue a tabela fechada de `## Tabela de estados`, e nada além dela. Pronto quando o Exit Check passa e o juiz não refuta. Só os arquivos em `touches_paths`; os testes em `tests/e2e/` são escritos pelo supervisor antes do bind e commitados depois dele.

---

## Papéis

- supervisor: Teo | agentspec:architect:genai-architect
- worker: Vega | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Context

Ponto de partida: a branch local `leaf-grafico-faixa-r-c2` (só leitura) passou GI-1 a GI-6 e F6. Reaproveite o diff de produto dela em `src/components/Finops.tsx` e `src/app/globals.css` (`git show leaf-grafico-faixa-r-c2:src/components/Finops.tsx` e `git show leaf-grafico-faixa-r-c2:src/app/globals.css`; `Finops.tsx` e `globals.css` não mudaram em `painel-v1` desde então) e mude só o componente `tooltip` de `Chart` para cumprir a tabela. O resultado é julgado inteiro. Os testes em `tests/e2e/` já estão commitados: não os edite.

O que muda em relação à referência, só no tooltip de balde com chamadas:

1. Balde de hora: o rótulo do tooltip é "DD/MM HHh" também quando há chamadas (a referência só faz isso no dia sem execução). O eixo e a tabela "Quando" continuam "HHh".
2. A linha de total existe no gráfico de tokens (o que tem mais de uma série na lista, `series.length > 1`), mesmo com uma só série ligada, e soma as quatro séries, ligadas ou não.
3. Com alguma série desligada na legenda, o rótulo da linha é "Total do dia (todas as séries)"; com todas ligadas, "Total".
4. Com N séries nulas (N de 1 a 3) a linha é "<rótulo>: X parcial (N sem dado)", com X = soma das séries registradas (mesmo que seja 0). Com as quatro nulas, "<rótulo>: sem dado".

No dia sem execução (`calls === 0`) o rótulo é o mesmo dos outros estados: "DD/MM", "DD/MM HHh" no balde de hora, "DD/MM/AAAA" quando o período cruza o ano (isto é, o rótulo do balde que a tela já usa, `row.label`, mais o dia no balde de hora).

"Série nula" é o valor do balde ser nulo (`chartNumber` devolve `null`): nenhuma chamada do balde registra a categoria. A API não conta chamadas sem categoria; soma de só parte das chamadas está fora desta folha.

O `Tooltip` precisa de `filterNull={false}` (já está na referência). Barras sem `minPointSize`. Paleta e legenda como na referência.

Especialista: Vega é o especialista em visualização de dados e carrega a skill `dataviz` antes de tocar em gráfico.

---

## Pedido do dono

Dono: "hover mostra séries e total; clique no dia filtra esse dia; legenda liga e desliga séries; eixo Y começa em 0; custo antes de tokens"

Dono (desenho): "barras sempre com o tamanho real (sem tamanho mínimo); o alvo de hover e de clique é a faixa inteira do dia, não o segmento"

Dono (dia sem chamada): "o tooltip mostra uma linha: «08/12 · nenhuma execução · US$ 0,00»"; "com a contagem: «3 chamadas sem custo calculado»"

Coordenador (tabela fechada, 2026-12-14, transcrita em `## Tabela de estados`): "o contrato fecha todos os casos"; "Não acrescente comportamento fora da tabela."

---

## Ciclo anterior

- causa: o spec não fechava o que fazer com valores ausentes; o juiz achou um caso por rodada (4 REFUTED), o último o Total sem marca de parcial.
- correcao: tabela fechada de zero, nulo, parcial, oculto, hora e ano, com um teste por linha escrito antes do bind.
- skill: fabrica-licoes (tela com agregados traz a tabela fechada no spec); o coordenador leva a lição para a fábrica.

---

## Tabela de estados

Só o tooltip. Fechada: o que não está aqui não muda. No gráfico de custo não há linha de total: "Custo do dia" é a linha da série "Equivalente em API", no formato que a tela já usa (`value()`, com "≈").

| Estado do dia ou da série | Valor da série no tooltip | Total de tokens do dia | Custo do dia | Teste |
|---|---|---|---|---|
| nenhuma execução no dia | não lista séries; uma linha "DD/MM · nenhuma execução · US$ 0,00" | 0 (dito pela linha única) | US$ 0,00 (a mesma linha) | TB-1 |
| série com valor 0 | "0" | soma normal | soma normal | TB-2 |
| série nula (a fonte não registra a categoria) | "sem dado" | "Total: X parcial (N sem dado)" | "US$ X parcial (N sem dado)" se faltar preço ou token de alguma chamada, com a linha "N chamadas sem custo calculado" | TB-3 |
| todas as séries nulas | "sem dado" em cada uma | "Total: sem dado" | "sem dado" (e a linha da contagem) | TB-4 |
| série oculta pela legenda | some do tooltip | soma todas as séries, ocultas também, com o rótulo "Total do dia (todas as séries)" (parcial e sem dado como acima) | igual | TB-5 |
| balde por hora | rótulo "DD/MM HHh" | igual | igual | TB-6 |
| período que cruza o ano | rótulo com o ano | igual | igual | TB-7 |

---

## Behavior

- **B-1** [pedido: "hover mostra séries e total"] — GIVEN período semana WHEN o mouse passa na faixa do dia (a coluna, não a barra) do gráfico de tokens THEN o tooltip visível lista Entrada, Saída, Escrita de cache, Leitura de cache e Total, e o valor de entrada é o da linha 1 da tabela "Quando" de tokens.
- **B-2** [pedido: "clique no dia filtra esse dia"] — GIVEN período semana WHEN clico na faixa do dia do gráfico de custo THEN De e Até ficam iguais ao dia do balde, o rótulo do período mostra esse dia e nenhuma pílula de período fica ativa.
- **B-3** [pedido: "legenda liga e desliga séries"] — GIVEN as quatro séries ligadas WHEN clico em "Entrada" na legenda do gráfico de tokens THEN a série some do gráfico e do tooltip e o botão fica com `aria-pressed="false"`; clicar de novo devolve a série.
- **B-4** [pedido: "legenda liga e desliga séries"] — GIVEN as quatro séries desligadas WHEN olho o gráfico de tokens THEN aparece "Nenhuma série ligada" e nenhuma barra; ligar uma série de volta mostra o gráfico com ela.
- **B-5** [pedido: "custo antes de tokens"] — GIVEN a FinOps aberta WHEN leio a ordem dos títulos THEN "Equivalente em API (estimativa) por intervalo" vem antes de "Tokens por intervalo".
- **B-6** [pedido: "barras sempre com o tamanho real (sem tamanho mínimo)"] — GIVEN qualquer período WHEN o gráfico é desenhado THEN cada segmento tem a altura do seu valor, sem `minPointSize` nem altura mínima de barra no código.
- **B-7** [pedido: "o alvo de hover e de clique é a faixa inteira do dia, não o segmento"] — GIVEN período semana WHEN o ponteiro está num ponto da faixa do dia acima da barra THEN o hover e o clique valem para o dia inteiro (eval_1 GI-1 e GI-2 mexem nesse ponto).
- **B-8** [pedido: "eixo Y começa em 0"] — GIVEN a legenda com uma série desligada WHEN leio os rótulos do eixo Y THEN o rótulo "0" está presente (GI-3).
- **B-9** [pedido: "o tooltip mostra uma linha"] — GIVEN um balde com `calls` 0 WHEN o ponteiro está na faixa dele, em qualquer dos dois gráficos THEN o tooltip é a linha única "<rótulo> · nenhuma execução · US$ 0,00", com rótulo "DD/MM" (no balde de hora "DD/MM HHh"; com o ano quando o período cruza o ano) (TB-1, TB-6, TB-7).
- **B-10** [pedido: "o contrato fecha todos os casos"] — GIVEN um balde com chamadas e séries zero WHEN leio o tooltip THEN mostra "0" (no custo "≈ US$ 0,00") e o total soma normal (TB-2).
- **B-11** [pedido: "o contrato fecha todos os casos"] — GIVEN um balde com chamadas e de 1 a 3 séries nulas WHEN leio o tooltip de tokens THEN as nulas dizem "sem dado" e o total diz "X parcial (N sem dado)"; no custo, com `missing` maior que 0, "≈ US$ X parcial (N sem dado)" (TB-3).
- **B-12** [pedido: "com a contagem"] — GIVEN um balde com todas as séries nulas e chamadas sem custo WHEN leio o tooltip THEN cada série e o total dizem "sem dado", e o de custo diz "sem dado" com "N chamadas sem custo calculado" (TB-4).
- **B-13** [pedido: "legenda liga e desliga séries"] — GIVEN uma ou mais séries desligadas WHEN leio o tooltip de tokens THEN as desligadas não aparecem e a linha "Total do dia (todas as séries)" soma as quatro (TB-5).
- **B-14** [pedido: "o contrato fecha todos os casos"] — GIVEN balde por hora ou período que cruza o ano, com ou sem chamadas WHEN leio o tooltip THEN o rótulo é "DD/MM HHh" ou leva o ano (TB-6, TB-7).
- **B-15** [pedido: "clique no dia filtra esse dia"] — GIVEN um dia sem execução, com dado não registrado ou zerado WHEN clico na faixa dele THEN De e Até ficam iguais a esse dia (GI-6).

---

## Bordas

- entrada: eval_1 (hover e clique na faixa; legenda; GI-1 a GI-4)
- legado: n/a — nada é lido do banco antigo nesta fatia
- colisao: n/a — as séries têm nomes fixos; todas desligadas é B-4 em eval_1
- tempo: eval_1 (TB-6 balde de hora, TB-7 virada de ano, GI-2 dia do clique)
- falha: eval_1 (TB-1 a TB-5: sem execução, zero, nulo, todas nulas, ocultas; GI-6)
- real: prévia em :4400 (tests/e2e/grafico-interativo.spec.ts) e e2e completo

---

## Success Criteria

Build antes do teste: o checkout limpo do loop não tem `.next`.

```bash
# eval_1: B-1 a B-5 e B-7 a B-15 (GI-1 a GI-6, TB-1 a TB-7) e F6 de reconexao (seletores por seção); saída do build em silêncio, a do teste por último
eval_1() {
  ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck >/dev/null 2>&1 && npm run build >/dev/null 2>&1 && npx playwright test grafico-interativo.spec.ts reconexao.spec.ts -g "GI-[1-6] |TB-[1-7] |F6 " --max-failures=5 --reporter=line 2>&1 | tail -150 )
}

# eval_2: B-6, sem tamanho mínimo de barra no código
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && ! grep -n "minPointSize" src/components/Finops.tsx
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: GI-1 a GI-6, TB-1 a TB-7 e os F6 de reconexao passam (faixa do dia, legenda, ordem e a tabela de estados do tooltip)
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15]
    terminal: true
    expected_duration_sec: 300
  - id: eval_2
    description: nenhum minPointSize em src/components/Finops.tsx (barras no tamanho real)
    runnable: bash
    check_type: deterministic
    verifies: [B-6]
    terminal: true
    expected_duration_sec: 5

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata: {}
```

---

## Exit Check

```bash
eval_1 && eval_2
```

---

## Rollback Plan

1. `git checkout -- src/components/Finops.tsx src/app/globals.css` para os arquivos ainda não commitados.
2. Se já houver commit do executor, `git revert --no-commit` dos commits da branch `task/` deste leaf; nada é apagado de `painel-v1`.
3. Marque o leaf como `parked` com `blocked_reason` apontando o teste que falhou.

---

## Observability Hooks

- **Expected duration:** 10 a 20 min (build, typecheck e os testes de navegador).
- **Key metric:** GI-1 a GI-6, TB-1 a TB-7 e F6 passando contra a árvore; `minPointSize` ausente.
- **Alert condition:** qualquer GI falhando depois de o juiz UPHELD.
- **Log tail:** saída do `npx playwright test` no log do loop.

---

## Anti-Patterns

- **Don't** editar `tests/e2e/`: os testes já estão escritos.
- **Don't** acrescentar comportamento fora da tabela de estados.
- **Don't** pôr `minPointSize`, altura mínima de barra, gap ou borda que encolhe segmento, nem cantos arredondados nas barras (deformam o dado pequeno).
- **Don't** trocar as cores da paleta nesta folha (escolha de produto do dono).
- **Don't** usar `title` nativo nem balão de texto fora do tooltip (o `noChartPopups` proíbe).
- **Don't** mexer em grafo (`src/components/Graph.tsx`) nem em cartão (`src/components/AgentCard.tsx`).
- **Don't** usar link simbólico de `node_modules` no worktree; use cópia ou `npm ci`.

---

## Do-Not-Touch

- src/components/Graph.tsx
- src/components/AgentCard.tsx
- src/components/format.ts
- factory/
- cvg/
- .claude/
- .cvg/

---

## Open Questions

1. **Clique na faixa** — confirmar no Recharts 3.11.3 que o `onClick` do `BarChart` dispara com o ponteiro num ponto vazio da coluna; se não disparar, escolha a solução que passe GI-2 com o menor código (não mudar o alvo para o segmento).
2. **Tooltip visível** — o tooltip fica no DOM oculto; o teste usa `:visible`. Não adicionar `title` nativo.
