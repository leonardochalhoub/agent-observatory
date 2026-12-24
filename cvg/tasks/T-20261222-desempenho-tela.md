---
id: T-20261222-desempenho-tela
title: "Aba Desempenho: o previsto de cada tarefa contra o que ela levou"
titulo: "Aba Desempenho: o previsto contra o que cada tarefa levou"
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
  - src/components/ThemeButton.tsx
  - src/lib/idioma.ts
  - tests/e2e/casca.spec.ts
  - tests/e2e/menu-390.spec.ts
  - tests/e2e/idioma-seletor.spec.ts
  - tests/e2e/factories.spec.ts
  - tests/e2e/pagina-inicial.spec.ts
  - tests/e2e/traces-tabela.spec.ts
  - tests/e2e/visual-geral.spec.ts
  - tests/e2e/caminho-no-topo.spec.ts
  - tests/e2e/lista-de-tarefas.spec.ts
  - tests/e2e/idioma-do-pais.spec.ts
creates_paths:
  - src/app/desempenho/page.tsx
  - src/components/Desempenho.tsx
  - src/components/desempenho.css
  - src/i18n/desempenho.json
  - tests/e2e/desempenho-tela.spec.ts
  - tests/e2e/desempenho-tela-cena.ts
source_note: "F18a desempenho-tela"
created: 2026-12-24T00:43:50Z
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
    - tests/e2e/desempenho-tela.spec.ts
    - tests/e2e/casca.spec.ts
    - tests/e2e/menu-390.spec.ts
    - tests/e2e/idioma-seletor.spec.ts
    - tests/e2e/factories.spec.ts
    - tests/e2e/pagina-inicial.spec.ts
    - tests/e2e/traces-tabela.spec.ts
    - tests/e2e/visual-geral.spec.ts
    - tests/e2e/caminho-no-topo.spec.ts
    - tests/e2e/lista-de-tarefas.spec.ts
    - tests/e2e/idioma-do-pais.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-24T00:52:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9739059ac1686cd0323fe0b5dc55f881f9f9b98bd769fbd54793378caa6fd361
---
Papel: worker Lia | especialista-telas.

# A página /desempenho: estimativa e realidade de cada tarefa

## Pedido do dono
"Nova spec para nova aba: performance/desempenho/disempeño [...] precisamos aprender lições com tarefas que demoraram demais em relação à complexidade que você vai mensurar. Isso deve ficar escrito em tabelas. para cada tarefa, uma estimativa de esforço e tempo, data e time início e fim, tempo ocioso, testes demais desnecessários, juízes desnecessários para certos processos ou pressa. daí o fluxo é: você compara a sua estimativa com a realidade, e vamos analisar todas as tarefas e as causas das demoras. [...] Uma tarefa que a estimativa é complexa 4 horas, e na realidade foi complexa e 3:45 , faz sentido. Agora uma tarefa que a estimativa seria 5 minutos demorar 2 horas, é estranho" (23/12). O desenho é o da amostra que ele aprovou.

