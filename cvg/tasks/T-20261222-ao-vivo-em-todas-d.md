---
id: T-20261222-ao-vivo-em-todas-d
title: "Ao vivo em todas as telas, com pausa (folha 1)"
titulo: "Ao vivo em todas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/data.ts
  - src/components/giro.ts
  - src/components/AoVivo.tsx
  - src/components/ao-vivo.css
  - src/app/layout.tsx
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/components/Graph.tsx
  - src/components/Traces.tsx
  - src/components/TraceNaOrdem.tsx
  - src/components/Finops.tsx
  - src/components/Desempenho.tsx
creates_paths: []
source_note: "F18a ao-vivo-em-todas"
created: 2026-12-25T13:43:45Z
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
accepted_at: 2026-12-25T20:27:49Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Aurora
signed_off_at: 2026-12-25T20:13:06Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d72dd0fca3047a14a0ec002a20c2d1802960e2fcdb3e5462ee6e78bf924cac91
accepted_tier: 1
accepted_attempt_id: c9775ddc-6430-4e22-a8d9-bf8df2a6b3bb
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d72dd0fca3047a14a0ec002a20c2d1802960e2fcdb3e5462ee6e78bf924cac91
acceptance_record_digest: sha256:d2929541fcfe7a6f4a075751c4f8d129c98ac6184dc95021d7d6ef9543a980ec
---
Papel: worker Caio | especialista-telas.

# Ao vivo em todas as telas, com pausa (folha 1)

## Fonte

Spec: `~/.local/share/agent-observatory-specs/SPEC_F78_AO_VIVO.md`, v8 (24/12/2026 20:15). Vale R-1, R-2, R-4, R-9, R-16 e R-17, D5, D11, D14, D15, D16 e F1, F2, F4, F5, F7. Os pontos de partida são a amostra `~/.local/state/obs-232/amostra/` e o anexo G da spec (parte 3 e 4).

## Já entrou (cortado desta folha)

- Pílula na página de uma tarefa (`/tarefas/<n>`): entrou pelo PR 465 (`T-20261222-pagina-ao-vivo-e`). Continua a referência de tamanho e de "cabe em 649".
- Pílula em Factories, na página de uma factory, em Tarefas, Execuções, na página de uma execução, em Agile, em Ingestão, em Agentes, em Tokenomics e em Como trabalhamos (parte 3 e aba Tokenomics da parte 4). Nada disso muda aqui.
- Retoques do Desempenho (visão Ponto de partida: 984 × 662, rodapé em x=39, frase de 12 px, abas de 390, parágrafo das lições a 984 e 800): **saem para a folha 3**, porque esta folha já fica com 12 arquivos fora de tests/ (ver Open Questions).
- Lista de Traces na hora (R-15, parte 2) e a barra do desenho no celular (tarefa 168): já entregues. Nada disso muda aqui; a medida da barra foi feita de novo para este contrato.

## Pedido do dono

- P3 · 23/12, chat do Professor: "deixe esses dados do ao vivo mais bonitos. o Botão de pausar está muito feio, e coloque ao lado esquerdo de onde estiver ao vivo uma animação bonita que simula um ao vivo de TV. Se pausar o timer, muda o ícone e o texto com os dados da última foto, e quero poder mudar o tempo padrão do refresh, me dê 6 opções ao lado do botão de pausar" [pedido: "muda o ícone e o texto com os dados da última foto"; "me dê 6 opções ao lado do botão de pausar"]
- P4 · 23/12, chat do Tech Lead: "esta tela está ao vivo? eu quero todas ao vivo, com opção de pausar" [pedido: "eu quero todas ao vivo, com opção de pausar"]
- P5 · 23/12, chat do Professor: "acontece bastante isso no site, já te pedi para resolver" (sobre a tela que abre sem os dados) [pedido: "acontece bastante isso no site, já te pedi para resolver"]
- P2 · 23/12, chat do Professor: "no kanban e nas tarefas tanto em factories quanto em tarefas, quero que apareça date times utc-3 dos milestones importantes" (datas: não é desta folha) [pedido: "quero que apareça date times utc-3"]

