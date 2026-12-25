---
id: T-20261222-agile-quadro-f
title: "Aba Agile: o quadro por épico, com as cinco colunas e o botão das visões"
titulo: "Quadro por épico na aba Agile, na ordem do Dashboard"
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
  - src/components/Agile.tsx
  - src/components/ComoTrabalhamos.tsx
  - src/components/agile.css
  - src/lib/idioma.ts
creates_paths:
  - src/components/QuadroAgile.tsx
  - src/components/quadro-epico.css
  - src/i18n/quadro-agile.json
  - src/lib/quadro-agile.ts
  - src/components/visoes.css
source_note: "F18a agile-quadro"
created: 2026-12-25T08:11:25Z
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
accepted_at: 2026-12-25T10:02:56Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-25T09:52:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d12a4712f58e27aa58be934384f3b45bec2d6929e1edb3a6fc4c4f32464a48de
accepted_tier: 1
accepted_attempt_id: b570d5a5-9b00-4ba6-8929-ca887bd2cb96
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d12a4712f58e27aa58be934384f3b45bec2d6929e1edb3a6fc4c4f32464a48de
acceptance_record_digest: sha256:4186f133c292465de5ff9418e6a8fa8a6c4e25989ad1309657cb71d2c7218fba
---
Papel: worker Vera | especialista-telas; leia a definição dela e atue como tal.

# O quadro por épico e o botão das visões (folha 3 da tarefa 280)

## Pedido do dono
"quero uma cópia personalizada do Jira. [...] A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)" (23/12). "Quero isso bem completo [...] ser muito bonito é fundamental" (23/12). "Aprovo" (23/12, sobre a amostra da aba Agile). "eu quero que os cards nos quadros kanban (dashboard e Project Management) possam ser movidos com clique do mouse, para eu poder alterar sua ordem de prioridade se quiiser" (23/12). "quero poder remover uma tarefa do quadro kanban com um botãozinho transparente no card da tarefa. se clicar, pede confirmação, e coloca uma tag de Revisão na tarefa" (23/12). "quando expandir, expanda tudo e a página se ajusta. não quero barra de rolagem dentro das barras de status" (23/12). "também quero que haja no quadro kanban uma setinha no lado superior direito, para recolher as opções ao mínimo, após o usuário clicar para listar todas" (23/12). "os status dos quadros kanban devem ser filtráveis com metadados das tarefas, como números. filtro não aparece se a barra estiver vazia [...] a pessoa clica e pode digitar para filtrar em tempo real" (23/12). "eu quero todas ao vivo, com opção de pausar" (23/12). "que traduza tudo, menos os inputs do usuário e os traces etc." (22/12). "toda a UI precisa estar de acordo com o padrão numérico" (23/12).

Trechos do anexo técnico (F84, requisitos R-1 a R-21, itens D e E, decisões D1 a D8), que o pedido manda cumprir:
- trocar entre as quatro visões por um botão só
- ter as cinco colunas do Dashboard e uma faixa por épico
- Com menos de quatro épicos em aberto, todos abrem.
- três cartões por célula, e não os que couberem
- Por isso os nomes das colunas ficam parados enquanto você rola.
- filtrar por épico, por pessoa, pela busca e pela factory escolhida
- a ordem é uma só
- Para uma história passar à frente das de outro épico, use
- até 900 px de largura, uma coluna por vez, como no Dashboard
- A célula é o grupo do arrasto: mesma coluna, mesma faixa e, em Esperando, o mesmo lado
- Se não conseguiu guardar, o cartão
- A setinha recolhe todas as células daquela coluna
- O botão Voltar do navegador volta à visão anterior
- A visão usa `pushState`; o resto, `replaceState`.
- Com um cartão na mão, a tela espera soltar.
- A 390 px há uma coluna por vez
- O tempo é `haQuanto(desde)`
- e o link `/tarefas?tag=revisao`
- A marcação de referência é a função `monta` de `F84/ensaio.mjs`

