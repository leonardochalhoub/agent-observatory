---
id: T-20261222-agile-epicos-d
title: "Aba Agile: os épicos de cada factory com as histórias dentro, e a barra com sete abas"
titulo: "Aba Agile: árvore e barra"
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
  - src/components/ThemeButton.tsx
  - src/components/Caminho.tsx
  - src/components/Titulo.tsx
  - src/app/globals.css
  - src/i18n/agile.json
  - tests/e2e/app.ts
  - tests/e2e/casca.spec.ts
  - tests/e2e/desempenho-tela.spec.ts
  - tests/e2e/factories.spec.ts
  - tests/e2e/idioma-seletor.spec.ts
  - tests/e2e/lista-de-tarefas.spec.ts
  - tests/e2e/menu-390.spec.ts
  - tests/e2e/menu-da-barra.spec.ts
  - tests/e2e/pagina-inicial.spec.ts
  - tests/e2e/traces-tabela.spec.ts
  - tests/e2e/caminho-no-topo.spec.ts
  - tests/e2e/visual-geral.spec.ts
creates_paths:
  - src/app/agile/page.tsx
  - src/components/Agile.tsx
  - src/components/agile.css
  - tests/e2e/agile-epicos.spec.ts
  - tests/e2e/agile-epicos-cena.ts
  - tests/fixtures/idioma/agile-epicos.arquivos
source_note: "F18a agile-epicos-d"
created: 2026-12-24T11:46:02Z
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
accepted_at: 2026-12-24T12:25:19Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-epicos.spec.ts
    - tests/e2e/agile-epicos-cena.ts
signed_off: true
signed_off_by: supervisor:Júlia
signed_off_at: 2026-12-24T11:47:27Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a9e8235da03f9b1613f66ebf84383e36e6c1e7757078c6f990967e6ff5959639
accepted_tier: 1
accepted_attempt_id: 64785034-3f17-4155-9b94-da83792a5d3e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a9e8235da03f9b1613f66ebf84383e36e6c1e7757078c6f990967e6ff5959639
acceptance_record_digest: sha256:ba321b33a1f5fb6d71310cdb8f8213256a669d8999241588480b01fed830a026
---

Papel: worker Lia | especialista-jira.

# Aba Agile: épicos e histórias de cada factory, com busca, barra e resumo (folha 2 da tarefa 272)

## Pedido do dono

Fonte: `SPEC_F72_EPICOS_E_HISTORIAS.md` v1 (fora do repositório), seções 4 a 8 e o anexo técnico, partes D, E, F e G. Base: `painel-v1` (978daa7b). Esta folha é a parte 2 da spec; a parte 1 (`agile-registro`, o `GET /api/agile` do servidor) é outra folha e não divide arquivo com esta.

Pedido de fundo, como o dono escreveu (P1 e P2): "Precisamos criar uma aba de Agile, onde seja possível ter essa visão de Product Management. Nesta aba podem existir Épicos, e dentro dos épicos, histórias." e "Factory > Epic > Stories (que são as tarefas)". Pelo desenho aprovado (P3): "Aprovo".

Trechos da spec aprovada, palavra por palavra:

> A barra do topo DEVE ter a aba Agile, depois de Factories, e DEVE continuar inteira em qualquer tela, sem rolar para o lado.
>
> Ao abrir, a aba DEVE caber na sua tela, com o rodapé, e com as factories fechadas.
>
> Abrir uma factory, um épico ou todos DEVE fazer a página crescer. Nenhuma parte da lista NÃO DEVE ganhar rolagem própria.
>
> A árvore DEVE ter três níveis, Factory, Épico e História, e cada tarefa do Orca DEVE aparecer uma vez só.
>
> O desenho e a ordem das linhas DEVEM ser os da amostra aprovada, com os acertos do Designer.
>
> Factory e épico DEVEM mostrar o andamento em uma barra por situação, os pontos prontos do total, as histórias prontas do total e as datas de começo e fim.
>
> Cada história DEVE mostrar a chave, o nome inteiro, a situação, os pontos, o bot, o número de comentários e há quanto tempo mudou.
>
> A situação DEVE ser a mesma que o quadro do Dashboard mostra para aquela tarefa.
>
> Tocar numa história DEVE abrir a página dela, e voltar DEVE devolver a árvore como você deixou.
>
> Tarefa sem épico DEVE aparecer em 'Ainda sem épico', no fim da factory dela. O painel NÃO DEVE escolher um épico sozinho.
>
> História concluída DEVE mostrar os pontos medidos no trabalho feito. A aberta DEVE mostrar os estimados, ou os medidos até agora quando já passaram da estimativa.
>
> A busca DEVE achar história e épico por palavra do nome ou pela chave, sem ligar para acento nem maiúscula.
>
> 'Quantidade' e 'Pontos' DEVEM trocar o que as barras e o resumo medem.
>
> A factory escolhida em outra aba DEVE valer aqui também.
>
> A aba DEVE se atualizar sozinha, sem fechar o que está aberto e sem tirar a página do lugar.
>
> Tudo DEVE funcionar pelo teclado, no celular, nos dois temas e nos três idiomas.
>
> Se o registro dos épicos faltar ou tiver linha estragada, a aba DEVE dizer isso e mostrar o resto.
>
> A factory de uma tarefa DEVE ser a do épico dela, com o mesmo resultado em todas as abas.
>

## Contrato da resposta (formato B, entre as duas partes)

`GET /api/agile`, sem parâmetro. A tela só lê; não escreve nada. As contas de factory, de épico, do resumo, da busca e de Pontos são feitas na tela, a partir de `historias`.

```ts
interface Agile {
  factories: { id: string; nome: string; sigla: string }[]; // as declaradas, e `sem-factory` (sigla "AVU") no fim
  epicos: { chave: string; factory: string; nome: string; objetivo: string; cor: Cor }[];
  historias: {
    numero: number; chave: string; titulo: string;      // chave: "OBS-249"
    epico: string | null; factory: string;
    coluna: IdColuna | null; esperaVoce: boolean;       // null: cancelada
    bot: string;
    pontos: { valor: number; origem: "medido" | "estimado"; porque: string | null; etapas: { xs: number; s: number; minutos: number } | null } | null;
    comentarios: number;
    comecouEm: string | null; mexidaEm: string | null; terminadaEm: string | null;
  }[];
  avisos: { tipo: "sem-registro" | "linha-ilegivel"; n?: number }[];
}
```

- `IdColuna` é o de `src/server/quadro.ts`: `planejada | andamento | esperando | erro | concluida`. `Cor` são as oito do anexo D (abaixo).
- Os textos das situações saem da tabela do quadro: "Planejada", "Em andamento", "Esperando", "Com erro", "Concluída" (a chave é a mesma, sem outra tradução) e "Esperando você" quando `esperaVoce`.
- Os textos de `porque` e `razao` são dados: aparecem como foram escritos.
- A cena de teste é `tests/e2e/agile-epicos-cena.ts` (inventada, com as contas escritas nos comentários). Nenhum teste lê o registro de verdade: a prova com o servidor é AG-15, só com `AGILE_REAL=1`.

## Behavior

Cada B-n cita o trecho literal da spec (R-n, D-n ou A-n) que ele cumpre. Ordem de pedido: a da spec.

