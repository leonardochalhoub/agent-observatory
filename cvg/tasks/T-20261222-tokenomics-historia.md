---
id: T-20261222-tokenomics-historia
title: "Aba Tokenomics no painel: barra, filtros no endereço e os quatro primeiros blocos"
titulo: "Aba Tokenomics: a história"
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
  - src/app/globals.css
  - src/components/caminho.css
  - src/components/format.ts
creates_paths:
  - src/i18n/tokenomics.json
  - src/components/tokenomics.css
  - src/components/tokenomics/filtro.ts
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics/cena.tsx
  - src/components/tokenomics/engenheiro.tsx
  - src/components/tokenomics/dia.tsx
  - src/components/tokenomics/saiu.tsx
  - tests/e2e/tokenomics-dados.ts
  - tests/e2e/tokenomics-historia.spec.ts
  - tests/fixtures/idioma/tokenomics-historia.arquivos
  - tests/unit/tokenomics-historia.spec.ts
source_note: "F18a tokenomics-historia"
created: 2026-12-24T16:45:10Z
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
accepted_at: 2026-12-24T17:55:44Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-dados.ts
    - tests/e2e/tokenomics-historia.spec.ts
    - tests/fixtures/idioma/tokenomics-historia.arquivos
    - tests/unit/tokenomics-historia.spec.ts
signed_off: true
signed_off_by: supervisor:Valentina
signed_off_at: 2026-12-24T16:47:13Z
signed_off_sig: hmac-sha256-v3:705d1b9b:deed96e160d7ca42c6b88aa8becbdc30f02e8d5d5a9d1c1b42b88a234a22207e
accepted_tier: 1
accepted_attempt_id: 70a16cca-b9d8-4de5-b1d4-1502f8b3cb69
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:deed96e160d7ca42c6b88aa8becbdc30f02e8d5d5a9d1c1b42b88a234a22207e
acceptance_record_digest: sha256:c29d153a1463e71abc7b49a34f9941953179313b5acf9ddfaec671521d64c810
---
Papel: worker Luna | especialista-telas; leia a definição dela e atue como tal.
Modelo de partida: Sonnet 5.6 `low` na folha B (a cena e o Engenheiro N vezes são a conta de tela); Haiku 5.5 `medium` nas folhas A e C (casca, textos, dia e o que saiu).

# Tokenomics, história nos quatro primeiros blocos

## Pedido do dono
- P1 (23/12 15:35): "vamos criar nova aba, Tokenomics [...] Nesta aba quero um storytelling, com filtros também, e gráficos, comparando o nosso tokenomics, nível de autonomia, quantidade de horas em paralelo versus horas de um dia, dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar supostamente para as mesmas tarefas e kanban para cada período, ou factory, ou tarefa"
- P2 (23/12 15:35): "Quero comparar a eficiência de uma factory x seu concorrente Humano e sugestões da própria factory para os pontos para uma pessoa ou mais fazerem seus HITL"
- P3 (23/12 15:35): "Quero que um dos cards seja o Engenheiro X vezes (10x , 25x, 100x), calculado comparando eu sozinho (1 engenheiro AI-Native) com a Dark Factory versus o estimado para uma equipe de N pessoas e papéis"
- P4 (23/12 15:35): "Pode buscar na internet fontes, vídeos do youtube [...] pode procurar blogs, postagens, sites da anthropic, microsoft, google, snowflake, databricks"
- P5 (23/12 15:35): "Nesta aba é para ter um conteúdo mais Humano de se ler, pode usar outras cores, Imagens de alta qualidade livres e grátis, Desenhos que você gerar para comparar por exemplo a factory com um time. Seja criativa"
- P6 (23/12 15:46): "Apenas o RESUMO que você fizer do livro deve ser usado"
- P7 (23/12 19:08): "eu quero todas ao vivo, com opção de pausar"
- P8 (24/12 11:25): "Sim, pode construir"

## Context
- Fonte única da tela: `tests/fixtures/tokenomics-amostra.html` (484 linhas, já no painel-v1). Ela vale sobre qualquer texto deste contrato: se divergirem, vale a amostra. As linhas citadas abaixo são desse arquivo. Não ler nada fora desta pasta.
- Contas: `src/lib/tokenomics.ts` (folha da base, já no painel-v1). Importar, não duplicar. Nomes reais: `calc(dados, cfg, filtro)`, `avisos(c)`, `sugestoes(c, dados)`, `custoFactory(c, cambio)`, `concentracao10(c)`, `entrega(c)`, `periodo(v, janela)`, `dia`, `uteis`, `soma`, `mediana`, `faixa`, `foraDe`, `produto`, `nivel`, `nivelDaFactory`, `prazo`, `folha`, `custoTime`. Tipos: `Conta`, `Filtro`, `ContasJson`, `TokenomicsConfig`, `Sugestao`.
- Configuração: `config/tokenomics.json` já tem a chave `fotos` (ceu, via, esteira: autor, licenca, pagina). Não editar.
- Fotos: `public/tokenomics/ceu.webp`, `via.webp` e `esteira.webp` já estão commitadas. Não entram na conta de arquivos.
- Fora desta folha: a rota `GET /api/tokenomics` (folha `tokenomics-conta`, em paralelo). Os testes de tela usam a resposta inventada de `tests/e2e/tokenomics-dados.ts` (`page.route`). A página deve tratar a resposta como `ContasJson`.
- Barra (entra nesta folha): a oitava aba em `ABAS` de `src/components/ThemeButton.tsx`, `["Tokenomics", "/tokenomics"]`; o CSS da barra em `src/app/globals.css` e `src/components/caminho.css`.
  - CSS do anexo C: está no fim desta seção; copie como está. Entra em `src/app/globals.css` no lugar das regras da grade de quatro colunas do menu no celular, e saem também as de `caminho.css` para `header.top nav:has(.aba-n)`.

