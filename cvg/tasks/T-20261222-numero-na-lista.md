---
id: T-20261222-numero-na-lista
title: "Tarefas filtra pela factory da faixa na hora, com o número em cada linha"
titulo: "Número na lista de factories"
status: ready
format_version: 3
profile: standard
effort: L
budget_iterations: 3
agent: any
parent: (none)
depends_on: (none)
supersedes: (none)

touches_paths:
  - src/components/Caminho.tsx
  - src/components/FactoryNoTopo.tsx
  - src/components/factory-no-topo.css
  - src/components/Tarefas.tsx
  - src/components/CabecaDaLista.tsx
  - src/app/factories/page.tsx
  - src/i18n/listas.json
  - src/i18n/casca.json
  - tests/e2e/listas-no-recorte.spec.ts
creates_paths:
  - tests/e2e/numero-na-lista.spec.ts
  - tests/unit/numero-na-lista.spec.ts
source_note: "SPEC_F70_FACTORY_EM_TODAS.md, folha numero-na-lista (tarefa 243); rascunho 2 cortado para Tarefas, Como trabalhamos e a aba Factories"
created: 2026-12-24T14:00:00Z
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
evidence_refs: []

tests:
  na: "testes novos nesta folha: tests/e2e/numero-na-lista.spec.ts e tests/unit/numero-na-lista.spec.ts, commitados com o contrato"
signed_off: false
---
Papel: worker Guto | task-architect; leia a definição de especialista-telas e atue como tal.

# Tarefas filtra pela factory da faixa na hora, com o número em cada linha

## Pedido do dono

"se eu clicar em tarefas simplesmente, o filtro não existe. Em todas as visões eu quero poder filtrar pela factory como padrão esse botão [...] deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar" (23/12/2026, 15:54, chat do Professor, com fotos).

Decisões que valem aqui (SPEC_F70): D1 (o título mora na faixa), D2 (um número por linha, o da aba aberta), D3 (a escolha fica no endereço), D5 (Tarefas recebe tudo, então a troca acontece no navegador).

## Goal

Com a factory escolhida na faixa, a aba Tarefas mostra só ela, na hora, sem esperar o servidor e sem pedir de novo. Cada linha da lista diz quantas tarefas tem, com o mesmo número que a aba mostra depois da escolha. "Como trabalhamos" não tem setinha e diz que as provas valem para todas. Factory com uma escolhida abre a página dela.

## Estado do código (base `origin/painel-v1`, `3f6c4105`)

Já existe no base e você não precisa criar:

- `src/components/FactoryNoTopo.tsx` (a faixa): exporta `useFactory()` (id, ou `null` se fora do formato ou com mais de 64 letras), `comFactory(href, id)`, `enderecoDaFactory(search, id)` e `ordemDaLista(ids)`. A faixa lê `fabricas` (prop, vindo do layout) e `/api/faixa`. Cada linha da lista é `li[role=option][data-id]` com `.faixa-opcao` (só o nome hoje). A faixa só aparece com `titulo` entregue pela página (`h1.faixa-titulo`). `leitura = secao === "ingestao"` decide a faixa sem setinha.
- `src/components/Caminho.tsx`: `CaminhoProvider` com `alvo`, `lista`, `caminho`, `titulo`/`mostraTitulo`, `span`/`mostraSpan`. **Não tem números.** `RecorteDaLista` é exportado.
- `src/components/Tarefas.tsx`: hoje pede `/api/tarefas?factory=…` ao servidor (`alvo?.startsWith("factory=")`), tem `<RecorteDaLista />` na barra de filtros, `<CabecaDaLista titulo="Tarefas" …/>`, e o contador `"{n} tarefa(s) desta factory"`.
- `src/components/CabecaDaLista.tsx`: `titulo: Chave` obrigatório; põe o `h1` e o `AoVivo`.
- `src/app/factories/page.tsx`: página servidor que só renderiza `<ListaDeFactories />`.
- `/api/tarefas` devolve cada linha com `factory`: id da factory, ou `sem-factory`. Não é nome.

## Behavior

