---
id: T-20261222-relatorios-tela
title: "A visão Relatórios da aba Agile, com os seis quadros"
titulo: "Visão Relatórios do Agile"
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
  - src/components/Agile.tsx
  - src/components/ComoTrabalhamos.tsx
  - src/lib/idioma.ts
  - src/lib/relatorios.ts
creates_paths:
  - src/components/Relatorios.tsx
  - src/components/relatorios.css
  - src/i18n/agile-relatorios.json
  - tests/e2e/agile-relatorios.spec.ts
source_note: "F18a relatorios-tela"
created: 2026-12-24T22:38:51Z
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
accepted_at: 2026-12-25T13:39:42Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-relatorios.spec.ts
    - tests/unit/relatorios.spec.ts
signed_off: true
signed_off_by: supervisor:Yara
signed_off_at: 2026-12-25T13:09:25Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4d755b9667c3159aa03478bd02b372a6ee0560243528a87fa1ebcb51b09386e9
accepted_tier: 1
accepted_attempt_id: 1f68505f-cacb-45db-b925-76cec6af8e9f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4d755b9667c3159aa03478bd02b372a6ee0560243528a87fa1ebcb51b09386e9
acceptance_record_digest: sha256:547458815920f3c6f8f33e5c0c9ca4a540cb5d7da90675903f5b14c722d32d4b
---
Papel: worker Nina | especialista-telas; leia a definição dela e atue como tal.

# Visão Relatórios da aba Agile (tela)

## Pedido do dono

- "Precisamos criar uma aba de Agile, onde seja possível ter essa visão de Product Management"
- "Quero isso bem completo"
- "ser muito bonito é fundamental"
- "seis relatórios: histórias em cada situação, entregas por dia, quanto custa cada tamanho, do pedido ao fim, há quanto tempo está aberto e onde está o que falta. Todo gráfico começa no zero e tem a tabela ao lado."
- "eu quero todas ao vivo, com opção de pausar"
- "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"
- "que traduza tudo, menos os inputs do usuário e os traces etc."
- "toda a UI precisa estar de acordo com o padrão numérico"
- "acontece bastante isso no site, já te pedi para resolver"