```css
@media (max-width: 720px) {
  header.top nav, header.top nav:has(.aba-n) { display: flex; flex-wrap: wrap; justify-content: flex-start; column-gap: 4px; }
  header.top nav a, header.top nav .mais { flex: none; white-space: nowrap; }
  header.top nav .mais { margin-left: auto; }
}
@media (max-width: 420px) { header.top nav a:not([aria-current="page"]) .aba-n { display: none; } }
@media (max-width: 379px) {
  header.top nav a .aba-n { display: none; }
  header.top button.mais[data-pagina] { gap: 8px; padding: 0 4px; font-size: 13px; }
}
```

- Testes de tela já atualizados (não mexer em `tests/`): as 13 listas de abas em `tests/e2e` (inclui `Tokenomics` depois de `FinOps`) e `nome-na-aba` (`/tokenomics`). Até a barra estar pronta, essas listas ficam vermelhas: é o esperado.
- Testes da folha: `tests/e2e/tokenomics-historia.spec.ts` (TH-1 a TH-14), `tests/unit/tokenomics-historia.spec.ts` (TKH-1 a TKH-6), `tests/fixtures/idioma/tokenomics-historia.arquivos`. Não criar nem editar testes de tela, de rota ou de fixture.

## Goal
Você abre a aba Tokenomics, lê de cima a baixo os quatro primeiros blocos (a cena, o Engenheiro N vezes, o dia de 24 horas e o que saiu) e vê o que a factory entregou, o que isso custaria a uma pessoa e onde a sua presença rende mais. Os números medidos vêm sem marca; os estimados vêm tracejados, com faixa e a palavra "estimativa". Os filtros de período, factory e tarefa reescrevem tudo, e o endereço guarda o recorte.