Decisões que valem aqui: D5 (o botão diz "Pausar atualização", e o nome inteiro, porque "Pausar tudo" pareceria parar os agentes); D11 (no celular, "Centralizar tudo" fica no lugar de "Pausar movimento"); D14 (a pausa e o tempo só valem com a pílula montada); D15 (a pílula fica à direita, na linha do título, e no celular ganha linha própria abaixo do título, nunca abaixo dos botões); D16 (enquanto busca, a pílula mantém a hora e a largura; só o sinal gira).

## Objetivo

Você olha qualquer tela e sabe, sem procurar, se os números são de agora. Pausa, e nada se mexe até você voltar. Nesta folha, as telas que ainda não tinham a pílula (Traces, a página de um trace, FinOps e Desempenho) ganham a pílula, o Dashboard ganha a forma inteira na linha do quadro, e saem o aviso antigo (`Stale`, na faixa) e o rótulo antigo (`LiveStatus`), o botão "Pausar movimento" do quadro e da arquitetura, e a pausa separada do `giro.ts`.

## Escopo

**Dentro**

- A pílula `<AoVivo dados={certo} />` em Traces (lista), na página de um trace, em FinOps e em Desempenho.
- A forma inteira no Dashboard, na linha do quadro (`.quadro-cab`), no lugar do `LiveStatus`.
- Saem: `Stale` (de `layout.tsx` e de `data.ts`), `LiveStatus` (de `data.ts` e do quadro), `rotuloAoVivo`, `dadosVelhos` e `CALMA_MS` (só serviam a esses dois).
- `src/components/giro.ts` passa a ser a mesma pausa de `data.ts`: a chave `giro` do navegador sai.
- Sai "Pausar movimento" (e "Retomar movimento") do quadro e da arquitetura. A pílula é o único controle da pausa.
- No celular (390 e 360), "Centralizar tudo" fica na barra do desenho no lugar de "Pausar movimento", em uma linha, com 44 px ou mais por botão. "Ir ao SUPERVISOR" continua dentro de "Mais".
- Lista de Traces: aviso de carregando enquanto a primeira resposta não chega, aviso de falha com "Tentar de novo", e nunca "0 de 0 traces".
- Pílula com altura e largura finais desde a primeira pintura: não diz "reconectando" antes de ter conectado uma vez.

**Fora**

- O caminho dos dados até o painel (tarefa 213). A ordem dos cartões do quadro (tarefa 261). A barra em uma linha com o resto atrás de "Mais" (tarefa 168, já entregue).
- Os retoques do Desempenho (folha 3). A limpeza de textos e CSS que ficaram mortos (folha 3).
- Datas dos passos (R-10 a R-12, `datas-dos-passos`, outro worker). Este contrato não toca em `src/server/tarefas.ts`, nem nas telas de Tarefas e Execuções.

## Requisitos (da spec)

- R-1: toda tela se atualiza sozinha quando chega dado novo.
- R-2: toda tela mostra no alto o sinal e a hora dos dados; no Dashboard, a forma inteira na linha do quadro; nas outras, a pílula. Dashboard e página da tarefa cabem em 1272 × 649.
- R-4: tela que não consegue atualizar diz isso na própria pílula, com a hora que mostra; o aviso não empurra a página.
- R-9: "Pausar movimento" sai do quadro e da arquitetura.
- R-16: a lista de Traces mostra o aviso de carregando ou de falha, nunca "0 de 0 traces".
- R-17: sem "Pausar movimento", "Centralizar tudo" fica no lugar dele no celular, em uma linha, com 44 px.

## Behavior

