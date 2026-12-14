---
id: T-20261214-grafico-faixa-r-c2
title: "Gráficos da FinOps: barras no tamanho real, alvo de hover e clique é a faixa do dia, legenda liga e desliga, custo antes de tokens, dia sem dado continua no tooltip"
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
created: 2026-12-14T13:25:00Z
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
signed_off_at: 2026-12-14T13:37:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:67925b4d820d14ce88cad1df4039708227849b2e2cc1f14bd38b8c50b486b5f2
---

# Gráficos da FinOps: barras no tamanho real, faixa do dia, legenda, custo antes de tokens e dia sem dado

> **Why:** os gráficos de barra da FinOps mostram só barras; para ler um dia é preciso ir à tabela, e não dá para tirar uma série da vista. A folha anterior (`T-20261214-grafico-interativo-faixa`, estacionada) entregou quase tudo, e o juiz recusou por um defeito: num dia com métricas nulas o tooltip não aparece.

---

## Goal

Nos dois gráficos de barra da FinOps (custo e tokens): as barras têm o tamanho real do valor, sem tamanho mínimo; passar o mouse em qualquer ponto da faixa do dia mostra as séries ligadas e o total; clicar na faixa do dia filtra esse dia; a legenda liga e desliga séries; o eixo Y começa em 0; o gráfico de custo vem antes do de tokens. Um dia sem execução, um dia com dado não registrado e um dia zerado continuam na faixa e no tooltip, cada um com o seu texto, e o clique neles filtra. Pronto quando o Exit Check passa e o juiz não refuta. Só os arquivos em `touches_paths`; `tests/e2e/grafico-interativo.spec.ts` e os seletores de `tests/e2e/reconexao.spec.ts` (F6) são escritos pelo supervisor depois do bind e antes do loop.

---

## Papéis

- supervisor: Teo | agentspec:architect:genai-architect
- worker: Vega | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Context

Referência do que já passou: a branch local `task/grafico-faixa-r` (ciclo anterior, só leitura; `git show task/grafico-faixa-r:src/components/Finops.tsx` e `:src/app/globals.css`) passou GI-1 a GI-5, F6 e a versão anterior do GI-6 numa cópia limpa. Reaproveite esse diff de produto em `Finops.tsx` e `globals.css` e mude só o conteúdo do tooltip conforme B-9 a B-11; o resultado é julgado inteiro.

O `Tooltip` precisa de `filterNull={false}` (já está na referência): sem isso o Recharts descarta as entradas nulas e o tooltip some.

Texto do tooltip, pelo balde (`metric`): com `calls === 0` (dia que só tem tempo de execução; nos dados reais, 08 a 10/12) o tooltip inteiro é uma linha, `<rótulo do balde> · nenhuma execução · US$ 0,00`, igual nos dois gráficos (literal, sem "≈"). Com `calls > 0`, o rótulo, uma linha por série ligada com `value()` ("sem dado" quando o valor é nulo, "0" quando é zero; custo zero sai "≈ US$ 0,00") e o Total quando há 2 ou mais séries ligadas ("sem dado" quando todas são nulas). No gráfico de custo, quando `metric.missing > 0`, mais uma linha com a contagem: "3 chamadas sem custo calculado" ("1 chamada sem custo calculado" no singular). A tabela "Quando" não muda nesta folha.

Especialista: Vega é o especialista em visualização de dados e carrega a skill `dataviz` antes de tocar em gráfico; roda `scripts/validate_palette.js` se a paleta mudar. `dataviz` não é id do catálogo, então a linha do worker é a do quadro para front/UI (`especialistas.md`). O juiz de fato é `codex` (`cvg verify`); a linha do juiz segue o quadro.

`src/components/Finops.tsx`: o componente `Chart` (perto da linha 72) monta os dados com `chartNumber` e desenha um `BarChart` do Recharts 3.11.3, com uma `Bar` por série (`stackId="a"`). Hoje não há `Tooltip`, a legenda é `<li>` (não botão), não há clique, e tokens é desenhado antes de custo (linhas ~252 e ~256). A tabela "Quando" logo abaixo de cada gráfico (`Rows`) já traz os mesmos números, formatados por `value()` de `src/components/format.ts`; o tooltip usa esse mesmo texto.

Recharts: o `Tooltip` com o gatilho padrão de eixo mostra as séries da coluna do dia sob o ponteiro, inclusive quando o ponteiro está num ponto vazio acima da barra. `onClick` no `BarChart` recebe o balde ativo (`activePayload`, com o `payload` da linha). Use `Bar name` com o rótulo em português. O tooltip fica no DOM oculto; os testes usam `:visible`.

Tamanho real: não existe `minPointSize`. Nenhuma altura mínima de barra e nenhum gap de 2 px entre segmentos (um gap ou borda de 1 a 2 px come um segmento pequeno e volta a deformar o dado). Os dois são decisão de desenho registrada, não esquecimento.

Paleta: as cores atuais (`#2a78d6`, `#eb6834`, `#1baf7a`, `#7a68d8`) não mudam nesta folha. Validador (`scripts/validate_palette.js`, skill `dataviz`), executado antes do spec: claro, sem FAIL; único WARN é contraste do verde-água (`#1baf7a`) 2,82:1 abaixo de 3:1, coberto pela tabela "Quando" logo abaixo do gráfico; escuro (`#101318`), todos os checks PASS.

Legenda: cada item vira `<button type="button" aria-pressed>` dentro de `ul.legend` (o estilo está em `src/app/globals.css`, classe `.legend`). Série desligada some do gráfico e do tooltip; com todas desligadas, aparece "Nenhuma série ligada" e nenhuma barra.