## Behavior
- **B-1** — A página tem, nesta ordem, `#b1` (cena), `#b6` (Engenheiro N vezes), `#b2` (dia de 24 horas) e `#b3` (o que saiu). A amostra monta oito seções (linhas 125-126); esta folha monta só as quatro e não renderiza `b4` a `b8`, da folha da equipe. O índice (linha 122) aponta só para `b6`, `b2` e `b3`, e cada link aponta para seção que existe [pedido: "Nesta aba quero um storytelling, com filtros também, e gráficos"]. Prova: TH-1, TH-14.
- **B-2** — A cena (`.cena`, amostra linhas 213-235; textos em 240) cabe inteira em 1272 × 649: a caixa termina em `y + height <= 649`. Traz as duas figuras: "Uma equipe de 8 pessoas", "5 constroem (preenchidas)", "5 horas úteis em um dia de 24", "Estimativa (tracejado)" (equipe, tracejada) e "1 pessoa e a factory", "até 6 agentes ao mesmo tempo", "Dia típico: 7,0 h de relógio, 10,5 h de agente", "Medido nos registros (cheio)" (medido, cheia) [pedido: "quantidade de horas em paralelo versus horas de um dia"]. Prova: TH-2.
- **B-3** — O Engenheiro N vezes (amostra linhas 362-379; a frase "Este número só vale para tudo junto." na linha 370; a tabela "A conta aberta" na linha 374) é as horas de pessoa divididas pelas suas horas, no mesmo cenário (baixo com alto, provável com provável, alto com baixo). Mostra a faixa "entre 3× e 6×" e a palavra "estimativa" no cartão, que é tracejado (`.est`, linha 49). Hora de agente não entra na divisão [pedido: "Quero que um dos cards seja o Engenheiro X vezes (10x , 25x, 100x)"]. Prova: TH-3.
- **B-4** — O dia de 24 horas (amostra linhas 266-281): o título soma a mediana de horas de agente do recorte ("a factory somou 10,5 horas de trabalho"), o parágrafo diz quanto houve de relógio e de agente, a figura marca o pico ("No pico, 6 agentes ao mesmo tempo (23/12)") e a tabela "Ver os números dia a dia" (linha 276) tem uma linha por dia. Com uma tarefa escolhida, o título vira "“<tarefa>” levou 2 h no relógio e 3 h de agente" (linha 269) [pedido: "quantidade de horas em paralelo versus horas de um dia"]. Prova: TH-4.
- **B-5** — O que saiu (amostra linhas 292-305; `foraFrase` nas linhas 287-291) conta as tarefas concluídas de factory de produto (`base`), com "tarefa concluída (medido)", o tempo típico (mediana do relógio) e as horas de pessoa em faixa com "(parcial: n de m)" quando faltam estimativas. Manutenção da Factory e tarefa sem factory ficam fora, cada uma com o seu motivo, em "Fora da conta: 1 de manutenção da Factory e 1 sem factory registrada. Contar essa aumentaria o nosso número.". O quadro "Quadro por situação" (linhas 282-286) mostra a contagem de cada situação e abre em cartões, um por tarefa, com as horas de pessoa do cartão ("cerca de 12 h de pessoa (estimativa: 10 h a 14 h)"); cada coluna mostra seis e "ver todas (n)" abre o resto. Tocar no cartão abre a janela da tarefa (`dlg`, linha 129), que fecha com Esc e devolve o foco ao cartão [pedido: "kanban para cada período, ou factory, ou tarefa"]. Prova: TH-5.
- **B-6** — Período ("Tudo", "Últimos 7 dias", "Últimos 3 dias", "Escolher datas", com `#f-p`, `#f-de`, `#f-ate` nas linhas 114-115) reescreve números, gráfico, quadro e frases sem recarregar a página; a função `periodo` (linhas 431-437) é a da conta. Com 3 dias (22 a 24/12), são 5 tarefas concluídas, com estimativa em 4 delas, e horas de pessoa de 76 h a 108 h. Com menos de 7 dias aparece "Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina." [pedido: "com filtros também"]. Prova: TH-6.
- **B-7** — Factory e tarefa reescrevem a conta (`#f-f`, `#f-t`, `#limpa`, linhas 116-118; `limpa` na linha 447). Com uma factory, "Este número só vale para tudo junto." e o botão "Ver com tudo junto" limpa o filtro. Com "Sem factory", "Este recorte está fora da conta.". Tarefa concluída mostra o seu relógio e o seu agente; tarefa que não terminou diz "Esta tarefa ainda não terminou, por isso não há estimativa de pessoa." (linha 201); tarefa sem estimativa e sem registro de tempo mostra "sem dado" como valor no cartão de tempo e "sem estimativa" no quadro [pedido: "kanban para cada período, ou factory, ou tarefa"]. Prova: TH-7.
- **B-8** — A URL guarda o recorte: `?de=AAAA-MM-DD&ate=AAAA-MM-DD&factory=ID&tarefa=N|ID`, lidos ao abrir e atualizados ao mudar. Entrada ruim (data inválida, factory ou tarefa que não existem) é ignorada e a página abre com "Tudo", sem erro. "Limpar" tira o recorte da URL. A amostra não lê a URL: esta parte é novidade da página [pedido: "com filtros também"]. Só na página. Prova: TH-8.
- **B-9** — Ao vivo, com pausa (só na página): a tarefa que termina com a página aberta muda o número em até 15 s, sem a página pular (o `#b3` não muda de posição). A pílula "Ao vivo" (`AoVivo.tsx`, já no painel) tem o botão "Pausar atualização"; pausada, "Pausado" aparece e nenhum pedido novo sai [pedido: "eu quero todas ao vivo, com opção de pausar"]. A amostra não tem ao vivo. Prova: TH-9.
- **B-10** — Nenhuma estimativa parece medida: a estimativa é tracejada (`.est`, `border: 1.5px dashed`, linha 49), tem faixa e a palavra "estimativa"; o medido tem borda cheia (`.med`, `solid`, linha 50). Vale no claro e no escuro [pedido: "dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar"]. Prova: TH-10.
- **B-11** — Cada foto tem crédito na legenda (`foto(k, alt, leg)`, linha 209: "Foto: <autor>, CC0, Wikimedia Commons") com link para a página de origem, e a imagem carrega. A citação do livro (`cit`, linha 208) sai literal, com autor, obra, ano e página: "EJEKE, Patrick. Tokenomics. 2022, p. 77". Só o resumo do livro é usado [pedido: "Imagens de alta qualidade livres e grátis"] [pedido: "Apenas o RESUMO que você fizer do livro deve ser usado"]. Prova: TH-11.
- **B-12** — Em 1272 × 649, 984 × 662 e 390 × 844, nos dois temas: nada rola de lado (`scrollWidth <= innerWidth`), o contraste de cor passa no axe, e nenhuma linha de texto (retângulo do texto, não a caixa do bloco) passa de 66 letras: mede no máximo 66 vezes a largura do "0" da letra dele. Nos três idiomas, a mesma regra vale (lição 095, regra 5) [pedido: "pode usar outras cores"]. A amostra tem o CSS de referência nas linhas 8-106; o CSS desta folha fica dentro da raiz `.tk` (ver Divisão). Prova: TH-12.
- **B-13** — "sem dado" aparece só como valor (número, célula, cartão), nunca dentro de uma frase. A amostra escreve "sem dado" dentro de frases em pelo menos cinco pontos desta folha (linha 372: "N vezes: sem dado"; e outros, ver D-A). Por isso a frase sai e o valor "sem dado" fica sozinho na mesma posição. Prova: TH-13 (só o valor sozinho, que a amostra cumpre; a frase é proposta, ver D-A) [pedido: "Nesta aba é para ter um conteúdo mais Humano de se ler"].

