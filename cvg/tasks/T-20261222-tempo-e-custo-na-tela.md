---
id: T-20261222-tempo-e-custo-na-tela
title: "FinOps mostra quanto leva e quanto custa cada tarefa, com a lista por trás de cada número"
titulo: "FinOps: quanto leva e quanto custa"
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
  - src/components/format.ts
  - src/i18n/finops.json
creates_paths:
  - src/components/TempoECusto.tsx
  - src/components/tempo-e-custo.css
  - tests/unit/tempo-e-custo.spec.ts
  - tests/e2e/tempo-e-custo-cena.ts
  - tests/e2e/tempo-e-custo.spec.ts
  - tests/e2e/tempo-e-custo-listas.spec.ts
  - tests/e2e/tempo-e-custo-filtros.spec.ts
  - tests/e2e/tempo-e-custo-idioma.spec.ts
source_note: "F18a tempo-e-custo-na-tela"
created: 2026-12-24T17:13:23Z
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
accepted_at: 2026-12-24T17:33:43Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tempo-e-custo.spec.ts
    - tests/e2e/tempo-e-custo-cena.ts
    - tests/e2e/tempo-e-custo.spec.ts
    - tests/e2e/tempo-e-custo-listas.spec.ts
    - tests/e2e/tempo-e-custo-filtros.spec.ts
    - tests/e2e/tempo-e-custo-idioma.spec.ts
signed_off: true
signed_off_by: supervisor:Celina
signed_off_at: 2026-12-24T17:17:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:22dbd6f4c1f0da13697eddacaab036a6ee8f4cfcd31f75a2338c7d26efa2fdeb
accepted_tier: 1
accepted_attempt_id: e1273733-10c5-4daf-88e6-a345a6c231de
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:22dbd6f4c1f0da13697eddacaab036a6ee8f4cfcd31f75a2338c7d26efa2fdeb
acceptance_record_digest: sha256:c93f6de00a7a3047b82dda644bda9aadd0ac4a5c8b4d4a55e13546012e5d1bdd
---
Papel: worker Teca | especialista-telas.

# FinOps: o bloco "Quanto leva e quanto custa", a lista que cada número abre e "Por factory"

## Pedido do dono

"eu quero métricas sobre Factories e Tarefas e Execuções, como tempo médio de execução e outras que [...] achem relevantes"

