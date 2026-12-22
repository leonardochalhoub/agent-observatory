---
id: T-20261222-finops-dia-a-dia
title: "FinOps: um card com três painéis, tabela fechada e listas curtas"
titulo: "FinOps dia a dia"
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
  - src/components/Finops.tsx
  - src/components/Capped.tsx
  - src/components/CappedRemoto.tsx
  - src/app/globals.css
  - tests/unit/dias.spec.ts
  - tests/e2e/finops-dias.spec.ts
  - tests/e2e/grafico-interativo.spec.ts
  - tests/e2e/finops-grafico.spec.ts
  - tests/e2e/finops-eixos.spec.ts
  - tests/e2e/finops-tabela.spec.ts
  - tests/e2e/finops-tabelas.spec.ts
  - tests/e2e/finops-leve.spec.ts
creates_paths:
  - src/lib/dias.ts
  - src/components/DiaADia.tsx
  - tests/unit/dias.spec.ts
  - tests/e2e/finops-dias.spec.ts
source_note: "F18a finops-dia-a-dia"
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/dias.spec.ts
    - tests/e2e/finops-dias.spec.ts
    - tests/e2e/grafico-interativo.spec.ts
    - tests/e2e/finops-grafico.spec.ts
    - tests/e2e/finops-eixos.spec.ts
    - tests/e2e/finops-tabela.spec.ts
    - tests/e2e/finops-tabelas.spec.ts
    - tests/e2e/finops-leve.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T21:53:32Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0aa7d1f02cd9fa1d3ca7d26b68531432417d693cd7f6ef1e6dd046c1e1dc74d9
---
Papel: worker Fio | especialista-telas; leia a definição dela e atue como tal.

# FinOps: os gráficos novos, um card só, e as tabelas curtas

## Pedido do dono
"o FinOps estão com os gráficos bem feios, e as tabelas muito longas. [...] deixa-los lindos e profissionais, úteis" (22/12). E: "até agora o finops continua feio, mesmo depois da minha spec" (22/12, 17:55).

## Behavior
- **B-1** — Um card só no lugar dos dois de gráfico: `section.card.dias[data-testid="finops-dias"]`, com `h2` "Dia a dia" (`day`), "Hora a hora" (`hour`) ou "Semana a semana" (`week`), conforme `data.range.bucket`. Dentro, três painéis alinhados, de cima para baixo, cada um um `div.painel` com `h3`: `finops-grafico-usd` "Equivalente em API por dia", `finops-grafico-chamadas` "Chamadas por dia", `finops-grafico-tokens` "Tokens novos por dia" (ou "por hora", "por semana") [pedido: "lindos e profissionais, úteis"]
- **B-2** — Os três têm os mesmos dias na mesma posição: `YAxis` de 64 px em todos, mesma margem. Alturas do gráfico: 210, 110 e 140 px; com a janela em 600 px ou menos, 170, 100 e 130. Só o último mostra os rótulos do eixo x [pedido: "gráficos bem feios"]
- **B-3** — Eixo y com três marcas: 0, metade e topo (`eixo3`). Só linhas horizontais de grade, 1 px, na cor da borda. A barra mais alta ocupa 70% ou mais da altura. Rótulos de 11 px na cor fraca: `US$ 0`, `US$ 250`, `US$ 500`; com centavos só quando preciso (`US$ 7,50`); com todas as casas quando é pequeno (`US$ 0,0001`); chamadas e tokens em forma curta (`4 mil`, `12,5 mi`) [pedido: "lindos e profissionais, úteis"]
- **B-4** — Barras com 64% da faixa do dia (`barCategoryGap="18%"`), até 36 px, cantos de 2 px no topo nos painéis de custo e de chamadas. Cores nos tokens `--serie-*` da tabela abaixo [pedido: "lindos e profissionais, úteis"]
- **B-5** — O balde em curso (o de agora, `emCurso`) sai hachurado na cor da série, nos três painéis, com a nota "Hachurado = dia em curso" (ou "hora", "semana") no rodapé do card. Sem balde em curso no período, sem nota [pedido: "úteis"]
- **B-6** — **Um balão só**, igual nos três painéis: aparece no painel sob o ponteiro, e a faixa do dia fica marcada nos três (`syncId`). Traz a data, e uma linha por número, nesta ordem: Equivalente em API, Chamadas, Entrada, Saída, Escrita de cache, Leitura de cache, Total de tokens. Mostra sempre todos, com a legenda ligada ou não. Custo ausente: "custo não calculado". Custo parcial: o valor, e no fim a linha "falta o custo de 3 chamadas" ("de 1 chamada"). Dia sem execução: uma linha só, "09/12 · nenhuma execução · US$ 0,00" [pedido: "úteis"]
- **B-7** — A legenda existe só no painel de tokens: grupo "Séries" com quatro botões (Entrada, Saída, Escrita de cache, Leitura de cache). Cada um liga e desliga as barras da sua série, e o eixo se ajusta. **A leitura de cache começa desligada**, porque é quase tudo e esmaga as outras; a nota ao lado do título diz "a leitura de cache, 96,5% dos tokens, começa desligada" (a fatia vem de `data.total`; sem tokens, sem nota). Botão sem fundo nem borda, texto de 12 px, quadradinho de 12 px; desligado, o quadradinho fica vazado e o texto a 60%. Com as quatro desligadas: "Nenhuma série ligada" [pedido: "gráficos bem feios"]
- **B-8** — Clicar ou tocar na faixa de um dia, em qualquer dos três, filtra aquele dia (a função `pick` de hoje) [pedido: "úteis"]
- **B-9** — As duas tabelas que repetem os gráficos saem. No lugar, uma só, fechada: `details[data-testid="finops-dias-tabela"]` com o resumo "Ver como tabela" e as colunas Quando, Equivalente em API, Chamadas, Entrada, Saída, Escrita de cache e Leitura de cache. Rola dentro de 320 px, com o cabeçalho fixo. Cada número continua com a fonte (`Num`, com `bucket` e `field`). Dia sem execução: uma célula só, "nenhuma execução · US$ 0,00". Custo nulo: "custo não calculado"; custo parcial: "≈ US$ 1,00 parcial (1 sem dado)", como hoje. Acima de 30 linhas, o resto recolhido (`Capped`, como hoje) [pedido: "as tabelas muito longas"]
- **B-10** — As tabelas Por agente e Por projeto abrem com **10** linhas; "Mais N itens" mostra o resto. `Capped` e `CappedRemoto` ganham `shown` (padrão 30); no `CappedRemoto`, o recolhido traz primeiro as linhas que já vieram e depois as do servidor [pedido: "as tabelas muito longas"]
- **B-11** — Os cinco cartões ficam baixos, com o número numa linha só: rótulo de 12 px, número de 24 px sem quebra, 4 px entre os dois; a partir de 1.200 px de janela, cada cartão tem no máximo 120 px de altura. O texto " parcial (N sem dado)" pode ir para a linha de baixo [pedido: "lindos e profissionais, úteis"]
- **B-12** — Ordem da página: título e subtítulo; filtros; uma linha só com o período e "dados de ..."; cartões; detalhe de tokens; o card novo; as quatro tabelas; e, por último, "Qualidade do dado". A 1248×790, o painel de custo aparece inteiro sem rolar a página [pedido: "úteis"]

