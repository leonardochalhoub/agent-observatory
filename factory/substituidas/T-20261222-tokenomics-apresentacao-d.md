---
id: T-20261222-tokenomics-apresentacao-d
title: "Tokenomics: baixar a aba como apresentação, deitada ou em pé"
titulo: "Tokenomics: apresentação para baixar"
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
  - src/app/tokenomics/page.tsx
creates_paths:
  - src/lib/apresentacao.ts
  - src/components/tokenomics/apresentacao.tsx
  - src/components/tokenomics/apresentacao.css
  - src/i18n/apresentacao.json
source_note: "F18a tokenomics-apresentacao"
created: 2026-12-25T09:24:27Z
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
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Bianca
signed_off_at: 2026-12-25T12:01:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ea174dee3dd1ab7b37850ae133e880b6682f1db17ec0ae8636cf897a3a2f7b08
---
Papel: worker Caio | especialista-telas.

# Tokenomics: baixar a aba como apresentação, deitada ou em pé (tarefa 293, parte 5)

## Success Criteria

```bash
# eval_1: tipos e unidade do gerador (src/lib/apresentacao.ts). Até 2 min.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 75 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 45 npx vitest run tests/unit/tokenomics-apresentacao.spec.ts 2>&1 | tail -40
}
# eval_2: telas. O build roda fora da trava; a trava só em volta do playwright. O arquivo novo roda sozinho primeiro;
# depois, só os casos da barra que o botão mexe (TA-3 e TF-4), um arquivo por vez.
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock bash -c 'set -o pipefail; npx playwright test tests/e2e/tokenomics-apresentacao.spec.ts 2>&1 | tail -60 && npx playwright test tests/e2e/tokenomics-acertos.spec.ts -g "TA-3" 2>&1 | tail -40 && npx playwright test tests/e2e/tokenomics-filtros.spec.ts -g "TF-4" 2>&1 | tail -40'
}
```

## Pedido do dono
"um botão bonito que baixa o conteúdo da aba como uma apresentação em HTML+JavaScript autocontida, linda, e pede para escolher entre deitado ou em pé" (pedido na conversa de 25/12, tarefa 293).

"Sim, construa" (o dono viu a amostra aprovada e liberou a construção).

Trechos do pedido, da spec aprovada (R-17, R-18, A-8), da direção do Designer e das regras da tarefa:
- A aba Tokenomics DEVE ter um botão que pergunta “deitado ou em pé”
- pede para escolher entre deitado ou em pé
- baixa a apresentação em slides do que está na aba, com o período, a factory e o idioma escolhidos
- um único arquivo HTML que abre sem internet, e NÃO DEVE ser enviada a lugar nenhum
- De 8 a 10 slides, uma mensagem cada
- dado que não existe aparece no slide como “sem dado”, nunca zero
- Onde houver mediana, mostre p90, p99 e n (com n<10 só mediana, maior e n)
- Comparação com equipes segue a spec da tarefa 295 (férias, contratação e espera descontadas) ou sai marcada “conta em revisão”
- avançam com o teclado e com o toque
- nenhum conteúdo sai cortado
- Nasce no tema e idioma da aba, com botões de tema e idioma (pt, en, es embutidos).
- 4,5:1 texto, 3:1 gráficos
- Nome tokenomics-AAAA-MM-DD-deitado.html (ou -em-pe)
- rótulo em linha própria, valor à direita na linha de baixo junto da barra
- Em pé no computador: rodapés e legendas com 12 px reais a 1272×649
- quadro “Hora do dia” na altura do texto
- botão “Mais” (44 px) com tema, idioma e Baixar, se recolhidos
- os números que a aba tem não podem sair como sem dado
- um botão bonito
- 12 px reais
- nota do Designer: item 1
- nota do Designer: item 2
- nota do Designer: item 3
- nota do Designer: item 4
- nota do Designer: item 5
- nota do Designer: item 6
- nota do Designer: item 7
- nota do Designer: item 8

Fonte: SPEC_F91_TOKENOMICS_TEMPO.md, R-17 e R-18, A-8 e A-9, D11 (fora do repositório); REVISAO_DESIGNER_F91_APRESENTACAO.md, a direção (itens 1 a 8) e a terceira nota, que entra nesta construção (fora do repositório). A amostra aprovada também fica fora do repositório: é código de partida de estrutura e de CSS. Nenhum número, nome, título ou texto de dado dela entra em código, teste, contrato, commit ou relatório.