## Textos (pt → es, en)
Os textos vão para `src/i18n/tokenomics.json` com o formato `"pt": ["es", "en"]`, os mesmos `{lugares}`, e sem repetir chave em outro arquivo. Os números saem só das funções de `src/components/format.ts`; esta folha acrescenta lá as que faltam (ver Bordas, "formato"). O português aqui é o da amostra, sem reescrita.

**Cabeçalho e filtros**

| pt | es | en |
|---|---|---|
| Filtros | Filtros | Filters |
| Ir para | Ir a | Jump to |
| Período | Período | Period |
| Tudo ({de} a {ate}) | Todo ({de} a {ate}) | All ({de} to {ate}) |
| Últimos 7 dias | Últimos 7 días | Last 7 days |
| Últimos 3 dias | Últimos 3 días | Last 3 days |
| Escolher datas | Elegir fechas | Choose dates |
| De | Desde | From |
| Até | Hasta | To |
| Todas as factories | Todas las factories | All factories |
| Tarefa | Tarea | Task |
| Buscar tarefa | Buscar tarea | Search task |
| Limpar | Limpiar | Clear |
| Tema | Tema | Theme |
| Tema claro | Tema claro | Light theme |
| Tema escuro | Tema oscuro | Dark theme |
| Mostrando {quem}. | Mostrando {quem}. | Showing {quem}. |
| a tarefa “{titulo}” | la tarea “{titulo}” | the task “{titulo}” |
| todas as factories, de {de} a {ate} | todas las factories, de {de} a {ate} | all factories, from {de} to {ate} |
| {factory}, de {de} a {ate} | {factory}, de {de} a {ate} | {factory}, from {de} to {ate} |
| Blocos da página | Bloques de la página | Page sections |
| N vezes | N veces | N times |
| O dia | El día | The day |
| O que saiu | Lo que salió | What came out |
| Fechar | Cerrar | Close |
| Dados gerados em {data}. Letras: Geist (© Vercel) e Fraunces (© The Fraunces Project Authors), licença SIL Open Font License 1.1. Desenhos próprios; fotos com crédito na legenda. | Datos generados el {data}. Letras: Geist (© Vercel) y Fraunces (© The Fraunces Project Authors), licencia SIL Open Font License 1.1. Dibujos propios; fotos con crédito en la leyenda. | Data generated on {data}. Fonts: Geist (© Vercel) and Fraunces (© The Fraunces Project Authors), SIL Open Font License 1.1. Own drawings; photos credited in the captions. |

Ao vivo, pausa e "sem dado" já existem no painel (`ao-vivo.json`, `format.ts`): reusar as chaves, sem texto novo.

**Bloco 1, a cena**

| pt | es | en |
|---|---|---|
| Uma pessoa. Uma factory. | Una persona. Una factory. | One person. One factory. |
| Você pede. Vários agentes fazem ao mesmo tempo. Você decide o que é arriscado. | Tú pides. Varios agentes hacen al mismo tiempo. Tú decides qué es arriesgado. | You ask. Several agents work at the same time. You decide what is risky. |
| Uma equipe de {n} pessoas | Un equipo de {n} personas | A team of {n} people |
| {n} constroem (preenchidas) | {n} construyen (rellenas) | {n} build it (filled) |
| {u} horas úteis em um dia de 24 | {u} horas útiles en un día de 24 | {u} working hours in a 24-hour day |
| Estimativa (tracejado) | Estimación (discontinuo) | Estimate (dashed) |
| 1 pessoa e a factory | 1 persona y la factory | 1 person and the factory |
| até {n} agentes ao mesmo tempo | hasta {n} agentes al mismo tiempo | up to {n} agents at the same time |
| até {n} agente ao mesmo tempo | hasta {n} agente al mismo tiempo | up to {n} agent at the same time |
| {n} agentes trabalharam nesta tarefa | {n} agentes trabajaron en esta tarea | {n} agents worked on this task |
| {n} agente trabalhou nesta tarefa | {n} agente trabajó en esta tarea | {n} agent worked on this task |
| quantos agentes: sem registro | cuántos agentes: sin registro | how many agents: no record |
| o trabalho desta tarefa | el trabajo de esta tarea | this task's work |
| Dia típico: {rel} de relógio, {ag} de agente | Día típico: {rel} de reloj, {ag} de agente | Typical day: {rel} of clock time, {ag} of agent time |
| Medido nos registros (cheio) | Medido en los registros (lleno) | Measured in the logs (filled) |
| Nesta tarefa, {t} de agente. | En esta tarea, {t} de agente. | In this task, {t} of agent time. |
| {rel} de relógio, {ag} de agente | {rel} de reloj, {ag} de agente | {rel} clock time, {ag} agent time |
| você | tú | you |
| Estimativa: uma equipe de {n} pessoas, {m} delas construindo, cerca de {u} horas úteis por dia. | Estimación: un equipo de {n} personas, {m} construyendo, unas {u} horas útiles por día. | Estimate: a team of {n} people, {m} of them building, about {u} working hours a day. |
| Medido: uma pessoa e a factory. {texto} | Medido: una persona y la factory. {texto} | Measured: one person and the factory. {texto} |
| Não há registro de tempo desta tarefa. | No hay registro de tiempo de esta tarea. | There is no time record for this task. |