## Behavior
- **B-1** — O FinOps tem um bloco `section[data-testid="finops-tempo"]` com o título "Quanto leva e quanto custa", entre os gráficos (`.barras-par`) e "Últimas operações". Ele segue o período da página e o filtro Factory das "Últimas operações" (`escolhas.filtro.factory` em `Finops.tsx`). Trocar um dos dois muda todas as medidas do bloco sem recarregar a página, e o campo Factory não muda [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-2** — O tempo de uma tarefa é o relógio em que algum agente trabalhou nela, com pausas de até 10 minutos. Noite e dia parado não entram. A página diz isso numa frase, em "Como contamos" (fechado por padrão) e na pergunta "Quanto leva?" da medida [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-3** — Cada medida mostra, nesta ordem: o típico em número grande (22 px, 700); "9 em cada 10 até {valor}"; "média {valor}" em letra menor e apagada; e a quantidade ("N tarefas"). A média nunca é o número grande. Com menos de 10 tarefas, a linha mostra só o típico e a quantidade [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-4** — "Gasto nas dez mais caras" (ou "Gasto nas {n} mais caras", quando há menos de 10) mostra a parte do gasto total que fica nas mais caras, em %, e o valor em US$ de um sobre o outro. A frase "Uma execução que serviu a duas tarefas conta nas duas." aparece em "Como contamos" e na lista do gasto. O custo de cada tarefa é a soma das execuções dela, com o mesmo preço do resto do FinOps [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-5** — "Quanto dura uma execução" é um título só, com três linhas de 36 px: SUPERVISOR, WORKER e SUB-WORKER, cada uma com o típico, o 9 em cada 10, a média e a quantidade de execuções. Os papéis ficam em maiúsculas nos três idiomas [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-6** — "Por factory" é um `details` com uma linha por factory (`porFactory` do contrato): tempo típico, custo típico e tarefas concluídas, que é `tempo.n + semRegistro` (com tempo ou sem registro; a soma das linhas é o número de cima). "Sem factory" (id `sem-factory`, traduzido pela tela) fica por último e a palavra "Factory " sai dos nomes. Abre sozinho a partir de 1200 px; abaixo disso, fechado. O gasto de uma tarefa conta na factory dela, e a linha de cada factory vem do servidor [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-7** — "Abertas agora" mostra quantas tarefas estão abertas e, numa linha 12 px abaixo do nome, "a mais antiga há {n} dias". Só a idade aparece em dias; tempo de execução continua em horas. Tarefas abertas não entram em nenhuma medida de tempo [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-8** — Com menos de 10 tarefas, a linha diz "poucas tarefas" e mostra só o típico e a quantidade; com menos de 10 execuções de um papel, diz "poucas execuções". Em "Por factory", a frase aparece uma vez por linha, sob o custo, em todas as larguras (se só o tempo tem poucas, sob o tempo) [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-9** — Cada medida diz como foi contada e abre a lista das tarefas de onde saiu. A lista vai do maior para o menor, tem tantas linhas quanto a quantidade diz, marca a linha do típico com "típico", tem "Fechar" fixo no alto e fica até a altura da janela menos 32 px. Um clique fora da lista aberta só a fecha, sem disparar o controle que está por baixo; Esc fecha e devolve o foco ao número que a abriu. A lista é modal: enquanto aberta, nada por baixo recebe clique, e o período e a factory não mudam [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-10** — "A conta": o custo das tarefas mais o custo fora de tarefa aparece com o total do FinOps no mesmo período e na mesma factory. Com diferença zero, a linha diz "✓ A conta fecha: ..." e mostra as três parcelas; com diferença, "✕ A conta não fecha: diferença {valor}" [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-11** — Tarefa concluída sem horário registrado aparece em "Sem registro de tempo: {n} tarefas (ver)", com o número abrindo a lista. Ela nunca vira zero nas medidas de tempo [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-12** — Texto em pt, es e en sem nada de português sobrando, com números do idioma (decimal com vírgula em pt e es, com ponto em en) e os três papéis em maiúsculas. Todo texto novo entra em `src/i18n/finops.json` [pedido: "métricas sobre Factories e Tarefas e Execuções"].
- **B-13** — Tamanho e tipo: o bloco tem no máximo 520 px de altura a 1272, 560 a 984 e 950 a 390 (com "Por factory" aberto a 1272). Nenhuma letra tem menos de 12 px. Sem rolagem lateral a 984 e a 390. Claro e escuro por token, sem cor fixa, com contraste de 4,5 para 1 [pedido: "métricas sobre Factories e Tarefas e Execuções"].

## Onde mexer (arquivo e função)
Arquivos fora de `tests/`: 5 (limite de 12): `TempoECusto.tsx`, `tempo-e-custo.css`, `Finops.tsx`, `format.ts`, `src/i18n/finops.json`. Dentro de `tests/`: os quatro e2e, a cena, o unit e o `finops.arquivos`.

1. `src/components/TempoECusto.tsx` (novo): componente `TempoECusto({ bloco, periodo, fabrica })`. As classes são as do molde (`tq`, `tq-topo`, `tq-grade`, `linha`, `nome`, `trilha`, `val`, `det`, `grande`, `fab`, `pe`, `como`), para que o CSS do molde valha como está. A lista é um `<dialog>` dentro do próprio componente; o clique fora é tratado no próprio `dialog` (o nativo não fecha por clique no fundo).
2. `src/components/tempo-e-custo.css` (novo): o `<style>` do molde, sem a linha `/*PAINEL*/`, com as cores em `var(--...)`. Nada de cor fixa.
3. `src/components/Finops.tsx`: uma linha nova entre `.barras-par` e `UltimasOperacoes`: `<TempoECusto bloco={data.tarefas} periodo={…} fabrica={escolhas.filtro.factory} />`. Nenhum estado novo.
4. `src/components/format.ts`: `duracaoTarefa(min: number | null)` (min, ou "N,N h" a partir de 60 min, ou "menos de 1 min", ou "sem dado") e `porcento` re-exportado de `src/lib/numero.ts`. É o único lugar com número (regra do projeto).
5. `src/i18n/finops.json`: as chaves da seção "Textos novos" deste contrato, uma por linha, com pt, es e en.
6. `tests/fixtures/idioma/finops.arquivos`: incluir `src/components/TempoECusto.tsx` (para o teste de idioma varrer o arquivo). Fora de `src/`: só testes.

Pontos fixos de layout (do molde, medidos):
- Três colunas da factory a 390: nome `1fr`, tempo 68 px, custo 100 px (era 84: "poucas tarefas" em pt mede 99 px), concluídas 72 px.
- A 1200 px ou mais, medidas à esquerda e "Por factory" à direita (`.tq-grade` com 700fr e 460fr).
- A 390: nome e número na mesma linha, barra de 8 px embaixo, "Fechar" numa linha só (`white-space: nowrap`, 44 px de altura).

## Textos novos (chave em pt → [es, en]) para `src/i18n/finops.json`
Todas as frases abaixo entram no formato `"Português": ["Espanhol", "Inglês"]`. As que já existem em outros JSON (`Factory`, `Por factory`, `Sem factory`, `Fechar`, `sem dado`, `parcial`, `Tarefa`, `Execução`, `tarefa`, `tarefas`, `execução`, `execuções`, `Total`) **não** entram de novo. Medido com `mede-texto.mjs` a 1272 px, no nome de 190 px (`.barras-nome`), na linha de cima (1190 px) e na coluna de custo de 84 px a 390 (ver "Medidas" abaixo).

- "Quanto leva e quanto custa": ["Cuánto tarda y cuánto cuesta", "How long it takes and what it costs"]
- "{periodo} · {fabrica} · número grande = típico (metade fica abaixo)": ["{periodo} · {fabrica} · número grande = típico (la mitad queda abajo)", "{periodo} · {fabrica} · big number = typical (half falls below)"]
- "todas as factories": ["todas las factories", "all factories"]
- "Como contamos": ["Cómo contamos", "How we count"]
- "Tempo = relógio em que algum agente trabalhou na tarefa, com pausas de até 10 minutos; noite e dia parado não entram. Custo em US$ é estimativa em equivalente de API. Barra: de zero até onde ficam 9 em cada 10; círculo: o típico. O número grande e, na tela larga, a quantidade abrem a lista.": ["Tiempo = reloj en que algún agente trabajó en la tarea, con pausas de hasta 10 minutos; la noche y el día parado no entran. Costo en US$ es una estimación en equivalente de API. Barra: de cero hasta donde quedan 9 de cada 10; círculo: el típico. El número grande y, en la pantalla ancha, la cantidad abren la lista.", "Time = clock time in which some agent worked on the task, with pauses of up to 10 minutes; nights and idle days don't count. Cost in US$ is an estimate in API-equivalent terms. Bar: from zero up to where 9 in 10 fall; circle: the typical. The big number and, on wide screens, the count open the list."]
- "Tempo de uma tarefa": ["Tiempo de una tarea", "Time for one task"]
- "Quanto leva?": ["¿Cuánto tarda?", "How long does it take?"]
- "Custo de uma tarefa": ["Costo de una tarea", "Cost of one task"]
- "Quanto custa?": ["¿Cuánto cuesta?", "How much does it cost?"]
- "Gasto nas dez mais caras": ["Gasto en las diez más caras", "Spend in the top ten"]
- "Gasto nas {n} mais caras": ["Gasto en las {n} más caras", "Spend in the top {n}"]
- "O gasto se concentra?": ["¿Se concentra el gasto?", "Is the spend concentrated?"]
- "Quanto dura uma execução": ["Cuánto dura una ejecución", "How long a run lasts"]
- "Cada papel, na sua própria escala.": ["Cada rol, en su propia escala.", "Each role, on its own scale."]
- "Abertas agora": ["Abiertas ahora", "Open now"]
- "O que ainda não fechou?": ["¿Qué sigue sin cerrar?", "What is still open?"]
- "Sem registro de tempo": ["Sin registro de tiempo", "No time record"]
- "(ver)": ["(ver)", "(see)"]
- "média {valor}": ["media {valor}", "average {valor}"]
- "9 em cada 10 até {valor}": ["9 de cada 10 hasta {valor}", "9 in 10 up to {valor}"]
- "poucas tarefas": ["pocas tareas", "few tasks"]
- "poucas execuções": ["pocas ejecuciones", "few runs"]
- "{n} tarefa": ["{n} tarea", "{n} task"]
- "{n} tarefas": ["{n} tareas", "{n} tasks"]
- "{n} execução": ["{n} ejecución", "{n} run"]
- "{n} execuções": ["{n} ejecuciones", "{n} runs"]
- "a mais antiga há {n} dia": ["la más antigua hace {n} día", "the oldest open for {n} day"]
- "a mais antiga há {n} dias": ["la más antigua hace {n} días", "the oldest open for {n} days"]
- "{a} de {b}": ["{a} de {b}", "{a} of {b}"]
- "Uma execução que serviu a duas tarefas conta nas duas.": ["Una ejecución que sirvió a dos tareas cuenta en las dos.", "A run that served two tasks counts in both."]
- "Custo das mais caras ÷ custo de todas as tarefas concluídas.": ["Costo de las más caras ÷ costo de todas las tareas terminadas.", "Cost of the most expensive ÷ cost of all completed tasks."]
- "Concluídas no período. Relógio em que algum agente trabalhou na tarefa; pausas até 10 min.": ["Terminadas en el período. Reloj en que algún agente trabajó en la tarea; pausas de hasta 10 min.", "Completed in the period. Clock time in which some agent worked on the task; pauses up to 10 min."]
- "Custo inteiro de cada tarefa concluída no período; estimativa em equivalente de API.": ["Costo total de cada tarea terminada en el período; estimación en equivalente de API.", "Full cost of each task completed in the period; API-equivalent estimate."]
- "Execuções cujo último registro caiu no período; pausas até 10 min.": ["Ejecuciones cuyo último registro cayó en el período; pausas de hasta 10 min.", "Runs whose last record fell in the period; pauses up to 10 min."]
- "Sem conclusão registrada. Vale hoje, em qualquer período.": ["Sin cierre registrado. Vale hoy, en cualquier período.", "No completion recorded. Counts today, in any period."]
- "Concluídas sem prova de quando houve trabalho.": ["Terminadas sin prueba de cuándo hubo trabajo.", "Completed without proof of when work happened."]
- "Gasto dentro do período: o das tarefas mais o de fora de tarefa, comparado com o total do FinOps.": ["Gasto dentro del período: el de las tareas más el de fuera de tarea, comparado con el total del FinOps.", "Spend within the period: task spend plus spend outside tasks, compared with the FinOps total."]
- "A conta": ["La cuenta", "The check"]
- "✓ A conta fecha: tarefas {a} + fora de tarefa {b} = {z}, igual ao total do FinOps": ["✓ La cuenta cierra: tareas {a} + fuera de tarea {b} = {z}, igual al total del FinOps", "✓ The check adds up: tasks {a} + outside tasks {b} = {z}, equal to the FinOps total"]
- "✓ A conta fecha: tarefas {a} + fora de tarefa {b} = {z}, igual ao total desta factory": ["✓ La cuenta cierra: tareas {a} + fuera de tarea {b} = {z}, igual al total de esta factory", "✓ The check adds up: tasks {a} + outside tasks {b} = {z}, equal to this factory's total"]
- "✕ A conta não fecha: diferença {dif}": ["✕ La cuenta no cierra: diferencia {dif}", "✕ The check does not add up: difference {dif}"]
- "Típico: metade fica abaixo.": ["Típico: la mitad queda abajo.", "Typical: half falls below."]
- "típico": ["típico", "typical"]
- "Tempo típico": ["Tiempo típico", "Typical time"]
- "Custo típico": ["Costo típico", "Typical cost"]
- "Concluídas": ["Terminadas", "Completed"]
- "Com e sem registro de tempo.": ["Con y sin registro de tiempo.", "With and without a time record."]
- "{nome}: {rotulo}": ["{nome}: {rotulo}", "{nome}: {rotulo}"]
- "Tarefas sem registro de tempo": ["Tareas sin registro de tiempo", "Tasks with no time record"]
- "As tarefas mais caras": ["Las tareas más caras", "The most expensive tasks"]
- "Execuções de {papel}": ["Ejecuciones de {papel}", "Runs of {papel}"]
- "Total: {qtd}": ["Total: {qtd}", "Total: {qtd}"]
- "Tempo": ["Tiempo", "Time"]
- "Custo": ["Costo", "Cost"]
- "({n} sem dado)": ["({n} sin datos)", "({n} with no data)"]
- "menos de 1 min": ["menos de 1 min", "less than 1 min"]

Os papéis SUPERVISOR, WORKER e SUB-WORKER e as unidades "min" e "h" não entram na tabela: são iguais nos três idiomas (o teste de idioma já os aceita).

## Armadilhas
1. **E-LABEL com exceção só no bloco.** `tests/e2e/totais.spec.ts` (E-LABEL) varre o FinOps sem `[data-testid="finops-tempo"]` e `[data-testid="tempo-lista"]`; dentro desses dois, "Custo" e "Gasto" são o rótulo aprovado. O resto da tela segue proibido (`testes.patch`).
2. **Duas linhas "Por factory" na mesma página.** O cartão antigo (`finops-tabela-factory`, de Barras) continua; o do bloco é um `details` dentro de `finops-tempo`. Todo teste desta folha busca dentro de `[data-testid="finops-tempo"]`.
3. **A varredura de idioma (`confereTela`) não abre `details` fechado.** `finops-idioma` FI-1 lê só o texto visível. O teste `tempo-e-custo-idioma` abre "Como contamos", "Por factory" e a lista antes de conferir.
4. **O clique fora não é nativo.** O `dialog` do navegador não fecha no clique no fundo: o componente trata o `click` no próprio `dialog` com a caixa da lista (`getBoundingClientRect`), e cancela o evento para não chegar ao número de baixo.
5. **Números do molde, não da amostra.** O molde (`tests/fixtures/finops-tempo/molde.html`) é desenho: não tem dado real. Os testes usam o formato do contrato de servidor (ver Contexto), com a cena.
6. **Idade em dias, tempo em horas.** `duracaoTarefa` vem de `format.ts`; "a mais antiga há N dias" vem de `dias`. Não misture.
7. **Alvos de 44 px a 390.** Só o número grande é botão; a quantidade vira texto a 390 (sem `button`). Medido no teste.

## Contexto
- Formato: `tarefas` em `GET /api/finops` (`periodo`, `atual` e `porFactory`), e a lista em `GET /api/finops/tarefas?period=intervalo&from=&to=&medida=&factory=` (`{ medida, linhas }`; `factory` só nas listas), como na seção 1 do contrato `cvg/tasks/T-20261222-tempo-e-custo-na-resposta.md`. Tempo em minutos, custo em nanodólares (US$ 1 = 1e9). Medida com `poucas: true` vem sem `p90` e sem `media`. **O contrato está em `draft`**: esta folha depende dele assinado, e a cena segue a seção 1; se ela mudar, muda a cena (`tests/e2e/tempo-e-custo-cena.ts`), não os testes. `GET /api/finops` não recebe `factory` (decisão do coordenador, 24/12): `atual` é o total de todas as factories e, quando o filtro de factory de "Últimas operações" escolhe uma, o bloco lê a linha dela em `porFactory`. A lista é buscada ao clicar num número.
- Depende de `faixa-e-bandeira` (contrato `T-20261222-faixa-e-bandeira.md`, branch `spec/faixa-e-bandeira`, pasta `tres-idiomas-c`): ela mexe em `Finops.tsx`, `Barras.tsx` e `barras.css`. Esta folha entra depois dela. Os testes de `Barras` (BA-*) continuam os da faixa.
- Desenho: `tests/fixtures/finops-tempo/molde.html` (CSS e JS). Não é para refazer: só para copiar classes e frases.
- Medidas de texto já feitas a 1272 px:
  - nomes de 190 px, pt, es, en: "Tempo de uma tarefa" 137, "Gasto nas dez mais caras" 170 (es 185, en "Spend in the top ten" 132); "Quanto dura uma execução" 178 (es 175, en 134); tudo cabe.
  - en "Spend in the ten most expensive" mede 212 e não cabe: troquei por "Spend in the top ten" (ver Dúvidas 3).
  - linha de cima a 1190 px: pt 581, es 602, en 494; cabe com folga nos três.
  - "poucas tarefas" a 84 px: pt 99 (não cabe), es 86 (não cabe), en 63 (cabe). Por isso a coluna de custo vai a 100 px.

## Hooks de teste (o componente expõe exatamente isto)
- `section[data-testid="finops-tempo"]`: o bloco inteiro; `aria-labelledby` aponta para o título.
- `li[data-medida="tempo"|"custo"|"top10"|"abertas"|"semtempo"]`: uma medida. Dentro dela, `.grande` (o número grande, botão na tela larga e a 390 px), `[data-conta]` (a quantidade: botão na tela larga; texto a 390 px) e o `.det` com a média e o 9 em cada 10.
- `li[data-papel="SUPERVISOR"|"WORKER"|"SUB-WORKER"]`: a linha de um papel (dentro do grupo "Quanto dura uma execução").
- `[data-testid="tempo-conta"]`: a linha "A conta fecha" / "A conta não fecha".
- `[data-testid="tempo-semtempo"]`: a linha "Sem registro de tempo".
- `details[data-testid="tempo-fabricas"]`: "Por factory" (aberto a partir de 1200 px). Dentro: `.fab:not(.cab)` por linha, `.nome b` com o nome sem "Factory ", e a última célula de cada linha é a de concluídas.
- `details[data-testid="tempo-como"]`: "Como contamos" (fechado). Dentro: os sete `dt` da explicação.
- `dialog[data-testid="tempo-lista"]`: a lista. Uma só, reusada por todas as medidas. Linhas em `tbody tr` (título na `th`), a do típico com a classe `tipico`, total em `tfoot`, e `[data-testid="tempo-fechar"]`.
- Nenhum `title=` no bloco (o balão nativo não entra). O clique fora da lista é tratado no próprio `dialog`.

## Testes (o que cada arquivo prova)
Arquivos novos em `tests/e2e/` (cada teste sobe o servidor por `start()`; a cena fica em `tempo-e-custo-cena.ts`):
- `tempo-e-custo.spec.ts`: TC-1 (B-1, B-13: ordem na página, altura a 1272, 984 e 390, sem rolagem lateral, letra de 12 px); TC-2 (B-3, B-5: típico, 9 em cada 10, média e quantidade de cada medida e de cada papel, com a conta em comentário); TC-3 (B-4, B-2, B-11: parte das dez mais caras, a conta fecha, sem registro de tempo, o texto de "Como contamos"); TC-3b (B-10: diferença de US$ 0,50 diz que não fecha); TC-4 (B-6, B-8, A-4: ordem das factories, "Sem factory" por último, "poucas tarefas" uma vez, soma de 10); TC-5 (B-7, A-5: abertas, idade em dias, tarefa de 300 h fora do tempo); TC-5b (B-11 legado: "sem dado", nunca zero); TC-7 (B-13: contraste por axe em claro e escuro).
- `tempo-e-custo-listas.spec.ts`: LI-1 (B-9 a 1272 e 984: abre pelo número e pela quantidade, linhas = quantidade, do maior para o menor, "típico" marcado, "Fechar" no alto, altura ≤ janela − 32, Esc devolve o foco); LI-2 (B-9 a 390: só o número grande abre, alvo ≥ 44 px, "Fechar" numa linha, clique fora só fecha e não abre o número de baixo, o período não muda).
- `tempo-e-custo-filtros.spec.ts`: FI-1 (B-1: trocar o período e o filtro Factory de "Últimas operações" muda as medidas sem recarregar; o campo Factory fica como foi escolhido); FI-2 (colisão: resposta atrasada de outro período não aparece).
- `tempo-e-custo-idioma.spec.ts`: ID-1 (B-12: es e en com "Como contamos" e a lista abertos; papéis em maiúsculas; decimal do idioma; nenhuma palavra do português sobrando no bloco).
- `tests/unit/tempo-e-custo.spec.ts` (eval_1): TE-U1 `duracaoTarefa` nos três idiomas (38 min, 59 min, 1,0 h, 91,2 h, menos de 1 min, sem dado); TE-U2 varredura estática do componente e do CSS (sem `toLocaleString`, `toFixed`, `Intl`, `title=`, `dangerouslySetInnerHTML` nem cor fixa).
- `tests/e2e/tempo-e-custo-cena.ts`: não é teste. Única peça que conhece o formato do bloco `tarefas`; é a que muda quando o contrato de servidor chegar.

## Testes antigos
Rodam no fechamento, por quem supervisiona. O WORKER não edita teste.

## Goal
Com o FinOps aberto, em qualquer período e factory, o bloco "Quanto leva e quanto custa" diz quanto leva e quanto custa uma tarefa, onde o gasto se concentra e o que está aberto, e cada número abre a lista que o explica, em português, espanhol e inglês.

## Rótulos
- Quanto leva e quanto custa
- Quanto dura uma execução
- Sem registro de tempo
- Abertas agora
- Como contamos
- poucas tarefas
- A conta fecha

## Bordas
- entrada: factory com 4 tarefas mostra "poucas tarefas" uma vez, com típico e quantidade (tests/e2e/tempo-e-custo.spec.ts)
- legado: resposta sem `tarefas` mostra "sem dado", nunca zero (tests/e2e/tempo-e-custo.spec.ts)
- colisao: resposta antiga de período que chega depois não toma o lugar da atual (tests/e2e/tempo-e-custo-filtros.spec.ts)
- tempo: tarefa aberta de 300 h não muda o típico nem a média; a partir de 60 min, horas (tests/unit/tempo-e-custo.spec.ts)
- falha: n/a — o estado de erro é o da página, que já tem os testes dela
- real: n/a — o repositório é público; a supervisora confere na prévia com os dados do dono depois da entrega

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    timeout 120 npm run typecheck &&
    timeout 120 nice -n 10 npx vitest run tests/unit/tempo-e-custo.spec.ts tests/unit/static.spec.ts --maxWorkers=2; } 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" &&
    npm run build &&
    flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-e-custo.spec.ts tests/e2e/tempo-e-custo-listas.spec.ts tests/e2e/tempo-e-custo-filtros.spec.ts tests/e2e/tempo-e-custo-idioma.spec.ts; } 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, formato de duração nos três idiomas e varredura estática"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-12]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "o bloco no FinOps: período e factory, números e a conta, listas, celular e três idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-13]
    terminal: false
    expected_duration_sec: 300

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

## Papéis
- supervisor: Celina | agentspec:architect:genai-architect
- worker: Teca | especialista-telas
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