**Molde de desenho (comece por ele):** `tests/fixtures/apresentacao-molde.html` traz o CSS, a casca (barras, grade, diálogo interno) e as funções de slide e de navegação da amostra aprovada, sem dados nem textos. Copie o desenho dele para o gerador, trocando: cores literais pelos tokens recebidos (nomes `--bg`, `--ink` etc. podem ficar, com o valor vindo de `tokens`); `innerHTML` e `outerHTML` por texto montado no gerador; `paisagem`/`retrato` por `deitado`/`em-pe` em `data-orient`; `DIAS`, `FAC`, `TXT` e totais pela entrada e por `apresentacao.json`. Só leitura: não edite o molde.

## Context
- A aba (`src/app/tokenomics/page.tsx`) tem o `.barra` com os períodos e as datas `#f-de` e `#f-ate`. O botão entra depois delas, no mesmo `div`. A factory já vem resolvida pelo seletor do alto (`factoryDoAlto`, em `filtro.ts`), que não muda.
- O que o render já tem: `dados` (resposta de `/api/tokenomics`), `fabricas` (de `/api/factories`), `c` (de `calc`), `eq` (de `contaDaEquipe`), `e` (período, factory e tarefa), `de`, `ate` e o idioma. A apresentação lê esses valores e não calcula de novo: `calc` não muda, e o arquivo tem os mesmos números da aba (A-8).
- Cores: a aba usa os tokens `--tk-paper`, `--tk-card`, `--tk-ink`, `--tk-muted`, `--tk-team`, `--tk-fact`, `--tk-me`, `--tk-line` e `--tk-fora` (em `src/components/tokenomics.css`), que trocam com `data-theme`. Na hora do download, o componente lê os valores com `getComputedStyle` num elemento oculto de classe `tk`, uma vez com `data-theme="light"` e outra com `"dark"`, e o remove. O gerador só copia esses valores para o `:root` do arquivo. Nenhum literal de cor em `.ts`, `.tsx` ou `.css`.
- Entrada do gerador, `EntradaApresentacao`: a forma do `ENTRADA` em `tests/unit/tokenomics-apresentacao.spec.ts` é o contrato do tipo. Campos: `geradoEm`, `de`, `ate`, `periodo`, `factory` (`null` = todas), `tema`, `tokens` (`claro` e `escuro`), `total`, `tres` (`agentes`, `bots`, `aberto`), `custo` (`total`, `bots`, `factorias`, `ligado`, `tarefas`), `factorias` (`nome`, `horas`, `custo`, `tarefas`), `bots` (`horas`, `custo`), `dias` (`dia`, `agente`, `relogio`), `horaDoDia` (24 números ou `null`) e `equipe` (`pessoas`, `provavel`, `faixa`). Ausência é `null`.
- Textos: a tabela nova é `src/i18n/apresentacao.json`, no formato `"Português": ["Espanhol", "Inglês"]`, com chaves só dela (a varredura de ID-1 exige chave única entre arquivos). Ela entra em `TEXTOS` no próprio componente, como `src/components/format.ts` faz com `tokenomics.json`; `src/lib/idioma.ts` não muda. Rótulos já existentes (`Semana`, `Sem factory`, e os de período) vêm de `TEXTOS`, com as três línguas.
- Números: `numero`, `horas` e `dolar` de `src/components/format.ts`. `numero` lê o idioma global (`localAtual`). O gerador troca com `define(idioma)` para cada um dos três idiomas do arquivo e restaura o idioma da aba no `finally`.
- Mediana, p90 e p99: `medidas()` de `src/lib/medidas.ts`, que já existe e tem p90 e p99 só a partir de dez casos. Não criar outra função.
- Equipe: a tarefa 295 não está aceita, então os slides de 3, 8 e 20 pessoas saem com "conta em revisão" (B-8).
- Segurança do gerador: `src` não pode ter `innerHTML`, `dangerouslySetInnerHTML`, `exec(` nem `shell:` (`tests/unit/static.spec.ts` lê todo `src`). O HTML é montado como texto com escape de `&`, `<`, `>`, `"` e `'`, e o JS embutido clona nós (`cloneNode`) para a grade; sem `innerHTML`, `document.write` nem `fetch`. Todo texto de dado entra escapado.
- Seletores fixos para os testes: `data-testid` `baixar-apresentacao` (botão), `baixar-ir` (confirmação), `custo-linha`, `custo-rotulo`, `custo-valor`, `hora-caixa` e `tempo-sem-dado`. No arquivo: `section.slide` com `data-l` (`pt`, `en`, `es`), a classe `on` no slide visível, `.stage` no palco com a escala, `#contador` (texto `n / 10`), `#grade` e `#gradeGrid .mini`. Cada slide é `<section class="slide" data-l="pt" ...>`, nessa ordem de atributos.