## Cores (só em `src/app/globals.css`, nos três blocos de tema que já existem)
| Token | Escuro | Claro |
|---|---|---|
| `--serie-custo` | #3987E5 | #1F6FD1 |
| `--serie-chamadas` | #C98500 | #8A6A00 |
| `--serie-escrita` | #199E70 | #0E8A66 |
| `--serie-saida` | #D95926 | #C4540F |
| `--serie-entrada` | #9085E9 | #6A55D6 |
| `--serie-leitura` | #D55181 | #B3287E |

Medidas no fundo real do card, nos dois temas: contraste de 3:1 ou mais, e vizinhas distinguíveis também por quem não vê certas cores. Por isso a ordem da pilha, de baixo para cima, é fixa: escrita, saída, entrada, leitura. Texto nunca usa a cor da série. O balão usa `--color-subtle` de fundo, borda de 1 px, raio de 8 px, 12 px de letra e 230 a 280 px de largura, com o rótulo à esquerda e o valor à direita.

## Contrato de `src/lib/dias.ts` (novo, puro)
- `eixo3(max, tipo)`, `tipo` = `"usd" | "contagem"`: `[0, topo / 2, topo]`. `usd`: o topo é o primeiro de 1; 1,2; 1,5; 2; 2,5; 3; 4; 5; 6; 8; 10 × 10^n que cobre `max`. `contagem`: até 20, o primeiro número par que cobre `max`; acima, a mesma lista, só com metade inteira. `max` 0: topo 1 em `usd` e 2 em `contagem`
- `rotuloUsd(v, topo)`: 0 é "US$ 0"; topo de 1 milhão ou mais usa a forma curta ("US$ 400 mi"); sem casas se o topo e a metade são inteiros; senão, de 2 casas até as necessárias
- `rotuloContagem(v)`: forma curta pt-BR com até 2 casas ("0", "7", "4 mil", "12,5 mi", "2 bi"; o padrão do navegador arredondaria 12,5 para 13)
- `NOME_DO_BALDE`: por `Bucket`, `{ titulo, por, curso }` ("Dia a dia", "por dia", "dia em curso")
- `emCurso(key, bucket, agora)`: `bucketKey(agora, bucket) === key`
- `fatia(parte, total)`: "96,5%"; "<1%" abaixo de 1; `null` sem dado ou total 0