- **B-1** · A barra do topo tem sete abas, com Agile depois de Factories, levando a `/agile`, e continua inteira em 27 larguras, sem rolar para o lado. [pedido: "A barra do topo DEVE ter a aba Agile, depois de Factories, e DEVE continuar inteira em qualquer tela, sem rolar para o lado."] Prova: AG-1, AG-1b.
- **B-2** · Ao abrir, a aba cabe em 1272 × 649, com o rodapé no fim e as factories fechadas, nos dois temas e nos três idiomas. [pedido: "Ao abrir, a aba DEVE caber na sua tela, com o rodapé, e com as factories fechadas."] Prova: AG-2.
- **B-3** · Abrir uma factory, um épico ou todos faz a página crescer; só a página rola; o nome da factory fica preso no alto; "Fechar todos" devolve a altura de B-2. [pedido: "Abrir uma factory, um épico ou todos DEVE fazer a página crescer. Nenhuma parte da lista NÃO DEVE ganhar rolagem própria."] Prova: AG-3.
- **B-4** · A árvore tem três níveis, Factory, Épico e História; cada tarefa aparece uma vez; a soma dos épicos é a linha da factory, e a soma das factories é o resumo, em histórias e em pontos. [pedido: "A árvore DEVE ter três níveis, Factory, Épico e História, e cada tarefa do Orca DEVE aparecer uma vez só."] [pedido: "A soma das factories DEVE ser igual ao resumo do alto, em histórias e em pontos."] Prova: AG-4.
- **B-5** · A ordem das linhas é a de D8: factories da que tem mais histórias para a que tem menos, "Sem factory" no fim; dentro da factory, épicos com trabalho andando, depois esperando, por fazer e prontos; "Ainda sem épico" no fim; dentro da história, Em andamento, Esperando você, Esperando, Com erro, Planejada e Concluída. [pedido: "O desenho e a ordem das linhas DEVEM ser os da amostra aprovada, com os acertos do Designer."] Prova: AG-4.
- **B-6** · Factory e épico mostram o andamento numa barra por situação, os pontos prontos do total, as histórias prontas do total e as datas de começo e fim. [pedido: "Factory e épico DEVEM mostrar o andamento em uma barra por situação, os pontos prontos do total, as histórias prontas do total e as datas de começo e fim."] Prova: AG-4.
- **B-7** · Cada história mostra a chave, o nome inteiro, a situação, os pontos, o bot, o número de comentários e há quanto tempo mudou; a linha inteira é o link. [pedido: "Cada história DEVE mostrar a chave, o nome inteiro, a situação, os pontos, o bot, o número de comentários e há quanto tempo mudou."] Prova: AG-5.
- **B-8** · A situação é a mesma palavra da coluna do quadro. [pedido: "A situação DEVE ser a mesma que o quadro do Dashboard mostra para aquela tarefa."] Prova: AG-5.
- **B-9** · Tocar numa história abre a página dela; voltar devolve a árvore como estava; o endereço guarda o que está aberto, a busca e a escolha de Pontos, e recarregar ou abrir o link em outra janela dá a mesma tela. [pedido: "Tocar numa história DEVE abrir a página dela, e voltar DEVE devolver a árvore como você deixou."] [pedido: "O que está aberto, a busca e a escolha de Pontos ficam no endereço."] Prova: AG-6.
- **B-10** · Tarefa sem épico aparece em "Ainda sem épico", no fim da factory, e entra na soma; o painel não escolhe épico sozinho. Tarefa cancelada não entra em conta nenhuma e fica recolhida no épico, atrás de "N canceladas". [pedido: "Tarefa sem épico DEVE aparecer em 'Ainda sem épico', no fim da factory dela. O painel NÃO DEVE escolher um épico sozinho."] [pedido: "Tarefa cancelada NÃO DEVE entrar em conta nenhuma, e DEVE ficar recolhida no épico dela."] Prova: AG-7.
- **B-11** · Pontos: concluída mostra os medidos; aberta mostra o maior entre estimado e medido, com "medido até agora" quando o medido passou do estimado; sem estimativa, "–" e a conta "sem pontos". Cada número diz se é medido ou estimado (na dica e para o leitor de tela). [pedido: "História concluída DEVE mostrar os pontos medidos no trabalho feito. A aberta DEVE mostrar os estimados, ou os medidos até agora quando já passaram da estimativa."] [pedido: "Sem estimativa, a história DEVE mostrar "–" e contar como "sem pontos". O painel NÃO DEVE inventar pontos."] Prova: AG-8.
- **B-12** · A busca acha história e épico por palavra do nome ou pela chave, sem acento nem maiúscula; o trecho achado fica marcado; sem resultado, a página diz o que foi procurado; Esc limpa e devolve a árvore de antes. [pedido: "A busca DEVE achar história e épico por palavra do nome ou pela chave, sem ligar para acento nem maiúscula."] Prova: AG-9.
- **B-13** · "Quantidade" e "Pontos" trocam o que as barras e o resumo medem. [pedido: "'Quantidade' e 'Pontos' DEVEM trocar o que as barras e o resumo medem."] Prova: AG-4 (troca para Pontos: 20% vira 27%).
- **B-14** · A factory escolhida em outra aba vale aqui: `?factory=<id>` mostra só ela, já aberta. [pedido: "A factory escolhida em outra aba DEVE valer aqui também."] Prova: AG-6.
- **B-15** · A aba se atualiza sozinha, sem fechar o que está aberto e sem tirar a página do lugar. [pedido: "A aba DEVE se atualizar sozinha, sem fechar o que está aberto e sem tirar a página do lugar."] Prova: AG-10.
- **B-16** · Tudo funciona pelo teclado (setas; direita abre, esquerda fecha, e na história a esquerda volta ao épico), no celular (390 px sem rolar para o lado, alvos de 44 px), nos dois temas (contraste de 4,5 para 1 pelo axe) e nos três idiomas. [pedido: "Tudo DEVE funcionar pelo teclado, no celular, nos dois temas e nos três idiomas."] Prova: AG-11, AG-12.
- **B-17** · Registro ausente ou com linha estragada: a aba diz isso e mostra o resto. [pedido: "Se o registro dos épicos faltar ou tiver linha estragada, a aba DEVE dizer isso e mostrar o resto."] Prova: AG-7.
- **B-18** · A factory da história é a que a resposta traz (a do épico, feita pela parte 1); a tela não recalcula factory. [pedido: "A factory de uma tarefa DEVE ser a do épico dela, com o mesmo resultado em todas as abas."] Prova: AG-15 (só com o servidor de verdade). A regra de SUPERVISOR de A-9 é da parte 1.

Fora desta folha (não fazer): página do épico, gaveta, "Novo épico", troca de visões (D7), botão de pausar, custo por factory. Desempenho (R-21, A-12) é medido na prévia, não aqui.

## Medidas (1272 px, contadas do alto da página)

Medidas do anexo D: a barra tem 48; a linha do título fica em 64, com 32 de altura (título, busca de 248, Quantidade/Pontos e, à direita, "Abrir todos"); o resumo começa em 108, com 92; os nomes das colunas em 216, com 16; as linhas de factory a partir de 236, com 42 de altura e 8 de vão; 16 até o rodapé. Factory com três linhas de texto é defeito.

| Peça | Medida |
|---|---|
| Colunas da árvore | `24px minmax(0, 1fr) 220px 112px 72px 116px`, vão 16; até 1200 px, `24px minmax(0, 1fr) 180px 92px 68px`, sem a das datas |
| Cartão da factory | raio 12, borda de 1 px; cabeçalho preso em `top: 0`, dentro do cartão, com `overflow: clip` no cartão (com `hidden` ele deixa de grudar) |
| Linha do épico | mínimo 64, faixa de 4 px na cor dele à esquerda, quadrado de 14; nome 15/20 peso 600; chave e objetivo 12/16; todo pronto: "pronto", em verde |
| Linha da história | mínimo 44, recuo de 48; chave em letra de máquina 12/16; à direita `128px 40px 20px 44px 72px`: situação, pontos, bot, comentários e tempo; a linha inteira é o link |
| Barra | 8 de altura, raio 4, vão de 2, na ordem Concluída, Em andamento, Esperando, Com erro e Planejada; a do resumo tem 28 e escreve o número no pedaço com mais de 9% |
| Pontos | pílula de 22 de altura: tracejada no estimado, cheia com um ponto no medido |
| Até 1200 px | as datas descem para a segunda linha da factory e do épico; Quantidade/Pontos com 44 de altura |
| Celular (até 700) | factory em quatro linhas: nome; "9 épicos · 13/12 → 23/12"; barra; "73 de 73 histórias", ou "395 de 415 pontos" em Pontos. História em duas: o nome em cima e o resto embaixo |