## Behavior
- **B-1** — A aba tem o botão "Baixar apresentação" na barra, à direita de `#f-ate`. Ele tem 36 px de altura em 1272 e 44 px abaixo de 1200; sem espaço, desce inteiro. [pedido: "A aba Tokenomics DEVE ter um botão que pergunta “deitado ou em pé”"] Prova: TP-1 (eval_2).
- **B-2** — O botão abre um diálogo com duas opções grandes, com miniatura: "Deitado · 16:9 · para tela e projetor" (padrão, marcada) e "Em pé · 9:16 · para celular". A linha do que será baixado mostra período, factory e idioma. Há a nota "O arquivo é salvo no seu computador e não vai a lugar nenhum.". O foco fica preso no diálogo, Esc fecha e o foco volta ao botão. No celular as opções empilham. [pedido: "pede para escolher entre deitado ou em pé"] Prova: TP-1 (eval_2).
- **B-3** — O arquivo sai do que a aba já calcula (`calc`, `contaDaEquipe`, `dados`, `fabricas`). O período, a factory e o idioma escolhidos aparecem na capa. [pedido: "baixa a apresentação em slides do que está na aba, com o período, a factory e o idioma escolhidos"] Prova: TP-U1 (eval_1) e TP-2 (eval_2).
- **B-4** — O arquivo é um único HTML, autocontido: CSS e JS embutidos, sem link externo, sem script com `src`, sem `fetch`, sem fonte de rede. Abre por `file://` com a rede desligada e não faz pedido para fora. Todo texto de dado sai escapado. [pedido: "um único arquivo HTML que abre sem internet, e NÃO DEVE ser enviada a lugar nenhum"] Prova: TP-U5 e TP-U6 (eval_1), TP-2 (eval_2).
- **B-5** — Dez slides, na ordem da amostra aprovada: capa, total, três tempos, custo, factories, dia da semana e hora, equipe, descontos, o que a conta não prova, fontes. Cada slide tem uma mensagem. A capa traz período, factory e data dd/mm/aaaa. O rodapé traz as fontes e quando foi gerado. A estimativa vem tracejada e com a palavra "estimativa". [pedido: "De 8 a 10 slides, uma mensagem cada"] Prova: TP-U1 e TP-U10 (eval_1).
- **B-6** — Dado que não existe aparece como "sem dado", nunca como zero. Isso vale para a hora do dia sem `horaDoDia`, para factory sem horas e para os três tempos. [pedido: "dado que não existe aparece no slide como “sem dado”, nunca zero"] Prova: TP-U2 (eval_1).
- **B-7** — Onde houver mediana, o slide mostra p90, p99 e n, pela `medidas()` de `src/lib/medidas.ts`. Com n menor que 10, só a mediana, o maior e n. [pedido: "Onde houver mediana, mostre p90, p99 e n (com n<10 só mediana, maior e n)"] Prova: TP-U3 (eval_1).
- **B-8** — Os três slides de equipe (3, 8 e 20 pessoas) saem com "conta em revisão", porque a tarefa 295 não está aceita. Nenhum desconto de férias, contratação ou espera é aplicado. [pedido: "Comparação com equipes segue a spec da tarefa 295 (férias, contratação e espera descontadas) ou sai marcada “conta em revisão”"] Prova: TP-U4 (eval_1).
- **B-9** — O arquivo navega por setas, PgUp e PgDn, Espaço, Backspace, Home, End, F (tela cheia), Esc, G (grade) e número seguido de Enter. Desliza no toque. Os botões têm 44 px. `#contador` diz `n / 10` com `aria-live`. O hash muda com o slide e cada slide tem título próprio. [pedido: "avançam com o teclado e com o toque"] Prova: TP-3 (eval_2).
- **B-10** — Dois formatos fixos, deitado 1920 × 1080 e em pé 1080 × 1920, escalados com letterbox. Nenhum conteúdo sai cortado. [pedido: "nenhum conteúdo sai cortado"] Prova: TP-U12 (eval_1) e TP-4 (eval_2).
- **B-11** — O arquivo nasce no tema e no idioma da aba. Traz botões de tema e de idioma (pt, en, es), com os três idiomas embutidos. [pedido: "Nasce no tema e idioma da aba, com botões de tema e idioma (pt, en, es embutidos)."] Prova: TP-U9 (eval_1) e TP-5 (eval_2).
- **B-12** — As cores do arquivo são os tokens da aba, lidos nos dois temas. Nenhuma cor literal entra em `src`. Texto e rótulo têm 4,5:1 contra o fundo; gráfico, 3:1. [pedido: "4,5:1 texto, 3:1 gráficos"] Prova: TP-U8 e TP-U11 (eval_1) e TP-5 (eval_2).
- **B-13** — O nome do arquivo é `tokenomics-AAAA-MM-DD-deitado.html` ou `tokenomics-AAAA-MM-DD-em-pe.html`, com a data de geração em São Paulo. Não há telemetria. Na impressão, um slide por página. [pedido: "Nome tokenomics-AAAA-MM-DD-deitado.html (ou -em-pe)"] Prova: TP-U7 (eval_1) e TP-2 (eval_2).
- **B-14** — Terceira nota, itens 1 e 2. Slide 4 em pé e no celular: o rótulo fica numa linha própria, o valor na linha de baixo junto da barra, com 48 px à direita para a porcentagem. Slide 3 em pé: "sem dado" numa linha própria, antes da frase. [pedido: "rótulo em linha própria, valor à direita na linha de baixo junto da barra"] Prova: TP-4 (eval_2).
- **B-15** — Terceira nota, item 3. Em pé a 1272 × 649, rodapés e legendas têm 12 px reais. [pedido: "Em pé no computador: rodapés e legendas com 12 px reais a 1272×649"] Prova: TP-4 (eval_2).
- **B-16** — Terceira nota, itens 4 e 5. Slides 6 e 8 em pé: o quadro tracejado não tem a borda inferior cortada. Slide 6 no celular: o quadro "Hora do dia" tem a altura do texto (até 100 px na tela); o resto vai para o gráfico semanal. [pedido: "quadro “Hora do dia” na altura do texto"] Prova: TP-4 (eval_2).
- **B-17** — No celular (até 600 px), o botão "Mais", de 44 px, recolhe tema, idioma e Baixar do arquivo. [pedido: "botão “Mais” (44 px) com tema, idioma e Baixar, se recolhidos"] Prova: TP-4 (eval_2).