## Behavior
- **B-1** — Aba "Desempenho" logo depois de Factories (`ABAS`), rota `/desempenho`, `h1` e título do navegador "Desempenho". Ao abrir sem parâmetro pede exatamente `/api/desempenho?periodo=mes`, sem `factory=` (nem vazio): é a resposta que o painel deixa pronta. Outro período: `?periodo=<p>`; só com `?factory=` na página soma `&factory=<id>`. Período: botões `periodo-dia|semana|mes|6meses` (`PERIODOS`, classes `filtros` e `periodos`), sem `?periodo=` vale `mes`, a escolha vai para o endereço por `history.replaceState`. Factory: o recorte `<RecorteDaLista />`, com `case "desempenho"` em `alvoDoEndereco` (lista "Desempenho") [pedido: "nova aba: performance/desempenho/disempeño"]
- **B-2** — Quatro cartões `desempenho-comparadas|dentro|acima|causa`. "Comparada" = fechada, com previsto e, se `numeros.base` é "antes", `quando` "antes". 1: `comparadas`; apoio "de N concluídas · N sem estimativa · N estimadas depois" e, se houver, "· N em andamento" (singular: "1 concluída", "1 estimada depois"). 2: % de abaixo+dentro sobre `comparadas`, faixa de 4 fatias e `.contas` na ordem abaixo, passou/passaram, dentro, muito acima. 3: `minutosAcima`, unidades em `<small>`; "em N tarefas · mediana de T" (do excesso das passou e muito acima). 4: nome de `numeros.causa`; "T · P% das horas perdidas" (minutos da causa nas passou e muito acima ÷ `minutosAcima`); a linha da lição (`p.ir`) só existe se alguma comparada "muito acima" exigia lição (`licao.estado` diferente de "nao-precisa"): "N tarefa(s) ainda sem lição" (as "falta") ou "todas com lição escrita". Sem `numeros.causa`: nome "–" e, com `minutosAcima` maior que zero, a linha diz "Sem explicação"; com zero, "sem horas perdidas". O cartão 4 não é botão nem link. `comparadas` 0 mostra "–" nos quatro [pedido: "compara a sua estimativa com a realidade"]
- **B-3** — `p[data-testid=desempenho-frase]`: base "antes" diz "Antes de começar, a Factory acha as tarefas parecidas e prevê o tempo. Aqui o previsto encontra o que aconteceu."; "depois", que as estimativas foram feitas depois das tarefas prontas. `avisos` viram `ul[data-testid=desempenho-avisos]`. Parte `null` diz "não registrado", nunca zero. Sem tarefa: "Nenhuma tarefa neste período."; falha: `<Estado tipo="erro">` com "Tentar de novo" [pedido: "Isso deve ficar escrito em tabelas"]
- **B-4** — Caixa "Tarefas: estimativa e realidade", a regra escrita embaixo, rodapé e uma `table` (frases em Rótulos) com: Tarefa (número, título inteiro, "N pontos · início → fim", factory só sem recorte), Pontos, Estimativa ("antes" só com `quando` "antes", "depois" só com "depois", nulo sem nada, também na Ficha; sem previsto "sem estimativa"), Previsto × real, Tempo real, Resultado, Tempo ocioso (`paradaMin`), Testes a mais ("+`testes.vezes`"), JUÍZES (`juizes`), Causa principal (a de mais minutos, ou "–"), Lição ("escrita", "falta", "não precisa"; aberta ou sem previsto, "–") e a seta. Ordem da tela: muito acima, em andamento (a muito acima primeiro), passou, dentro, abaixo, sem estimativa; no empate, maior `real − previsto`, depois maior real. Mostra 12, com "Ver todas (N)" / "Ver só 12" [pedido: "para cada tarefa, uma estimativa de esforço e tempo"]
- **B-5** — Cabeçalhos com botão: Estimativa, Previsto × real, Tempo real, Resultado, Tempo ocioso. 1º clique maior primeiro, 2º menor (`aria-sort`); Resultado volta à ordem de B-4. Interruptor `role="switch"` "Ver só o que passou" deixa passou e muito acima, também as em andamento [pedido: "vamos analisar todas as tarefas"]
- **B-6** — Selo com glifo e nome: "Abaixo do previsto", "Dentro do previsto", "Passou", "Muito acima", "Não comparável" (sem previsto) ou "Em andamento" (anel girando). A rota dá `resultado` e `vezes` nulos à aberta: a tela calcula `r = round(real*10/previsto)/10` e a regra (|real−previsto|<15 dentro; <0,5 abaixo; ≤1,5 dentro; ≤2 passou; mais, muito acima), e escreve "já em 2,3× o previsto" se r>1; fechada com `quando` "depois" leva "estimada depois". Barra com `role="img"`, razão embaixo ("25×"; 1 casa abaixo de 9,95) [pedido: "a estimativa seria 5 minutos demorar 2 horas, é estranho"]
- **B-7** — Clicar na linha ou na seta abre `tr.desempenho-det`: "Para onde foi o tempo" (Conferindo, Escrevendo, Preparando, Esperando o dono, Parada: barra, tempo, %; "Relógio: T" de `relogioMin`), "Causas" (mais minutos primeiro: nome, minutos, explicação, "de → ate" se houver, "anotada"; "Sem explicação" se `semExplicacaoMin`>0; "T acima do previsto", a soma) e "Ficha": Estimativa (tempo, antes/depois, "teto T", "N pontos: razão", revisões), Parecidas ("268 · 1 ponto", link), Início e fim, Testes, JUÍZES, Lição (frase e "Escrita em X"; "Falta escrever a lição."; o `motivo`; sem previsto, "Sem estimativa não dá para aprender com o tempo.") [pedido: "as causas das demoras"]
- **B-8** — Pela seta, o foco vai ao `h3` "Para onde foi o tempo"; Esc fecha e devolve o foco à seta. `?tarefa=N` abre a linha N (mesmo fora das 12) e a rola ao meio; reage também se o parâmetro mudar com a página aberta [pedido: "Isso deve ficar escrito em tabelas"]
- **B-9** — Três larguras, ver Medidas [pedido: "para cada tarefa"]
- **B-10** — Texto por `t()`, três idiomas, em `src/i18n/desempenho.json` somado em `src/lib/idioma.ts` (chave que já existe em outra tabela não se repete) [pedido: "performance/desempenho/disempeño"]