Cores dos épicos (claro, escuro): terracota `#A4482F` `#D9826B`; petróleo `#1F6F6A` `#5FAFA6`; ocre `#8A6A00` `#C9A24B`; ameixa `#7A3D7A` `#B58AB5`; oliva `#5E7A2E` `#9DB06A`; ardósia `#4A5F82` `#8C9DB8`; rosa `#A34D5E` `#D99AA6`; pedra `#6B604C` `#B8AD98`. Já estão no `agile.css` como tokens (`data-cor-epico`). No tema claro, a barra do resumo usa o tom de texto da situação, com o número branco (medido: 3,6 a 4,4 de contraste, por isso o CSS já ajusta).

Pontos do medido: XS vale 1 e S vale 2 nas etapas aceitas; a soma vira pontos (1 → 1, 2 → 2, 3 → 3, até 6 → 5, até 14 → 8, até 29 → 13, acima → 21). Essa conta é da parte 1: a tela só mostra `pontos`.

Endereço: `aberto=` com os ids das factories e as chaves dos épicos separados por vírgula, ou `aberto=tudo`; `medida=pontos`; `q=`; `factory=`. Troque com `history.replaceState`, como em `Desempenho.tsx`, sem mexer nos parâmetros dos outros. Id desconhecido é ignorado. `aberto=EP-9999,caixa-forte&medida=xyz&q=%20` abre só a factory que existe (se houver), em Quantidade, sem busca. Nome de épico com `<b>` aparece como texto.

## Decisões da spec que a tela segue (D1 a D8, e o que a árvore tem)

- **D1**: Agile fica à vista na barra, depois de Factories. É uma das sete abas, sem número (`RECORTADAS` não a leva).
- **D2**: as factories vêm fechadas. "Abrir todos" mostra tudo; "Fechar todos" aparece quando algo está aberto (fecha factories e épicos), "Abrir todos" quando nada está.
- **D4**: tarefa sem épico, em "Ainda sem épico"; o quadradinho dele é só um contorno tracejado, sem faixa na lateral.
- **D5**: cálculo de Pontos (ver B-11).
- **D7**: nada de troca de visões, "Novo épico" ou link no nome do épico; a linha inteira abre e fecha.

## Textos (`src/i18n/agile.json`, que já existe: acrescente, sem repetir chave em outro JSON)

Texto novo entra com as três línguas e os mesmos `{lugares}`. Português é a chave.

| Português | Espanhol | Inglês |
|---|---|---|
| Agile | Agile | Agile |
| Buscar épico ou história | Buscar épica o historia | Search epics or stories |
| Quantidade · Pontos | Cantidad · Puntos | Count · Points |
| O que as barras medem | Qué miden las barras | What the bars measure |
| Abrir todos · Fechar todos | Abrir todo · Cerrar todo | Expand all · Collapse all |
| Andamento geral | Avance general | Overall progress |
| {a} de {b} histórias prontas | {a} de {b} historias listas | {a} of {b} stories done |
| {a} de {b} pontos prontos | {a} de {b} puntos listos | {a} of {b} points done |
| Factory, épico e história | Factory, épica e historia | Factory, epic and story |
| Andamento · Andamento em pontos | Avance · Avance en puntos | Progress · Progress in points |
| Pontos · Histórias · Datas de {ano} | Puntos · Historias · Fechas de {ano} | Points · Stories · Dates in {ano} |
| {n} épicos · {n} histórias | {n} épicas · {n} historias | {n} epics · {n} stories |
| {a} de {b} | {a} de {b} | {a} of {b} |
| {a} de {b} histórias · {a} de {b} pontos | {a} de {b} historias · {a} de {b} puntos | {a} of {b} stories · {a} of {b} points |
| {n} sem pontos | {n} sin puntos | {n} without points |
| pronto | lista | done |
| hoje · não começou | hoy · sin empezar | today · not started |
| Planejada · Em andamento · Esperando | Planificada · En curso · En espera | Planned · In progress · Waiting |
| Esperando você · Com erro · Concluída · Cancelada | Esperándote · Con error · Terminada · Cancelada | Waiting for you · With error · Done · Canceled |
| {n} esperam você | {n} te esperan | {n} waiting for you |
| {n} canceladas, não contam | {n} canceladas, no cuentan | {n} canceled, not counted |
| Ainda sem épico | Aún sin épica | No epic yet |
| Entram num épico quando a spec delas disser qual é. | Entran en una épica cuando su spec diga cuál es. | They join an epic once their spec says which one. |
| {n} pontos, medido · medido até agora · estimado | {n} puntos, medido · medido hasta ahora · estimado | {n} points, measured · measured so far · estimated |
| {s} etapas S e {xs} XS, {m} min em média | {s} etapas S y {xs} XS, {m} min de media | {s} S steps and {xs} XS, {m} min on average |
| {n} comentários | {n} comentarios | {n} comments |
| Fechada em {data} · Último movimento em {data} | Cerrada el {data} · Último movimiento el {data} | Closed on {data} · Last change on {data} |
| Nada com "{busca}". Tente uma palavra do título ou a chave, como {exemplo}. | Nada con «{busca}». Prueba una palabra del título o la clave, como {exemplo}. | Nothing for “{busca}”. Try a word from the title or the key, like {exemplo}. |
| Ainda não há histórias em {factory}. | Aún no hay historias en {factory}. | No stories in {factory} yet. |
| O registro dos épicos não foi encontrado: todas as tarefas aparecem sem épico. | No se encontró el registro de épicas: todas las tareas aparecen sin épica. | The epics file was not found, so every task shows without an epic. |
| {n} linhas do registro de épicos não puderam ser lidas. | No se pudieron leer {n} líneas del registro de épicas. | {n} lines of the epics file could not be read. |

- As palavras das situações são as do quadro (`src/i18n/principal.json` ou o que o quadro usar): reaproveite a chave, sem outra tradução.
- Singulares são outra chave: "1 épico", "1 história", "1 ponto", "1 comentário", "1 cancelada, não conta", "1 espera você", "1 linha do registro de épicos não pôde ser lida". Os números saem de `src/components/format.ts`.
- Exemplo da busca vazia: `OBS-249`, como na amostra (é a chave de exemplo que a própria spec usa em A-10).
- Nenhum texto vem do `content` do CSS. `porque` e `razao` são dados.
- Meça as frases que precisam caber numa linha nos três idiomas: `node ~/.local/state/professor/bin/mede-texto.mjs <caminho> <seletor> <lugar em px> '<json>'`, com o servidor de teste no ar (ver Sem prova).

## Desenho pronto: `agile.css` (INTEIRO, copie para `src/components/agile.css` sem mudar nada)

Os tokens (`--color-subtle`, `--ok-t`, `--run-c`, `--espera-t`, `--erro-t`, `--criado-t`, `--semres-t`, `--semsin`, `--font-geist-mono`, `--color-strong`, `--color-muted`, `--color-ink`, `--color-body`, `--color-canvas`, `--run-b`, `--linha` e os outros) estão no `globals.css` do painel. Se um deles não existir, pare e diga qual, em vez de inventar cor.