- **B-18** — O slide 4 mostra o total, as conversas com os bots e as nas factories com os mesmos números da aba (o `resumo` de `src/lib/gastos.ts`, em nano-dólar; a aba converte por 1e9). Nenhuma das três linhas sai como "sem dado" quando a aba tem o número. [pedido: "os números que a aba tem não podem sair como sem dado"] Prova: TC2-1 (eval_2).
- **B-19** — O slide 3 mostra o tempo de conversa aberta pela mesma conta da aba (`duasContas` em `src/components/tokenomics/horas24-conta.ts`, linha "todas"). Nulo continua "sem dado". [pedido: "os números que a aba tem não podem sair como sem dado"] Prova: TC2-2 (eval_2).
- **B-20** — Com uma factory escolhida, a linha das conversas com os bots não entra no recorte: o slide não mostra número nem zero, diz que os bots não são desta factory. [pedido: "os números que a aba tem não podem sair como sem dado"] Prova: tests/e2e/tokenomics-apresentacao.spec.ts, fotos (fora do eval).
- **B-21** — No slide 6 em pé a 390 px, todas as barras da semana têm a mesma linha de base, todos os rótulos têm a mesma altura e o valor de cada dia ("12,0 h") fica em uma linha. [pedido: "nenhum conteúdo sai cortado"] Prova: TC2-4 (eval_2).
- **B-22** — No diálogo, "Baixar" é o botão preenchido (fundo diferente de "Cancelar") e os dois têm 44 px. [pedido: "um botão bonito"] Prova: TC2-5 (eval_2).
- **B-23** — No arquivo a 390 px, o texto de "Mais" fica centrado na altura do botão, e "Grade" tem a mesma altura de "Mais". [pedido: "um botão bonito"] Prova: TC2-6 (eval_2).
- **B-24** — Deitado a 1272 × 649, o texto dos slides 9 e 10 e o rodapé do slide 7 têm 16 px reais ou mais. [pedido: "12 px reais"] Prova: TC2-7 (eval_2).
- **B-25** — Nota do Designer, item 1: no slide 2, eixo de 0 h no topo, valor em cada barra, dias 21/12 e 22/12; mediana e maior dia em 14 px reais no deitado a 1272. [pedido: "nota do Designer: item 1"] Prova: tests/e2e/tokenomics-apresentacao.spec.ts, fotos (fora do eval).
- **B-26** — Nota do Designer, item 2: no slide 4, sem número vira a frase "custo não separado dos bots neste recorte" em 14 px, com barra hachurada como no slide 3, e só quando de fato não há número. [pedido: "nota do Designer: item 2"] Prova: tests/e2e/tokenomics-apresentacao.spec.ts, fotos (fora do eval).
- **B-27** — Nota do Designer, item 3: no slide 6, dias seguidos sem dado viram uma faixa hachurada única "qui a dom: sem dado"; o rótulo de dia tem 12 px ou mais. [pedido: "nota do Designer: item 3"] Prova: tests/e2e/tokenomics-apresentacao.spec.ts, fotos (fora do eval).
- **B-28** — Nota do Designer, item 4: no slide 7, a faixa mínimo-máximo tem 12 px de largura ou mais, com traço no provável, e os números em 14 px. [pedido: "nota do Designer: item 4"] Prova: tests/e2e/tokenomics-apresentacao.spec.ts, fotos (fora do eval).
- **B-29** — Nota do Designer, item 5: em pé, a fonte-base tem 12 px reais ou mais. [pedido: "nota do Designer: item 5"] Prova: TP-4 (já existente; mantém o mesmo limite).
- **B-30** — Nota do Designer, item 6: no diálogo, os rótulos têm 14 px, a frase da nota ocupa a largura toda e os dois cartões têm a mesma altura. [pedido: "nota do Designer: item 6"] Prova: TC2-5 (cobre só os botões e o fundo; rótulos, frase e cartões ficam pendentes).
- **B-31** — Nota do Designer, item 7: na aba, o botão "Baixar apresentação" fica à direita das datas, com seta, em 36 px (44 px abaixo de 1200). [pedido: "nota do Designer: item 7"] Prova: TC2-8 (cobre seta e altura; título e espaço ficam pendentes: o componente não foi localizado nesta folha).
- **B-32** — Nota do Designer, item 8: no celular, "Grade" e "Mais" têm a mesma altura e 8 px de margem; os rótulos cinza dos slides 3 e 4 têm 14 px. [pedido: "nota do Designer: item 8"] Prova: TC2-6 (cobre altura de Grade e Mais; margem de 8 px e rótulos cinza ficam pendentes).