## Onde mexer (arquivo e função)
- novos: `src/app/desempenho/page.tsx` (`<main><Desempenho /></main>`), `src/components/Desempenho.tsx`, `src/components/desempenho.css`, `src/i18n/desempenho.json`
- `ThemeButton.tsx`: `["Desempenho", "/desempenho"]` em `ABAS` (o `Titulo` sai daí). `Caminho.tsx`: `alvoDoEndereco`. `idioma.ts`: `TEXTOS`

Use: `useBusca`, `useLiveCalmo(30_000)`, `useCaminho().alvo`, `useSearchParams`, `PERIODOS` e `curto` (`lib/indicadores.ts`), `int` e `dataCurta` (`format.ts`), `Estado`, `useIdioma`, `localAtual`; `import type { Desempenho, Linha, Causa } from "@/server/desempenho"`. Tempo é `curto(min * 60_000)`; 0 escreve "0". Em lugar estreito (Estimativa, Tempo real, Tempo ocioso, `.junto`, `.so-pequena` e as cinco partes) o mesmo texto perde o "min" final e ganha dois dígitos quando há horas ("2 h 04", "114 h 24"; "18 min" não muda) e fica numa linha só. Não crie outra conta de tempo.

### Combinado com a folha de Causas e Lições (nomes exatos)
1. `Desempenho.tsx` exporta `Desempenho()`, `NOME_DA_CAUSA: Record<Causa, Chave>` e `EXPLICA_CAUSA: Record<Causa, Chave>`. Os controles ficam em `div.desempenho-controles`, onde a outra folha põe o trilho de visões (agora só o interruptor, à direita). Nenhum botão ou link para Causas ou Lições.
2. `desempenho.css`: `desempenho-cartao`, `desempenho-selo[data-resultado]`, `desempenho-caixa` (`> header` com `h2` e `p`), `desempenho-tabela` (colunas em `--cols`), `desempenho-lin`, `desempenho-det`, `desempenho-abre`, `desempenho-proporcao > i` (barra), `desempenho-vazio`, `desempenho-pe`.
3. A linha é `tr[data-tarefa="<número>"]` e `/desempenho?tarefa=<número>` a abre (quem leva mantém `periodo` e `factory`).

### Marcação que os testes leem
Células: `td.c-t c-e c-p c-b c-rr c-s c-o c-te c-j c-c c-l c-a` (nessa ordem, 12, com os mesmos nomes nos `th`). Também: `.desempenho-razao`, `.desempenho-parte[data-parte="conferindo|escrevendo|preparando|esperando|parada"]`, `ul.desempenho-causas li b`, `.desempenho-pr` com `.trilha .r1 .r2 .traco .fim`, `.desempenho-so i`, `.desempenho-cartao` com `strong` (classes `maior` no 3º e `texto` no `strong` do 4º) e `p` (o 4º tem dois: o segundo é `p.ir`), `.contas > span` (4), `.junto`, `.so-pequena`, `.fac`. Seta: nome "Abrir|Fechar detalhes da tarefa N" e `aria-expanded`.