- **B-1** (R-1, D4): Traces (lista), a página de um trace, FinOps, Desempenho e o Dashboard se atualizam sozinhos quando chega dado novo, no mínimo de cada tela (ver Open Questions para os mínimos das telas novas: Traces 15 s, a página de um trace 10 s, FinOps 30 s). A hora da pílula acompanha, e nada recarrega a página. [pedido: "eu quero todas ao vivo, com opção de pausar"] (AT-1, AT-2, AT-4, AT-5)
- **B-2** (R-2, D15): a pílula fica no alto de cada tela, à direita. Em Traces e em FinOps, que não têm título próprio no conteúdo, ela fica numa linha de cima, antes dos filtros (`.ao-cab`). Na página de um trace, ela fica no `.tno-topo`, à direita do nome. Em Desempenho, no `.desempenho-cab`, à direita. No Dashboard, a forma inteira no `.quadro-cab-direita`, no lugar do `LiveStatus`. [pedido: "deixe esses dados do ao vivo mais bonitos"] (AT-1, AT-2, AT-4, AT-5, AT-6)
- **B-3** (R-2, A-1): a 1272 × 649, o Dashboard não rola com a pílula dentro da linha do quadro (o quadro pode encolher o que é dele, nunca a altura da página). [pedido: "eu quero todas ao vivo, com opção de pausar"] (AT-1; e a página da tarefa, já coberta por CB-1)
- **B-4** (R-4, F2): falha no pedido: a pílula diz "Sem atualizar" com a hora dos dados que a tela mostra; a faixa `.stale` não existe mais no DOM; o conteúdo não muda de lugar (0 px). [pedido: "muda o ícone e o texto com os dados da última foto"] (AT-4, AT-10)
- **B-5** (R-9, D5): sem "Pausar movimento" nem "Retomar movimento" no quadro (`quadro-pausa` sai) e na arquitetura (o botão sai da barra do grafo). Pausar pela pílula para dados e movimento juntos: o quadro ganha `data-pausado`, e a tela faz zero pedidos por 10 s. Retomar pede em até 1 s. `giro.ts` lê e grava a mesma pausa de `data.ts`, e a chave `giro` do `localStorage` não existe mais. [pedido: "o botão de pausar está muito feio"] (AT-7)
- **B-6** (A-2, D2): com o computador pedindo menos movimento (`prefers-reduced-motion`), nada se mexe (anéis, giro e animações do quadro e do desenho ficam parados pelo CSS), e os dados continuam chegando: a pausa não começa sozinha por causa do sistema. [pedido: "uma animação bonita que simula um ao vivo de TV"] (AT-9)
- **B-7** (R-16): lista de Traces. Enquanto a primeira resposta não chega, aparece o mesmo aviso de carregando das outras listas (`Estado tipo="carregando"`) e o contador fica vazio. Com a resposta falhando, aparece o aviso de falha com "Tentar de novo", e o contador fica vazio. Nos dois casos, nenhum "0 de 0 traces". [pedido: "acontece bastante isso no site, já te pedi para resolver"] (AT-3)
- **B-8** (R-17, D11): a 390 e a 360 px, nos três idiomas, a barra do desenho mostra "Aproximar", "Afastar", "Centralizar tudo" e "Mais" em uma linha, cada um com 44 × 44 px ou mais, na mesma altura. "Ir ao SUPERVISOR", o botão dos WORKERS e "Baixar imagem" ficam dentro de "Mais". Em 1272 × 649, a barra não muda de forma (sem "Mais"). [pedido: "o Botão de pausar está muito feio"] (AT-8)
- **B-9** (D16, F7): ao abrir, a pílula nasce com a altura de 32 px e a largura que terá com a hora: antes do primeiro dado ela mostra "atualizando…" (ou "Ao vivo") num medidor invisível que reserva a largura final, e nunca diz "reconectando" antes de ter conectado uma vez. A largura não muda quando a hora chega nem quando a busca gira. [pedido: "acontece bastante isso no site, já te pedi para resolver"] (AT-11)

## Onde mexer (arquivo e função)

Os 12 arquivos de código (fora de tests/), todos os que entram no `touches_paths`:

1. `src/components/data.ts`: sai `Stale` (e `dadosVelhos`, `CALMA_MS`); sai `LiveStatus`, `rotuloAoVivo` e o contador `rotulos` (só serviam ao `LiveStatus`). `useBatida`, `useLiveCalmo`, `useBusca` e `pausaAoVivo` ficam como estão. Nada novo exportado.
2. `src/components/giro.ts`: `usePausa()` devolve `[pausada, alterna]` a partir de `pausadaAgora`, `pausaAoVivo` e `ouveAPausa` de `./data`. Some a chave `giro` do `localStorage` e a regra do "reduzir movimento" que começava parada (ver Open Questions).
3. `src/components/AoVivo.tsx`: medidor invisível (`aria-hidden`, `visibility: hidden`) que reserva a largura final; antes do primeiro dado a pílula mostra "atualizando…" (ou "Ao vivo"), nunca "reconectando"; sem mudanças na lista de tempos, no painel ou nos textos.
   - **A largura reservada (AT-11):** os dígitos da fonte não medem igual (0 e 1 medem 7 px; 2 e 4 a 9, 8 px; 3, 6 px), então um medidor com `00:00:00` é até 6 px mais estreito que a hora real. Use `const MAIOR_HORA = "22:22:22";` nos três medidores: `data-medida-pref={t("dados de {hora}", { hora: MAIOR_HORA })}` e `data-medida-hora={MAIOR_HORA}`.
4. `src/components/ao-vivo.css`: só o que a pílula nova precisa para o medidor e para a linha `.ao-cab` das telas novas (a classe `.ao-cab` já existe).
5. `src/app/layout.tsx`: sai o `import { Stale }` e o `<Stale />`.
6. `src/components/Quadro.tsx`: `LiveStatus` vira `<AoVivo />` dentro de `.quadro-cab-direita`; sai o `<button data-testid="quadro-pausa">`, e `temMovimento` deixa de ser usado para mostrar botão. `usePausa` continua, agora da pausa única; `data-pausado` no `section` fica.
7. `src/components/quadro.css`: regras que só o `aviso-conexao` usava saem; a linha do título aceita a pílula de 32 px a 1272 × 649 sem rolagem.
   CSS exato da VE-5 (provado no protótipo `obs-232/ret/proto-1`, VE-5 passou a 390 px): no `@media` de 899 px, apague a regra
   `.quadro-cab:has(.vigia):not(:has(.quadro-pausa, .desconectado)) .quadro-cab-direita { max-width: 108px; }` (a pílula não tem teto de 108 px)
   e troque o seletor da linha do olho por `.quadro-cab:has(.ao-pilula, .quadro-pausa, .desconectado) .vigia { order: 1; flex-basis: 100%; }`,
   para o olho e o custo descerem para uma linha de largura inteira quando há a pílula, como já faziam com o botão de pausa (B-1).
8. `src/components/Graph.tsx`: sai o botão "Pausar movimento" da `graph-controls`; "Centralizar tudo" perde a classe `barra-resto` (para aparecer na barra do celular); `pausado` continua vindo de `usePausa` para o atributo `data-pausado` do grafo.
9. `src/components/Traces.tsx`: `<AoVivo dados={certo} />` numa `.ao-cab` no alto, antes dos filtros, onde `certo` é a hora do `x-dados-de` da última resposta do recorte (a lista não tem `useBusca`, então sem `certo` a pílula não teria hora); `useLiveCalmo(15_000)` refaz a lista atual (mesmo recorte, mesmas linhas já mostradas, sem zerar a rolagem); `Estado tipo="carregando"` enquanto não há resposta do recorte; o contador só diz "x de n traces" com a lista pronta e sem falha.
10. `src/components/TraceNaOrdem.tsx`: `usePedido` passa a usar `useBusca` de `./data` (com `minimo: 10_000`) para `/api/traces/<id>` e `/api/traces/<id>/passos`, mantendo o formato `{ dados, denovo }`; `<AoVivo dados={certo} />` no `.tno-topo`, à direita do nome (`margin-left: auto`), com `certo` do `useBusca` do detalhe.
11. `src/components/Finops.tsx`: `<AoVivo dados={certo} />` numa `.ao-cab` no alto, antes dos filtros, onde `certo` é a hora da carga atual (a FinOps tem busca própria, sem `useBusca`); a carga atual é refeita com `useLiveCalmo(30_000)`, sem zerar os números (o antigo fica marcado até o novo chegar), e sem o `reload` extra.
12. `src/components/Desempenho.tsx`: `<AoVivo dados={certo} />` no `.desempenho-cab`, à direita do bloco de períodos, com `certo` do mesmo `useBusca` que já traz `data`. A busca já é ao vivo (`useLiveCalmo(30_000)`), não muda.