Esta folha é a tela e a troca das contas de `src/lib/relatorios.ts` para mediana, p90, p99 e o maior (spec v2, `SPEC_F87_RELATORIOS.md`, 24/12/2026 20:00). A folha 1 (contas) já está entregue (PR #430). A rota `/api/agile/trabalho` e a página do épico são da tarefa 282. Base: `painel-v1`.

## Goal

A visão Relatórios da aba Agile: os seis relatórios numa página, em cartões, com os dois gráficos de desenho trocáveis pela tabela. Os três relatórios com mediana (3, 4 e 5) passam a mostrar mediana, p90, p99 e quantos são, e, abaixo de dez casos, o maior no lugar do p90 e do p99. Sem rota nova, sem cor fixa em `.ts` ou `.tsx`.

## Context

- Spec v2: `~/.local/share/agent-observatory-specs/SPEC_F87_RELATORIOS.md`, versão 2. Requisitos R-1 a R-16, aceite A-1 a A-15, decisões D1 a D9, anexos A (arquivos), B (contas), C (tela), E (bordas) e G (provas).
- Já no `painel-v1`: `src/lib/relatorios.ts` (ainda com `mediana` e `noveEmDez`, a trocar), `src/lib/medidas.ts` (`quantil` e `medidas`; `medidas` devolve `casos`, não `n`: use o que existe), a rota `/api/agile/trabalho`, a página do épico e `Barra`, exportada de `src/components/Agile.tsx` (exporte também o tipo `Historia` se precisar).
- `VisoesDaAgile` (em `src/components/ComoTrabalhamos.tsx`) já é uma lista de pares (valor, nome) com o `select.agile-visao`, e `src/components/visoes.css` já existe. Não crie nem copie `visoes.css`: só acrescente a linha de "Relatórios".
- Marcação de referência: `tests/fixtures/agile-relatorios/marcacao-relatorios.txt`. Estrutura, classes, atributos e ordem. Onde ela divergir de `contas.mjs`, vale `contas.mjs`.
- CSS pronto: `tests/fixtures/agile-relatorios/relatorios.css`, copiado inteiro com `cp` para `src/components/relatorios.css`. sha256 `d74fc9aad3459df787515ddd7686cf3c2d29e490c2722e0ecf8385f770df3d1b`.
- Textos prontos: `tests/fixtures/agile-relatorios/agile-relatorios.json`, copiado com `cp` para `src/i18n/agile-relatorios.json`. sha256 `5be0bffb38a7454b9310fc33a69af2f6abf789d12cda9017ebf64c53fe377f71`.
- Cena: `tests/fixtures/agile-relatorios/cena.json`, com `agora` 1798124400000 (24/12/2026 12:00 de Brasília). Números em `tests/fixtures/agile-relatorios/esperado.json` (v2: traz `p90`, `p99` e `maior` nos três relatórios com mediana). sha256 `6687d9f0be120491f8c1e35099667a0a748516f59c1577782916cb1854ae4ae0`.
- Os prontos de `tests/fixtures/agile-relatorios/` são copiados pela supervisora antes do bind. Confira os sha256 acima depois do `cp`. Se algum não bater, pare e registre na entrega.
- Componente `Agile` passa `dados`, `tentar`, `factory` e `cab`. A visão pede `/api/agile/trabalho` com `useBusca` (`src/components/data.ts`), `useLiveCalmo(30_000)` e `useBatida(30_000)`. `agora` é `certo` da rota, nunca `Date.now()`: com a pausa, a idade não anda.
- Os hooks e o relógio são os de hoje no repositório. O cabeçalho (`cab`) é só título, pílula e visões; aqui não há busca nem escolha entre histórias e pontos.
- Regra do "9 em 10" e do p90/p99 (D9): a mesma de `quantil`, em `src/lib/medidas.ts`. Com menos de dez casos, p90 e p99 são nulos e vale o maior (D4).

## Behavior

- **B-1** — A aba Agile tem a visão `visao=relatorios` com seis cartões, na ordem: histórias em cada situação, entregas por dia, quanto custa cada tamanho, do pedido ao fim, há quanto tempo está aberto, onde está o que falta. O botão "Relatórios" fica entre "Linha do tempo" e "Como trabalhamos". [pedido: "Precisamos criar uma aba de Agile, onde seja possível ter essa visão de Product Management"] [pedido: "seis relatórios: histórias em cada situação, entregas por dia, quanto custa cada tamanho, do pedido ao fim, há quanto tempo está aberto e onde está o que falta"] Prova: eval_2 (RL-1).
- **B-2** — "Histórias em cada situação" é um gráfico de 01/12 até agora, com a escala parando em 25. Ao lado: Planejada 4, Esperando 4, Em andamento 4, Concluída 10 (número de agora). Na tabela, 24 linhas: "agora" em cima, 23/12 com 10, 3, 3 e 4, e 22/12 com 9, 4, 0 e 6. O dia 22 tem uma pronta a menos que o dia 21 (10, 2, 0 e 5) porque uma história foi reaberta. [pedido: "histórias em cada situação"] Prova: eval_2 (RL-2). Números de `esperado.json`, `todas.porSituacao`.
- **B-3** — "Entregas por dia" tem 24 colunas na cena, em duas escalas separadas (histórias e pontos). 13/12 tem 2 histórias e 2 pontos; 19/12 e 23/12 têm 1 e 8. A frase diz "Na mediana, 0 histórias por dia; p90 de 1 e p99 de 1,8. Dias contados: 23." Hoje não entra na conta, mas a coluna aparece com a palavra "hoje". Só com a Padaria: 12 colunas, "1 história" e os números de `esperado.json`. Com o primeiro pedido há 60 dias: 31 colunas. Abaixo de dez dias contados, a frase traz "o maior" no lugar do p90 e do p99 (R-15). [pedido: "seis relatórios: histórias em cada situação, entregas por dia, quanto custa cada tamanho, do pedido ao fim, há quanto tempo está aberto e onde está o que falta"] Prova: eval_2 (RL-3). Números de `esperado.json`, `todas.porDia` e `padaria.porDia`.
- **B-4** — "Quanto custa cada tamanho": das prontas de cada tamanho, mediana do custo, p90, p99 e quantas são. Tamanho 1: US$ 0,50, 2 histórias, "o maior US$ 0,60". Tamanho 2: US$ 2,13 (2). Tamanho 3: US$ 2,73, 2 histórias, maior US$ 3,20. Tamanho 5: US$ 7,63, 2 histórias, maior US$ 9,75. Tamanho 8: US$ 14,20, 1 história, maior US$ 14,20: a outra de 8 pontos não tem custo e não entra. Nenhum tamanho tem p90 nem p99, porque nenhum chega a dez. Tamanhos 13 e 21 não aparecem. Tamanho sem custo conhecido não aparece como zero. [pedido: "quanto custa cada tamanho"] Prova: eval_2 (RL-4). Números de `esperado.json`, `todas.porTamanho`.
- **B-5** — "Do pedido ao fim": Todas, com 10 prontas, mediana até 1 d 1 h, p90 até 3 d 19 h, p99 até 7 d 20 h, faixas de 2, 3 e 5. Padaria, com 7 prontas, mediana 23 h e faixas de 2, 3 e 2. Padaria, Horta, Correio e Ateliê mostram "o maior: …" no lugar do p90 e do p99, e embaixo da tabela aparece "Com menos de 10 prontas, no lugar do p90 e do p99 vai o maior tempo.", também no celular. Factory sem nenhuma pronta não tem linha. A linha "Todas" vem primeiro, em negrito; as factories seguem a ordem de `/api/agile`. Com uma factory escolhida, só a linha dela. [pedido: "do pedido ao fim"] Prova: eval_2 (RL-5). Números de `esperado.json`, `todas.doPedidoAoFim` e `padaria.doPedidoAoFim`.
- **B-6** — "Há quanto tempo está aberto": "12 histórias abertas, contadas desde o pedido.", com 3, 2, 5 e 2 nas quatro faixas. A mais antiga é SEM-70, com 23 d 3 h, e o clique abre `/tarefas/70`. Cinco linhas no máximo. [pedido: "há quanto tempo está aberto"] Prova: eval_2 (RL-6). Números de `esperado.json`, `todas.abertas`.
- **B-7** — "Onde está o que falta": sete épicos, de EP-7 ("faltam 13 de 13") a EP-5 ("falta 1 de 1"). EP-8, todo pronto, não aparece. Com dez épicos abertos, aparecem oito. O nome leva a `/agile/epicos/<chave>`, a página da tarefa 282. [pedido: "onde está o que falta"] Prova: eval_2 (RL-7). Números de `esperado.json`, `todas.oQueFalta`.
- **B-8** — Todo gráfico começa no zero: nos gráficos com escala, a linha de baixo diz 0; nas barras, o comprimento começa na mesma margem. "Tabela" existe em dois cartões (1 e 2), funciona com Enter e com Espaço, tem `aria-pressed`, e o `aria-label` diz o relatório: "Tabela: Entregas por dia". Cada cartão é uma `section` com `aria-labelledby` no seu `h2`. [pedido: "Todo gráfico começa no zero e tem a tabela ao lado."] Prova: eval_2 (RL-2 e RL-3).
- **B-9** — Histórias canceladas não contam em nenhum dos seis. As duas canceladas da cena não mudam número nenhum, nem nos dias em que estavam abertas. [pedido: "seis relatórios: histórias em cada situação, entregas por dia, quanto custa cada tamanho, do pedido ao fim, há quanto tempo está aberto e onde está o que falta"] Prova: eval_2 (RL-2 com a cena inteira, incluindo as canceladas).
- **B-10** — Os seis seguem a factory escolhida no alto da página. Com a Padaria: 7 prontas, 2 em andamento, 2 esperando e 1 planejada; a tabela "Do pedido ao fim" tem uma linha só, a dela; em "Onde está o que falta", EP-1 (10 de 33) e EP-2 (5 de 5). [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] Prova: eval_2 (RL-8). Números de `esperado.json`, `padaria.*`.
- **B-11** — Relatório sem o que mostrar diz isso com uma frase, e não com gráfico vazio. Factory sem história: "Ainda não há histórias em Loja Vazia." no lugar dos seis. Sem nenhuma pronta, os relatórios 3 e 4 dizem "Nenhuma história pronta ainda."; sem nenhuma aberta, "Nenhuma história aberta." e "Nenhum ponto aberto.". Com uma história a mais, sem passagem nenhuma, os relatórios 1, 2, 4 e 5 mostram os mesmos números de antes, e as barras continuam lá. [pedido: "acontece bastante isso no site, já te pedi para resolver"] Prova: eval_2 (RL-8).
- **B-12** — Os relatórios se atualizam sozinhos: uma história concluída durante a visita aparece em até 30 s, com a tabela ainda aberta. Com a pausa ligada, nada muda. [pedido: "eu quero todas ao vivo, com opção de pausar"] Prova: eval_2 (RL-9).
- **B-13** — A resposta fica pronta antes de a página pedir. Com a rota respondendo erro, aparece "Não foi possível carregar os dados." com "Tentar de novo", que resolve quando a rota volta. Os dois botões "Tentar de novo" (da rota e de `/api/agile`) são os da aba. [pedido: "acontece bastante isso no site, já te pedi para resolver"] Prova: eval_2 (RL-11, falha e volta). O tempo de 1 s não tem prova aqui (ver Sem prova).
- **B-14** — Tudo segue o idioma e o tema. Os textos vêm de `src/i18n/agile-relatorios.json` (32 textos), e nenhum texto de tela fica em português quando a bandeira é outra. Nome de épico e título de história não são traduzidos. [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."] Prova: eval_1 (`tests/unit/idioma.spec.ts` e `tests/unit/idioma-principal.spec.ts`) e eval_2 (RL-10, três idiomas).
- **B-15** — Os números seguem o padrão numérico do idioma: "US$ 14,20" em português e "US$ 14.20" em inglês. Tudo funciona só pelo teclado. Contraste de 4,5:1 ou mais em todo texto. [pedido: "toda a UI precisa estar de acordo com o padrão numérico"] Prova: eval_2 (RL-10 e RL-2/RL-3 com Enter e Espaço).
- **B-16** — O desenho é o do ensaio: os cartões 1 e 6 ocupam as duas colunas (`rel-largo`), a página não rola para o lado, e em 1272, 984, 390 e 360 px, nos dois temas, nada corta e nenhuma palavra quebra no meio. Os alvos têm 44 px até 1200. Relatório 4 abaixo de 1200 px: as faixas somem e fica só a coluna de números. [pedido: "ser muito bonito é fundamental"] Prova: eval_2 (RL-10, quatro larguras e dois temas).
- **B-17** — Mediana, p90, p99 e o maior são uma conta só (`medidas` de `src/lib/medidas.ts`, D9), usada pelos relatórios 2, 3 e 4 (`porDia`, `porTamanho`, `doPedidoAoFim`). Com menos de dez casos, p90 e p99 são nulos e a tela mostra o maior e quantos são; com dez, o p90 e o p99 aparecem (nascem na décima). `src/lib/relatorios.ts` não exporta mais `mediana` nem `noveEmDez`. Nenhum número que já está no ar muda. [pedido: "seis relatórios: histórias em cada situação, entregas por dia, quanto custa cada tamanho, do pedido ao fim, há quanto tempo está aberto e onde está o que falta"] Prova: eval_1 (`tests/unit/relatorios.spec.ts`, p90 e p99 com `toBeCloseTo`, e o caso de nove e dez prontas) e eval_2 (RL-4 e RL-5).

## Onde mexer

1. `src/lib/relatorios.ts` (já existe): `porDia`, `porTamanho` e `doPedidoAoFim` passam a devolver `medidas(...)` de `src/lib/medidas.ts`, no formato de `medidas`, `{ casos, mediana, p90, p99, maior }`, sem trocar nome (`esperado.json` chama `casos` de `n`; o teste converte). Sem valor, `null` (`porDia` devolve `medidas: null`). `mediana` e `noveEmDez` saem do arquivo. Nenhuma conta de `porSituacao`, `abertas`, `oQueFalta` ou `grade` muda.
2. `src/components/Relatorios.tsx` (novo): a visão. Seis `section.rel-cartao` numa `div.rel`, conforme `marcacao-relatorios.txt`. A conta vem de `src/lib/relatorios.ts`; `tempo` (duração com até duas unidades) já existe em `src/lib/passagens.ts`: importe, não copie nem mude esse arquivo; como em `LinhaDoTempo.tsx`: `tempo(ms, int, (u) => t(u))`.
3. `src/components/relatorios.css` (novo): `cp` do `relatorios.css` pronto, inteiro.
4. `src/i18n/agile-relatorios.json` (novo): `cp` do JSON pronto, já sem a chave "Tabela".
5. `src/lib/idioma.ts`: um `import` e uma entrada em `TEXTOS` com `...agileRelatorios`.
6. `src/components/Agile.tsx`: a linha que troca para a visão `relatorios`, depois de todos os hooks, ao lado da de `como`. Se a 282 deixou `Barra` dentro de `Andamento`, extraia `Barra({ historias, medida })` sem copiar.
7. `src/components/ComoTrabalhamos.tsx`: acrescente só a linha `["relatorios", "Relatórios"]` em `VISOES`, entre "Linha do tempo" e "Como trabalhamos". A lista de pares, os botões e o `select.agile-visao` já existem; `visoes.css` já existe e já está importado. Não copie nada.

Nenhum outro arquivo de produto. `tests/` não é editado pelo executor: `tests/e2e/agile-relatorios.spec.ts` (RL-1 a RL-11) e `tests/unit/relatorios.spec.ts` são escritos pela supervisora e por outro worker antes do bind.

## Bordas

- entrada: épico com `<b>` no nome e com 70 letras; título de história com 100 letras; factory de nome comprido; história sem ponto; `custos` sem a chave da história. (eval_2, RL-8 e RL-10)
- legado: pronta sem `terminadaEm` (fica fora de 2 e 4); duração negativa (fora de 4). (eval_1, tests/unit/relatorios.spec.ts)
- colisao: a 280, a 281 e a 282 mudam `src/components/Agile.tsx` e `src/components/ComoTrabalhamos.tsx` no mesmo dia. Junte o `painel-v1` antes de assinar esta folha e antes de qualquer bind. (src/components/Agile.tsx, src/components/ComoTrabalhamos.tsx; eval_2, RL-1)
- tempo: o primeiro pedido foi hoje (uma coluna só, e a mediana é a de hoje); passagem que termina na meia-noite em ponto; `agora` menor que a última passagem (o relógio do computador volta). (eval_1, tests/unit/relatorios.spec.ts)
- falha: a rota nova responde 500 e `/api/agile` responde bem, ou o contrário; as duas respostas são de momentos diferentes, e uma conhece uma história que a outra não conhece. Não pode quebrar a tela. (eval_2, RL-11)
- real: n/a — a prova com dados de verdade fica fora do repositório, que é público; a conferência é feita à parte, numa cópia do banco, e não entra no eval.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 60 npm run typecheck 2>&1 | tail -40 && timeout 50 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/relatorios.spec.ts 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  cd "$(git rev-parse --show-toplevel)" && timeout 600 npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-relatorios.spec.ts tests/e2e/como-trabalhamos.spec.ts -g "RL-|CT-1 " 2>&1 | tail -40
}
```

## Armadilhas

1. O mock de hoje (`/\/api\/agile(\?.*)?$/`) não pega `/api/agile/trabalho`: a visão precisa do próprio mock em todo teste que abre `visao=relatorios`.
2. As cores moram em variáveis de `.agile`: tudo fica dentro de um `.agile`. A cor do épico só aparece dentro de `[data-cor-epico]`, e não no próprio `.agile`.
3. `globals.css` dá borda a todo `th` e `td`, e `.agile button` zera todo botão. O CSS pronto conta com isso: importe `agile.css` antes de `relatorios.css`.
4. O ID-1 recusa chave repetida entre tabelas. "Tabela" já existe em `src/i18n/detalhe.json`: a cópia de `agile-relatorios.json` não pode repeti-la. Tire a chave dela e use o texto que já existe.
5. Frase com número se testa com cena em que os números parecidos são diferentes (prontas e histórias totais).
6. `Math.min()` de lista vazia dá infinito, e com `NaN` o gráfico some sem erro nenhum. Guardar a lista vazia antes.
7. O repositório é público: só a cena inventada. A prova com dados de verdade fica fora dele.
8. `tempo` já existe em `src/lib/passagens.ts` (veio da 282): use a assinatura dele.
9. `medidas` devolve `casos`, não `n`. Use `casos` na tela e nas frases. `abertas` segue com o seu próprio `n`.

## Mensagens esperadas na base

- Sem `src/components/Relatorios.tsx` e sem a visão: RL-1 falha (vermelho), e o botão "Relatórios" não existe.
- Com a visão e a conta errada (média no lugar de mediana, ou p90 com nove casos): os números de `esperado.json` falham em RL-4 e RL-5.
- Sem a rota 282: a visão não pode rodar; é o motivo de o bind esperar pela 282.

## Sem prova

- Leitor de tela (A-8 de `SPEC_F87_RELATORIOS`): não conferido. O teste cobre aria-pressed, aria-label e a ordem do teclado, não a fala.
- O tempo da resposta com o computador cheio, e o "em até 1 s" depois de ligar o site (A-13): não conferidos.
- A nota do Designer, 9 ou mais (R-16 e A-15): é revisão humana, não teste. Fica na conferência da prévia.
- Dados de verdade: fora do repositório.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, unidade de idioma e de relatorios (textos da visão, contas, p90, p99 e maior)"
    runnable: bash
    check_type: deterministic
    verifies: [B-14, B-17, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build fora da trava e tests/e2e/agile-relatorios.spec.ts (RL-1 a RL-11) contra o servidor compilado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15, B-16, B-17]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 60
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
- supervisor: Yara | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova
- criar ou copiar `visoes.css` (já existe) e voltar a `mediana` ou `noveEmDez` em `src/lib/relatorios.ts`

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes, `src/lib/medidas.ts`

## Open Questions
(none)