A seta do botão da aba é um ícone svg (o texto do botão continua exatamente "Baixar apresentação"). O custo do slide 4 usa `resumo(dados.gastos, …)` de `src/lib/gastos.ts`; o tempo aberto usa `duasContas(…).aberta`.

- **B-33** — No slide 6, os valores dos dias não se encostam (folga de 4 px ou mais) e a frase "sem dado" fica abaixo do hachurado, fora dele, deitado a 1272 e em pé a 390. [pedido: "nenhum conteúdo sai cortado"] Prova: TD-1 (eval_2).

## Falta só isto (o resto do código já está na pasta e passa; não reescreva)
- TD-1: em `src/lib/apresentacao.ts`, o slide 6 (`colunasSemana`). A faixa `.faixaSem` passa a ter dois filhos: `<i class="hach">` (só a hachura, na linha das barras) e `<span class="glbl">` com a frase, na linha dos rótulos, sem sobrepor a hachura.
- Os rótulos dos dias não podem encostar, com 7 dias de "124,0 h": deitado, o gráfico semanal pode ocupar a largura toda (o quadro da hora vai para baixo); em pé, reduza o espaço entre colunas e use o menor `--rotulo` que ainda dê 12 px reais. Cada rótulo segue com duas linhas (TC2-4), e o texto com 12 px reais (TP-4).

