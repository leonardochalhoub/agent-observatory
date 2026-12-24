---
id: T-20261222-desempenho-causas
title: "Desempenho mostra por que demorou e o que a Factory aprendeu"
titulo: "Desempenho mostra as causas da demora e as lições"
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
  - src/components/desempenho.css
  - src/components/Desempenho.tsx
  - src/i18n/desempenho.json
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - tests/e2e/desempenho-tela.spec.ts
  - tests/e2e/tarefa-pagina.spec.ts
  - src/server/desempenho.ts
  - tests/e2e/desempenho-tela-cena.ts
creates_paths:
  - src/components/DesempenhoCausas.tsx
  - src/components/DesempenhoLicoes.tsx
  - src/components/desempenho-causas.css
  - tests/e2e/desempenho-causas.spec.ts
  - tests/e2e/desempenho-causas-cena.ts
  - tests/unit/desempenho-factory.spec.ts
  - tests/fixtures/idioma/desempenho.arquivos
  - tests/e2e/desempenho-causas-acabamento.spec.ts
source_note: "F18a desempenho-causas"
created: 2026-12-24T02:26:10Z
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T03:00:54Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/desempenho-causas.spec.ts
    - tests/e2e/desempenho-tela.spec.ts
    - tests/e2e/tarefa-pagina.spec.ts
    - tests/e2e/desempenho-tela-cena.ts
    - tests/unit/desempenho-factory.spec.ts
    - tests/e2e/desempenho-causas-acabamento.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-24T02:31:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0fd8f1e3866bef2d8e2332e51e1526672d1691296bf421b5aaf86d1cd0543ac7
accepted_tier: 1
accepted_attempt_id: 07a3ae97-b850-4851-90dd-a690ead4f407
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0fd8f1e3866bef2d8e2332e51e1526672d1691296bf421b5aaf86d1cd0543ac7
acceptance_record_digest: sha256:5ebd1b9326e730eb800012eba1b4a29222426d45fa9123d1b27c4848f1a222cd
---
Papel: worker Lia | especialista-telas.

# Desempenho: as visões Causas e Lições, e a ida e volta com a tarefa

## Pedido do dono
"precisamos aprender lições com tarefas que demoraram demais em relação à complexidade que você vai mensurar. Isso deve ficar escrito em tabelas." "vamos analisar todas as tarefas e as causas das demoras. A factory precisa internalizar isso, para que esse aprendizado possa contribuir para criar novas skills e/ou atualizar skills existentes, para evitar runs muito longas sem necessidade" (23/12, 18h33). Antes: "que as tarefas forneçam de forma rápida essa informação: onde as horas e minutos foram, como, quais motivos". No mesmo pedido das 18h33: "para cada tarefa, uma estimativa de esforço e tempo". O desenho é o da amostra que ele viu.