```css
/* aba Agile: a árvore Factory > Épico > História. As cores das situações são as do quadro (globals.css); as dos épicos nascem aqui */
.agile {
  --fraco: light-dark(#5b5b64, #a1a1aa); --linha: light-dark(#d8d8dd, #2a2a2e); --contorno: light-dark(#c6c6cd, #2a2a2e);
  --trilho: light-dark(#e4e4e7, #27272a); --passa: light-dark(rgb(0 0 0 / .05), rgb(255 255 255 / .06)); --realce: light-dark(#f4f4f6, #212125);
  --dentro: light-dark(#fafafb, color-mix(in srgb, var(--color-subtle) 60%, var(--color-canvas)));
  --cols: 24px minmax(0, 1fr) 220px 112px 72px 116px;
  color: var(--color-body); font-size: 14px; line-height: 20px; font-variant-numeric: tabular-nums;
}
.agile button { padding: 0; border: 0; background: none; box-shadow: none; }
.agile p, .agile ul { margin: 0; padding: 0; list-style: none; }
.agile svg { display: block; flex: none; }

/* a cor de cada situação (`--cor`, a barra) e o tom do texto (`--tom`) */
.agile [data-situacao="concluida"] { --cor: var(--ok); --tom: var(--ok-t); }
.agile [data-situacao="andamento"] { --cor: var(--run-c); --tom: var(--run-t); }
.agile [data-situacao="esperando"] { --cor: var(--espera); --tom: var(--espera-t); }
.agile [data-situacao="erro"] { --cor: var(--erro); --tom: var(--erro-t); }
.agile [data-situacao="planejada"] { --cor: var(--criado); --tom: var(--criado-t); }
.agile [data-situacao="cancelada"] { --cor: var(--semres); --tom: var(--semres-t); }

/* as oito cores de épico */
.agile [data-cor-epico="terracota"] { --epico: light-dark(#a4482f, #d9826b); }
.agile [data-cor-epico="petroleo"] { --epico: light-dark(#1f6f6a, #5fafa6); }
.agile [data-cor-epico="ocre"] { --epico: light-dark(#8a6a00, #c9a24b); }
.agile [data-cor-epico="ameixa"] { --epico: light-dark(#7a3d7a, #b58ab5); }
.agile [data-cor-epico="oliva"] { --epico: light-dark(#5e7a2e, #9db06a); }
.agile [data-cor-epico="ardosia"] { --epico: light-dark(#4a5f82, #8c9db8); }
.agile [data-cor-epico="rosa"] { --epico: light-dark(#a34d5e, #d99aa6); }
.agile [data-cor-epico="pedra"] { --epico: light-dark(#6b604c, #b8ad98); }

/* linha do título */
.agile-cab { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-bottom: 12px; }
.agile-cab h1 { margin: 0 8px 0 0; font-size: 20px; line-height: 28px; font-weight: 600; color: var(--color-ink); }
.agile-busca { position: relative; display: inline-flex; align-items: center; color: var(--fraco); }
.agile-busca > svg { position: absolute; left: 10px; pointer-events: none; }
.agile .agile-busca input { width: 248px; height: 32px; padding: 0 30px 0 32px; border: 1px solid var(--contorno); border-radius: 8px; background: var(--color-subtle); color: var(--color-ink); }
.agile-busca input::placeholder { color: var(--fraco); opacity: 1; }
.agile-busca input::-webkit-search-cancel-button { display: none; }
.agile .agile-busca button { position: absolute; right: 4px; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; color: var(--fraco); }
.agile .agile-busca button:hover { background: var(--passa); }
.agile-medida { display: inline-flex; height: 32px; padding: 2px; border-radius: 16px; background: var(--trilho); }
.agile .agile-medida button { height: 28px; padding: 0 12px; border-radius: 14px; font-size: 13px; line-height: 16px; font-weight: 600; color: var(--color-muted); }
.agile .agile-medida button:hover { background: var(--passa); color: var(--color-ink); }
.agile .agile-medida button[aria-pressed="true"] { background: light-dark(#18181b, #f4f4f5); color: light-dark(#fafafa, #18181b); }
.agile .agile-todos { height: 32px; margin-left: auto; padding: 0 15px; border-radius: 8px; font-size: 13px; line-height: 16px; font-weight: 600; color: var(--color-ink); }
.agile .agile-todos:hover { background: var(--passa); }

/* o resumo do alto */
.agile-resumo { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 32px; align-items: center; margin-bottom: 16px; padding: 16px 20px; }
.agile-resumo, .agile-factory, .agile-vazio { border: 1px solid var(--contorno); border-radius: 12px; background: var(--color-subtle); box-shadow: light-dark(0 1px 2px rgb(0 0 0 / .06), 0 0 transparent); }
.agile-porcento { font-size: 36px; line-height: 40px; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: normal; color: var(--color-ink); }
.agile-conta { font-size: 13px; line-height: 18px; color: var(--fraco); }
.agile-geral { display: flex; gap: 2px; height: 28px; }
.agile-geral > span { display: flex; align-items: center; min-width: 6px; padding: 0 8px; overflow: hidden; border-radius: 4px; background: light-dark(var(--tom), var(--cor)); font-size: 12px; font-weight: 600; white-space: nowrap; color: light-dark(#fff, #0b0b0c); }
.agile-legenda { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 13px; line-height: 18px; color: var(--color-muted); }
.agile .agile-legenda { margin-top: 8px; }
.agile-legenda li { display: inline-flex; align-items: center; gap: 6px; }
.agile-legenda svg { color: var(--tom); }
.agile-legenda b { font-weight: 600; color: var(--color-ink); }

/* a árvore */
.agile-arvore { display: grid; gap: 8px; }
.agile-colunas { display: grid; grid-template-columns: var(--cols); gap: 0 16px; margin-bottom: -4px; padding: 0 17px 0 9px; font-size: 12px; line-height: 16px; color: var(--fraco); }
.agile-colunas > :nth-child(n + 4) { text-align: right; }
.agile-factory { min-width: 0; overflow: clip; }
.agile-factory-cab { position: sticky; top: 0; z-index: 2; display: grid; grid-template-columns: var(--cols); gap: 0 16px; align-items: center; min-height: 40px; padding: 0 16px 0 8px; border-radius: 12px; background: var(--color-subtle); cursor: pointer; }
.agile-factory[data-aberta] > .agile-factory-cab { border-bottom: 1px solid var(--linha); border-radius: 12px 12px 0 0; }
.agile .agile-abre { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; color: var(--fraco); }
.agile .agile-abre:hover { background: var(--passa); color: var(--color-ink); }
.agile-abre[aria-expanded="true"] svg { transform: rotate(90deg); }
.agile-factory-nome { display: flex; align-items: baseline; gap: 10px; min-width: 0; }
.agile-factory-nome b { font-size: 14px; line-height: 20px; font-weight: 600; color: var(--color-ink); }
.agile-factory-nome span { font-size: 12px; line-height: 16px; color: var(--fraco); }
.agile-barra { display: flex; gap: 2px; width: 100%; height: 8px; overflow: hidden; border-radius: 4px; }
.agile-barra > span { flex: 1 0 0; min-width: 3px; height: 100%; border-radius: 1px; background: var(--cor); }
.agile-barra > [data-situacao="andamento"], .agile-geral > [data-situacao="andamento"] { min-width: 8px; }
.agile-barra:empty { background: var(--trilho); }
.agile-num { font-size: 13px; line-height: 18px; text-align: right; white-space: nowrap; color: var(--color-muted); }
.agile-num b { font-weight: 600; color: var(--color-ink); }
.agile-num small { display: block; font-size: 12px; line-height: 16px; color: var(--fraco); }
.agile-estreito, .agile-celular { display: none; }

.agile-epico-linha { position: relative; display: grid; grid-template-columns: var(--cols); gap: 0 16px; align-items: center; min-height: 64px; padding: 8px 16px 8px 8px; border-bottom: 1px solid var(--linha); cursor: pointer; }
.agile-epico-linha::before { content: ""; position: absolute; left: 0; top: 8px; bottom: 8px; width: 4px; border-radius: 0 3px 3px 0; background: var(--epico); }
.agile-epico-linha:hover { background: var(--realce); }
.agile-epico-nome { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 0 10px; align-items: center; min-width: 0; }
.agile-marca { width: 14px; height: 14px; border-radius: 3px; background: var(--epico); }
.agile-epico-nome b { display: inline-flex; flex-wrap: wrap; align-items: center; justify-self: start; gap: 10px; font-size: 15px; line-height: 20px; font-weight: 600; color: var(--color-ink); }
.agile-pronto { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; line-height: 16px; font-weight: 500; color: var(--ok-t); }
.agile-epico-nome p { grid-column: 2; font-size: 12px; line-height: 16px; color: var(--fraco); }
.agile-chave { font: 500 12px/16px var(--font-geist-mono), ui-monospace, monospace; white-space: nowrap; color: var(--fraco); }
.agile-epico-nome .agile-chave { margin-right: 4px; }
.agile-epico[data-sem] .agile-epico-linha::before { background: none; }
.agile-epico[data-sem] .agile-marca { border: 1.5px dashed var(--fraco); background: none; }
.agile-epico[data-sem] b { font-weight: 500; }
.agile-epico[data-sem] .agile-epico-nome b { color: var(--color-muted); }

.agile-historia { position: relative; display: grid; grid-template-columns: 76px minmax(0, 1fr) auto; gap: 4px 12px; align-items: center; min-height: 44px; padding: 8px 16px 8px 48px; border-bottom: 1px solid var(--linha); background: var(--dentro); }
.agile-historia:hover { background: var(--realce); }
.agile-epico:last-child > :last-child { border-bottom: 0; }
.agile-titulo { text-decoration: none; color: var(--color-ink); }
.agile-titulo::after { content: ""; position: absolute; inset: 0; }
.agile-titulo:focus-visible { outline: 0; }
.agile-historia:has(.agile-titulo:focus-visible) { outline: 2px solid var(--color-strong); outline-offset: -2px; }
.agile-lado { display: grid; grid-template-columns: 128px 40px 20px 44px 72px; gap: 12px; align-items: center; justify-items: start; }
.agile-situacao { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; line-height: 16px; white-space: nowrap; color: var(--tom); }
.agile-pontos { display: inline-flex; align-items: center; justify-content: center; justify-self: end; gap: 4px; min-width: 24px; height: 22px; padding: 0 6px; border-radius: 11px; font-size: 12px; line-height: 16px; font-weight: 600; color: var(--color-ink); }
.agile-pontos[data-origem="estimado"] { border: 1.5px dashed light-dark(#5a6b73, #c9d3d8); }
.agile-pontos[data-origem="medido"] { background: var(--trilho); }
.agile-pontos[data-origem="medido"]::before { content: ""; width: 4px; height: 4px; border-radius: 50%; background: currentColor; }
.agile-bot { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 6px; background: var(--trilho); box-shadow: inset 0 0 0 1px var(--contorno); font-size: 9px; line-height: 1; font-weight: 700; letter-spacing: .02em; color: var(--color-ink); }
.agile-fala { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; font-size: 12px; line-height: 16px; color: var(--fraco); }
.agile-quando { justify-self: end; font-size: 12px; line-height: 16px; white-space: nowrap; color: var(--fraco); }
.agile-lado > [title] { position: relative; z-index: 1; }
.agile-canceladas { padding: 8px 16px 8px 48px; border-bottom: 1px solid var(--linha); font-size: 13px; line-height: 20px; color: var(--fraco); }
.agile .agile-canceladas button { min-height: 28px; font-weight: 600; text-decoration: underline; text-decoration-color: var(--semsin); text-underline-offset: 3px; color: inherit; }
.agile-historia[data-cancelada] .agile-titulo { text-decoration: line-through; text-decoration-color: var(--semsin); color: var(--fraco); }
.agile mark { border-radius: 3px; background: color-mix(in srgb, var(--run-b) 38%, transparent); color: inherit; }
.agile-vazio { padding: 24px; text-align: center; color: var(--fraco); }
.agile .agile-avisos { margin-top: 8px; font-size: 12px; line-height: 16px; color: var(--color-muted); }

@media (max-width: 1200px) {
  .agile { --cols: 24px minmax(0, 1fr) 180px 92px 68px; }
  .agile-datas, .agile-colunas > :last-child { display: none; }
  .agile-estreito { display: inline; }
  .agile .agile-busca input, .agile .agile-todos { height: 44px; }
  .agile .agile-busca button { width: 44px; height: 44px; right: 0; }
  .agile-medida { height: 48px; border-radius: 24px; }
  .agile .agile-medida button { height: 44px; border-radius: 22px; }
  .agile-factory-cab { min-height: 44px; }
  .agile .agile-abre { width: 28px; height: 28px; margin-left: -4px; }
  .agile .agile-abre::before { content: ""; position: absolute; width: 44px; height: 44px; }
  .agile-lado { grid-template-columns: 116px 40px 20px 40px 60px; gap: 8px; }
  .agile .agile-canceladas button { min-height: 44px; }
}
@media (max-width: 700px) {
  .agile { --cols: 28px minmax(0, 1fr); }
  .agile-cab { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
  .agile-busca { grid-column: 1 / -1; order: 3; }
  .agile .agile-busca input { width: 100%; font-size: 16px; }
  .agile-medida { grid-column: 1 / -1; order: 4; }
  .agile .agile-medida button { flex: 1; }
  .agile-resumo { grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 16px; }
  .agile-legenda { gap: 6px 14px; }
  .agile-geral > span { padding: 0 4px; }
  .agile-colunas, .agile-largo, .agile-nhis { display: none; }
  .agile-celular { display: inline; }
  .agile .agile-num { display: none; }
  .agile .agile-num.agile-his { display: block; grid-column: 2; text-align: left; }
  .agile-factory-cab, .agile-epico-linha { gap: 6px 8px; padding: 10px 14px 10px 8px; }
  .agile-epico-linha { gap: 8px; padding: 12px 14px 12px 8px; }
  .agile-factory-nome { display: grid; gap: 0; }
  .agile-barra { grid-column: 2; }
  .agile-historia { grid-template-columns: minmax(0, 1fr); padding: 10px 14px 10px 36px; }
  .agile-historia > .agile-chave { order: -1; }
  .agile-lado { display: flex; flex-wrap: wrap; gap: 6px 10px; }
  .agile-quando { margin-left: auto; }
  .agile-canceladas { padding-left: 36px; }
}
@media (forced-colors: active) {
  .agile-barra > span, .agile-geral > span, .agile-marca { forced-color-adjust: none; }
}
```