## Onde mexer (arquivo e função)
1. `src/lib/apresentacao.ts` (novo, puro): `EntradaApresentacao`; `geraApresentacao(entrada, { orientacao })` devolve o HTML; `nomeDoArquivo(geradoEm, orientacao)`; `escapa(texto)`. Monta os slides nas três línguas (dez por língua, uma classe `data-l`), o CSS com os tokens recebidos e o JS embutido (navegação, grade, toque, tema, idioma e impressão).
2. `src/components/tokenomics/apresentacao.tsx` (novo, cliente): botão `baixar-apresentacao`, diálogo com as duas opções, linha do que será baixado, nota, botão `baixar-ir`. Monta a `EntradaApresentacao` a partir de `c`, `dados`, `fabricas`, `eq`, `e`, `de`, `ate` e do idioma; lê os tokens no probe oculto; cria o Blob e dispara o download com o nome de `nomeDoArquivo`. Prende o foco e o devolve ao fechar (B-2). Soma a tabela de `src/i18n/apresentacao.json` em `TEXTOS`, como `format.ts` faz.
3. `src/components/tokenomics/apresentacao.css` (novo): estilo do botão, do diálogo e das miniaturas, só com `var(--tk-*)`.
4. `src/i18n/apresentacao.json` (novo): textos do botão, do diálogo, do arquivo e dos slides, nos três idiomas, com as chaves só dele.
5. `src/app/tokenomics/page.tsx`: importa o componente e o põe na barra, depois de `#f-ate`. Não muda mais nada da página.

## Armadilhas
- A amostra tem dados reais. Nenhum número, nome, título ou texto de dado dela entra em código, teste, contrato ou commit. Os dados dos testes são inventados ("Loja Aurora", "Oficina Norte", e os de `tests/e2e/tokenomics-dados.ts`).
- Nada de caminho pessoal em arquivo do repositório: o repositório é público. A amostra e os documentos da spec não são citados por caminho.
- `numero` e `horas` leem o idioma global. Trocar com `define` para cada língua e restaurar no `finally`; não formatar número à mão.
- Os tokens `--tk-*` só existem dentro de `.tk` e de `#b2q`. O probe oculto precisa ter a classe `tk`, senão `getComputedStyle` devolve vazio.
- `dialog[open]` é o seletor de vários testes da aba (`tokenomics-acertos`, `tokenomics-equipe`). O diálogo novo só fica aberto quando clicado, mas não pode deixar nada aberto ao sair.
- A barra da aba é `position: sticky` e usa `flex-wrap`. O botão entra dentro do `div` dos períodos, para descer com ele em 390 px.
- O arquivo não pode carregar fonte web (Geist e Fraunces são da aba). Usar `system-ui`, para o arquivo abrir sem rede.
- No JS do arquivo, sem `innerHTML`, `exec(` nem `shell:`: `static.spec.ts` lê `src` inteiro, e o texto do gerador está em `src`.
- `src/app/tokenomics/page.tsx` está em outras folhas prontas (ver dúvidas). Mudar só a linha da barra e o import.