- **B-1** (Tarefas, R-9, R-15, D5): GIVEN a aba Tarefas sem factory WHEN a pessoa escolhe uma factory na faixa THEN a lista mostra só as dela na hora, mesmo com `/api/caminho` sem resposta; NÃO há pedido novo a `/api/tarefas`; o filtro é feito no navegador sobre a resposta que a página já tem; o pedido nunca leva `factory=` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"] → NL-1
- **B-2** (Tarefas, R-7, B, D2): GIVEN a lista da faixa aberta WHEN ela abre THEN cada linha diz o número dela em "{n} tarefas" (ou "1 tarefa"); "Todas as factories" é o total; "Sem factory" conta as de `factory = sem-factory`; a soma das factories mais "Sem factory" é igual a "Todas as factories"; depois de escolher, o contador da aba é o número daquela linha [pedido: "deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"] → NL-2
- **B-3** (Tarefas, B-5 do rascunho, R-7): GIVEN estado escolhido na aba WHEN a lista da faixa abre THEN cada número conta só as tarefas que passam nesse filtro e na factory; a soma fecha [decisão: o número é o da aba, D2] → NL-3. Bot, período e revisão valem pelo mesmo caminho do código; o teste automático cobre só estado (ver Bordas).
- **B-4** (Tarefas, R-14, E): GIVEN factory sem nenhuma tarefa WHEN a pessoa a escolhe THEN a lista diz "A factory «{nome}» ainda não tem tarefas." (nome sem o prefixo "Factory ") e oferece "Todas as factories" (volta a `/tarefas` sem `factory=`, mantendo o período); GIVEN a mesma factory vazia com um filtro ligado (estado, bot, período ou revisão) THEN vale o texto de hoje, "Nenhuma tarefa neste filtro", com "Limpar filtros" [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"] → NL-4
- **B-5** (Tarefas, D, E): GIVEN factory escolhida e mais de dez tarefas dela WHEN a lista é montada THEN os botões "mais N" são os da factory ("Tudo (12)" para 12); trocar de factory volta a lista para dez à vista, como trocar de filtro já faz [suposição: ver Dúvidas] → NL-5
- **B-6** (Tarefas, R-3, D1): GIVEN a aba Tarefas WHEN a página abre THEN o título "Tarefas" vem pelo `mostraTitulo` de `useCaminho()` e aparece na faixa, como `h1.faixa-titulo`; há um `h1` só na página; `CabecaDaLista` não põe o próprio `h1` quando `titulo` é `null` (o `AoVivo` continua) [decisão: mesmo caminho que o Dashboard já fez] → NL-6
- **B-7** (Tarefas, R-17): GIVEN a aba Tarefas WHEN a pessoa abre o filtro de estado THEN a opção que diz espera é "Esperando", e "Aguardando" não aparece em Tarefas nem nas tabelas [decisão: vale o nome do quadro; já é assim no base, esta é a guarda] → NL-6, NU-2
- **B-8** (Como trabalhamos, R-5): GIVEN `/agile?visao=como`, com ou sem `factory=` WHEN a faixa aparece THEN não há setinha (`faixa-seta` ausente); o nome é "Todas as factories" e, ao lado, "As provas valem para todas as factories."; `factory=` continua no endereço para voltar às outras abas [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"] → NL-7
- **B-9** (Factories): GIVEN uma factory escolhida WHEN a pessoa clica na aba Factories THEN o endereço é `/factories/<id>` (`comFactory("/factories", id)`); GIVEN `/factories?factory=<id>` THEN a página redireciona para `/factories/<id>`; "Todas as factories" dentro de `/factories/<id>` volta a `/factories` (já é assim, não mexa) [decisão: ver Dúvidas] → NL-8, NU-3
- **B-10** (entrada, legado, colisão, falha; G): GIVEN `?factory=` com 64 letras THEN tudo, sem erro; GIVEN `?factory=` de id que não existe THEN a frase com o id e "Todas as factories"; GIVEN `/tarefas?factory=padaria` (endereço antigo) THEN a lista abre filtrada e nenhum pedido sai com `factory=`; GIVEN três trocas em sequência THEN a tela mostra a última e nenhuma troca pede `/api/tarefas`; GIVEN `/api/faixa` com erro THEN a lista abre, troca e mostra os números (eles vêm da aba, não de `/api/faixa`), e nenhuma linha tem `data-viva` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"] → NL-9

## Bordas

- entrada: `?factory=` com 64 letras mostra tudo (NL-9, eval_2)
- entrada: `?factory=` de id que não existe mostra a frase com o id e "Todas as factories" (NL-9, eval_2)
- legado: `/tarefas?factory=padaria` abre filtrada, e nenhum pedido sai com `factory=` (NL-9 e LR-1 de `listas-no-recorte.spec.ts`, eval_2)
- colisao: três trocas seguidas mostram só a última, sem pedido novo (NL-9, eval_2)
- tempo: n/a. A tarefa que muda de factory no servidor chega pelo pedido seguinte de `/api/tarefas`, que a folha do servidor já testa (`tests/unit/factory-nas-listas.spec.ts`); aqui só a leitura do navegador.
- falha: `/api/faixa` fora do ar não tira a lista nem os números (NL-9, eval_2); `/api/tarefas` fora do ar deixa a linha sem número, nunca com zero (ver Armadilhas).
- real: "Sem factory" com uma tarefa só, e factory declarada sem nenhuma tarefa (NL-2 e NL-4, eval_2)

## Números da lista

A conta é feita no navegador sobre `/api/tarefas` (já carregado). O número de cada linha sai de `Tarefas.tsx`, não de `/api/faixa`.

| Aba | Linha | Conta | Onde |
|---|---|---|---|
| Tarefas | "{n} tarefas" / "1 tarefa" | tarefas que passam no estado, bot, período e revisão, por `factory` (id) | `Tarefas.tsx` |
| Tarefas | "Todas as factories" | total com esses mesmos filtros | `Tarefas.tsx` |
| Tarefas | "Sem factory" | as de `factory === "sem-factory"` | `Tarefas.tsx` |

Mecanismo (em `Caminho.tsx`):

```ts
export type Numeros = { texto: (n: number) => string; total: number; porId: Record<string, number> } | null;
```

- O `CaminhoProvider` ganha `numeros: Numeros` e `mostraNumeros: Dispatch<SetStateAction<Numeros>>`, com `useState<Numeros>(null)`, e entra no `useMemo` do valor. O padrão do contexto recebe `numeros: null` e `mostraNumeros: () => {}`.
- `texto` é uma função de módulo (`const escreve = (n: number) => contagem(n, "{n} tarefa", "{n} tarefas")`), **nunca** uma arrow nova a cada render: senão o `useEffect` da página entra em laço.
- A página (Tarefas) entrega com `useEffect` quando `data` chega e quando muda estado, bot, período ou revisão, e limpa com `mostraNumeros(null)` ao sair. Sem `data` (erro ou carregando), não entrega: a linha fica sem número.
- `FactoryNoTopo.tsx` lê `numeros` e escreve em **cada** linha `<span data-testid="faixa-numero" className="faixa-numero">`: vazio quando `numeros` é `null`; senão `numeros.texto(id === "todas" ? numeros.total : numeros.porId[id] ?? 0)`. A linha "Todas" usa `total`. As outras usam `porId`, e o `porId` tem a chave `sem-factory`.

## Textos (E, em português, espanhol e inglês)

| Português | Espanhol | Inglês | Onde |
|---|---|---|---|
| A factory «{nome}» ainda não tem tarefas. | La factory «{nome}» todavía no tiene tareas. | The “{nome}” factory has no tasks yet. | `listas.json` (novo) |
| As provas valem para todas as factories. | Las pruebas valen para todas las factories. | The evidence covers all factories. | `casca.json` (novo) |

Já existem e você só usa: "Todas as factories" (casca), "Sem factory" (principal), "{factory}, trocar de factory" (casca), "{n} tarefa" (desempenho), "{n} tarefas" (agile), "Nenhuma tarefa neste filtro", "Limpar filtros" e "Tudo ({n})" (listas). **Confira antes de acrescentar**: `tests/unit/idioma.spec.ts` proíbe a mesma chave em dois arquivos. `{nome}` vai sem o prefixo "Factory ".

## Onde mexer (arquivo e função)

1. **`src/components/Caminho.tsx`**: o tipo `Numeros`, `numeros` e `mostraNumeros` no contexto e no provider (valor padrão com `null`). E o `fabricas` (ver Dúvidas 2): `fabricas: {id, nome}[] | null` e `mostraFabricas`, para a frase de vazio ter o nome. Nada mais muda na faixa de caminho.
2. **`src/components/FactoryNoTopo.tsx`**:
   - `comFactory`: se `rota === "/factories"` e há `id`, devolve `` `/factories/${id}` `` (sem `?factory=`); sem `id`, devolve `/factories`.
   - `const { titulo, numeros } = useCaminho();` e a linha "Todas" ganha `total`; cada `li` ganha o `span faixa-numero` (ver Mecanismo).
   - `leitura` passa a valer também para `secao === "agile" && params.get("visao") === "como"`; a nota é "A leitura vale para todas as factories." em Ingestão e "As provas valem para todas as factories." em Como trabalhamos (B-8).
   - publica `fabricas` com `mostraFabricas` em um `useEffect` (uma vez por lista).
3. **`src/components/factory-no-topo.css`**: `.faixa-numero` na mesma linha do nome, com `color: var(--color-muted)`, `white-space: nowrap`, sem quebrar. A lista continua com 368 px e uma rolagem só, e a linha continua inteira na tela.
4. **`src/components/Tarefas.tsx`**:
   - `const factory = useFactory();` (de `./FactoryNoTopo`), não de `alvo`. Remova o `alvo` daqui.
   - A busca é sempre `"/api/tarefas"`, sem parâmetro. A chave do `useBusca` não muda quando a factory muda, então não há pedido novo.
   - O filtro de factory entra **primeiro** em `visiveis`: `!factory || (factory === "sem-factory" ? t.factory === "sem-factory" : t.factory === factory)`; depois estado, bot, período, revisão, ordem e "mais N" (B-3, B-5).
   - Ao mudar `factory`, `setLimite(PAGINA)` (B-5).
   - O contador: sem filtro, `contagem(n, "{n} tarefa", "{n} tarefas")` com `n` da factory; com filtro, `"{n} de {total}"` como hoje. Sai "desta factory".
   - Vazio: se a factory não tem tarefas e nenhum filtro está ligado, `Estado` com `texto` = a frase de B-4 e `acao` "Todas as factories" (`onClick` = mesma troca que `escolhe(null)` faz em `FactoryNoTopo`: `window.history.pushState(null, "", "/tarefas" + enderecoDaFactory(window.location.search, null))`). Com filtro ligado, o texto de hoje.
   - Título: `useEffect(() => { mostraTitulo("Tarefas"); return () => mostraTitulo(null); }, [mostraTitulo])` (B-6). `CabecaDaLista` recebe `titulo={null}`.
   - Tira `<RecorteDaLista />` desta barra (a pílula da factory agora é a faixa).
   - Entrega `numeros` (ver Mecanismo, com `useMemo` para o objeto), contando os filtros de estado, bot, período e revisão **sem** o filtro de factory, agrupado por `factory`.
5. **`src/components/CabecaDaLista.tsx`**: `titulo: Chave | null`; o `h1` só existe com `titulo !== null`. Execuções continua passando o título como hoje.
6. **`src/app/factories/page.tsx`**: vira uma página que lê `searchParams` (Promise no Next 16). Se `factory` está no formato `^[a-z0-9]+(?:-[a-z0-9]+)*$` e tem até 64 letras, faz `redirect(`/factories/${factory}`)` de `next/navigation`; senão renderiza `<ListaDeFactories />` como hoje (B-9, B-10).
7. **`src/i18n/listas.json`**: a chave nova de "A factory «{nome}» ainda não tem tarefas.". **Remova** "Nenhuma tarefa desta factory ainda.", "{n} tarefa desta factory" e "{n} tarefas desta factory" **só se** nenhum `src/` nem teste as usa (grep antes). Se alguma usa, deixe como está e diga no relatório.
8. **`src/i18n/casca.json`**: "As provas valem para todas as factories." com o espanhol e o inglês de E.

## Armadilhas

- A factory de tarefa é o **id** (`padaria`) ou `sem-factory`. A da faixa é o id também: compare id com id. O nome vem só para escrever a frase.
- A troca de factory **não** pode disparar `setLimite` por efeito cruzado com o `useBusca`: o efeito fica no próprio `Tarefas.tsx`, ligado a `factory`.
- `useFactory()` lê o pathname: em `/factories/<id>` ela devolve o id da página. A aba Tarefas não está lá; não confunda.
- Sem `data` (erro ou carregamento), **não** entregue `numeros`: uma linha sem número é melhor que um "0 tarefas" que parece verdade.
- O `h1` da faixa só aparece se a página entregar título: com `titulo` `null`, não há `h1` nenhum. Confira com `getByRole("heading", { level: 1 })` = 1.
- O `escolhe()` da faixa usa `window.history.pushState` quando não está em factories nem em tarefa, execução ou trace. Não troque por `router.push` aqui: é o que mantém a troca sem pedido novo.
- A faixa é desenhada no servidor. Não coloque `"use client"` em `Caminho.tsx` além do que já tem.

## Context

- Base: `origin/painel-v1` (`3f6c4105`). Esta worktree não tem `node_modules`: não rode `npm ci`; se faltar, avise e pare.
- Fatos: `tarefasComFactory` (`src/server/recorte.ts`) devolve `factory` como id ou `sem-factory`. `PAGINA` = 10 e `opcoes(total)` (`src/lib/tarefas-lista.ts`): com 12 tarefas, os botões são "10" e "Tudo (12)".
- Nomes inventados nos testes: Padaria, Horta, Biblioteca (as da `tests/e2e/agile-epicos-cena.ts`). Nunca nomes reais. Repositório público.
- Janela dos e2e: 1440 × 900. A 1280 o botão de idioma some e o teste de tema fica sem alvo.
- Clique na lista: a faixa cobre a página com a lista aberta, e o clique no próprio elemento é interceptado. Os testes clicam no ponto (`mouse.click` no `boundingBox`).

## Testes antigos afetados

- **Ajustado:** `tests/e2e/listas-no-recorte.spec.ts`, LR-1. A linha de Tarefas espera "2 tarefas" (sem "desta factory") e o pedido sem `factory=`.
- **Conferir, não mexer se passar:** `tests/e2e/lista-de-tarefas.spec.ts` (LT-1, lê o `h1` "Tarefas", que agora vem da faixa), `tests/e2e/traces-tabela.spec.ts` linha 147 (mesmo `h1`), `tests/e2e/caminho-no-topo.spec.ts` CM-3 (em `/tarefas/10` não há factory escolhida, então "/factories" fica como está), `tests/e2e/faixa-da-factory.spec.ts` (lê os nomes das linhas com `hasText`; com `faixa-numero` dentro do `li`, o `hasText` de nome continua valendo; `toHaveText` exato de `li` quebra, troque por `hasText`).
- **Reds da base, fora do eval_2:** `tests/e2e/quadro-tela.spec.ts` QT-2 e QT-8, e `tests/e2e/caixa-brilho.spec.ts` CB-4 (o CB-4 de `tarefa-cabe.spec.ts` é outro). Esses já estão vermelhos no `painel-v1`; não são desta folha.

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
set -o pipefail
cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && \
  timeout 110 npm run typecheck 2>&1 | tail -40 && \
  timeout 110 nice -n 10 npx vitest run tests/unit/numero-na-lista.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
```

```bash
# eval_2: telas (build antes, fora da trava; a trava só em volta do playwright)
set -o pipefail
cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && \
  npm run build 2>&1 | tail -40 && \
  git checkout -q -- next-env.d.ts && \
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/numero-na-lista.spec.ts tests/e2e/listas-no-recorte.spec.ts -g 'NL-|LR-1:' 2>&1 | tail -40
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade do idioma e do estático; NU-1 a NU-3 (textos, Aguardando, comFactory)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Tarefas na tela, com o servidor de produção e respostas inventadas (NL-1 a NL-9); e LR-1 de listas-no-recorte"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 300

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

Os mesmos dois blocos de Success Criteria, nesta ordem: eval_1, depois eval_2. Verde nos dois, com o build feito antes da trava.

## Dúvidas (para o dono, não bloqueiam o worker)

1. **Tamanho:** esta folha escreve em 8 caminhos de `src/` e 3 de `tests/` (11 no total). O contrato diz `effort: L`, que aceita 5 caminhos; `confere-contrato.py` deve recusar. Ou se divide (Tarefas e a aba Factories de um lado; a faixa de outro), ou se aprova o tamanho.
2. **Nome na frase de vazio:** você disse que `fabricas` caiu, mas a frase de B-4 tem `{nome}`, e só a faixa conhece o nome. Este contrato traz `fabricas` de volta em `Caminho.tsx` (uma lista de `{id, nome}` e o setter). Se preferir outro jeito, diga.
3. **"Mais N" ao trocar de factory (B-5):** volta a dez. É a minha leitura do "como já faz hoje" com filtro; não foi pedido literal.
4. **Como trabalhamos (B-8):** a faixa fica sem setinha mesmo com uma factory no endereço. O `factory=` segue no endereço, como pediu.
