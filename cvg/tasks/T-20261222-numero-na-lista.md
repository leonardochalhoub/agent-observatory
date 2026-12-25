---
id: T-20261222-numero-na-lista
title: "Tarefas filtra pela factory da faixa na hora, com o número em cada linha"
titulo: "Número na lista de factories"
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
  - src/components/Caminho.tsx
  - src/components/FactoryNoTopo.tsx
  - src/components/factory-no-topo.css
  - src/components/caminho.css
  - src/components/Tarefas.tsx
  - src/components/CabecaDaLista.tsx
  - src/app/factories/page.tsx
  - src/i18n/listas.json
  - src/i18n/casca.json
  - tests/e2e/listas-no-recorte.spec.ts
  - tests/e2e/caminho-no-topo.spec.ts
  - tests/e2e/tarefa-pagina.spec.ts
  - tests/e2e/cabecalho-compacto.spec.ts
  - tests/e2e/aprendeu-tela.spec.ts
creates_paths:
  - tests/e2e/numero-na-lista.spec.ts
  - tests/unit/numero-na-lista.spec.ts
source_note: "F18a numero-na-lista"
created: 2026-12-24T20:23:55Z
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
accepted_at: 2026-12-24T21:04:16Z
evidence_refs: []

tests:
  paths:
    - tests/unit/numero-na-lista.spec.ts
    - tests/e2e/numero-na-lista.spec.ts
    - tests/e2e/listas-no-recorte.spec.ts
    - tests/e2e/caminho-no-topo.spec.ts
    - tests/e2e/tarefa-pagina.spec.ts
    - tests/e2e/cabecalho-compacto.spec.ts
    - tests/e2e/aprendeu-tela.spec.ts
signed_off: true
signed_off_by: supervisor:Lídia
signed_off_at: 2026-12-24T20:34:53Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c31990a376a69e96d7ef49f703150cb4249c03478b9ffaf809aa7195740d250d
accepted_tier: 1
accepted_attempt_id: bfc629d3-b29f-465b-bf1a-ea11cae2437b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c31990a376a69e96d7ef49f703150cb4249c03478b9ffaf809aa7195740d250d
acceptance_record_digest: sha256:1737f0b21e0ea8ff896978bc32f35dbe4a42da951046e0df5fd607ee1da322d6
---
Papel: worker Guto | especialista-telas.

# Tarefas filtra pela factory da faixa na hora, com o número em cada linha

> **Why:** o dono quer escolher a factory uma vez, no alto, e ver a aba Tarefas mudar na hora, com o número de cada factory na própria lista. Na tela pequena, a faixa diz o nome da aba e o caminho não repete a factory.

## Pedido do dono

Trechos literais (23/12/2026, chat do Professor, com fotos):

- P1, 15:54: "se eu clicar em tarefas simplesmente, o filtro não existe. Em todas as visões eu quero poder filtrar pela factory como padrão esse botão [...] deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"

Correções do coordenador (24/12), no mesmo escopo:

- C1: "Lista em que o único passo é a factory da pílula (inclusive Sem factory): `Caminho` não desenha nada"
- C2: "Lista com tarefa/execução no endereço e páginas de dentro: caminho como hoje no computador"
- C3: "Até 600 px sai o passo de cima"
- C4: "Nas listas até 600 px o nome da aba continua à vista na linha do Ao vivo"
- C5: "A 1272 em /tarefas?factory=<id>: o nome da factory aparece uma vez na faixa"
- C7: "o link do passo de cima a 390/360 passa a ser o botão Voltar da faixa, que leva a /?run=2"
- C8: critério dos testes de altura: distância entre dois elementos, nunca altura absoluta na página
- C6: "Teste (vermelho hoje): a 390 e 360, pt/es/en, factory de nome mais comprido escolhida"

Decisões que valem aqui (SPEC_F70): D1 (o título mora na faixa), D2 (um número por linha, o da aba aberta), D3 (a escolha fica no endereço), D5 (Tarefas recebe tudo, então a troca acontece no navegador).