## Testes antigos a ajustar
- Busca feita em `tests/e2e` e `tests/unit` de tokenomics: nenhum teste antigo procura o texto "Baixar" nem conta botões da barra. Pelo que a folha troca, dois casos podem quebrar: TA-3 (`tests/e2e/tokenomics-acertos.spec.ts`: sem botão de tema na barra e nada rola de lado a 390 px) e TF-4 (`tests/e2e/tokenomics-filtros.spec.ts`: a barra sem o seletor de factory). Os dois rodam no eval_2 como regressão.
- Se TA-3 ou TF-4 quebrar por causa do botão, ajustar só a expectativa da barra, no mesmo commit, sem apagar o caso.
- Nenhum arquivo de teste antigo é editado pela folha além disso.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do gerador e unidade: dez slides nas três línguas, números da entrada, sem dado, mediana com p90 e p99 a partir de dez casos, equipe marcada, sem rede, escape, nome do arquivo pela data de São Paulo, cores só por token, tema, formato, e nenhuma cor ou innerHTML no código da tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5, B-6, B-7, B-8, B-10, B-11, B-12, B-13]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "o botão e o diálogo na barra; o arquivo baixado abre sem rede com dez slides; teclado e toque; em pé sem corte e com 12 px; idioma e tema do arquivo com contraste 4,5:1; e a barra da aba nos casos TA-3 e TF-4"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-9, B-10, B-11, B-12, B-13, B-14, B-15, B-16, B-17, B-18, B-19, B-20, B-21, B-22, B-23, B-24, B-25, B-26, B-27, B-28, B-29, B-30, B-31, B-32, B-33]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
  required_tools: [git, bash]
  timeout_minutes: 150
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

## Ciclo anterior

- causa: contrato não ligou o arquivo aos gastos e às horas abertas da aba
- correcao: testes exigem os números da aba e os consertos de desenho
- skill: factory

## Goal
Você está na aba Tokenomics, escolhe o período, a factory e o idioma, clica em "Baixar apresentação", escolhe deitado ou em pé e recebe um arquivo HTML que abre sem internet e mostra, em dez slides, os mesmos números da aba.

## Mensagens esperadas na base (antes desta folha)
- `tests/unit/tokenomics-apresentacao.spec.ts`: a importação de `src/lib/apresentacao` falha ("Failed to load url"), e o vitest sai sem nenhum caso. Conferido nesta worktree.
- `tests/e2e/tokenomics-apresentacao.spec.ts`: `playwright --list` lista cinco casos (conferido). Na base, TP-1 a TP-5 param em `abre()`, esperando `data-testid=baixar-apresentacao` (o botão não existe). Previsto, não rodado: o `.next` não existe e o build é do laço, não desta etapa.
- `tests/unit/idioma.spec.ts` fica verde na base e deve continuar assim: `tests/fixtures/idioma/tokenomics-apresentacao.arquivos` não existe ainda. Ele entra junto com os arquivos de tela, porque o teste lê cada arquivo listado e quebraria com ENOENT antes do código (conferido: 12 casos verdes sem o arquivo).
- TA-3 e TF-4 ficam verdes na base, se a barra estiver como em `4b29c6cf`. Previsto, não rodado.

## Bordas
- entrada: factory com marcação no nome, horas nulas e `horaDoDia` nulo caem em "sem dado" e vêm escapados (tests/unit/tokenomics-apresentacao.spec.ts, TP-U2 e TP-U6).
- legado: endereço antigo com `de` e `ate` continua abrindo a aba; o recorte do arquivo é o da página, não um novo (tests/e2e/tokenomics-24h.spec.ts, caso T24-8, fora do eval).
- colisao: o arquivo sai com o idioma e o tema da aba no momento do clique; o que muda depois não altera o arquivo baixado (tests/e2e/tokenomics-apresentacao.spec.ts, TP-5).
- tempo: a capa e o nome usam `geradoEm` da resposta, no fuso de São Paulo, não a hora da máquina (tests/unit/tokenomics-apresentacao.spec.ts, TP-U7).
- falha: n/a — o botão só existe na aba já carregada (a página mostra Carregando ou o erro antes), e o arquivo é montado no navegador, sem gravação no servidor.
- real: a página compilada com dados inventados, em 1272 × 649, 984 × 662 e 390 × 844, nos dois temas e nos três idiomas (tests/e2e/tokenomics-apresentacao.spec.ts, TP-4 e TP-5).

## Rótulos
Textos novos só em `src/i18n/apresentacao.json`, com chaves únicas entre arquivos de `src/i18n`. Rótulos já existentes (`Semana`, `Sem factory` e os de período) reusam `TEXTOS` e não se repetem. Nada tirado de outras telas.

## Papéis
- supervisor: Bianca | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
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