Os testes antigos que citam o que muda (listados em `touches_paths` e em `tests.paths`):

- `tests/e2e/giro.spec.ts`: GI-2 (o botão de pausa diz por quê: passa a dizer que nada se move, pela pílula), GI-5 (a pausa vale depois de recarregar: passa a NÃO valer, R-7), GI-6 (começa parado com movimento reduzido: passa a continuar com dados, B-6).
- `tests/e2e/quadro-tela.spec.ts`: QT-5 e QT-10 (o `quadro-pausa` vira o `.ao-pausa` da pílula). QT-2, QT-3, QT-8 ficam sem mexer.
- `tests/e2e/vigia-olho.spec.ts`: a função de linha assentada (`aviso-conexao`) passa a ler a pílula; VE-5 espera a pílula, não o `quadro-pausa`.
- `tests/e2e/sobras-do-desenho.spec.ts`: A-16c, a lista de "primeiros" passa de "Pausar movimento" para "Centralizar tudo".
- `tests/e2e/desenho-em-cada-tela.spec.ts`: A-15, a lista de "primeiros" (linha 127) passa de "Pausar movimento" para "Centralizar tudo"; OUTROS ganha o nome que fica em "Mais".
- `tests/e2e/reconexao.spec.ts`: S1 S2 ("a FinOps não se atualiza sozinha") passa a dizer que a FinOps se atualiza a cada 30 s, sem recarregar.
- `tests/e2e/painel-em-dia.spec.ts`: PE-8 lê a hora na pílula do quadro (em vez de `aviso-conexao`).
- `tests/e2e/factory-no-painel.spec.ts`: FP-8, a linha do título do quadro tem 32 px (a pílula), e nunca "reconectando".
- `tests/e2e/idioma-seletor.spec.ts`: IS-10 (o aviso do Dashboard é o rótulo da pílula, "ao vivo"/"live"), e a checagem da faixa `.stale` continua.
- `tests/e2e/ao-vivo-base.spec.ts`: AV-8 (o Dashboard com 300 s guardados: o texto sai da pílula, não de `ao vivo · dados de`).
- `tests/unit/ao-vivo-casos.spec.ts`: sai o bloco de `rotuloAoVivo`; ficam `atinge` e `esperaDe`.
- `tests/unit/leitura-parada.spec.ts`: sai o bloco de `rotuloAoVivo` (linhas 87-92); fica `estadoDaPilula`.
- `tests/unit/aviso-calmo.spec.ts`: os casos de `CALMA_MS` e `dadosVelhos` viram casos de `estadoDaPilula` (o aviso de dado velho é a pílula).
- `tests/unit/factories-selos.spec.ts`: sai `LiveStatus` do mock de `../../src/components/data`.

## Armadilhas

1. Largura final: o medidor invisível tem de reservar a largura da hora e a largura de "atualizando…" juntas (a maior). Se a largura mudar entre o primeiro desenho e o primeiro dado, AT-11 cai.
2. Pausa e `giro`: a pausa não pode começar sozinha por causa de `prefers-reduced-motion` (isso pausaria os dados). A regra de movimento reduzido vai para o CSS (`ao-vivo.css` e as animações do quadro e do desenho).
3. Traces: a lista refeita pelo aviso usa o mesmo recorte e mantém as linhas já mostradas; o aviso de 15 s não zera a rolagem nem o filtro. A lista não refaz a conta do banco a cada aviso (ela não vira tabela na hora: isso é da folha 2, já entregue).
4. Página de um trace: `usePedido` hoje busca uma vez e refaz só ao clicar "Tentar de novo". Com `useBusca`, o 404 não entra em nova tentativa (o tratamento de "não encontrada" continua).
5. `Stale` tirado: o `Estado` de erro continua para quando não há dado nenhum (C-3 da spec). Não criar aviso novo fora da pílula.
6. "Centralizar tudo" sem `barra-resto`: em 1272 o botão já aparece; em 390 e 360 ele aparece na barra. Confirmar que o texto cabe em 44 px nos três idiomas (ver AT-8). Se não couber, ele vira ícone com o nome no `aria-label` (E da spec).
7. O `usePausa` do quadro e do grafo passa a ser a pausa única: a tela que pausa pela pílula vale para quadro e desenho ao mesmo tempo (AT-7).
8. Ao tirar `LiveStatus`, o `.aviso-conexao` de `globals.css` e `factories.css` fica morto: não mexer neles nesta folha (ver Open Questions).