## Goal

Com a factory escolhida na faixa, a aba Tarefas mostra só ela, na hora, sem esperar o servidor e sem pedido novo. Cada linha da lista diz quantas tarefas tem, com o mesmo número que a aba mostra depois da escolha. "Como trabalhamos" não tem setinha. Factory com uma escolhida abre a página dela. No celular (até 600 px) o caminho não repete a factory: o nome da aba fica à vista na lista, e a faixa mostra o nome inteiro em até duas linhas.

## Estado do código (base `origin/painel-v1`, `3f6c4105`)

Já existe no base; não crie de novo:

- `src/components/FactoryNoTopo.tsx` (a faixa): exporta `useFactory()`, `comFactory(href, id)`, `enderecoDaFactory(search, id)`, `ordemDaLista(ids)`. Cada linha é `li[role=option][data-id]` com `.faixa-opcao` (só o nome hoje). A faixa só aparece com `titulo` entregue pela página (`h1.faixa-titulo`). `leitura = secao === "ingestao"` decide a faixa sem setinha.
- `src/components/Caminho.tsx`: `CaminhoProvider` com `alvo`, `lista`, `caminho`, `titulo`/`mostraTitulo`, `span`/`mostraSpan`. Não tem números. `PassoDeCima` desenha o passo de cima do celular; `useAcima()` é o endereço do passo de cima (o ‹ do celular, que fica).
- `src/components/caminho.css`: a faixa do caminho; `.caminho-celular` aparece até 600 px.
- `src/components/factory-no-topo.css`: `.faixa-nome` (28 px de altura no computador; até 600 px, mínimo de 44 px e duas linhas).
- `src/components/Tarefas.tsx`: pede `/api/tarefas?factory=…` ao servidor (`alvo?.startsWith("factory=")`), tem `<RecorteDaLista />` na barra de filtros, `<CabecaDaLista titulo="Tarefas" …/>`, e o contador `"{n} tarefa(s) desta factory"`.
- `src/components/CabecaDaLista.tsx`: `titulo: Chave` obrigatório; põe o `h1` e o `AoVivo`.
- `src/app/factories/page.tsx`: página servidor que só renderiza `<ListaDeFactories />`.
- `/api/tarefas` devolve cada linha com `factory`: id da factory, ou `sem-factory`. Não é nome.

## Behavior