**Bloco 2, Engenheiro N vezes**

| pt | es | en |
|---|---|---|
| Engenheiro | Ingeniero | Engineer |
| N vezes | N veces | N times |
| estimativa | estimación | estimate |
| entre {a} e {b} | entre {a} y {b} | between {a} and {b} |
| Este número só vale para tudo junto. | Este número solo vale para todo junto. | This number only holds for everything together. |
| Suas mensagens não dizem de qual factory são. Sem isso, não dá para separar as suas horas por factory ou por tarefa. | Tus mensajes no dicen de qué factory son. Sin eso, no se pueden separar tus horas por factory o por tarea. | Your messages do not say which factory they belong to. Without that, your hours cannot be split by factory or by task. |
| Ver com tudo junto | Ver con todo junto | See with everything together |
| Faltam as horas de pessoa ou as suas horas neste período. | Faltan las horas de persona o tus horas en este período. | Person-hours or your hours are missing for this period. |
| Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina. | En pocos días este número oscila: cada tarea cuenta entera el día en que termina. | In a few days this number swings: each task counts in full on the day it ends. |
| Cada hora sua vale cerca de {n} horas de uma pessoa. | Cada hora tuya vale unas {n} horas de una persona. | Each hour of yours is worth about {n} hours of one person. |
| escala logarítmica | escala logarítmica | logarithmic scale |
| A conta aberta: horas de pessoa ÷ suas horas | La cuenta abierta: horas de persona ÷ tus horas | The open calculation: person-hours ÷ your hours |
| Cenário | Escenario | Scenario |
| Horas de pessoa | Horas de persona | Person-hours |
| Suas horas | Tus horas | Your hours |
| Baixo | Bajo | Low |
| Provável | Probable | Likely |
| Alto | Alto | High |
| O cenário baixo divide pouco trabalho por muito tempo seu. O alto, o contrário. Hora de agente não entra. | El escenario bajo divide poco trabajo por mucho tiempo tuyo. El alto, al contrario. La hora de agente no entra. | The low scenario divides little work by a lot of your time. The high one, the opposite. Agent hours are not counted. |
| Parcial: só {n} de {m} tarefas têm estimativa. | Parcial: solo {n} de {m} tareas tienen estimación. | Partial: only {n} of {m} tasks have an estimate. |
| Outro número, menor: horas de agente por hora sua, cerca de {n}. | Otro número, menor: horas de agente por hora tuya, unas {n}. | Another, smaller number: agent hours per hour of yours, about {n}. |
| São {ag} de agente para {suas} suas. | Son {ag} de agente para {suas} tuyas. | That is {ag} of agent time for {suas} of yours. |
| Estimativa: provável {p}, entre {a} e {b} | Estimación: probable {p}, entre {a} y {b} | Estimate: likely {p}, between {a} and {b} |

**Bloco 3, o dia de 24 horas**