## Context

- Conferidos sem mudança (`conferencia.py` listou, mas testam largura de desktop, 1248 a 1920, onde todos os botões da barra já aparecem, ou um comentário): `agile-quadro`, `cabecalho-compacto`, `grafo-abertura`, `grafo-enquadramento`, `grafo-zoom` e `grupo-lista`. Rodar, sem editar.
- A pílula, o painel e os textos já estão em `src/components/AoVivo.tsx`, `src/components/ao-vivo.css` e `src/i18n/ao-vivo.json`. Nenhum texto novo nesta folha: "Pausar atualização", "Retomar atualização", "Sem atualizar", "atualizando…", "Tentar agora" e "Carregando" já existem nos três idiomas.
- Os testes novos rodam com o relógio falso do Playwright (`page.clock`), sem esperar tempo real, e com dados inventados (Loja Aurora, bot-aurora). O repositório é público.
- A janela de cada tela segue `data.ts`: `useLiveCalmo(ms)` e `useBusca(url, aviso, { minimo })`. A pausa e o tempo escolhido só valem com a pílula montada (D14).
- A parte 4 da spec (Traces, a página de um trace, FinOps e Desempenho) depende das tarefas 168, 197, 243, 257, 261 e 276, que mexem nas mesmas telas: o `painel-v1` precisa estar na base do worker antes de assinar.

## Ciclo anterior

- causa: no fechamento do c2 a linha do título do quadro quebrava a 390 px, e com menos movimento os cartões giravam e deslizavam; testes antigos contavam os anéis da pílula.
- correcao: os três ajustes abaixo, além do código do c2.
- skill: agentspec:python:code-reviewer
- QT-2 e QT-3 de quadro-tela já caem no painel-v1 sem este código: ficam fora do eval_2.

## Ajustes desta folha (provados em protótipo; copie exatamente)

1. `src/components/quadro.css`, dentro do `@media (max-width: 900px)`, logo depois da regra `.quadro-cab:has(.ao-pilula, .quadro-pausa, .desconectado) .vigia { order: 1; flex-basis: 100%; }`, feche esse bloco e acrescente:

```css
@media (max-width: 520px) {
  .quadro-cab:has(.vigia):has(.ao-pilula) h2 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .quadro-cab:has(.vigia):has(.ao-pilula) .vigia { flex: 1 1 0; min-width: 144px; }
  .quadro-cab:has(.vigia) .ao-texto::after { content: none; }
}
```

2. `src/components/quadro.css`: a regra de `prefers-reduced-motion` vira `@media (prefers-reduced-motion: reduce) { .quadro *, .quadro *::before, .quadro *::after { animation: none !important; } }` (pseudo-elemento dentro de `:is()` é ignorado).
3. `src/components/Quadro.tsx`, no deslize do cartão: `if (pausa || window.matchMedia("(prefers-reduced-motion: reduce)").matches || antes.largura === 0 || deslizaram >= DESLIZAM) continue;`

## Goal

Quem abre qualquer tela do painel vê se os números são de agora, pausa, escolhe o tempo, e a pausa vale para os dados, o quadro e o desenho juntos. A folha termina com a pílula em todas as telas, sem "Pausar movimento" e sem o aviso de faixa.

## Mensagens esperadas na base

Medido no baseline (HEAD 32358328, sem src desta folha, com os testes desta folha): typecheck e build passam. Unitários: AU-1 a AU-5 e AU-7 caem; AU-6 passa (guarda de que a pílula não diz "reconectando"). E2e novos: AT-1 a AT-11 caem todos (16 casos, porque AT-8 tem seis variantes de largura e idioma). Antigos ajustados: FP-8, PE-8, A-15 a 360 e a 390, e VE-5 caem. QT-2, QT-3, QT-8, CB-4 e o A-15 em espanhol e inglês passam hoje e seguem passando sem mudança. Os unitários antigos ajustados passam no baseline, porque o código ainda tem o que testam.