## Desenho pronto: `arvore.html` (INTEIRO: estrutura, classes, ícones e nomes inventados)

Os comentários de `arvore.html` são legenda (os ícones `{i:…}` e `{s:…}` são SVG descritos ali). Monte o JSX com as mesmas classes; o texto vem de `t(...)`.

```html
<!-- A estrutura da tela de épicos, com nomes inventados. As classes são as de agile.css; o texto vem de src/i18n/agile.json.
     {i:abre} é <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="…"/></svg>, com:
       abre  M6 3.5 10.5 8 6 12.5      busca M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10ZM10.7 10.7 14 14      limpa M4 4l8 8M12 4l-8 8      fala (14 × 14) M2.5 3.5h11v7.5H7.4L4.6 13.4V11H2.5Z
     {s:…} é o sinal da situação, <svg viewBox="0 0 14 14" aria-hidden="true">, 14 px na história e 12 no resumo e em "pronto". O anel é <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" stroke-width="1.5"/>:
       planejada  o anel com stroke-dasharray="2.3 1.824"
       andamento  o anel e <circle cx="7" cy="7" r="2.6" fill="currentColor"/>
       esperando  o anel e <path d="M7 1.75a5.25 5.25 0 0 1 0 10.5Z" fill="currentColor"/>
       concluida  <circle cx="7" cy="7" r="6" fill="currentColor"/> e <path d="M4.3 7.2 6.2 9.1 9.7 5.2" fill="none" stroke="var(--color-subtle)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
       erro       o mesmo círculo cheio, com d="M5 5l4 4M9 5l-4 4"
       cancelada  o anel e <path d="M3.5 10.5 10.5 3.5" stroke="currentColor" stroke-width="1.5"/> -->
<div class="agile">
  <div class="agile-cab">
    <h1>Agile</h1>
    <span class="agile-busca">{i:busca}<input type="search" aria-label="Buscar épico ou história" placeholder="Buscar épico ou história" autocomplete="off" spellcheck="false"><!-- só com texto: <button type="button" aria-label="Limpar a busca">{i:limpa}</button> --></span>
    <div class="agile-medida" role="group" aria-label="O que as barras medem"><button type="button" aria-pressed="true">Quantidade</button><button type="button" aria-pressed="false">Pontos</button></div>
    <button type="button" class="agile-todos">Fechar todos</button>
  </div>

  <section class="agile-resumo" aria-label="Andamento geral">
    <div><div class="agile-porcento">60%</div><div class="agile-conta">6 de 10 histórias prontas</div></div>
    <div>
      <div class="agile-geral" role="img" aria-label="6 concluídas, 1 em andamento, 3 planejadas">
        <span data-situacao="concluida" style="flex:6 1 0" title="6 concluídas · 60%">6</span><span data-situacao="andamento" style="flex:1 1 0" title="1 em andamento · 10%">1</span><span data-situacao="planejada" style="flex:3 1 0" title="3 planejadas · 30%">3</span>
      </div>
      <ul class="agile-legenda"><li data-situacao="concluida">{s:concluida}Concluída<b>6</b></li><li data-situacao="andamento">{s:andamento}Em andamento<b>1</b></li><li data-situacao="planejada">{s:planejada}Planejada<b>3</b></li><li>2 canceladas, não contam</li></ul>
    </div>
  </section>

  <div class="agile-arvore">
    <div class="agile-colunas" aria-hidden="true"><span></span><span>Factory, épico e história</span><span>Andamento</span><span>Pontos</span><span>Histórias</span><span>Datas de 2026</span></div>

    <section class="agile-factory" data-aberta>
      <div class="agile-factory-cab">
        <button type="button" class="agile-abre" aria-expanded="true" aria-label="Factory Padaria: 2 épicos">{i:abre}</button>
        <span class="agile-factory-nome"><b>Factory Padaria</b><span>2 épicos<span class="agile-nhis"> · 10 histórias</span><span class="agile-estreito"> · 12/12 → hoje</span></span></span>
        <span class="agile-barra" role="img" aria-label="6 concluídas, 1 em andamento, 3 planejadas" title="6 histórias · concluída&#10;1 história · em andamento&#10;3 histórias · planejada"><span data-situacao="concluida" style="flex-grow:6"></span><span data-situacao="andamento" style="flex-grow:1"></span><span data-situacao="planejada" style="flex-grow:3"></span></span>
        <span class="agile-num"><b>21</b> de 34<small>1 sem pontos</small></span>
        <span class="agile-num agile-his"><span class="agile-largo"><b>6</b> de 10</span><span class="agile-celular"><b>6</b> de 10 histórias</span></span>
        <span class="agile-num agile-datas">12/12 → hoje</span>
      </div>

      <div class="agile-epico" data-cor-epico="terracota">
        <div class="agile-epico-linha">
          <button type="button" class="agile-abre" aria-expanded="true" aria-label="Pão quente na hora certa: 4 histórias">{i:abre}</button>
          <div class="agile-epico-nome"><span class="agile-marca" aria-hidden="true"></span><b>Pão quente na hora certa<!-- todas prontas: <span class="agile-pronto">{s:concluida}pronto</span> --></b>
            <p><span class="agile-chave">EP-1</span><span class="agile-estreito">12/12 → hoje · </span> O forno avisa quando a fornada sai.</p></div>
          <!-- a barra e os três números, iguais aos da factory -->
        </div>
        <div class="agile-historia">
          <span class="agile-chave">PAD-12</span><a class="agile-titulo" href="/tarefas/12">Avisar quando a fornada sair</a>
          <span class="agile-lado">
            <span class="agile-situacao" data-situacao="andamento">{s:andamento}Em andamento</span>
            <span class="agile-pontos" data-origem="estimado" title="5 pontos, estimado&#10;uma tela com regra">5<span class="sr-only"> pontos, estimado</span></span><!-- sem pontos: <span class="agile-pontos">–</span> -->
            <span class="agile-bot" title="Mestre Padeiro" aria-hidden="true">MP</span>
            <span class="agile-fala" title="4 comentários">{i:fala}4<span class="sr-only"> comentários</span></span>
            <span class="agile-quando" title="Último movimento em 24/12 02:02">há 38 min</span>
          </span>
        </div>
        <div class="agile-canceladas"><button type="button" aria-expanded="false">2 canceladas</button> · não contam</div>
        <!-- abertas: as mesmas linhas de história, com data-cancelada -->
      </div>

      <div class="agile-epico" data-sem>
        <div class="agile-epico-linha">
          <button type="button" class="agile-abre" aria-expanded="false" aria-label="Ainda sem épico: 1 história">{i:abre}</button>
          <div class="agile-epico-nome"><span class="agile-marca" aria-hidden="true"></span><b>Ainda sem épico</b><p>Entram num épico quando a spec delas disser qual é.</p></div>
        </div>
      </div>
    </section>
  </div>
  <!-- registro ausente ou com linha estragada: <ul class="agile-avisos"><li>…</li></ul>. Busca sem resultado: <div class="agile-vazio">…</div> no lugar das factories -->
</div>
```