Tooltip: linha por série ligada (marcador de cor, rótulo em português, valor = `value(metric, campo)` do mesmo balde) e uma linha "Total" com a soma das séries ligadas, formatada como a tabela (tokens: `int`; custo: `usd`), só quando há 2 ou mais séries ligadas.

Clique: a faixa do dia é o alvo. A chave do balde (`key`, com `T` nos baldes de hora) vira o dia por `key.slice(0, 10)`; De e Até recebem esse dia e o período vira `intervalo` (o mesmo caminho do campo De/Até, `apply("intervalo", ...)`).

Outros testes que leem os gráficos por posição: `tests/e2e/reconexao.spec.ts` (F6) é trocado para seletor por seção; `tests/e2e/procedencia.spec.ts` (`noChartPopups` em finops) roda contra o gráfico novo e é conferido no e2e completo.

---

## Pedido do dono

"hover mostra séries e total; clique no dia filtra esse dia; legenda liga e desliga séries; eixo Y começa em 0; custo antes de tokens"

Dia sem dado (coordenador, 2026-12-14): "Um dia dentro do período com métricas nulas ou zero continua na faixa e no tooltip. Nulo e zero não se confundem, e o zero mostra 0. O clique nesse dia também filtra."

Ajuste do dono (via coordenador, 2026-12-14): "Nos dados reais, 08, 09 e 10/12 têm calls=0 na API /api/finops. Esse dia fica no eixo X com barra zero, e o tooltip mostra uma linha: «08/12 · nenhuma execução · US$ 0,00». Sem dado fica só para dia com chamadas cujo custo ou tokens não foram registrados (metric.missing > 0), com a contagem: «3 chamadas sem custo calculado». O teste GI-6 cobre os dois casos, com fixture sintética."

Mudança de desenho (dono, 2026-12-14): "barras sempre com o tamanho real (sem tamanho mínimo); o alvo de hover e de clique é a faixa inteira do dia, não o segmento: passar o mouse no dia mostra todas as séries e o total, clicar no dia filtra".

---

## Ciclo anterior

- causa: o dono ajustou o texto do dia sem dado depois do bind do ciclo 1 (dia sem chamada não é "sem dado"); o ciclo 1 ficou verde no loop e não foi julgado.
- correcao: B-9 a B-12 separam dia sem execução, dado não registrado e zero, com um caso de cada no GI-6.
- skill: nenhuma lição nova; spec que muda depois do bind abre ciclo -c2 (fabrica-licoes).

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
- **B-9** [pedido: "Esse dia fica no eixo X com barra zero"] — GIVEN um balde com `calls` 0 WHEN o ponteiro está na faixa desse dia, em qualquer um dos dois gráficos, inclusive com uma única série ligada e com todos os dias do período sem chamada THEN o dia continua no eixo com barra zero e o tooltip é a linha única "DD/MM · nenhuma execução · US$ 0,00" (GI-6).
- **B-10** [pedido: "Sem dado fica só para dia com chamadas cujo custo ou tokens não foram registrados"] — GIVEN um balde com chamadas e custo ou tokens não registrados WHEN leio o tooltip THEN os valores nulos mostram "sem dado" e, no gráfico de custo com `missing` maior que 0, há a linha "N chamadas sem custo calculado" ("1 chamada" no singular), também quando o custo é parcial (GI-6).
- **B-11** [pedido: "Nulo e zero não se confundem, e o zero mostra 0"] — GIVEN um balde com chamadas e valores zero WHEN leio o tooltip THEN mostra "0" (no custo, "≈ US$ 0,00"), nunca "sem dado" nem "nenhuma execução" (GI-6).
- **B-12** [pedido: "O clique nesse dia também filtra"] — GIVEN um dia sem execução, com dado não registrado ou zerado WHEN clico na faixa dele THEN De e Até ficam iguais a esse dia (GI-6).

---

## Bordas

- entrada: eval_1 (hover e clique na faixa do dia; clique na legenda; GI-1 a GI-4)
- legado: n/a — nada é lido do banco antigo nesta fatia
- colisao: n/a — as séries têm nomes fixos; a lista vazia (todas desligadas) é B-4 em eval_1
- tempo: eval_1 (o dia do clique é a chave do balde, já em São Paulo; GI-2)
- falha: eval_1 (GI-6: dia sem execução, dia com custo não registrado, custo parcial, dia zerado e período inteiro sem execução). Dia sem balde nenhum (sem chamada e sem tempo de execução) já não existe na tabela nem no gráfico hoje; criar esses baldes está fora desta folha
- real: prévia em :4400 (tests/e2e/grafico-interativo.spec.ts) e e2e completo

---

## Success Criteria

Build antes do teste: o checkout limpo do loop não tem `.next`.

```bash
# eval_1: B-1 a B-5 e B-7 a B-12 (GI-1 a GI-6) e F6 de reconexao (seletores por seção); saída do build em silêncio, a do teste por último
eval_1() {
  ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck >/dev/null 2>&1 && npm run build >/dev/null 2>&1 && npx playwright test grafico-interativo.spec.ts reconexao.spec.ts -g "GI-[1-6] |F6 " --max-failures=5 --reporter=line 2>&1 | tail -150 )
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
    description: GI-1 a GI-6 e os F6 de reconexao (seletor por seção) passam, com hover e clique na faixa do dia, legenda, todas desligadas, ordem custo/tokens e dia sem execução, sem dado e zero
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-8, B-9, B-10, B-11, B-12]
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
- **Key metric:** GI-1 a GI-6 e F6 passando contra a árvore; `minPointSize` ausente.
- **Alert condition:** qualquer GI falhando depois de o juiz UPHELD.
- **Log tail:** saída do `npx playwright test` no log do loop.

---

## Anti-Patterns

- **Don't** alterar asserções em `tests/e2e/` para passar; só seletor quebrado pode mudar.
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