## Rótulos

- Pausar movimento
- Retomar movimento
- reconectando
- Reconectar agora
- Sem resposta do painel
- aviso-conexao
- quadro-pausa
- Centralizar tudo

## Bordas

- entrada: o `?periodo=` de um valor desconhecido continua o padrão; um id de trace que não existe responde 404 e a página diz "Tarefa não encontrada"/"Trace não encontrado" sem nova tentativa (AT-4 e os testes de trace de hoje) (eval_2: tests/e2e/ao-vivo-em-todas.spec.ts)
- legado: sem pílula montada, `data.ts` se comporta como hoje (a pausa e o tempo não valem); o `estadoDaPilula` de `leitura-parada.spec.ts` continua verde (eval_1: tests/unit/leitura-parada.spec.ts)
- colisao: pausar enquanto um aviso chega e enquanto uma resposta está presa: nenhum pedido novo, e a resposta que saiu antes da pausa é descartada (AT-7) (eval_2: tests/e2e/ao-vivo-em-todas.spec.ts)
- tempo: pausada, nenhum pedido em 10 s; a janela da lista de Traces é de 15 s, e a de FinOps, de 30 s, com 10% de folga (AT-2, AT-5) (eval_2: tests/e2e/ao-vivo-em-todas.spec.ts)
- falha: duas falhas seguidas com a hora dos dados que a tela mostra, e a primeira falha da lista de Traces com "Tentar de novo" (AT-3, AT-4, AT-10) (eval_2: tests/e2e/ao-vivo-em-todas.spec.ts)
- real: 1272 × 649 com o Dashboard, 390 e 360 com a barra do desenho, e nomes longos de trace; nenhuma tela rola de lado (eval_2: AT-1, AT-8) (eval_2: tests/e2e/ao-vivo-em-todas.spec.ts)

## Success Criteria

```bash
# eval_2: as telas ao vivo na tela (pílula nas quatro telas e no Dashboard, lista de Traces com carregando e falha, pausa única, barra do celular, movimento reduzido, largura final) e as guardas de tela que o lugar da pílula toca (QT-2, QT-3, QT-8, CB-4, PE-8, FP-8, A-15 e VE-5)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  # shellcheck source=/dev/null
  source ~/miniconda3/etc/profile.d/conda.sh && conda activate dev-env
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/giro.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/vigia-olho.spec.ts tests/e2e/ao-vivo-em-todas.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/painel-em-dia.spec.ts tests/e2e/factory-no-painel.spec.ts tests/e2e/desenho-em-cada-tela.spec.ts -g "GI-1:|GI-2|GI-3|GI-4|GI-5|GI-7|QT-1:|QT-4|QT-5|VE-4|VE-5|AT-|QT-8|CB-4|PE-8|FP-8|A-15 \(|A-15:" --reporter=line 2>&1 | tail -60 || return 1
}
# eval_1: typecheck, os unitários novos e os antigos que citam o que muda (sem navegador)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  # shellcheck source=/dev/null
  source ~/miniconda3/etc/profile.d/conda.sh && conda activate dev-env
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/ao-vivo-em-todas.spec.ts tests/unit/ao-vivo-casos.spec.ts tests/unit/leitura-parada.spec.ts tests/unit/aviso-calmo.spec.ts tests/unit/factories-selos.spec.ts tests/unit/aba-escondida.spec.ts tests/unit/ao-vivo-base.spec.ts tests/unit/tarefa-ao-vivo.spec.ts tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_2
    description: "as telas ao vivo na tela: pílula nas quatro telas e no Dashboard, lista de Traces com carregando e falha, pausa única, barra do celular, movimento reduzido e largura final; mais as guardas de tela que o lugar da pílula toca"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 420
  - id: eval_1
    description: "typecheck, os unitários novos (sem Stale, sem LiveStatus, sem o botão de pausar, giro é a pausa, cada tela tem AoVivo) e os antigos que citam o que muda"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 90
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_2
eval_1
```