## Funções da amostra que a tela porta (só lógica; nunca `dados.js`)

A amostra roda em JavaScript puro com `A` como global; porte para TypeScript em `Agile.tsx`, com os mesmos nomes. `tarefas`, `doEpico` e `periodo` lêem o formato B: `historias` filtrada pela factory e pelo épico, e `periodo` na forma do anexo C6. Trechos exatos da amostra (`nucleo.js` e `visoes.js`):

```js
// nucleo.js: normalizar, achar e marcar
const semAcento = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const acha = (t, q) => !q || semAcento(`${t.k} ${t.t}`).includes(q);
const realca = (txt, q) => { const b = semAcento(txt); if (b.length !== txt.length) return txt; const i = b.indexOf(q); return i < 0 ? txt : [txt.slice(0, i), h('mark', null, txt.slice(i, i + q.length)), txt.slice(i + q.length)]; };
// nucleo.js: contas (situação e período)
const conta = (ts) => { const r = { n: 0, pt: 0, q: { p: 0, a: 0, w: 0, e: 0, c: 0 }, pts: { p: 0, a: 0, w: 0, e: 0, c: 0 }, x: 0, v: 0, sp: 0 }; for (const t of ts) { if (t.s === 'x') { r.x++; continue; } const k = t.s === 'v' ? 'w' : t.s; if (t.s === 'v') r.v++; r.n++; r.pt += t.p || 0; if (!t.p) r.sp++; r.q[k]++; r.pts[k] += t.p || 0; } return r; };
const periodo = (ts) => { const v = ts.filter((t) => t.s !== 'x'), ini = v.map((t) => t.i || t.f).filter(Boolean); if (!ini.length) return null; return [Math.min(...ini), v.every((t) => t.s === 'c') ? Math.max(...v.map((t) => t.f)) : null]; };
// visoes.js: resumo do alto
const resumo = (ts, modo) => {
  const r = conta(ts), pt = modo === 'pt', v = pt ? r.pts : r.q, tot = pt ? r.pt : r.n, ks = ['c', 'a', 'w', 'e', 'p'].filter((k) => v[k]);
  return h('section', { class: 'cartao resumo', 'aria-label': 'Andamento geral' }, h('div', null, h('div', { class: 'grande' }, `${pct(v.c, tot)}%`), h('div', { class: 'sob' }, pt ? `${num(v.c)} de ${pl(tot, 'ponto pronto', 'pontos prontos')}` : `${num(v.c)} de ${pl(tot, 'história pronta', 'histórias prontas')}`)),
    h('div', null, h('div', { class: 'alta', role: 'img', 'aria-label': ks.map((k) => `${num(v[k])} ${EST[k][2]}`).join(', ') }, ks.map((k) => h('span', { class: k, style: { ...corE(k), flex: `${v[k]} 1 0` }, 'data-dica': `${num(v[k])} ${EST[k][2]} · ${pct(v[k], tot)}%` }, v[k] / tot > 0.09 && num(v[k])))),
      h('ul', { class: 'legenda' }, ks.map((k) => h('li', null, sinal(k, 12), EST[k][0], h('b', null, num(v[k])))), r.v > 0 && h('li', null, `${pl(r.v, 'espera', 'esperam')} você`), r.x > 0 && h('li', { class: 'muted' }, `${pl(r.x, 'cancelada, não conta', 'canceladas, não contam')}`))));
};
// visoes.js: datas (ano só quando não é o de agora)
const ANO = new Date(AGORA).getFullYear(), comAno = (t) => (new Date(t).getFullYear() === ANO ? dia(t) : `${dia(t)}/${new Date(t).getFullYear()}`);
const datas = (p) => { if (!p) return 'não começou'; const a = comAno(p[0]), b = p[1] ? comAno(p[1]) : 'hoje'; return a === b ? a : `${a} → ${b}`; };
// visoes.js: ordem da história (C7) e das factories/épicos
const ORD = { a: 0, v: 1, w: 2, e: 3, p: 4, c: 5, x: 6 }, porEstado = (a, b) => ORD[a.s] - ORD[b.s] || (b.f || b.u) - (a.f || a.u);
// visoes.js (dentro de telaEpicos): épicos com trabalho andando primeiro, e a busca
const peso = (ts) => { const r = conta(ts); return r.q.a ? 0 : r.q.w ? 1 : r.q.c < r.n ? 2 : 3; };
//   eps.sort((a, b) => !!a.e.sem - !!b.e.sem || peso(a.ts) - peso(b.ts))
```