- **B-1** (Tarefas, R-9, R-15, D5): GIVEN a aba Tarefas sem factory WHEN a pessoa escolhe uma factory na faixa THEN a lista mostra só as dela na hora, mesmo com `/api/caminho` sem resposta; NÃO há pedido novo a `/api/tarefas`; o filtro é feito no navegador sobre a resposta que a página já tem; o pedido nunca leva `factory=` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] → NL-1
- **B-2** (Tarefas, R-7, B, D2): GIVEN a lista da faixa aberta WHEN ela abre THEN cada linha diz o número dela em "{n} tarefas" (ou "1 tarefa"); "Todas as factories" é o total; "Sem factory" conta as de `factory === "sem-factory"`; a soma das factories mais "Sem factory" é igual a "Todas as factories"; depois de escolher, o contador da aba é o número daquela linha [pedido: "deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"] → NL-2
- **B-3** (Tarefas, D2): GIVEN estado escolhido na aba WHEN a lista da faixa abre THEN cada número conta só as tarefas que passam nesse filtro e na factory; a soma fecha [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] → NL-3
- **B-4** (Tarefas, R-14, E): GIVEN factory sem nenhuma tarefa WHEN a pessoa a escolhe THEN a lista diz "A factory «{nome}» ainda não tem tarefas." (nome sem o prefixo "Factory "), e oferece "Todas as factories" (volta a `/tarefas` sem `factory=`, mantendo o período); GIVEN a mesma factory vazia com um filtro ligado THEN vale "Nenhuma tarefa neste filtro", com "Limpar filtros" [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] → NL-4
- **B-5** (Tarefas, D): GIVEN factory escolhida e mais de dez tarefas dela WHEN a lista é montada THEN os botões "mais N" são os da factory ("Tudo (12)" para 12); trocar de factory volta a lista para dez à vista [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] → NL-5
- **B-6** (Tarefas, R-3, D1): GIVEN a aba Tarefas WHEN a página abre THEN o título "Tarefas" vem pelo `mostraTitulo` de `useCaminho()` e aparece na faixa, como `h1.faixa-titulo`; a página tem um `h1` só; `CabecaDaLista` não põe o próprio `h1` [pedido: "se eu clicar em tarefas simplesmente, o filtro não existe"] → NL-6
- **B-7** (Tarefas, R-17): GIVEN a aba Tarefas WHEN a pessoa abre o filtro de estado THEN a opção que diz espera é "Esperando", e "Aguardando" não aparece em Tarefas nem nas tabelas [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] → NL-6, NU-2
- **B-8** (Como trabalhamos, R-5): GIVEN `/agile?visao=como`, com ou sem `factory=` WHEN a faixa aparece THEN não há setinha (`faixa-seta` ausente); o nome é "Todas as factories" e, ao lado, "As provas valem para todas as factories."; `factory=` continua no endereço [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] → NL-7
- **B-9** (Factories): GIVEN uma factory escolhida WHEN a pessoa clica na aba Factories THEN o endereço é `/factories/<id>`; GIVEN `/factories?factory=<id>` THEN a página redireciona para `/factories/<id>` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] → NL-8, NU-3
- **B-10** (entrada, legado, colisão, falha; G): GIVEN `?factory=` com 64 letras THEN tudo; GIVEN `?factory=` de id que não existe THEN a frase com o id e "Todas as factories"; GIVEN `/tarefas?factory=padaria` THEN a lista abre filtrada e nenhum pedido sai com `factory=`; GIVEN três trocas em sequência THEN a tela mostra a última e nenhuma troca pede `/api/tarefas`; GIVEN `/api/faixa` com erro THEN a lista abre, troca e mostra os números, e nenhuma linha tem `data-viva` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] → NL-9
- **B-11** (Caminho, C1, C5): GIVEN uma lista em que o único passo é a factory da pílula, inclusive "Sem factory", WHEN a página abre THEN `Caminho` não desenha nada (sem `nav` "Caminho"); o nome da factory aparece uma vez na faixa, a 1272 px; o ‹ do celular continua levando à factory (`useAcima()` não muda) [pedido: "Lista em que o único passo é a factory da pílula (inclusive Sem factory): `Caminho` não desenha nada"] → NL-10
- **B-12** (Caminho, C2): GIVEN uma lista com tarefa ou execução no endereço, e as páginas de dentro WHEN a página abre THEN o caminho aparece como hoje no computador, com os passos e o nome da aba [pedido: "Lista com tarefa/execução no endereço e páginas de dentro: caminho como hoje no computador"] → NL-11
- **B-13** (Caminho, C3): GIVEN a janela até 600 px WHEN a página tem caminho THEN sai o passo de cima (`PassoDeCima` não é desenhado); do caminho sobra o botão "Caminho"; em `.caminho` vale `flex: none; max-width: none` [pedido: "Até 600 px sai o passo de cima"] → NL-14, CM-5 de caminho-no-topo
- **B-14** (Faixa, C6): GIVEN a janela a 390 ou 360, o idioma em português, espanhol ou inglês, e uma factory de nome comprido escolhida WHEN a página abre em `/tarefas` ou numa página de tarefa THEN `.faixa-nome span` não estoura e tem no máximo 36 px de altura [pedido: "Teste (vermelho hoje): a 390 e 360, pt/es/en, factory de nome mais comprido escolhida"] → NL-12
- **B-15** (Lista, C4): GIVEN a lista de Tarefas até 600 px WHEN a página abre THEN o nome da aba aparece na linha do "Ao vivo", à esquerda, em 20 px e 28 px de linha, com `aria-hidden="true"` (`.cab-lista-nome`); é só visual, o título de leitura é o da faixa [pedido: "Nas listas até 600 px o nome da aba continua à vista na linha do Ao vivo"] → NL-13
- **B-16** (Caminho, C3): GIVEN a janela a 390 ou 360 numa tarefa com passos WHEN a pessoa toca no Voltar da faixa THEN a página vai ao passo de cima, a execução (`/?run=2`) [pedido: "o link do passo de cima a 390/360 passa a ser o botão Voltar da faixa, que leva a /?run=2"] → NL-14, CM-5
- **B-17** (testes de altura, critério da folha): GIVEN um teste de tela que mede altura WHEN ele confere o topo de um bloco THEN a conta é a distância entre dois elementos (ou a partir da base da faixa), nunca a altura absoluta da página; em `tests/e2e/tarefa-pagina.spec.ts` (TP-1 e TP-2) o limite é 190 px com o título de uma linha, mais 28 px por linha a mais (a altura do h1 / 28); em `tests/e2e/aprendeu-tela.spec.ts` (AT-7a e AT-7c) o y do cabeçalho e do ciclo é medido a partir da base da faixa; AT-7d fica fora do eval_2 (falha por contagem de lições, não por altura) [pedido: "distância entre dois elementos, nunca altura absoluta na página"] → TP-1, TP-2, AT-7a, AT-7c