## Medidas
- Variáveis em `.desempenho` (claro, escuro): grafite `#52525b,#a1a1aa`; tom-1 `#3f3f46,#d4d4d8`; tom-3 `#82828c,#74747d`; passou `#a0268a,#e79bd6`; acima `#7a0f66,#ff5cc8`; no-acima `#fff,#18181b`; aberta `#f4f4f5,#202024`; fio `#d4d4d8,#27272a` (`light-dark`). `--trilho`, `--pino`, `--no-pino` já existem.
- Cartões: 4 colunas, vão 12; respiro 12/16/14, raio 12; `h2` 13/18 peso 500; número 32/40 peso 700 (o 3º, classe `maior`, 40/44; o 4º, classe `texto`, 18/24); apoio 12/16.
- Interruptor 36×20, bolinha 14. Caixa raio 12; título 16/22. Linha ≥64; título 14 peso 600. Colunas ≥1200: `minmax(0,1fr) 58 78 176 72 150 62 54 54 124 88 44` px.
- Barra (`.desempenho-pr`, 18 de alto): `.trilha` 8 (raio 4); `.r1` grafite 10 de alto, do zero; `.traco` 2×18 em ink a 40% (escala 0 a 2,5×); `.r2` depois do traço, na cor do resultado; acima de 2,5× fechada, `.fim` com "»". Aberta termina em degradê de 14. Sem previsto: trilho tracejado, sem traço.
- Selo 24 de alto, raio 12, 12 peso 600: dentro fundo `--trilho`; abaixo e sem, contorno 1,5 grafite; passou contorno 1,5 passou; muito acima cheio `--acima`; andamento contorno `--run-t`.
- "depois" na Estimativa: linha própria sob o tempo, contorno 1 tracejado, raio 5, respiro 0/6, 12/16 (`display: block; width: fit-content`; com `display: table` herda `border-collapse` e perde o respiro).
- Seta 32×32. Partes: `118px 1fr 90px 38px`, barra 8. Aberta: 3 áreas (tempo | causas em 2 colunas; ficha embaixo em 2 colunas).
- ≤1199,9: cartões 2×2, número 28 (3º 34); colunas `minmax(0,1fr) 176 156 72 156 56` (somem Pontos, Estimativa, Tempo real, Testes, JUÍZES, Lição); sob a barra `.junto` "5 min → 2 h 04"; pontos num chip 22 junto do título; seta 44×44; causas em 1 coluna. 700 a 960: colunas `minmax(0,1fr) 140 150 62 110 56`.
- ≤699,9: cartões com vão 8 e respiro 10/12/12; `thead` de 1×1 sem nada no Tab: o `th` com botão tem também um `span.th-nome` (escondido acima disso); aqui o botão é `display: none` e o span aparece, para o leitor de tela; a linha vira cartão `minmax(0,1fr) 44px`: título e seta; selo + "5 min → 2 h 04" (`.so-pequena`); barra na largura toda; somem ocioso e causa. Número 26 (3º 28). Aberta em 1 coluna. Sem rolagem para o lado.
- Botões da página: `text-rendering: inherit; letter-spacing: inherit`. `globals.css` estiliza `th, td` (borda, respiro), `h2/h3` e `button`: desfaça com seletor mais específico.

## Context
Testes no repositório: `tests/e2e/desempenho-tela.spec.ts` (DT-1 a DT-8) e `desempenho-tela-cena.ts`. Antes desta folha entram a da rota (`/api/desempenho`, `src/server/desempenho.ts`) e a da barra com oito abas; não mexa na barra. Testes antigos ajustados só na lista de abas (entra "Desempenho" depois de "Factories"): `casca` (linhas 8, 38 e 102), `menu-390` (6 e 25), `idioma-seletor` (as 3 listas `ABAS`), `factories`, `pagina-inicial`, `traces-tabela`, `visual-geral`, `caminho-no-topo` (3 listas; e CM-3, CM-4 e CM-6 contam posição, que anda uma casa), `idioma-do-pais` (20, agora pelo endereço da aba) e `lista-de-tarefas`. O `eval_2` roda só a folha, `casca` e `idioma-seletor`; os outros rodam uma vez, no fechamento.

## Goal
O dono abre Desempenho e vê quanto se previu, quanto levou e por que passou.

## Mensagens esperadas na base
Esperado (o vermelho sai da assinatura): typecheck verde; DT-1 a DT-8, `casca` e `idioma-seletor` vermelhos por não haver `/desempenho` nem a oitava aba.

## Rótulos
Frases exatas (os testes comparam):
- frase com base "depois": "Ainda há poucas tarefas estimadas antes de começar: a conta usa estimativas feitas depois das tarefas prontas."
- avisos, na ordem: "Não há registro de estimativas neste computador." · "Linhas do registro de estimativas que não puderam ser lidas: {n}." · "Tarefas sem registro da espera pelo dono: {n}. Nelas o tempo real é o relógio inteiro."
- regra sob o título: "Dentro do previsto: até 1,5× ou menos de 15 min de diferença. Passou: até 2×. Muito acima: mais de 2×. Abaixo: menos da metade." Legendas: "é o previsto" (cabeçalho da barra) e, no celular, "O traço em cada barra é o previsto."
- rodapé: "Horários de Brasília (UTC−3). Tempo real não conta a espera pelo dono." Vazio com o interruptor ligado: "Nenhuma tarefa passou do previsto." + "Desligue “Ver só o que passou” para ver as outras."
- cartões: "Tarefas comparadas", "Não passaram do previsto", "Horas perdidas acima do previsto", "Causa que mais pesa", "sem horas perdidas", "nenhuma tarefa passou"
- causas, quando não há: "As causas saem quando a tarefa termina." · "Sem estimativa não dá para dizer o que passou." · "Nada a explicar: não passou do previsto."
- ficha: "revista em {data}: {tempo}, {motivo}" · "nenhum repetido sem mudar o código" ou "repetidos sem mudar o código: {n}, em {tempo}" · JUÍZES "nenhum" ou o número · lição sem `motivo`: "Sai no fim da tarefa." (aberta), "Só é exigida quando passa muito do previsto." (passou), "Não precisa: não passou do previsto." (resto) · fim: "ainda não terminou"