Notas de porte, que a amostra não mostra:
- `conta` e `periodo` contam só as histórias que contam (fora as canceladas: `coluna === null`). `esperaVoce` entra na barra de "esperando" e é contado à parte, em "N esperam você".
- O `pct` e o `num` são os de `src/components/format.ts`; `ha`/"há 38 min" é o `haQuanto` de `src/lib/factories.ts`. Nada de `toFixed` ou `toLocaleString` na tela.
- Na busca, `acha` vale para a chave e o título da história e a chave e o nome do épico; o épico que casa mostra todas as suas histórias (que contam).
- A regra de "Sem factory" em `ORD` (factory sem história não aparece; épico só com canceladas aparece com "–") é o anexo C8.

## Armadilhas

1. A barra do topo não é presa: o cabeçalho da factory gruda em `top: 0`, sem a barra. A amostra antiga contava 88 px; o desenho atual não.
2. `overflow: clip` no cartão faz o cabeçalho grudar sem criar rolagem; com `hidden` ele para de grudar. Não troque.
3. O CSS da amostra é o da referência; não reescreva as cores nem a grade. O desenho de referência é o aprovado (F1).
4. A troca de Pontos e a busca são só de tela: nada vai ao servidor. O "Ao vivo" atualiza a resposta a cada 30 s (`useLiveCalmo(30_000)`) e a tela troca os números no lugar, com `key` pela chave; não guarde a resposta antiga dentro do estado de aberto (A-11).
5. A aba do navegador tem o nome "Agile · Agent Observatory" (`Titulo.tsx`).
6. A cor é token, nunca `#hex` em `.ts`/`.tsx` (visual-geral V5). As cores de épico ficam no CSS, por `data-cor-epico`.
7. `src` sem `dangerouslySetInnerHTML`, `innerHTML` ou shell (static.spec.ts).
8. Os 7 testes antigos que contam abas recebem "Agile" depois de "Factories" (ver Testes antigos abaixo). Não mude o número de abas com `aria-current`, `.mais` ou os pontos.
9. Mudou altura ou CSS global? Rode `grep -l innerHeight tests/e2e/*` e confira os testes que medem a barra.
10. O teste da aba recém-aberta depende de `timezoneId` `America/Sao_Paulo` e do relógio fixo (`page.clock.setFixedTime`) em `2026-12-24T12:00:00-03:00`. Sem isso, "há 38 min" não bate.

## Testes

Arquivo novo: `tests/e2e/agile-epicos.spec.ts`, com a cena `tests/e2e/agile-epicos-cena.ts` (resposta inventada, formato B, sete linhas de factory: seis declaradas e "Sem factory"; quinze histórias que contam, duas canceladas; contas nos comentários). Usa `page.route(/\/api\/agile(\?.*)?$/)`, `expect.configure({ timeout: 15_000 })`, o `start()` de `tests/e2e/app.ts` (a resposta do servidor não é usada, só a inventada), e o `AxeBuilder` de `@axe-core/playwright` para o contraste.

| Teste | Prova | Behavior |
|---|---|---|
| AG-1 | sete abas, Agile em terceiro, 27 larguras sem rolar para o lado, alvos e espaçamento até 720 px | B-1 |
| AG-1b | nos três idiomas, a barra com Agile cabe em 360 e em 1272; o link leva a `/agile` | B-1, B-16 |
| AG-2 | 1272 × 649, sete `section.agile-factory` fechadas, altura da página = 649 nos seis casos (idioma e tema) | B-2 |
| AG-3 | com tudo aberto, sem `overflow` com rolagem dentro da árvore; cabeçalho da Padaria com `top` 0 ao rolar 300; "Fechar todos" devolve 649 | B-3 |
| AG-4 | 15 chaves únicas; "20%" e "3 de 15 histórias prontas"; "27%" e "16 de 59 pontos prontos" em Pontos; cada factory (1 de 6, 1 de 2 ...; 3 de 19 ...; "–"); datas "18/12 → hoje", "15/12 → hoje", "não começou"; barra da Padaria com 5 pedaços; EP-1 "1 de 3" e "3 de 13"; ordem das factories e dos épicos | B-4, B-5, B-6, B-13 |
| AG-5 | seis situações com a palavra do quadro; PAD-12 com bot MP, 4 comentários, "há 38 min", link para `/tarefas/12` | B-7, B-8 |
| AG-6 | duas factories e um épico abertos, Pontos; ir a uma história e voltar; recarregar; outra janela; `?factory=padaria` mostra só ela, aberta | B-9, B-14 |
| AG-7 | "Ainda sem épico" da Padaria com PAD-17; "2 canceladas" fechadas; aviso de linha estragada ("2 linhas…") com o resto; sem registro, sete grupos "Ainda sem épico" e o aviso | B-10, B-17 |
| AG-8 | PAD-13 "3" medido; PAD-12 "8" "medido até agora"; HOR-22 "8" estimado (tracejado); OFI-32 "–" e "1 sem pontos" na factory e no épico | B-11 |
| AG-9 | busca "cartao" acha "Conferir o cartão da caixa" (com `mark`); "pad-12" acha pela chave; "ep-1" mostra só o EP-1 com as suas histórias; "zzzz" diz o que procurou; Esc limpa e fecha o que a busca abriu | B-12 |
| AG-10 | a resposta muda na segunda vez (PAD-14 vira "Em andamento"); a linha muda em até 60 s; abertos continuam; a rolagem fica em 300 | B-15 |
| AG-11 | setas (cima, baixo, direita, esquerda, e a volta da história ao épico); 390 sem rolar para o lado; alvos de 44 px; axe `color-contrast` sem violação | B-16 |
| AG-12 | em inglês e espanhol: busca, "Expand all"/"Abrir todo", "No epic yet"/"Aún sin épica" nos dois grupos da cena normal; nomes de épico como foram escritos | B-16 |
| AG-15 | só com `AGILE_REAL=1`: `/api/agile` do servidor de verdade tem as quatro chaves e a tela mostra uma factory por item | B-18 (prova final) |

Os números de AG-4 são os da cena e cada um tem a conta no comentário da cena: 15 contam (Padaria 6, Correio 2, Horta 2, Oficina 2, Ateliê 1, Biblioteca 1, Sem factory 1); 3 prontas (PAD-13, HOR-21, COR-51); 59 pontos, 16 prontos; 3 sem pontos.

## Testes antigos que contam abas (ajuste desta folha, já feito no worktree)