## Bordas

- entrada: `?factory=` com 64 letras mostra tudo (NL-9, eval_2)
- entrada: `?factory=` de id que não existe mostra a frase com o id e "Todas as factories" (NL-9, eval_2)
- legado: `/tarefas?factory=padaria` abre filtrada, e nenhum pedido sai com `factory=` (NL-9 e LR-1 de `listas-no-recorte.spec.ts`, eval_2)
- colisao: três trocas seguidas mostram só a última, sem pedido novo (NL-9, eval_2)
- tempo: n/a. A tarefa que muda de factory no servidor chega pelo pedido seguinte de `/api/tarefas`, testado na folha do servidor (`tests/unit/factory-nas-listas.spec.ts`).
- falha: `/api/faixa` fora do ar não tira a lista nem os números (NL-9, eval_2); `/api/tarefas` fora do ar deixa a linha sem número, nunca com zero (ver Armadilhas).
- real: "Sem factory" com uma tarefa só, e factory declarada sem nenhuma tarefa (NL-2 e NL-4, eval_2)

## Números da lista

A conta é feita no navegador sobre `/api/tarefas` (já carregado). O número sai de `Tarefas.tsx`, não de `/api/faixa`.

| Aba | Linha | Conta | Onde |
|---|---|---|---|
| Tarefas | "{n} tarefas" / "1 tarefa" | tarefas que passam no estado, bot, período e revisão, por `factory` (id) | `Tarefas.tsx` |
| Tarefas | "Todas as factories" | total com esses mesmos filtros | `Tarefas.tsx` |
| Tarefas | "Sem factory" | as de `factory === "sem-factory"` | `Tarefas.tsx` |

Mecanismo (em `Caminho.tsx`):

```ts
export type Numeros = { texto: (n: number) => string; total: number; porId: Record<string, number> } | null;
```

- O `CaminhoProvider` ganha `numeros: Numeros` e `mostraNumeros: Dispatch<SetStateAction<Numeros>>`, com `useState<Numeros>(null)`, e entra no `useMemo` do valor. O valor padrão do contexto recebe `numeros: null` e `mostraNumeros: () => {}`.
- `texto` é uma função de módulo (`const escreve = (n: number) => contagem(n, "{n} tarefa", "{n} tarefas")`), nunca uma arrow nova a cada render: senão o `useEffect` da página entra em laço.
- A página (Tarefas) entrega com `useEffect` quando `data` chega e quando muda estado, bot, período ou revisão, e limpa com `mostraNumeros(null)` ao sair. Sem `data` (erro ou carregando), não entrega: a linha fica sem número.
- `FactoryNoTopo.tsx` lê `numeros` e escreve em **cada** linha `<span data-testid="faixa-numero" className="faixa-numero">`: vazio quando `numeros` é `null`; senão `numeros.texto(id === "todas" ? numeros.total : numeros.porId[id] ?? 0)`.