| pt | es | en |
|---|---|---|
| Um agente é um programa de inteligência artificial que lê, escreve e testa sozinho. Nesta factory, o SUPERVISOR divide o pedido, cada WORKER faz uma parte e os testes conferem o resultado. Cada projeto tem a sua factory. “Token” é o pedaço de texto que o modelo lê ou escreve; é por ele que se calcula o preço. | Un agente es un programa de inteligencia artificial que lee, escribe y prueba solo. En esta factory, el SUPERVISOR divide el pedido, cada WORKER hace una parte y las pruebas verifican el resultado. Cada proyecto tiene su factory. “Token” es el trozo de texto que el modelo lee o escribe; por él se calcula el precio. | An agent is an artificial intelligence program that reads, writes and tests on its own. In this factory, the SUPERVISOR splits the request, each WORKER does a part, and the tests check the result. Each project has its own factory. “Token” is the piece of text the model reads or writes; the price is calculated from it. |
| Cúpulas de um observatório numa colina, com lago e montanhas ao fundo. | Cúpulas de un observatorio en una colina, con lago y montañas al fondo. | Domes of an observatory on a hill, with a lake and mountains behind. |
| Um observatório: este painel observa o trabalho dos agentes. | Un observatorio: este panel observa el trabajo de los agentes. | An observatory: this panel watches the agents' work. |
| Foto: {autor}, {licenca}, | Foto: {autor}, {licenca}, | Photo: {autor}, {licenca}, |
| O dia tem 24 horas; neste recorte falta o registro. | El día tiene 24 horas; en este recorte falta el registro. | The day has 24 hours; this period has no record. |
| O dia tem 24 horas; a factory trabalhou {n} horas nele. | El día tiene 24 horas; la factory trabajó {n} horas en él. | The day has 24 hours; the factory worked {n} hours in it. |
| O dia tem 24 horas; a factory somou {t} de trabalho. | El día tiene 24 horas; la factory sumó {t} de trabajo. | The day has 24 hours; the factory added up {t} of work. |
| Num dia típico houve alguém trabalhando por {rel} no relógio. Como vários agentes trabalham juntos, a soma deles é {ag}. | En un día típico hubo alguien trabajando durante {rel} en el reloj. Como varios agentes trabajan juntos, la suma de ellos es {ag}. | On a typical day someone was working for {rel} on the clock. As several agents work together, their total is {ag}. |
| relógio | reloj | clock |
| agente | agente | agent |
| Relógio e agente são medidos. | Reloj y agente son medidos. | Clock and agent time are measured. |
| No pico, {n} agentes ao mesmo tempo ({dia}). | En el pico, {n} agentes a la vez ({dia}). | At peak, {n} agents at the same time ({dia}). |
| No pico, {n} agente ao mesmo tempo ({dia}). | En el pico, {n} agente a la vez ({dia}). | At peak, {n} agent at the same time ({dia}). |
| “Dia típico” é o do meio (mediana). | “Día típico” es el del medio (mediana). | “Typical day” is the middle one (median). |
| {dia} ainda está em andamento | {dia} todavía está en curso | {dia} is still in progress |
| (só madrugada) | (solo madrugada) | (early morning only) |
| Ver os números dia a dia | Ver los números día a día | See the numbers day by day |
| Dia | Día | Day |
| Relógio | Reloj | Clock |
| Agente | Agente | Agent |
| Em média juntos | Promedio juntos | Average together |
| Pico | Pico | Peak |
| “{titulo}” levou {rel} no relógio e {ag} de agente. | “{titulo}” llevó {rel} en el reloj y {ag} de agente. | “{titulo}” took {rel} on the clock and {ag} of agent time. |
| “Hora de relógio” é o tempo que passou. “Hora de agente” soma o tempo de cada agente trabalhando. | “Hora de reloj” es el tiempo que pasó. “Hora de agente” suma el tiempo de cada agente trabajando. | “Clock hour” is the time that passed. “Agent hour” adds up the time each agent worked. |
| Agentes somados | Agentes sumados | Agents added up |
| Não há registro dia a dia de uma tarefa sozinha. | No hay registro día a día de una sola tarea. | There is no day-by-day record for a single task. |
| Uma tarefa dentro do dia | Una tarea dentro del día | One task within the day |
| Céu noturno estrelado com a faixa da Via Láctea. | Cielo nocturno estrellado con la franja de la Vía Láctea. | Starry night sky with the band of the Milky Way. |
| A noite também conta: os agentes não param quando escurece. | La noche también cuenta: los agentes no paran cuando oscurece. | The night counts too: the agents do not stop when it gets dark. |
| Esteiras de rolos em curva dentro de um galpão, sem pessoas. | Cintas de rodillos en curva dentro de un galpón, sin personas. | Roller conveyors curving inside a warehouse, with no people. |
| Várias esteiras ao mesmo tempo, como as tarefas em paralelo. | Varias cintas a la vez, como las tareas en paralelo. | Several conveyors at once, like tasks in parallel. |

**Bloco 4, o que saiu**