A lista de abas ganhou "Agile" depois de "Factories" nestes arquivos (lista de nomes e nomes de abas, não contagem de números): `tests/e2e/casca.spec.ts` (ABAS e a lista de nomes), `desempenho-tela.spec.ts` (DT-1), `factories.spec.ts` (FT-1), `idioma-seletor.spec.ts` (pt, es, en), `lista-de-tarefas.spec.ts` (LT-1), `menu-390.spec.ts` (ABAS e MN-1), `menu-da-barra.spec.ts` (ABAS, A-1 dizendo "sete abas"), `pagina-inicial.spec.ts` (PI-1), `traces-tabela.spec.ts` (TT-1), `caminho-no-topo.spec.ts` (CM-2, CM-3, CM-7), `visual-geral.spec.ts` (V3 e a lista de nomes do V6).

O eval roda estes testes com `-g`, nos casos acima. Os demais testes destes arquivos não mudam.

## Armadilhas da spec para esta folha

- Os números dos testes de factory da aba Factories e do Desempenho não mudam: sem registro inventado, a regra velha vale (I3). Esta folha só lê a resposta inventada.
- `factoryDaTarefa` e a parte 1 não são desta folha. Se a tela precisar de algo que a resposta não traz, pare e diga o que falta, em vez de calcular a factory aqui.
- Se a `[243]` (faixa da factory) já estiver no ar quando isto entrar, a página entra nela como a de Tarefas (D). Hoje não está: a conta de A-2 vale sem a faixa.

## Context

- Amostra aprovada (F1): `~/.local/state/obs-agile/p2/amostra/` (só como referência de lógica e de medida; nunca `dados.js`).
- Desenho: `~/.local/state/obs-agile/p2/referencia/agile.css` e `arvore.html` (colados acima, inteiros).
- Fotos do esperado (não vão ao repositório: nomes e dados têm de ser inventados): `~/.local/state/obs-agile/p2/fotos-ensaio/`.
- Spec: `~/.local/share/agent-observatory-specs/SPEC_F72_EPICOS_E_HISTORIAS.md`.

## Sem prova

- A-12 (desempenho: mediana de cinco pedidos abaixo de 100 ms, e 10% nas outras telas): medido na prévia, na mesma máquina, não aqui.
- R-21 (abrir com os números prontos): da parte 1.
- Leitor de tela (A-8 e B-11 dizem "medido" ou "estimado"): o teste confere o texto oculto, não a leitura por voz.
- Textos em espanhol e inglês sem revisão humana (F2): os testes conferem a presença, não a qualidade.
- Dados reais: não há nem na cena nem nas fotos.

## Goal

Quem abre a aba Agile vê, em uma tela, quanto cada factory entregou e o que falta; abre a factory e acha os épicos; abre o épico e acha as histórias, cada uma com situação, pontos, bot, comentários e tempo, e a página não rola ao abrir.

## Success Criteria

```bash
# eval_1: tipos, textos nos três idiomas e a estática (sem tela; até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/e2e/agile-epicos.spec.ts || return 1
  test -f tests/fixtures/idioma/agile-epicos.arquivos || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 110 nice -n 10 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: as telas da aba Agile e os casos antigos que contam abas (o arquivo novo é exigido sozinho)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/e2e/agile-epicos.spec.ts || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-epicos.spec.ts --workers=3 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/casca.spec.ts tests/e2e/menu-390.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/menu-da-barra.spec.ts tests/e2e/idioma-seletor.spec.ts tests/e2e/desempenho-tela.spec.ts tests/e2e/factories.spec.ts tests/e2e/lista-de-tarefas.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/caminho-no-topo.spec.ts -g "C1 e C9|C2:|C3:|C4:|C7:|MN-|V3:|A-1:|IS-|DT-1|FT-1|LT-1|PI-1|TT-1|CM-2|CM-3|CM-7" --workers=3 2>&1 | tail -40 || return 1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, textos nos três idiomas e a estática (sem tela)"
    runnable: bash
    check_type: deterministic
    verifies: [B-16, B-17]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "as telas da aba Agile (barra, 1272 x 649, árvore, somas, histórico, busca, ao vivo, teclado e 390) e os casos antigos que contam abas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15, B-16, B-17, B-18]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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

## Mensagens esperadas na base (medidas em 24/12, painel-v1)

- eval_1: `npm run typecheck` passa na base. `tests/unit/idioma.spec.ts` ID-4 cai com `ENOENT ... src/app/agile/page.tsx`; `idioma-principal` e `static` passam.
- eval_2, `tests/e2e/agile-epicos.spec.ts` na base (sem a tela): 13 falham e 1 pula (AG-15, sem `AGILE_REAL=1`). A página `/agile` não existe. Os casos antigos de abas também caem, porque a barra da base tem seis abas.

## CSS da barra (onde mora)

A barra é de todas as páginas, então o CSS dela NÃO pode ficar em `agile.css` (só carrega em /agile). Ponha em `src/app/globals.css`, logo DEPOIS do bloco `@media (max-width: 720px)` da barra que já existe lá (a ordem decide: antes dele, o `gap: 0` vence), exatamente isto:

```css
@media (max-width: 720px) {
  header.top nav { grid-template-columns: repeat(4, auto); justify-content: space-between; column-gap: 4px }
  header.top nav a, header.top nav .mais { min-width: 44px }
  header.top nav .mais { padding: 0 4px }
  header.top nav .mais.agora { grid-column: auto; gap: 6px; padding: 0 4px }
}
@media (max-width: 413px) { header.top nav:has(.aba-n) a, header.top nav:has(.aba-n) .mais.agora { font-size: 12px } }
@media (max-width: 389px) { header.top nav:has(.aba-n) .mais.agora .nome-de-dentro { display: none } }
@media (max-width: 374px) { header.top nav:has(.aba-n) a { padding: 0 } }
@media (min-width: 721px) and (max-width: 760px) {
  header.top nav { gap: 0 }
  header.top nav a { padding: 0 4px }
  header.top nav .mais.agora { gap: 6px; padding: 0 6px }
}
@media (min-width: 1100px) and (max-width: 1139px) {
  header.top { flex-wrap: wrap; height: auto; row-gap: 0; overflow-x: visible }
  header.top .marca { height: 47px }
  header.top nav { order: 3; flex: 1 0 100% }
}
/* com sete abas o botão de três pontos (span 2 da 268) cairia numa linha própria */
@media (max-width: 720px) { header.top button.mais { grid-column: auto } }
/* A-1: 4 px também entre as linhas da grade da barra */
@media (max-width: 720px) { header.top nav[aria-label] { row-gap: 4px } }
```

Com isso a barra mede 146 px a 390 (54 de cabeçalho + 44 + 4 + 44); os testes C4 e IS-5 já esperam 146. No teclado: depois de ArrowRight no épico, ArrowDown leva o foco ao link da primeira história dele (AG-11).

## Bordas

- entrada: `aberto=EP-9999,caixa-forte&medida=xyz&q=%20` abre só a factory que existe, em Quantidade, sem busca; nome de épico com `<b>` aparece como texto (tests/e2e/agile-epicos.spec.ts, AG-6 e AG-9).
- legado: tarefa de antes do registro e sem épico continua na factory que a resposta diz; `/tarefas/<n>` não muda (tests/e2e/agile-epicos.spec.ts, AG-6 e AG-7).
- colisao: a resposta chega com a última linha pela metade (a parte 1 espera a próxima leitura); a tela só recebe respostas inteiras, e duas leituras juntas não duplicam história (tests/e2e/agile-epicos.spec.ts, AG-10: a resposta nova troca os números, sem duplicar a linha).
- tempo: tarefa que muda de épico troca de lugar na próxima resposta, sem recarregar; virada de ano: data de outro ano leva o ano na conta de datas (tests/e2e/agile-epicos.spec.ts, AG-10; a virada de ano é de `datas` e fica sem teste automático nesta folha, por dúvida de cena: ver as dúvidas).
- falha: registro ausente ou com linha estragada: a aba avisa e mostra o resto (tests/e2e/agile-epicos.spec.ts, AG-7; eval_2)
- real: n/a — a prova com dado real é o confere-272.py e as fotos na prévia, depois do merge

## Papéis
- supervisor: Júlia | agentspec:architect:genai-architect
- worker: Lia | especialista-jira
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