## Textos (E, em português, espanhol e inglês)

| Português | Espanhol | Inglês | Onde |
|---|---|---|---|
| A factory «{nome}» ainda não tem tarefas. | La factory «{nome}» todavía no tiene tareas. | The “{nome}” factory has no tasks yet. | `listas.json` (novo) |
| As provas valem para todas as factories. | Las pruebas valen para todas las factories. | The evidence covers all factories. | `casca.json` (novo) |

Já existem e só são usados: "Todas as factories" (casca), "Sem factory" (principal), "{factory}, trocar de factory" (casca), "{n} tarefa" (desempenho), "{n} tarefas" (agile), "Nenhuma tarefa neste filtro", "Limpar filtros" e "Tudo ({n})" (listas). Confira antes de acrescentar: `tests/unit/idioma.spec.ts` proíbe a mesma chave em dois arquivos. `{nome}` vai sem o prefixo "Factory ".

## Onde mexer (arquivo e função)

1. **`src/components/Caminho.tsx`**:
   - Mecanismo de `numeros` e `mostraNumeros` (acima).
   - `fabricas: {id, nome}[] | null` e `mostraFabricas` no contexto, para a frase de vazio ter o nome (B-4).
   - C1 (B-11): `Caminho()` retorna `null` quando `lista !== null`, `span === null` e os passos são só um de tipo `factory`. `useAcima()` não muda.
   - C3 (B-13): não desenha `PassoDeCima` no `.caminho-celular`; o botão "Caminho" fica. Se o lint acusar função sem uso, apague `PassoDeCima`.
2. **`src/components/FactoryNoTopo.tsx`**:
   - `comFactory`: se `rota === "/factories"` e há `id`, devolve `` `/factories/${id}` `` (sem `?factory=`); sem `id`, devolve `/factories`.
   - `const { titulo, numeros } = useCaminho();`; a linha "Todas" usa `total`; cada `li` ganha o `span faixa-numero` (Mecanismo).
   - `leitura` vale também para `secao === "agile" && params.get("visao") === "como"`; a nota é "A leitura vale para todas as factories." em Ingestão e "As provas valem para todas as factories." em Como trabalhamos (B-8).
   - publica `fabricas` com `mostraFabricas` num `useEffect` (uma vez por lista).
3. **`src/components/factory-no-topo.css`**: `.faixa-numero` na mesma linha do nome, com `color: var(--color-muted)`, `white-space: nowrap`. No celular, `.faixa-nome span` tem no máximo 36 px de altura e não estoura (B-14): ajuste a linha e a altura, sem mudar a faixa de 40 px.
4. **`src/components/caminho.css`** (C3, C4):
   - até 600 px, `.caminho { flex: none; max-width: none; }`.
   - `.cab-lista-nome`: escondido no computador; até 600 px, à esquerda da linha do "Ao vivo", `font-size: 20px; line-height: 28px`.