| pt | es | en |
|---|---|---|
| O que saiu disso | Lo que salió de esto | What came out of it |
| Esta tarefa ainda não terminou. | Esta tarea todavía no terminó. | This task has not finished yet. |
| Esta tarefa fica fora da conta. | Esta tarea queda fuera de la cuenta. | This task is outside the count. |
| Este recorte está fora da conta. | Este recorte está fuera de la cuenta. | This selection is outside the count. |
| Só contam como ganho as tarefas pedidas e concluídas em factories que fazem produto. | Solo cuentan como ganancia las tareas pedidas y terminadas en factories que hacen producto. | Only tasks requested and finished in product factories count as gain. |
| Para o token fazer sentido, precisa haver utilidade real para uma empresa ou para pessoas. | (só em português, sem tradução) | (só em português, sem tradução) |
| (tradução nossa) | (traducción nuestra) | (our translation) |
| EJEKE, Patrick. Tokenomics. 2022, p. {p} | EJEKE, Patrick. Tokenomics. 2022, p. {p} | EJEKE, Patrick. Tokenomics. 2022, p. {p} |
| tarefa concluída | tarea terminada | task finished |
| tarefas concluídas | tareas terminadas | tasks finished |
| (medido) | (medido) | (measured) |
| de relógio nesta tarefa | de reloj en esta tarea | of clock time on this task |
| de relógio na tarefa típica | de reloj en la tarea típica | of clock time on the typical task |
| ver quais | ver cuáles | see which |
| ver a conta | ver la cuenta | see the calculation |
| cerca de {h} | unas {h} | about {h} |
| de uma pessoa, estimativa {faixa} | de una persona, estimación {faixa} | of one person, estimate {faixa} |
| (parcial: {n} de {m}) | (parcial: {n} de {m}) | (partial: {n} of {m}) |
| Fora da conta: {partes}. | Fuera de la cuenta: {partes}. | Outside the count: {partes}. |
| {n} de manutenção da Factory | {n} de mantenimiento de la Factory | {n} factory maintenance |
| {n} sem factory registrada | {n} sin factory registrada | {n} with no factory registered |
| e | y | and |
| Contar essa aumentaria o nosso número. | Contar esta aumentaría nuestro número. | Counting this one would raise our number. |
| Contar as {n} aumentaria o nosso número. | Contar las {n} aumentaría nuestro número. | Counting these {n} would raise our number. |
| Quadro por situação | Cuadro por situación | Board by status |
| Abrir o quadro | Abrir el cuadro | Open the board |
| Fechar o quadro | Cerrar el cuadro | Close the board |
| Planejada | Planificada | Planned |
| Em andamento | En curso | In progress |
| Em espera | En espera | Waiting |
| Concluída | Terminada | Done |
| nenhuma | ninguna | none |
| nenhuma neste recorte | ninguna en este recorte | none in this selection |
| ver menos | ver menos | show less |
| ver todas ({n}) | ver todas ({n}) | show all ({n}) |
| Planejadas sem data aparecem em qualquer período. Toque num cartão para abrir. | Las planificadas sin fecha aparecen en cualquier período. Toca una tarjeta para abrir. | Planned tasks without a date show in any period. Tap a card to open it. |
| fora da conta: {motivo} | fuera de la cuenta: {motivo} | outside the count: {motivo} |
| manutenção da Factory | mantenimiento de la Factory | Factory maintenance |
| sem factory registrada | sin factory registrada | no factory registered |
| cerca de {h} de pessoa (estimativa: {a} a {b}) | unas {h} de persona (estimación: de {a} a {b}) | about {h} of person time (estimate: {a} to {b}) |
| sem estimativa: ainda não concluída | sin estimación: todavía no terminada | no estimate: not finished yet |
| sem estimativa | sin estimación | no estimate |
| De onde vem o número | De dónde sale el número | Where the number comes from |
| Contagem das tarefas concluídas neste recorte, lidas dos registros. | Recuento de las tareas terminadas en este recorte, leídas de los registros. | Count of tasks finished in this selection, read from the records. |
| Mediana: metade das tarefas levou menos que isso, metade levou mais. Tempo de relógio do início ao fim. | Mediana: la mitad de las tareas tardó menos que eso, la mitad más. Tiempo de reloj de principio a fin. | Median: half of the tasks took less than this, half took more. Clock time from start to end. |
| Soma das estimativas de quanto uma pessoa levaria em cada tarefa. É estimativa, não medição. | Suma de las estimaciones de cuánto tardaría una persona en cada tarea. Es una estimación, no una medición. | Sum of the estimates of how long one person would take on each task. It is an estimate, not a measurement. |
| Situação | Situación | Status |
| Início e fim | Inicio y fin | Start and end |
| Relógio (medido) | Reloj (medido) | Clock time (measured) |
| Tempo de agente (medido) | Tiempo de agente (medido) | Agent time (measured) |
| Custo em preço de tabela | Costo a precio de tabla | Cost at list price |
| Paradas | Paradas | Stops |
| Espera por você | Espera por ti | Waiting for you |
| Pontos | Puntos | Points |
| Horas de pessoa (estimativa) | Horas de persona (estimación) | Person-hours (estimate) |
| Por quê | Por qué | Why |
| Refeita | Rehecha | Redone |
| Ver a página só com esta tarefa | Ver la página solo con esta tarea | Show the page with only this task |
| cerca de {h}, de {a} a {b} | unas {h}, de {a} a {b} | about {h}, from {a} to {b} |
| Esta tarefa fica fora da conta: não há estimativa de pessoa. | Esta tarea queda fuera de la cuenta: no hay estimación de persona. | This task is outside the count: there is no person-hour estimate. |
| Esta tarefa ainda não terminou, por isso não há estimativa de pessoa. | Esta tarea todavía no terminó, por eso no hay estimación de persona. | This task has not finished yet, so there is no person-hour estimate. |
| Estas tarefas ficam fora da conta: não há estimativa de pessoa. | Estas tareas quedan fuera de la cuenta: no hay estimación de persona. | These tasks are outside the count: there is no person-hour estimate. |

**Frases de aviso (B-7 e a conta)**: "um dia só" usa a frase de poucos dias (a amostra não tem outra); "uma factory" usa "Este número só vale para tudo junto."; "uma tarefa que não terminou" usa "Esta tarefa ainda não terminou, por isso não há estimativa de pessoa."; "sem estimativa" usa "sem estimativa" no cartão. Todas as quatro saem de `avisos(c)` da lib, sem texto novo.

## Caber numa linha
As legendas da cena são uma linha cada, dentro de 320 unidades do `viewBox` 360 (x de 20 a 340). Medidas na amostra com a letra da página (Geist, 13 e 18 unidades; peso 600 onde a amostra põe), com `getComputedTextLength()`, em 390 e em 1272, e nos três idiomas (o texto de es e en trocado no mesmo lugar):

| frase | pt | es | en |
|---|---|---|---|
| Uma equipe de 8 pessoas (18, 600) | 223 | 215 | 165 |
| 5 constroem (preenchidas) | 160 | 137 | 91 |
| 5 horas úteis em um dia de 24 | 176 | 173 | 196 |
| Estimativa (tracejado) (13, 600) | 138 | 155 | 114 |
| 1 pessoa e a factory (18, 600) | 172 | 183 | 210 |
| até 6 agentes ao mesmo tempo | 185 | 196 | 187 |
| Dia típico: 7,0 h de relógio, 10,5 h de agente | 256 | 241 | **306** |
| Medido nos registros (cheio) (13, 600) | 177 | 176 | 190 |