## Behavior
- **B-1** — Em `/desempenho`, um grupo de botões (`role="group"`, nome "Visão", `aria-pressed`, `data-testid="visao-tarefas|causas|licoes"`): "Tarefas", "Causas", "Lições", cada um com a contagem num `<small>` (tarefas, linhas de causas, lições). A visão vem de `?visao=`; ausente ou desconhecida é Tarefas. Clicar na visão atual não faz nada. O clique usa `window.history.pushState` (os outros parâmetros ficam; `tarefa` sai), e voltar e avançar funcionam. "Ver só o que passou" só existe em Tarefas [pedido: "Isso deve ficar escrito em tabelas"]
- **B-2** — Causas (`h2` "Por que demorou", texto "Só as tarefas comparadas que passaram do previsto. Cada minuto a mais entra numa causa só."): colunas "Causa" (nome e explicação), "Tarefas", "Tempo perdido" (barra e minutos), "Parte", "Exemplo" (número e título da 1ª tarefa) e "Detalhes" (só para leitor de tela). Uma linha por item de `causas`, na ordem da rota. A barra é `minutos / maior`, desde zero; a primeira é `--passou`, as outras `--grafite`. Parte = `Math.round(parte*100)%`, e "<1%" quando dá 0 com `parte > 0`; barra de no mínimo 2 px quando há minutos. A rota manda `causas` do mesmo conjunto dos quatro números [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-3** — No fim, se alguma tarefa `passou`/`muito-acima` do conjunto dos quatro números (`numeros.base` "antes": só `quando` "antes"; "depois": todas) tem `semExplicacaoMin > 0`, a linha "Sem explicação" / "Minutos sem registro." (`data-causa="nada"`, nunca magenta): minutos = soma; parte = soma ÷ soma de `realMin − previstoMin` dessas tarefas; tarefas da maior para a menor [pedido: "onde as horas e minutos foram, como, quais motivos"]
- **B-4** — Clicar na linha (ou na seta, `aria-expanded`, nome "Abrir/Fechar tarefas de {causa}") abre embaixo a lista: link "312 · título", pontilhado, minutos daquela causa (`linha.causas`; título de `tarefas`). Uma aberta por vez. Esc na linha ou na lista fecha e devolve o foco à seta [pedido: "as causas das demoras"]
- **B-5** — O link é um `<a href="/desempenho?…&tarefa=N">` com os parâmetros atuais (`periodo`, `factory`), sem `visao`: a página abre em Tarefas com a linha aberta [pedido: "analisar todas as tarefas"]
- **B-6** — No cartão "Causa que mais pesa", o nome vira um botão (`data-testid="cartao-causa"`) cujo alvo cobre o cartão inteiro: abre Causas com `numeros.causa` aberta e o foco na seta dela. Sem causa, só "–" [pedido: "as causas das demoras"]
- **B-7** — Lições (`h2` "O que a Factory aprendeu", texto "Minutos perdidos por tarefa com a mesma causa, antes e depois da mudança."): "Causa", "O que mudou" (`licao`), "Onde ficou" (`onde`), "Desde" (`dateTime(desde).slice(0, 10)`), "Minutos por tarefa": barras "antes" e "depois", escala de 0 ao maior dos dois em todas as linhas, e o valor "{n} min". Linha sem clique e sem link (`data-licao="<causa>"`); a rota manda as lições em qualquer período e factory, e `tarefa` pode ser 0 (lição sem tarefa) [pedido: "A factory precisa internalizar isso"]
- **B-8** — Embaixo das barras: "{pct}% a menos" (`(a−d)/a`), ou "não diminuiu"; antes 0 e depois 0 é "sem tempo perdido" (ES "sin tiempo perdido", EN "no time lost"). `null` nunca vira zero: barra tracejada de 40 px, valor vazio e "ainda sem tarefa antes da lição", "… depois da lição" ou "… antes nem depois da lição" [pedido: "para evitar runs muito longas sem necessidade"]
- **B-9** — Vazios: "Nada passou do previsto." + "Quando passar, a causa aparece aqui com os minutos."; "Ainda não há lição escrita." + "Quando houver, ela aparece aqui com os minutos antes e depois." (o 1º em `<b>`; sem `<table>`) [pedido: "Isso deve ficar escrito em tabelas"]
- **B-10** — Textos por `t()` nos três idiomas, cabendo a 984 e a 390 sem rolar para o lado [pedido: "Isso deve ficar escrito em tabelas"]
- **B-11** — Na página da tarefa, em `ul.tarefa-faixa`, logo depois da duração e só quando ela aparece: `<li class="tarefa-tempo"><a href="/desempenho?tarefa=N&periodo=6meses">` "Para onde foi o tempo ›" (ES "En qué se fue el tiempo ›", EN "Where the time went ›"), com o desenho das outras pílulas, a pílula inteira clicável e foco visível (2 px `--color-strong`) [pedido: "que as tarefas forneçam de forma rápida essa informação: onde as horas e minutos foram, como, quais motivos"]
- **B-12** — `?tarefa=N` só abre a linha se a tarefa está no período da página (a rota traz as abertas e as encerradas nele; o padrão é o mês). Por isso o link de B-11 leva `periodo=6meses`: a linha N aparece aberta, com "6 meses" marcado. Tarefa cancelada, sem relógio ou encerrada antes dos 6 meses não tem linha: a página abre sem nada aberto. Os links de B-5 mantêm o período em que a tarefa foi listada [pedido: "onde as horas e minutos foram"]
- **B-13** — Na linha aberta da aba, depois da lista da Ficha, o link `a.dc-abrir` para `/tarefas/N`: "Abrir a tarefa N" (ES "Abrir la tarea N", EN "Open task N"), 13 px, peso 500, sublinhado, alvo de 32 px (44 abaixo de 1200) [pedido: "de forma rápida essa informação"]
- **B-14** — A linha da tarefa escreve o nome da factory, não o id: a rota ganha `factoryNome` (o nome da declaração, o mesmo de `/api/factories`; id sem declaração repete o id; sem factory, `null`) e a tela mostra `factoryNome ?? factory` [pedido: "para cada tarefa, uma estimativa de esforço e tempo"]

- **B-15** — Cartões e caixas têm a mesma borda nas três visões (`--color-border`) [pedido: "Isso deve ficar escrito em tabelas"]

## Onde mexer (arquivo e função)
- `Desempenho.tsx`, `LinhaDaTarefa` e `Licao`: "sem estimativa" da coluna em `span.zero`; `span.desempenho-licao` ganha `data-estado={l.licao.estado}`
- `Desempenho.tsx`, `Tarefas`: `div.desempenho-rodape` envolve `p.desempenho-pe` (antes) e `button.desempenho-todas` (depois)
- `Desempenho.tsx`, `Detalhe`: os dois `p` de soma ganham `desempenho-soma`, com o tempo em `<b>` (a frase traduzida é partida no `{tempo}`)
- `src/components/desempenho.css`: só as regras de cartões, caixa, cabeçalho, tabela, rodapé, linha aberta e vazio escritas em Medidas; nada mais
- `src/server/desempenho.ts`: só `factoryNome: string | null` em `Linha` (em `monta`, igual a `factory`; em `desempenho()`, trocado pelo nome de `lerDeclaracao().declaradas`). Outra folha mexe neste arquivo: não toque em `factory`, `relogioPorTarefa`, `comecosDe` nem `licoes`
- `Desempenho.tsx`: `.fac` escreve `factoryNome ?? factory`; exportar `estreito` (os minutos curtos das colunas, "2 h 07"), que "Tempo perdido" usa. A lista aberta segue com `curto`
- novo `src/components/DesempenhoCausas.tsx`: `linhasDasCausas(causas, tarefas, numeros.base)` (junta a linha "nada") e `<DesempenhoCausas linhas aberta abre>`
- novo `src/components/DesempenhoLicoes.tsx`: `<DesempenhoLicoes licoes>`
- novo `src/components/desempenho-causas.css`: só o que `desempenho.css` não tem
- `src/components/Desempenho.tsx`: em `Desempenho()`, ler `?visao=`, guardar a causa aberta e pôr o grupo dentro de `.desempenho-controles`, que hoje está em `Tarefas` (grupo à esquerda, interruptor à direita: `justify-content: space-between`; nas outras visões, só o grupo); em `Cartoes`, o botão do cartão (nada mais muda nos cartões)
- `src/app/tarefas/[numero]/page.tsx`: o `<li>` de B-11 e `useIdioma()`; importe `t` com outro nome (`t as traducao`), porque `t` ali é a tarefa
- `src/app/tarefas/[numero]/tarefa.css`: `.tarefa-faixa li.tarefa-tempo` sem respiro, o `a` com `0 10px` e 26 px; abaixo de 900, `a::after` com `inset: -9px 0` (alvo de 44 sem mudar a pílula) e a regra que esconde os tokens passa a `.tarefa-faixa .tarefa-tokens` (hoje ela perde para `.tarefa-faixa li`, os tokens aparecem no celular e, com a pílula, a faixa iria a 3 linhas)
- em `Detalhe` (`Desempenho.tsx`): o link de B-13
- `src/i18n/desempenho.json`: os textos novos (inglês "Lessons", "Why it took long"; espanhol "Por qué tardó", "Nada se pasó de lo previsto."). Chave que já existe em qualquer tabela de `src/i18n` não se repete

Reusar as classes de `desempenho.css`: `desempenho-caixa`, `desempenho-tabela` (ponha `dc-causas`/`dc-licoes` na `<table role="table">`), `desempenho-lin` (+`abriu`), `desempenho-det`, `desempenho-abre`, `desempenho-proporcao`, `desempenho-tit`, `desempenho-n`, `desempenho-vazio`. Células: `k-nome k-qtas k-tempo k-parte k-ex k-abre k-desde` (não use `c-*`, que o CSS das Tarefas esconde). O teste usa também `.dc-junto`, `.dc-ad` (lados `antes`/`depois`, `+sem`, em `.desempenho-proporcao > i`), `.dc-valor`, `.dc-queda` e, na lista, `tr[data-detalhe="<causa>"] li` com `a` e `span`.

Já existem: `NOME_DA_CAUSA` (o papel vai em maiúsculas: `juiz` é "JUIZ desnecessário", ES "JUEZ innecesario", EN "Unneeded judge"; nenhum `text-transform` nele), `EXPLICA_CAUSA` (`Desempenho.tsx`), `int` e `dateTime` (`format.ts`), `curto` (`lib/indicadores.ts`: minutos são `curto(min * 60_000)`, menos na coluna "Tempo perdido", que usa `estreito(min)`), tipos `Causa`, `Linha`, `LinhaCausa`, `LinhaLicao` (`import type` de `@/server/desempenho`).

## Medidas
- Grupo: trilho de 36 px, respiro 3, raio 18; botão 30 px, `0 14px`, peso 500, contagem 12 px. Abaixo de 1200: 44 e 38. Abaixo de 700: largura toda, botões iguais. Escolhido: fundo `light-dark(#18181b,#f4f4f5)`. Botão com `text-rendering: inherit; letter-spacing: inherit`.
- Colunas de Causas (px): `1fr 76 300 68 280 56`; abaixo de 1200: `1fr 72 300 56` (somem Parte e Exemplo; embaixo da barra, `.dc-junto` 12 px "44% do total · 3 tarefas"); abaixo de 700: nome + seta, barra na 2ª linha, sem "Tarefas".
- Barra 8 px; número 600, mínimo 64 px, à direita. Seta 32 px (44 abaixo de 1200), com o svg de 14. Linha ≥ 64 px.
- Lista aberta: até 640 px; item 13/18, respiro 5 px; colunas `fit-content(100%) minmax(20px,1fr) auto`.
- Lições: `210 1fr 140 108 300`; abaixo de 1200: `180 1fr 120 280` (some "Desde"); abaixo de 700: uma coluna, `12px 14px`. Antes/depois: `44px 1fr 54px`, barras 6 px; antes `light-dark(#a1a1aa,#71717a)`, depois `--color-ink`; só o valor de depois em ink 600 (o rótulo não).
- Grupo: trilho `light-dark(#fff,#27272a)` com `inset 0 0 0 1px light-dark(#d4d4d8,transparent)`; botão sem fundo nem borda, `--color-body`, vão 6; contagem `--color-muted` 500; escolhido com texto `light-dark(#fafafa,#18181b)` e contagem herdada a .75; abaixo de 700, `0 6px`. Linha de controles: vão `8px 16px`, margem `0 0 12px`; interruptor com 36 (44 abaixo de 1200).
- Cabeçalho (≥700): botão `inline-flex`, `align-items: flex-end`, `vertical-align: bottom`, linha 15, vão 3; coluna ordenada em ink.
- "Causa principal": nome 14/18, minutos 12/16 muted. "depois" em muted. Lição 400 `--color-body`, vão 5; só "falta" em 600 ink.
- Rodapé: uma linha, texto à esquerda e botão à direita, ≥48, `6px 16px`, borda em cima `--fio`; botão 36 (44 abaixo de 1200), `0 14px`, raio 8, borda `--color-control-border`, sem fundo, 14 peso 500; abaixo de 700, `8px 14px 12px` e botão na largura toda.
- Linha aberta: 13/18. Partes ≥26, vão `0 8px`, % em muted. Causas: vão `0 32px`, nome 600 ink, 5 embaixo. Somas: borda em cima, margem 8, respiro 8, muted; tempo 600 ink.
- Ficha: duas colunas de texto (`columns: 2`, vão 40; uma abaixo de 700); cada par em grade `76px 1fr`, vão 12, respiro 3.
- Barras de Causas em `--grafite` (a maior em `--passou`): o padrão de `.desempenho-proporcao > i` na página é `--tom-1`.
- Cartões e caixas (as três visões), em `desempenho.css`: borda `--color-border`; caixa com `overflow: hidden`, `header` `14px 16px 10px` (abaixo de 700, 14 dos lados), `h2` 600, texto a 2 px. Tarefas, também lá: `thead tr` ≥40; `th` `0 6px`, linha 15; `td` `10px 6px` (no celular segue `4px 0`); `.c-t` sem respiro próprio; linhas e cabeçalho `0 10px 0 16px` a partir de 700; linha aberta `4px 16px 20px`, vão `12px 40px` (32 abaixo de 1200; abaixo de 700, `0 14px 16px`); vazio `40px 16px` centrado, `<b>` em bloco ink 600.
- Linhas das duas tabelas em grade por `--cols`, também o `tbody` das Lições (sem `desempenho-lin`): respiro `0 10px 0 16px`, borda só embaixo 1 `--fio` (a última não), ≥64, centradas. `thead tr` 40, alinhado embaixo, 6 embaixo. `th` `0 6px`, 12/15; `td` `10px 6px`, 14/18, `--color-body`; a 1ª coluna sem respiro à esquerda.
- Texto da célula: nome `.desempenho-tit` 600 ink; `td small` em bloco, 12/16 muted; no Exemplo, número `.desempenho-n` 12 muted 500 e 6 à direita. `onde` 600 ink. Linha sob o mouse `light-dark(rgb(0 0 0/.05), rgb(255 255 255/.08))`; aberta (`abriu`) fundo `--aberta` e borda transparente.
- Linha aberta de Causas: `tr` e `td` em bloco (nunca a grade de três áreas das Tarefas), `4px 16px 20px` (abaixo de 700, `0 14px 16px`). Itens: link ink 500 sublinhado (cor muted, 1 px, afastado 3; no mouse, cor do texto), pontilhado `border-bottom: 1px dotted --color-muted`, minutos sem quebra.
- Vazio: `40px 16px`, centrado, muted; `<b>` em bloco, ink 600, 4 embaixo.
- Barra de Causas: vão 12; número sem quebra. Antes/depois: vão `1px 8px`, 12/18 muted, sem trilho, raio 3, valor à direita; sem dado, 40 px com `outline` tracejado muted (-1). Queda 12/16 muted, a 2 px, "{pct}% a menos" em ink 600.
- 390: linha de Causas `12px 6px 12px 14px`, vão `8px 4px`, `td` sem respiro; Lições, vão 8.
- Botão do cartão: cobre o cartão; no mouse a borda vira `--color-muted`; no foco, o contorno de 2 px `--color-ink` é no cartão todo (`::after`), não no nome.
- Classe nova começa com `dc-` ou fica sob `.desempenho`, conferida por `grep` em `globals.css` e nos outros CSS.
- Página da tarefa: a pílula não cria rolagem a 390, 984 e 1248 e a faixa segue em até 2 linhas (medido pelo coordenador na tarefa 246, sem a pílula: a 1248 a faixa vai até 635 de 1.200 px).

## Context
Entram antes a rota (`/api/desempenho`) e a folha `desempenho-tela` (página, filtros, quatro números, Tarefas, `?tarefa=`). Testes prontos: `tests/e2e/desempenho-causas.spec.ts` (DC-1 a DC-3) e `desempenho-causas-acabamento.spec.ts` (DC-A1, DC-A2: o desenho medido), com a cena `desempenho-causas-cena.ts`. Em `tests/e2e/tarefa-pagina.spec.ts` entra o TP-8 (ida); a volta está no fim do DC-2. Em `tests/e2e/desempenho-tela.spec.ts` mudou uma linha (DT-2), e em `desempenho-tela-cena.ts` entra `factoryNome: null` (a cena é tipada como `Linha`). O teste de unidade novo é `tests/unit/desempenho-factory.spec.ts`. `tests/fixtures/idioma/desempenho.arquivos` põe as telas da aba na varredura de texto solto (`ID-4`, no `eval_1`). Na DT-2: o cartão da causa passa de `toHaveCount(0)` para `toHaveCount(1)` em `button, a`, porque esta folha põe o botão que a da tela deixou de fora.

## Goal
O dono vê qual causa levou mais minutos, em quais tarefas, o que se aprendeu e se ajudou.

## Mensagens esperadas na base
Esperado, a medir na assinatura (rota e `desempenho-tela` já dentro): o typecheck falha por `factoryNome` não existir em `Linha` (`desempenho-factory.spec.ts`), DC-1 a DC-3 não acham `visao-causas`, `tr[data-causa]` nem `tr[data-licao]`, DT-2 acha 0 botão no cartão da causa em vez de 1, e TP-8 não acha o link "Para onde foi o tempo ›".

## Rótulos
- "Tarefas", "Causas", "Lições", "Por que demorou", "Tempo perdido", "Parte", "Exemplo", "Sem explicação", "O que a Factory aprendeu", "O que mudou", "Onde ficou", "Desde", "Minutos por tarefa", "antes", "depois", "Para onde foi o tempo ›", "Abrir a tarefa N", "sem tempo perdido"

## Bordas
- entrada: `?visao=outra` mostra Tarefas (tests/e2e/desempenho-causas.spec.ts, eval_2)
- legado: lição sem tarefa antes ou depois diz "ainda sem tarefa"; tarefa sem duração não tem a pílula, o que o TP-3 já prova no fechamento (tests/e2e/desempenho-causas.spec.ts, eval_2)
- colisao: o cartão pede uma causa que não é a primeira; a faixa com a pílula segue em até 2 linhas (tests/e2e/tarefa-pagina.spec.ts, eval_2)
- tempo: voltar e avançar do navegador; tarefa de antes do mês abre pelo período de 6 meses (tests/e2e/tarefa-pagina.spec.ts, eval_2)
- falha: sem causa e sem lição, texto de vazio; a falha da rota é da folha da tela (tests/e2e/desempenho-causas.spec.ts, eval_2)
- real: três idiomas e sem rolar para o lado a 390, 984 e 1248; na prévia, a pílula da 246 cabe na primeira linha a 1248 (tests/e2e/tarefa-pagina.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, a tabela de textos, o nome da factory e os vizinhos da rota
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/desempenho-causas.spec.ts && test -f tests/unit/desempenho-factory.spec.ts && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/desempenho-factory.spec.ts tests/unit/desempenho.spec.ts tests/unit/desempenho-rota.spec.ts
}
# eval_2: as duas visões, o cartão (DT-2), a faixa estreita (TP-6) e a pílula (TP-8)
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/desempenho-causas.spec.ts tests/e2e/desempenho-causas-acabamento.spec.ts tests/e2e/desempenho-tela.spec.ts tests/e2e/tarefa-pagina.spec.ts -g "DC-|DT-2:|TP-6:|TP-8:"; }
```

`desempenho-tela.spec.ts` e `tarefa-pagina.spec.ts` inteiros rodam uma vez, no fechamento.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "compila e a tabela de textos está inteira"
    runnable: bash
    check_type: deterministic
    verifies: [B-10]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "grupo de botões, Causas, Lições, cartão, links de ida e volta, vazios e idiomas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15]
    terminal: true
    expected_duration_sec: 120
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

## Não faça nesta folha
- editar os testes; inventar campo que a rota não dá; mostrar zero onde a rota diz `null`; cor fixa fora das medidas
- tocar em `src/server/*` (menos o `factoryNome` de `desempenho.ts`), `src/lib/*`, os testes

## Papéis
- supervisor: Olívia | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