Termos que saem iguais na aba inteira (pt | es | en):
| previsto | previsto | estimate |
| teto | tope | cap |
| real | real | actual |
| parada | parada | idle |
| conferência | comprobación | check |
| vaga | turno | slot |
| Dentro do previsto | Dentro de lo previsto | On estimate |
| Passou | Se pasó | Over |
| Muito acima | Muy por encima | Far over |
| lição | lección | lesson |
| Desempenho (aba) | Desempeño | Performance |
| JUÍZES (coluna e ficha) | JUECES | Judges |

Papel vai sempre em maiúsculas, escrito assim no texto: sem `text-transform` nem `capitalize`.

| causa | nome (pt / es / en) | explicação em português |
|---|---|---|
| vaga | Esperou vaga ou memória / Esperó turno o memoria / Waited for a slot or memory | A máquina estava cheia e a tarefa ficou na fila. |
| parada | Ficou parada / Se quedó parada / Sat idle | Mais de 10 min sem ninguém trabalhando nela. |
| outra | Esperou outra tarefa / Esperó otra tarea / Waited for another task | Só podia seguir depois que outra terminasse. |
| juiz | JUIZ desnecessário / JUEZ innecesario / Unneeded judge | Um JUIZ rodou numa tarefa sem risco. |
| testes | Testes demais / Demasiadas pruebas / Too many tests | Repetidos sem nada mudar, ou longos demais para o pedido. |
| preparo | Refeita por preparo / Rehecha por la preparación / Redone: setup | O contrato, o teste ou o ambiente estava errado. |
| codigo | Refeita por código / Rehecha por el código / Redone: code | O WORKER errou e o ciclo voltou. |
| pressa | Pressa / Prisa / Rush | Começou sem estimativa, sem contrato ou sem ensaio. |
| escopo | Escopo cresceu / El alcance creció / Scope grew | Nasceram partes novas depois de começar. |
| partes | Muitas partes, uma a uma / Muchas partes, una a una / Many parts, one by one | Cada parte passou sozinha pela conferência inteira. |
| ferramenta | Ferramenta quebrada / Herramienta rota / Broken tool | Defeito da Factory, do Orca ou da máquina. |

## Bordas
- entrada: `?tarefa=` que não é número é ignorado; título de 130 letras quebra, não corta (tests/e2e/desempenho-tela.spec.ts, eval_2)
- legado: espera não registrada e estimativa feita depois (tests/e2e/desempenho-tela.spec.ts, eval_2)
- colisao: tarefa em andamento já muito acima entra na ordem e no filtro, fora dos números (tests/e2e/desempenho-tela.spec.ts, eval_2)
- tempo: troca de período pede de novo; aberta sem fim diz "agora" (tests/e2e/desempenho-tela.spec.ts, eval_2)
- falha: rota com erro mostra "Tentar de novo"; arquivo ausente vira aviso (tests/e2e/desempenho-tela.spec.ts, eval_2)
- real: página de produção com a resposta no formato da rota, a 1248, 984 e 390 (tests/e2e/desempenho-tela.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e a tabela de idiomas
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/desempenho-tela.spec.ts && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts
}
# eval_2: a página e a aba
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/desempenho-tela.spec.ts tests/e2e/casca.spec.ts tests/e2e/idioma-seletor.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a página compila e a tabela de idiomas fecha"
    runnable: bash
    check_type: deterministic
    verifies: [B-10]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "aba, filtros, números, tabela, linha aberta, três larguras e três idiomas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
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

## Não faça nesta folha
- editar qualquer teste; campo que a rota não dá (equipe, título das parecidas)
- biblioteca de tela; gráfico que não começa em zero; falta de registro escrita como zero
- tocar em `src/server/*`, `src/app/api/*`, `src/app/globals.css`, `src/lib/indicadores.ts`, os testes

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
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