## Papéis
- supervisor: Aurora | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- mexer em `src/server/` (nenhum arquivo: a lista de Traces na hora, as tabelas e as datas são de outras folhas)
- mexer nas telas de Tarefas, Execuções e na página de uma execução (a parte 3 já está no ar; as datas são de outro worker)
- ajustar um teste antigo para acomodar o código fora do que este contrato diz (ver "Onde mexer")
- cor fixa nova; texto novo fora de `src/i18n`

## Do-Not-Touch
- `src/server/tarefas.ts` (datas-dos-passos, outro worker)
- `src/server/agile/conversas.ts`
- `src/server/traces.ts`, `src/server/runtime.ts`, `src/server/respostas-worker.ts`, `src/app/api/traces/route.ts` (lista de Traces na hora, já entregue)
- `src/components/DesempenhoPartida.tsx` (retoques do Desempenho: folha 3)
- `src/components/desempenho-partida.css` (retoques do Desempenho: folha 3)
- `src/i18n/desempenho.json` (retoques do Desempenho: folha 3)
- `src/app/globals.css` (CSS morto de `.stale` e `.aviso-conexao`: folha 3)
- `src/components/factories.css` e `src/components/factory-no-topo.css` (seletores mortos: folha 3)
- `src/i18n/casca.json`, `src/i18n/principal.json`, `src/i18n/ao-vivo.json` (chaves mortas de `Stale` e `LiveStatus`: folha 3)
- `src/components/tentativas.css` (a regra que esconde `.barra-resto` fica; só a classe sai do botão)
- `src/components/tokenomics/centavo.tsx` (usa `pausaAoVivo`, fica como está)
- `src/components/Caminho.tsx`, `src/components/Tarefas.tsx`, `src/components/CabecaDaLista.tsx`
- `src/components/Agile.tsx`, `src/components/Factories.tsx`, `src/components/Fontes.tsx`, `src/components/Agentes.tsx`, `src/components/FactoryNoTopo.tsx` (já com a pílula)
- `src/i18n/arquitetura.json` (os textos da barra já existem)

## Open Questions
1. Mínimos das telas novas: Traces 15 s, a página de um trace 10 s, FinOps 30 s. A spec dá só os de hoje (quadro 2 s, tarefa 10 s, indicadores e Factories 15 s, Desempenho e caminho 30 s). Estes três são proposta deste contrato, para o dono vetar antes da assinatura.
2. Movimento reduzido: hoje o giro começa parado quando o sistema pede menos movimento (GI-6). Com `giro.ts` sendo a pausa dos dados, isso pausaria os dados. A proposta (B-6) é que o movimento pare pelo CSS e os dados sigam. Confirmar antes da assinatura.
3. Recarregar: a escolha de pausar ficava guardada no navegador (GI-5). Pelo R-7 a pausa não sobrevive a recarregar, então GI-5 muda. Confirmar.
4. Traces e FinOps não têm título próprio no conteúdo. D15 põe a pílula à direita, na linha do título; aqui ela fica numa linha de cima, à direita, antes dos filtros. Confirmar a adaptação.
5. Tamanho: 12 arquivos de código (o teto pedido) e 28 caminhos de escrita com os testes. O validador avisa "mis-sized" (o mesmo aviso de `ao-vivo-base` e `pagina-ao-vivo-e`, aceitos). Se a supervisora quiser cortar pelo 3.8, o corte natural é: (a) data.ts, giro.ts, AoVivo.tsx, ao-vivo.css, layout.tsx; (b) Quadro.tsx, quadro.css, Graph.tsx; (c) Traces.tsx, TraceNaOrdem.tsx, Finops.tsx, Desempenho.tsx.
6. Worker: o nome do worker não foi dado, então a linha de Papel diz "a definir". Supervisor: Nilo (quem escreveu o contrato). Trocar se for outro.
7. Retoques do Desempenho, CSS morto e chaves mortas: folha 3 (três arquivos de Desempenho, `globals.css`, `factories.css`, `factory-no-topo.css` e três JSON de i18n).
8. Tempo de navegador: a prova medida no baseline deu quase 4 min só no `AT-` (AT-8 tem seis variantes de largura e idioma); o pedido era até ~3 min. Se a supervisora quiser os 3 min, AT-8 cai para 390 px nos três idiomas e 360 px só em português.