## Behavior
- **B-1** — `/agile?visao=quadro` abre o quadro. A lista de `VisoesDaAgile` vira pares com ordem, e esta folha põe Épicos, Quadro e Como trabalhamos (Backlog entra na folha 4; Linha do tempo e Relatórios, nas suas). Trocar de visão muda só `visao`, com `pushState`; Voltar volta; recarregar repete a tela. Sem `visao`, a árvore abre como hoje. [pedido: "trocar entre as quatro visões por um botão só"] Prova: unidade de endereço em `quadro-agile-faixas.spec.ts` (eval_1) e AQ-1 (eval_2).
- **B-2** — O quadro tem as cinco colunas do Dashboard (Planejada, Em andamento, Esperando, Com erro, Concluída) e uma faixa por épico, na ordem de `epicos` da resposta, com "Ainda sem épico" depois. Em cada coluna, os cartões seguem o `lugar` que o servidor manda (folha 1). [pedido: "ter as cinco colunas do Dashboard e uma faixa por épico"] Prova: ordem em `quadro-agile-faixas.spec.ts` (eval_1) e AQ-2 (eval_2).
- **B-3** — Ao abrir, abertas as faixas com história em `andamento` ou `erro`, ou que espera você; ou com menos de quatro faixas em aberto; ou a única. As que só têm concluídas ficam em `.qe-prontos`, fechado, e épico sem nada aberto fica numa linha só no fim. [pedido: "Com menos de quatro épicos em aberto, todos abrem."] Prova: abertas e prontas em `quadro-agile-faixas.spec.ts` (eval_1) e AQ-2 (eval_2).
- **B-4** — Cada célula mostra três cartões (doze sem faixa) e "Ver mais {n}". O clique mostra todos, a página cresce e aparece "Recolher" no pé. Dentro de faixa ou coluna não há barra de rolagem. [pedido: "três cartões por célula, e não os que couberem"] Sem faixa, o teto é 12 cartões por célula e "Ver mais {n}" (planejada 14 → "Ver mais 2"). Prova: AQ-3 (eval_2) e A-2 (eval_2), que clica em "Ver mais" antes de comparar com o Dashboard.
- **B-5** — No alto à direita da coluna, uma setinha recolhe todas as células daquela coluna. O foco fica nela, ou no filtro se ela sair. [pedido: "uma setinha no lado superior direito, para recolher as opções ao mínimo"] Prova: AQ-3 (eval_2).
- **B-6** — O cartão mostra a chave, os pontos, o título inteiro (sem corte), o responsável, os comentários, o tempo (`haQuanto(desde)`, com a data inteira no `title`) e "espera você". Clique e Enter abrem `/tarefas/<número>`. A marcação segue o ensaio. [pedido: "A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)"] Prova: AQ-2 (eval_2), que deve afirmar os dados e o destino do link.
- **B-7** — Ao rolar, os nomes das colunas ficam no alto da janela e o nome da faixa logo abaixo deles. [pedido: "Por isso os nomes das colunas ficam parados enquanto você rola."] Prova: AQ-10 (eval_2).
- **B-8** — Agrupar por épico, por responsável ou por nada troca as faixas. Épico, pessoa, busca e factory escolhida filtram os cartões, e os totais das colunas acompanham. Faixa sem nenhum cartão nos filtros da página sai. [pedido: "filtrar por épico, por pessoa, pela busca e pela factory escolhida"] O select de épico usa a chave como valor (`EP-n`, o mesmo que `epico=` no endereço), e épicos de mesmo nome ficam separados. Fichas de pessoa (F84 §231, ensaio `.qe-gente`): um grupo "Responsável" com até oito fichas, as de mais abertas primeiro; cada ficha é `button` com `aria-pressed` e `title` "{nome}, {n} abertas". Clicar numa ficha põe `bot=` no endereço e marca a ficha; aparece "Limpar filtro" (já em `principal.json`), que tira a pessoa. Prova: AQ-8 (select, colisão de nome) e AQ-12 (fichas, teto de oito, endereço, "Limpar filtro") (eval_2).
- **B-9** — Cada coluna com cartões tem o filtro do Dashboard: diz "2 de 11", acha pela chave, pelo número e pelo épico, e não some com a faixa. O texto fica em `chaveDoFiltro("agile", id)`. [pedido: "a pessoa clica e pode digitar para filtrar em tempo real"] Prova: AQ-8 (eval_2).
- **B-10** — O cartão se move com o mouse dentro da sua célula (mesma coluna, mesma faixa e, em Esperando, o mesmo lado). Mover não muda a situação nem o épico. [pedido: "possam ser movidos com clique do mouse"] Prova: AQ-4 (eval_2).
- **B-11** — O que é movido muda também no Dashboard, porque a ordem é uma só; os cartões dos outros épicos seguem na ordem em que estavam. [pedido: "a ordem é uma só"] Prova: AQ-4 (eval_2).
- **B-12** — Um botão no cartão faz o mesmo sem arrastar: subir, descer e "Para o topo". "Para o topo" leva o cartão à frente de todos os épicos da coluna. O foco segue o cartão. [pedido: "Para uma história passar à frente das de outro épico, use"] Prova: AQ-6 (eval_2) e AQ-4 (eval_2).
- **B-13** — Se a gravação falha, o cartão volta ao lugar, com aviso e "Tentar de novo". [pedido: "Se não conseguiu guardar, o cartão"] Prova: AQ-5 (eval_2).
- **B-14** — O cartão do quadro tem o botão transparente que tira a tarefa. O botão pede confirmação no próprio cartão e manda a tag Revisão. O cartão sai das duas telas e do Dashboard, e o pé diz "Revisão · {n} em Revisão", com o link `/tarefas?tag=revisao`. [pedido: "quero poder remover uma tarefa do quadro kanban com um botãozinho transparente no card da tarefa"] Prova: AQ-7 (eval_2).
- **B-15** — A tela se atualiza sozinha e respeita a pausa. Com um cartão na mão, nada mais se mexe; o cartão novo aparece sem recarregar, e o que estava aberto continua aberto. [pedido: "eu quero todas ao vivo, com opção de pausar"] Prova: AQ-11 (eval_2).
- **B-16** — A 390 px há uma coluna por vez, com as abas do Dashboard, o nome do épico no cartão e duas listas do aparelho (visões e épicos). O primeiro cartão começa até 520 px do alto. [pedido: "até 900 px de largura, uma coluna por vez, como no Dashboard"] Prova: AQ-9 (eval_2).
- **B-17** — Textos novos saem no idioma escolhido, em `quadro-agile.json`, sem chave repetida em outra tabela; os números seguem o padrão da tela; a tela funciona pelo teclado. [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."] Prova: `idioma.spec.ts` (eval_1), e AQ-6 para o teclado (eval_2).

## Onde mexer (arquivo e função)
1. `src/components/QuadroAgile.tsx` (novo): o quadro. Faixas por épico ou por responsável, células, cartões, cabeça de coluna, filtro da coluna, pé de Revisão e leitura de endereço. Assinaturas reais em `origin/painel-v1` a69420ed (conferidas em 24/12). De `Quadro.tsx`: `useOrdem({colunas, ordem, tentar, anuncia})` devolve `{naOrdem, aoMover, volta, desfaz, selo, falha, setFalha}`; `useFala()` (sem argumento) devolve `{fala, anuncia}`; `useColuna<I>({coluna, viva, setParada, passa, refiltro, grupoDe, campos, chave, limite, parado, pe, raiz, botao, aoFiltrar, aoMover, aoFalhar, atualiza})`, todos obrigatórios (`Quadro.tsx:560`); `CabecaColuna({c, periodo, id, texto, muda, filtrados, emUso, setEmUso, selo, volta, desfaz, aberta, quantos, botao, alterna})`, em que `c` é a coluna do Dashboard e `periodo` é obrigatório (o quadro da aba Agile não tem período: passar `"6meses"` fixo ou adaptar); `AbasDoQuadro({dados, aba, setEscolhida})`, com `dados.colunas: Pick<Coluna, "id" | "nome" | "total">[]`; `Lista<I>({itens, achados, mover, tirar?, face})`; `Marcado({texto, faixas?})`; `padrao(d: Dados): IdColuna` lê a resposta do Dashboard (`/api/quadro`), então o quadro precisa de versão própria. De `MoverCartao.tsx`: `BotaoPosicao`, `FaixaFalha({titulo, tentar})`, `SeloOrdem`, `useArrasto` (só pega `data-testid="quadro-cartao"`), `Vao`. De `TirarCartao.tsx`: `BotaoTirar`, `ConfirmaTirar`, `FalhaTirar`. De `src/components/revisao.ts`: `textoDoPe`. `agile-pecas.tsx` não exporta nenhum desses hooks ou componentes: tem `Fala`, `Sinal`, `iniciais`, `realca`, `NOMES`, `conta` e os tipos `Historia` e `Situacao`. Lê os campos `lugar`, `revisao`, `estado`, `desde`, `pedidaEm` e `ordem` que a folha 1 põe em `/api/agile`.
2. `src/components/quadro-epico.css` (novo): cópia com `cp` de `tests/fixtures/quadro-agile/quadro-epico.css` (o dono põe a pasta antes do bind; a origem conferida é `~/.local/share/agent-observatory-specs/F84/quadro-epico.css`). O sha256 tem de bater com `9e30f84e2a4b8636d0d01ef51716bfd5c43c0abbb7ac2a73263f68f09a98a4ef`; se não bater, pare. O `obs-249/quadro/quadro-epico.css` citado antes não existe.
3. `src/components/visoes.css` (novo): cópia com `cp` de `tests/fixtures/agile-epico/visoes.css` (sha256 `d3b93f88ad257e21d276c3b7eb56fcca80cf8a7ae14ee081a1592c1d5b81c36c`, conferido em 25/12 contra `F86/visoes.css`, que é igual; o arquivo já está em `painel-v1`), importada em `ComoTrabalhamos.tsx`. Esconde `.agile-visao` no computador e mostra o `select` do celular (Armadilha 14).
4. `src/components/ComoTrabalhamos.tsx`: `VisoesDaAgile` (linha 63) vira uma lista de pares, valor e nome, nesta ordem: `""` Épicos, `quadro` Quadro, `como` Como trabalhamos. Os textos e o `aria-label` "Visão" ficam. Cada par vira um `button` dentro de `.agile-visoes`, SEM a classe `agile-visao` e SEM `agile-medida` (AG-6 conta `.agile-medida button`). Ao lado, um `select.agile-visao` com `aria-label` "Visão" e os mesmos pares como `option` (value `""`, `quadro`, `como`): é a lista do celular, que o visoes.css mostra abaixo de 700 px. Os dois trocam o endereço por `pushState` do mesmo jeito. Sem o select, o celular fica sem a lista de visões (A-12). A linha de Backlog entra na folha 4.
5. `src/components/Agile.tsx`: depois de todos os hooks (o último é antes do `return` da linha 603), junto da troca que já existe para `como`, escolhe `quadro` e entrega ao `QuadroAgile` `{ dados, tentar, factory, q, cab }`. A `SprintBarra` não entra no quadro (ver Context). A página do épico (`src/app/agile/epicos/[chave]/page.tsx`, `PaginaDoEpico.tsx`) e `NovoEpico.tsx` já estão em `painel-v1` e não mudam. `Agile` continua dona do pedido, da busca, da factory e da pílula ao vivo; `cab` são os pedaços do cabeçalho que ela já desenha.
6. `src/components/agile.css`: uma linha (item H1 abaixo). Nenhuma outra regra muda.
7. `src/i18n/quadro-agile.json` (novo): cópia de `tests/fixtures/quadro-agile/quadro-agile.json` (origem `F84/quadro-agile.json`, sha256 `ace492b0e19cacb24f041b4abdd2bf728a0f3e2de1090bb10deb4d3b2404c682`, conferido em 25/12) SEM a chave "Ver mais {n}": ela já existe em `tokenomics.json` e a ID-1 recusa a mesma chave em duas tabelas. Ficam 14 chaves, cada uma com o `[es, en]` que a fixture traz. A chave já saiu da cópia em `tests/fixtures/quadro-agile/quadro-agile.json` (14 chaves, sha256 `8c009ef6fe55dbcfb2f779b6b194bf2a24537a6b3d4f96f1b1a943dc7dbeb151`). O sha256 `ace492b0…` é do original da F84, e é contra ele que se confere. O `obs-249/quadro/textos.json` citado antes não existe. Lista das 14 em "Rótulos".
8. `src/lib/idioma.ts`: importa `quadro-agile.json` e o põe na tabela, como as outras.
9a. `src/lib/quadro-agile.ts` (novo): as funções puras que `tests/unit/quadro-agile-faixas.spec.ts` importa (`faixasDoQuadro`, `temAlgoAberto`, `abertaPorPadrao`, `separaFaixas`, `leEndereco`, `faixaAberta`, `trocaPor`; as assinaturas estão no topo do teste). `QuadroAgile.tsx` usa essas funções.
9. `tests/fixtures/idioma/quadro-agile.arquivos` (novo): lista `src/components/QuadroAgile.tsx`, para `idioma.spec.ts` procurar texto solto nele.
10. Testes, escritos por outra worker em paralelo: `tests/unit/quadro-agile-faixas.spec.ts` (novo) e `tests/e2e/agile-quadro.spec.ts` (novo, AQ-1 a AQ-12). Os dois entram em `creates_paths`.

Nenhum outro arquivo muda. Não crie pasta, rota nem API. O Dashboard (`Quadro.tsx`, `/api/quadro`) não muda.

## Armadilhas
1. `.agile button` zera a caixa de todo botão, e o quadro perde os dele: a aba escolhida no celular fica branca. Em `agile.css:9`, a regra passa a `.agile button:where(:not(.quadro *))`. O `:where` mantém a força de antes, e a árvore não muda.
2. A ordem do CSS é `agile.css`, `quadro.css`, `quadro-epico.css`. Os botões de texto do quadro (`.qe-mais`, `.qe-prontos`, `.qe-faixa-cab`) perdem a caixa em `quadro-epico.css`.
3. O nome da faixa gruda a 91 px, que são os 83 do cabeçalho das colunas e 8 de respiro. Se o cabeçalho mudar de altura, mude junto.
4. `useArrasto` só pega quem tem `data-testid="quadro-cartao"`. Todo cartão do quadro precisa dele.
5. A mesma tarefa não aparece duas vezes na tela, mas `alvo` procura pelo número: limite a busca à célula.
6. `setParada` (os dados de quando o cartão foi pego) é por coluna. Na Agile, a coluna inteira também para, com as outras faixas.
7. Medida do celular: `matchMedia("(max-width: 900px)")`, com aviso de mudança, como em `Quadro.tsx:393` (o `DiaADia.tsx` usa 600 px). Girar o aparelho troca de lado sem perder o que estava aberto.
8. A chave repetida entre tabelas de idioma é recusada (ID-1). `quadro-agile.json` só tem as novas. "Épicos" e "Como trabalhamos" já estão em `como.json`, de outra folha.
9. Bind direto sobre `origin/painel-v1` (hoje 22c934a3, que contém 27938b32), que já traz a c2 (PR #435) e a 302 (sprints, PR #463). A 257 muda o cartão do Dashboard: confira antes de fechar AQ-4 e A-5.
10. O repositório é público: épicos, títulos, pessoas e números dos testes são inventados (por exemplo "Loja Aurora"). Nenhum teste toca a pasta de dados real.
11. Ninguém arrasta nem tira cartão na prévia: aquela ordem é do dono.
12. Se o navegador passar de 3 min na eval_2, escreva aqui o motivo (quantos casos, quanto leva cada um) e não corte casos.
13. `next-env.d.ts` é regravado pelo build: não leve essa mudança no commit. Rode `npm run build` antes de qualquer teste de tela.
14. Resolvido (25/12): `visoes.css` esconde `.agile-visao` no computador e mostra `select.agile-visao` no celular. Os BOTÕES das visões não levam `agile-visao`; o e2e pede `.agile-visoes button` no computador e `select.agile-visao` (value `quadro`) no celular. A fixture não muda.
15. A barra da sprint é só da árvore. `sprints.spec.ts` (S-1 a S-7) abre `/agile` sem `visao` e continua valendo. Se a barra for ao quadro, S-1 a S-7 e AQ-1 mudam juntos.
16. A folha `barra-sprint` pode mexer na altura da barra. Se AG-2 ou AG-3 (altura exata de 649 px) ou S-5 (rodapé) falharem, a causa é a barra, não o quadro.
17. Contraste (A-13, medido em 25/12 no 1272 px, tema claro): `.qe-voce` (quadro-epico.css:56, `var(--espera-t)` #B05500) e `.agile-chave` (agile.css:91, `var(--fraco)` #5b5b64) ficam em 3,25:1 e 4,31:1 sobre o fundo do cartão em espera (#d9cdc5). A correção é uma regra nova em `src/components/agile.css`, porque `quadro-epico.css` tem sha travado: `.quadro-cartao[data-estado="esperando"] .qe-voce, .quadro-cartao[data-estado="esperando"] .agile-chave { color: var(--color-ink); }`. `--color-ink` é #000000 no tema claro (contraste de cerca de 12:1 sobre #d9cdc5). No tema escuro o fundo do cartão não foi medido: o dono ou a próxima medição confere antes do merge.
18. Altura a 390 px (medido em 25/12, tema claro, 390 × 780): o cabeçalho do /agile vai de 202 a 338 px (título e select de visão), as abas do quadro de 346 a 442 px, e o primeiro cartão começa em 531 px. Os 89 px entre o fim das abas e o primeiro cartão são o cabeçalho da coluna (total, filtro) e o topo da célula; não separei cada bloco. O teto da spec é 520 px, então faltam 11 px. A conferência não mede qual bloco sobra: a folha precisa encurtar o cabeçalho da coluna ou mover o filtro para depois do primeiro cartão, e o AQ-9 mede de novo.

Em `agile.css`, os quatro números de altura que a folha 2 baixou (`.agile-cab` margem 8 px, `.agile-resumo` 12 px e 12 px, `.agile-arvore` vão 6 px) não voltam ao que eram.

## Context
- Base: `origin/painel-v1` em `27938b32` (25/12), que traz a c2 (PR #435: folha 2, peças em `Quadro.tsx` e `agile-pecas.tsx`, factory-no-painel), a folha 1 (`lugar` em `src/server/agile/arvore.ts`) e as sprints da 302 (PR #463: `SprintBarra` dentro de `Resumo`, na árvore; `sprints.css`; `/api/agile/sprints`; `src/lib/sprint.ts`). Em `Quadro.tsx` entrou só a prop `altura`, que o quadro da Agile não usa; as assinaturas listadas em "Onde mexer" continuam iguais (conferido em 25/12). Não há mais branch a conciliar.
- Barra da sprint: fica só na árvore de Épicos, como na base. O quadro e "Como trabalhamos" não a recebem. Motivo: o F84 põe sprint em "Fora", a lista `cab` dele não inclui a barra, e a 305 é que faz o quadro de sprint. Os testes S-1 a S-7 abrem `/agile` sem `visao` e continuam valendo. Se o dono quiser a barra no quadro, é decisão de produto e muda S-1 a S-7 e AQ-1 juntos.
- Fonte dos dados do quadro: o ensaio (F84) lê `lugar`, `estado` e `ordem` de `/api/quadro?periodo=6meses`. Esta folha, a e2e e a folha 1 usam `/api/agile`. Decisão para o bind: `/api/agile` (contrato da folha 1); o ensaio vale só como marcação.
- `src/components/ComoTrabalhamos.tsx:63`: `VisoesDaAgile` tem hoje dois botões, "Épicos" e "Como trabalhamos", com `aria-label` "Visão" e troca por `pushState` (feito na 277, já em `painel-v1`).
- `src/components/Agile.tsx:603` em `painel-v1`: `if (params.get("visao") === "como") return <ComoTrabalhamos />;`. A troca do quadro entra logo depois, antes do `return` da árvore. A `SprintBarra` (linha 670) fica dentro de `Resumo`, só na árvore.
- `src/components/agile.css:9`: `.agile button { padding: 0; border: 0; background: none; box-shadow: none; }`.
- Textos: "Épicos" e "Como trabalhamos" estão em `src/i18n/como.json`. "Épico", "Quadro" e "Nenhuma aqui" não existem no `painel-v1`; ficam em `quadro-agile.json`. "Ver mais {n}" já existe em `tokenomics.json`: não repetir.
- Dependências: a folha 1 (`tests/unit/agile-lugar.spec.ts`, `lugar` em `arvore.ts`) e a folha 2 (`tests/unit/pecas-do-quadro.spec.ts`, exportações de `Quadro.tsx`) já estão em `painel-v1`.

## Sem prova
- Desenho e nota do Designer (A-15), fotos a 1272, 984 e 390 px nos dois temas: nenhuma eval. O dono confere.
- A foto a 1272, 984 e 390 px nos dois temas: o dono confere. O contraste 4,5:1 e os alvos de 44 px até 1200 têm prova automática no A-13 do e2e (axe e `getBoundingClientRect`).
- A tabela de mover (item D) roda na folha 1, em `quadro-agile-trecho.spec.ts`. Esta folha só a usa pelo e2e (AQ-4).

## Ciclo anterior

- causa: a linha do titulo quebra ao juntar com a visao Agenda, que entrou no painel
- correcao: juncao feita, vao e largura da linha ajustados; o codigo ja esta na pasta
- skill: factory

## O que falta (NADA: o código já está na pasta e passou eval_1 e eval_2; só rode o teste liberado e não mude o que não falhar)

1. `QuadroAgile.tsx`, select de épico: `value` é a chave do épico, não o nome (AQ-8).
2. Sem faixa (agrupar por Nenhum, e até 900 px), a célula mostra 12 e "Ver mais {n}", nunca tudo (A-2).
3. Fichas de pessoa `.qe-gente` como no ensaio: até oito, `aria-pressed`, `bot=` no endereço, "Limpar filtro" (AQ-12).
4. A 390 px o primeiro cartão começa em 531 px e o teto é 520 (AQ-9): encurte o que fica entre as abas e o cartão.
5. Todo botão visível tem 44 px de altura até 1200 px de largura, inclusive a 984 (A-13), e o contraste passa 4,5:1 (Armadilha 17).

## Goal
O quadro e o botão das visões da aba Agile mostram as tarefas por épico, na ordem do Dashboard, com mouse, teclado e ao vivo, sem texto solto e sem mudar a árvore nem o Dashboard.

## Mensagens esperadas na base
- eval_1: `npm run typecheck` falha por `TS2307` (`src/lib/quadro-agile` não existe) e por `TS7006` nos parâmetros de `quadro-agile-faixas.spec.ts` (rodado em 25/12).
- eval_2: `npm run build` NÃO passa na base enquanto o teste de unidade novo estiver em `tests/unit/`: o `next build` faz typecheck de `tests/` (TS2307, rodado em 25/12). Sem esse arquivo, o build passa e o e2e tem 15 casos (AQ-1 a AQ-12, A-2, A-5, A-13), todos falhando na base. Pelo contrato, AQ-1 falha, porque `/agile?visao=quadro` cai na árvore e não há botão Quadro; AQ-2 a AQ-12 falham. CT-1, CT-7, AG-2, AG-3, AG-6, A-11 e S-1 a S-7 passam na base atual (eles provam que a árvore não mudou); se AG-2, AG-3 ou S-5 falham só depois da folha, a causa é a barra da sprint (Armadilha 16).

## Rótulos
Chaves novas, em `src/i18n/quadro-agile.json` (cópia da fixture, 14 chaves; "Ver mais {n}" saiu: já existe em `tokenomics.json`, e a ID-1 recusa a mesma chave em duas tabelas): "Quadro", "Agrupar por", "Épico", "Responsável", "Nenhum", "Épico: todos", "{nome}, {n} abertas", "{nome}, 1 aberta", "Recolher {coluna}", "espera você", "1 épico pronto, sem nada aberto", "{n} épicos prontos, sem nada aberto", "Buscar épico, história ou responsável", "Nenhuma aqui".

Já existem no `painel-v1`, e não se criam de novo: "Épicos", "Como trabalhamos", "Visão", "Buscar", "Filtrar", "Limpar filtro", "Ordem sua", "Tentar de novo", "Tirar", "Revisão", "Para o topo", "Planejada", "Em andamento", "Esperando", "Com erro", "Concluída", "Recolher", "Esperam você", "1 espera você", "{n} esperam você", "1 ponto", "{n} pontos", "Ver mais {n}" (em `tokenomics.json`), "Revisão · {n} em Revisão" (em `principal.json`), "Para o topo", "Subir uma posição" e "Descer uma posição" (em `principal.json`, usados por `MoverCartao.tsx:94-96`).

Fora desta folha: "Backlog" e "Todos os épicos" (folha 4), "Linha do tempo" e "Relatórios" (outras folhas). "Subir" e "Descer" sozinhos não existem: os rótulos são "Subir uma posição" e "Descer uma posição", já citados acima.

## Bordas
- entrada: `visao`, `por`, `epico`, `bot` e `faixas` com valor que não existe; título de 90 letras e um com `<b>`; responsável com nome de uma letra; história sem pontos (–) e sem épico (tests/unit/quadro-agile-faixas.spec.ts, eval_1; tests/e2e/agile-quadro.spec.ts, eval_2).
- legado: `/agile?aberto=…&medida=…&q=…` abre a árvore como hoje; resposta sem `lugar` (servidor velho por alguns segundos depois da entrega) mostra o esqueleto, e não um quadro vazio (tests/e2e/agile-quadro.spec.ts, eval_2).
- colisao: dado novo com o cartão na mão; mover no Dashboard em outra aba enquanto o quadro está aberto; dois movimentos seguidos na mesma coluna: vale o último (tests/e2e/agile-quadro.spec.ts, eval_2).
- tempo: a tarefa muda de coluna enquanto a célula está aberta; o épico fica pronto e a faixa vai para o fim sem fechar a que a pessoa abriu (tests/unit/quadro-agile-faixas.spec.ts, eval_1).
- falha: a rota de gravar responde 500 ou não responde; a de leitura falha depois de já ter mostrado, e fica o último dado com o aviso da pílula (tests/e2e/agile-quadro.spec.ts, eval_2).
- real: n/a — prévia com os 16 épicos em aberto a 1272, 984 e 390 px; sem eval, o dono confere.

## Success Criteria

```bash
# eval_1: tipos, endereço, ordem, faixas abertas e textos soltos (até 2 min no total)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && timeout 40 npm run typecheck 2>&1 | tail -40 && timeout 40 npx vitest run tests/unit/quadro-agile-faixas.spec.ts 2>&1 | tail -40 && timeout 40 npx vitest run tests/unit/idioma.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: build, a tela nova (AQ-1 a AQ-12) e os dois casos antigos do botão das visões
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-quadro.spec.ts 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/como-trabalhamos.spec.ts tests/e2e/agile-epicos.spec.ts -g "CT-1 |CT-7 |AG-2 |AG-3 |AG-6 " 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/acertos-no-celular.spec.ts -g "A-11" 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sprints.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, endereço, ordem e faixas abertas do quadro, idioma e proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-17]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build, as telas AQ-1 a AQ-12, os casos antigos CT-1, CT-7, AG-2, AG-3, AG-6 e A-11 das visões, do endereço e do celular, e as sprints S-1 a S-7"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15, B-16, B-17]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 45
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
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