5. **`src/components/Tarefas.tsx`**:
   - `const factory = useFactory();` (de `./FactoryNoTopo`), não de `alvo`. Remove o `alvo` daqui e o `<RecorteDaLista />`.
   - A busca é sempre `"/api/tarefas"`, sem parâmetro (B-1).
   - O filtro de factory entra **primeiro** em `visiveis`: `!factory || (factory === "sem-factory" ? t.factory === "sem-factory" : t.factory === factory)`; depois estado, bot, período, revisão, ordem e "mais N" (B-3, B-5).
   - Ao mudar `factory`, `setLimite(PAGINA)` (B-5).
   - O contador: sem filtro, `contagem(n, "{n} tarefa", "{n} tarefas")` com `n` da factory; com filtro, `"{n} de {total}"` como hoje. Sai "desta factory".
   - Vazio: se a factory não tem tarefas e nenhum filtro está ligado, `Estado` com `texto` = a frase de B-4 e `acao` "Todas as factories" (`onClick`: `window.history.pushState(null, "", "/tarefas" + enderecoDaFactory(window.location.search, null))`). Com filtro ligado, o texto de hoje.
   - Título: `useEffect(() => { mostraTitulo("Tarefas"); return () => mostraTitulo(null); }, [mostraTitulo])`; `CabecaDaLista` recebe `titulo="Tarefas"` e `naFaixa`.
   - Entrega `numeros` com `useMemo` (Mecanismo), contando os filtros de estado, bot, período e revisão **sem** o da factory, agrupado por `factory`.
6. **`src/components/CabecaDaLista.tsx`** (B-6, B-15): prop `naFaixa?: boolean`. Com `naFaixa`, não põe `h1`; põe `<span className="cab-lista-nome" aria-hidden="true">{t(titulo)}</span>` antes do `AoVivo`. Sem `naFaixa`, como hoje (Execuções e Traces não mudam).
7. **`src/app/factories/page.tsx`** (B-9): lê `searchParams` (Promise no Next 16). Se `factory` está no formato `^[a-z0-9]+(?:-[a-z0-9]+)*$` e tem até 64 letras, faz `redirect(`/factories/${factory}`)` de `next/navigation`; senão renderiza `<ListaDeFactories />` como hoje.
8. **`src/i18n/listas.json`**: a chave nova "A factory «{nome}» ainda não tem tarefas.". Remova "Nenhuma tarefa desta factory ainda.", "{n} tarefa desta factory" e "{n} tarefas desta factory" **só se** nenhum `src/` nem teste as usa (grep antes).
9. **`src/i18n/casca.json`**: "As provas valem para todas as factories." com o espanhol e o inglês de E.

## Armadilhas

- A factory de tarefa é o **id** (`padaria`) ou `sem-factory`. A da faixa também é o id: compare id com id. O nome vem só para escrever a frase.
- O efeito que põe `setLimite` fica em `Tarefas.tsx`, ligado a `factory`; não o empurre para o `useBusca`.
- `useFactory()` lê o pathname: em `/factories/<id>` ela devolve o id da página, não o da aba Tarefas.
- Sem `data` (erro ou carregamento), **não** entregue `numeros`: uma linha sem número é melhor que um "0 tarefas" que parece verdade.
- Com `titulo` `null`, não há `h1` nenhum na página; a aba Tarefas tem o `h1` da faixa. Confira com `getByRole("heading", { level: 1 })` = 1.
- O `escolhe()` da faixa usa `window.history.pushState` quando não está em factories nem em tarefa, execução ou trace. Não troque por `router.push` aqui: é o que mantém a troca sem pedido novo.
- Clique na lista: a faixa cobre a página com a lista aberta; o clique no próprio elemento é interceptado. Os testes clicam no ponto (`mouse.click` no `boundingBox`).

## Context

- Base: `origin/painel-v1` (`3f6c4105`). Esta worktree começa sem `node_modules`; a instalação é feita na folha antes do eval (não rode `npm ci` fora dela).
- Fatos: `tarefasComFactory` (`src/server/recorte.ts`) devolve `factory` como id ou `sem-factory`. `PAGINA` = 10 e `opcoes(total)` (`src/lib/tarefas-lista.ts`): com 12 tarefas, os botões são "10" e "Tudo (12)".
- Idioma nos testes: o cookie `obs-idioma-escolhido` com `pt`, `es` ou `en` (como `tests/e2e/idioma-seletor.spec.ts`).
- Nomes inventados nos testes: Padaria, Horta, Biblioteca, e o nome comprido de NL-12. Nunca nomes reais. Repositório público.
- Janela dos e2e: 1440 × 900 por padrão; NL-10 a NL-13 ajustam para 1272 e 390.
- Referência visual: `~/.local/state/obs-f52/amostra/fotos/6-celular.png` (não está nesta pasta; o que ela mostra está em C3 e C4).