Todas cabem em 320. A mais apertada é a inglesa do "Dia típico" (306): se a letra mudar, ela é a primeira a quebrar. Não medido ainda: a versão de uma tarefa só ("quantos agentes: sem registro" e "o trabalho desta tarefa"); medir na prova da folha B.

## Decisões
- **D-A (sem dado).** A regra D reprova "sem dado" dentro de frase. A amostra tem essas frases em pelo menos cinco pontos desta folha ("N vezes: sem dado" na linha 372, "Dia típico: sem dado de relógio", "O dia… sem dado para estes dias", "Outro número, menor… sem dado", "de uma pessoa, estimativa sem dado"). **Proposta:** a frase sai e o valor "sem dado" fica sozinho na posição dele. Por isso o TH-13 só testa o valor sozinho (que a amostra cumpre) e não reprova a amostra por frase. A correção de frase é proposta ao dono, não gate desta folha; confirmar antes do bind.
- **D-B (citação).** O texto da citação em português "Para o token fazer sentido…" e o "(tradução nossa)" são só do português. Em espanhol e inglês, a citação sai só em inglês, com o autor e a página.
- **D-C (um dia só).** A amostra não tem frase própria para um dia só; usa a de poucos dias. Se o dono quiser outra frase, é texto novo e volta à aprovação.
- **D-D (filtro no endereço).** O endereço usa `de`, `ate`, `factory` e `tarefa`. O pedido citava `?de=&factory=&tarefa=`; `ate` entrou porque "dois dias escolhidos" precisa das duas datas.
- **D-E (tema).** O botão "Tema" da barra da aba (amostra linha 120, `#tema`; lógica nas linhas 456-457) segue o da amostra e troca o cookie `obs-tema`, o mesmo do cabeçalho. Se o dono preferir só o do cabeçalho, o botão sai (uma linha de código).

## Bordas
- entrada: tarefa sem `pessoa`, com `pessoa.provavel` nulo, e sem `pessoa` no array (TH-7 e T9 da resposta inventada); tarefa sem `relogioMin` e sem `horasAgente` (TH-7); data inválida, factory e tarefa inexistentes na URL (TH-8, só na página). (tests/e2e/tokenomics-historia.spec.ts)
- legado: n/a — a folha da conta cobre contas antigas (TK-2 em `tests/unit/tokenomics.spec.ts` da base). Esta folha só lê campos que existem.
- colisao: tarefa escolhida e factory escolhida ao mesmo tempo: a tarefa manda, e o `#f-f` volta a "Todas" (TH-7); manutenção escolhida como factory: "Este recorte está fora da conta." (TH-7). (tests/e2e/tokenomics-historia.spec.ts)
- tempo: a janela de dias é a do filtro, com `dia()` de São Paulo (`2026-12-24T02:30:00Z` vira 23/12): TH-6 com 7 dias e 3 dias; "ainda está em andamento" só quando o último dia é o de hoje (`geradoEm`, amostra linha 480). (tests/e2e/tokenomics-historia.spec.ts)
- formato: `src/components/format.ts` ganha as funções de número da amostra com os mesmos formatos: horas de pessoa sem casa ("84 h"), horas com uma casa ("28,0 h"), vezes ("3,0×" abaixo de 10 e "12×" acima; a faixa e o número grande sem casa: "3×"), tempo ("4 h 30", "45 min", "menos de 1 min"), e dólar de tabela ("US$ 4,00"). Nenhum número sai de outro lugar.
- falha: n/a — a amostra não mostra erro de resposta; o aviso de conexão é o da pílula ao vivo (TH-9).
- real: n/a — folha de tela. A prova com o `contas.json` real é da folha da conta e da prova final do painel.

O caso A-3 de `menu-da-barra` já falha na base, sem esta folha (conferido em 24/12, 13h40): fica fora do eval.

## Uma folha só
Os 12 arquivos entram juntos, numa folha: textos e casca, cena, blocos e barra. As fotos já estão no repositório e não contam.

## Success Criteria

```bash
# eval_1: tipos e a unidade da folha (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-historia.spec.ts 2>&1 | tail -40
}
# eval_2: build e a tela, com a trava só em volta do Playwright
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-historia.spec.ts tests/e2e/menu-da-barra.spec.ts --grep-invert "A-3: passar" 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade da folha (TKH-1 a TKH-6)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-12, B-13]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a tela inteira (TH-1 a TH-14) e a barra com oito abas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Não está nesta folha
- Rota `GET /api/tokenomics` (folha `tokenomics-conta`), e a resposta real. Os testes usam a resposta inventada.
- Editar `config/tokenomics.json`, `src/lib/tokenomics.ts` e qualquer arquivo de `tests/`. Os testes já estão prontos.
- Blocos 5 a 8 (autonomia, equipe, "onde você entra", "como contamos"): folha da equipe.
- Pontos (R-4, "pelos pontos"): folha da equipe.
- Estimativas de pessoa lidas de `tests/` ou de qualquer registro fora da pasta.

## Rollback Plan
Reverter os arquivos da folha e estacionar com contexto. As fotos já estão commitadas e não são revertidas aqui.

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Valentina | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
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