## Onde mexer (arquivo e função)
- `src/lib/dias.ts` (novo): o contrato acima
- `src/components/DiaADia.tsx` (novo): o card, os três painéis, o balão, a legenda e a tabela. Traz de `Finops.tsx` o que serve de `Chart` (`pick`, a retirada dos `<title>` vazios, `throttledEvents`, `filterNull={false}`)
- `src/components/Finops.tsx`: monta a ordem de B-12, usa `<DiaADia>`, tira `Chart`, `niceAxis`, `SERIES` e as duas `Rows` de baldes, passa `shown={10}` nas tabelas de agente e de projeto. `<main className="page finops">`
- `src/components/Capped.tsx` e `src/components/CappedRemoto.tsx`: `shown`
- `src/app/globals.css`: os tokens, `.dias` e `.finops`. Nome de classe novo: confira com `grep` que não existe

Estrutura do balão, que os testes leem: `.chart-tip` com `strong` (a data) e `ul > li[data-campo]`; em cada `li`, um `i` (o quadradinho, só nas séries), um `span` (rótulo) e um `b` (valor); o aviso é um `li[data-campo="aviso"]` com um `span` só. Sem execução, `.chart-tip` traz só o texto. O balão sai apenas no painel em foco (`onPointerEnter` e `onPointerDown` no `div.painel`): nos outros, `content` devolve `null`.

## Context
Os testes já estão no repositório: `tests/unit/dias.spec.ts`, `tests/e2e/finops-dias.spec.ts` e os migrados. Rode o unitário primeiro. Nenhum número muda: a resposta de `/api/finops` é a mesma, e a folha não toca o servidor. Ficam para a próxima folha: três cartões, barras por modelo e por projeto, "Mais números".

## Goal
Quem abre o FinOps vê, sem rolar, quanto custou cada dia; embaixo, no mesmo dia, quantas chamadas e quantos tokens; e chega à lista de agentes e projetos sem passar por tabelas repetidas.

## Mensagens esperadas na base (medidas antes do bind)
Na base, `npm run typecheck` falha com `Cannot find module '../../src/lib/dias'` (em `tests/unit/dias.spec.ts`), e `npm run build` falha pelo mesmo motivo; por isso `eval_1` e `eval_2` saem vermelhos antes de qualquer teste de tela. Com `src/lib/dias.ts` criado, o que falta é o card novo: `finops-dias` não existe e as duas tabelas de baldes ainda estão na página.

## Rótulos
- texto novo: `Dia a dia`, `Hora a hora`, `Semana a semana`, `Equivalente em API por dia`, `Chamadas por dia`, `Tokens novos por dia`, `Hachurado = dia em curso`, `Ver como tabela`, `custo não calculado`, `falta o custo de N chamadas`, `a leitura de cache, N% dos tokens, começa desligada`
- texto que sai: `Equivalente em API (estimativa) por intervalo`, `Tokens por intervalo`, `Total do dia (todas as séries)`

## Bordas
- entrada: número nulo é "sem dado" ou "custo não calculado", nunca zero (tests/e2e/grafico-interativo.spec.ts, eval_2)
- legado: período sem nenhuma execução mostra os três painéis vazios, com o eixo em 0 (tests/e2e/grafico-interativo.spec.ts, eval_2)
- colisao: dois anos no mesmo período levam o ano no rótulo (tests/e2e/grafico-interativo.spec.ts, eval_2)
- tempo: balde em curso no fuso de São Paulo, com relógio fixo (tests/unit/dias.spec.ts, eval_1)
- falha: n/a — a carga e o erro de `/api/finops` não mudam
- real: altura da página, screenshot a 1248×790 e somas iguais às de antes, na prévia (tests/e2e/finops-dias.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e unidade (o contrato de src/lib/dias.ts)
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/dias.spec.ts && npm run typecheck && npx vitest run tests/unit/dias.spec.ts; }
# eval_2: os casos de tela que a folha cria ou muda
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-dias.spec.ts tests/e2e/grafico-interativo.spec.ts tests/e2e/finops-grafico.spec.ts tests/e2e/finops-eixos.spec.ts tests/e2e/finops-tabela.spec.ts tests/e2e/finops-tabelas.spec.ts tests/e2e/finops-leve.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "eixo de três marcas, rótulos, balde em curso e fatia (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-5, B-7]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "o card dos dias, o balão, a legenda, a tabela fechada, as listas de 10 e a primeira tela (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- worker: Fio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/server/*`, `src/app/api/*`, `src/components/Graph.tsx`, `src/components/Balao.tsx`, os testes

## Open Questions
(none)