## Testes antigos afetados

- **Ajustados:** `tests/e2e/listas-no-recorte.spec.ts`: LR-1 (Tarefas sem `factory=` no pedido, contador "2 tarefas") e LR-8 (sem `/tarefas?factory=horta`: a lista de pílulas é execução e traces).
- **Ajustado:** `tests/e2e/caminho-no-topo.spec.ts`, CM-5: a 390 e 360 o passo de cima é o botão "Voltar" da faixa.
- **Conferir, não mexer se passar:** `tests/e2e/lista-de-tarefas.spec.ts` (LT-1, lê o `h1` "Tarefas", que vem da faixa), `tests/e2e/traces-tabela.spec.ts` linha 147 (mesmo `h1`), `tests/e2e/caminho-no-topo.spec.ts` CM-3 (em `/tarefas/10` sem factory, o link "/factories" fica como está), `tests/e2e/faixa-da-factory.spec.ts` (troque `toHaveText` exato de `li` por `hasText`, se quebrar).
- **Alturas (B-17), ajustados:** `tests/e2e/tarefa-pagina.spec.ts` TP-1 e TP-2 (limite relativo ao h1); `tests/e2e/aprendeu-tela.spec.ts` AT-7a e AT-7c (y do cabeçalho e do ciclo a partir da base da faixa). `K-2` em `cabecalho-compacto.spec.ts` passa e não muda. **AT-7d** não muda e fica fora do eval_2: falha por contagem de lições (14 contra 13).
- **Reds da base, fora do eval_2:** `tests/e2e/quadro-tela.spec.ts` QT-2 e QT-8, e `tests/e2e/caixa-brilho.spec.ts` CB-4.

## Success Criteria

```bash
# eval_1: tipos e unidade, e os testes sem tela (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
    timeout 110 npm run typecheck 2>&1 | tail -40 && \
    timeout 110 nice -n 10 npx vitest run tests/unit/numero-na-lista.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: telas (build antes e fora da trava; a trava só em volta do playwright)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
    npm run build 2>&1 | tail -40 && \
    git checkout -q -- next-env.d.ts && \
    flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/numero-na-lista.spec.ts tests/e2e/listas-no-recorte.spec.ts tests/e2e/caminho-no-topo.spec.ts tests/e2e/tarefa-pagina.spec.ts tests/e2e/cabecalho-compacto.spec.ts tests/e2e/aprendeu-tela.spec.ts -g "NL-|LR-1:|LR-8:|CM-5:|TP-1:|TP-2:|K-2:|AT-7b" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade do idioma e do estático; NU-1 a NU-3 (textos, Aguardando, comFactory)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-7, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Tarefas, caminho e faixa na tela (NL-1 a NL-14); LR-1, LR-8, CM-5; alturas de TP-1, TP-2, K-2, AT-7a, AT-7b, AT-7c"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-8, B-10, B-11, B-12, B-13, B-14, B-15, B-16, B-17]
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
  required_tools: [git, bash]
  timeout_minutes: 70
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
# o mesmo eval_1 do Success Criteria: tipos e os vitest sem tela (com o pipefail e o tail)
set -o pipefail
cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
  timeout 110 npm run typecheck 2>&1 | tail -40 && \
  timeout 110 nice -n 10 npx vitest run tests/unit/numero-na-lista.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
```

Verde nos dois (eval_1 e eval_2 do Success Criteria) antes de assinar.

## Papéis
- supervisor: Lídia | agentspec:architect:genai-architect
- worker: Guto | especialista-telas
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
