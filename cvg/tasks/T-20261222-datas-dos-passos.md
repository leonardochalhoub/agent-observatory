---
id: T-20261222-datas-dos-passos
title: "Datas dos passos: dia e hora de Brasília em cada marco"
titulo: "Datas dos passos"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/tarefas.ts
  - src/server/factories.ts
  - src/server/quadro.ts
  - src/server/agile/conversas.ts
  - src/components/format.ts
  - src/components/Quadro.tsx
  - src/components/Tarefas.tsx
  - src/components/Factories.tsx
  - src/components/Conversa.tsx
  - src/lib/factories.ts
  - src/app/globals.css
  - src/i18n/conversa.json
  - tests/e2e/quadro-tela.spec.ts
  - tests/e2e/lista-de-tarefas.spec.ts
  - tests/e2e/dashboard-cena.ts
  - tests/e2e/idioma-principal.spec.ts
  - tests/e2e/conversa-na-tarefa.spec.ts
  - tests/e2e/factories.spec.ts
  - tests/e2e/listas-idioma.spec.ts
  - tests/e2e/numero-na-lista.spec.ts
  - tests/e2e/periodo-tarefas-agile.spec.ts
  - tests/e2e/tira-do-quadro.spec.ts
  - tests/unit/datas-dos-passos.spec.ts
  - tests/e2e/datas-dos-passos.spec.ts
creates_paths:
  - tests/unit/datas-dos-passos.spec.ts
  - tests/e2e/datas-dos-passos.spec.ts
source_note: "SPEC_F78_AO_VIVO parte 5 (R-10 a R-12, anexo B, anexo F item 'As datas')"
created: 2026-12-25T13:20:00Z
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
execution_backend: claude
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/datas-dos-passos.spec.ts
    - tests/e2e/datas-dos-passos.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Mauro | task-architect.

# Datas dos passos: o dia e a hora de Brasília de cada marco, no quadro, em Tarefas, na factory e na linha do tempo

## Pedido do dono
"no kanban e nas tarefas tanto em factories quanto em tarefas, quero que apareça date times utc-3 dos milestones importantes" (23/12, chat do Professor, com foto do quadro). Junto: "a 1272 × 649 o Dashboard não rola e cada coluna mantém os mesmos cartões inteiros" (decisão D12 da spec, medida antes). Retoque pedido na mesma leva: na lista de Execuções, o projeto ("cópia temporária · Claude · …") corta 21 px em todas as larguras.

Esta folha entrega uma função só, no servidor, que diz os cinco marcos de cada tarefa, e as quatro telas e a lista de Execuções que a leem. A amostra (`~/.local/state/obs-232/amostra/datas.js`, `datas.css`) é a referência das medidas; o desenho não se refaz.

## Behavior
- **B-1** — Os cinco marcos (Pedida, Começou, Esperando você desde, Último sinal, Concluída) saem de uma função só, `marcosDaTarefa`, em `src/server/tarefas.ts`. O quadro (`src/server/quadro.ts`), a lista de Tarefas (`/api/tarefas`), a página da factory (`/api/factories`) e a linha do tempo (`/api/agile/historias/<n>`, `src/server/agile/conversas.ts`) usam essa função, sem conta própria [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-2** — Pedida é a hora de criação da tarefa no Orca (`createdAt`). Tarefa planejada sem outro fato mostra só Pedida [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-3** — Começou é o menor entre a primeira passagem para Em andamento (evento `status` com `to` igual a `in_progress`, ou `made` com status `in_progress`) e o `startedAt` do primeiro despacho. Tarefa que foi de Planejada a Concluída sem ninguém trabalhar não tem Começou: o traço [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-4** — Esperando você desde é a última passagem para a espera do dono, e só vale enquanto a espera dura. A regra de quem espera é a de `esperaVoce` em `src/server/quadro.ts`, sem regra nova. Espera de outro (a situação `waiting` sem ser do dono) é Esperando desde, com a mesma hora. Sem passagem gravada, a hora é `espera.instante` do Orca [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-5** — Último sinal é a hora do último comentário de um agente na conversa (autor que não é o dono nem o Orca). Sem comentário de agente, é o `settledAt` do último despacho. Sem nenhum dos dois, nulo [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-6** — Concluída é o `closedAt` de tarefa concluída. Tarefa cancelada não vira Concluída: a hora do fechamento vai para `cancelada`, e a linha do tempo continua dizendo "Cancelada", como hoje [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-7** — Cada data sai no horário de Brasília (UTC−3), com o fuso `America/Sao_Paulo` escrito no código, e no formato `dd/mm hh:mm`. Com o navegador ou o processo em outro fuso (Asia/Tokyo, UTC) o texto é o mesmo. O texto passa por `datas()` do idioma (no inglês, mm/dd, como `dataCurta`). O `title` é "{rótulo} {dd/mm/aaaa hh:mm:ss}, UTC−3" [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-8** — O ano só aparece quando o ano da data não é o do relógio (`agora`, que é o do navegador ou o da hora passada à função). Com o relógio em 2 de janeiro de 2027, as datas de dezembro de 2026 trazem o ano (`23/12/2026 14:07`) e nada quebra a linha [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-9** — Decisão do Designer (25/12, vale sobre o B-9 antigo): o cartão do quadro (`src/components/Quadro.tsx`, `Meta`) mostra, na última linha, antes do "há X" do passo, o rótulo do passo e o dia: "Começou 22/12 · há 3 min" (`data-testid="quadro-marco"` tem "Começou 22/12"; `dd/mm`, com o ano só quando é de outro ano que o relógio). A hora e o fuso vão para a dica: `title` de `quadro-marco`, "{rótulo} {dd/mm/aaaa hh:mm:ss}, UTC−3". A altura do cartão não cresce: a data sai por último, depois de workers, duração e custo; se ainda não cabe, sai da linha (`hidden`) e fica só na dica do cartão. O `title` do `.quadro-desde` não existe quando há marco, para não duplicar a dica. A soma de horas ("26 min") fica como está hoje [pedido: "no kanban e nas tarefas tanto em factories quanto em tarefas, quero que apareça date times utc-3 dos milestones importantes"]
- **B-11** — O nome do bot aparece inteiro, sem reticências, no campo `bot` da linha de meta (`data-testid="quadro-bot"`). A altura do cartão não cresce, e a 1272 × 649 nenhuma coluna perde cartão inteiro: a medida no base é `[2,2,2,0,3]` (ver "Mensagens esperadas na base"). Com o nome inteiro e a data (B-9), cabe o que couber; o que não cabe sai da linha e vai para a dica, nunca para um cartão a mais de altura [pedido: "no kanban e nas tarefas tanto em factories quanto em tarefas, quero que apareça date times utc-3 dos milestones importantes"]
- **B-10** — Em andamento sem ninguém trabalhando (código `sem-sinal`, a regra de `quemTrabalha` que já conta "N sem ninguém") mostra "Ociosa desde" com o Último sinal, ou com Começou se não há sinal. Não se cria outra regra de ociosa [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-11** — O nome do bot aparece inteiro, sem reticências, no campo `bot` da linha de meta (`data-testid="quadro-bot"`). A altura do cartão não cresce, e a 1272 × 649 nenhuma coluna perde cartão inteiro: a medida no base é `[2,2,2,0,3]` (ver "Mensagens esperadas na base") [pedido: "no kanban e nas tarefas tanto em factories quanto em tarefas, quero que apareça date times utc-3 dos milestones importantes"]
- **B-12** — A lista de Tarefas (`src/components/Tarefas.tsx`) tem as colunas Pedida, Começou e Concluída (`data-testid` `tarefa-pedida`, `tarefa-comecou`, `tarefa-concluida`). Cada data tem dia em cima e hora embaixo; o passo que não aconteceu é o traço "–", com o rótulo do passo no `aria-label`. A linha de meta do cartão perde o período, que passa a ser essas colunas. Com o relógio em 2027, a data de 2026 traz o ano e a linha não cresce [pedido: "no kanban e nas tarefas tanto em factories quanto em tarefas, quero que apareça date times utc-3 dos milestones importantes"]
- **B-13** — A página de uma factory (`src/components/Factories.tsx`, `PaginaDaFactory`) tem as mesmas três colunas na lista de tarefas, com a mesma regra e o mesmo formato (`data-testid` `factory-tarefa-pedida`, `factory-tarefa-comecou`, `factory-tarefa-concluida`) [pedido: "no kanban e nas tarefas tanto em factories quanto em tarefas, quero que apareça date times utc-3 dos milestones importantes"]
- **B-14** — A linha do tempo da página da tarefa (`src/components/Conversa.tsx`, o bloco de datas) lista os marcos que aconteceram, em ordem de hora, cada um com o rótulo do passo e a data (`data-testid="datas-marco"`, cada item com `data-passo`). Entre um marco e o seguinte, o intervalo em horas ("1\u00a0h 0\u00a0min depois"). Com Começou e Concluída, "levou X do começo ao fim". Tarefa planejada mostra só Pedida [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-15** — Horas em texto de tela ("cerca de 5.405 h") não quebram antes do "h": o espaço é U+00A0, em `horasDePessoa` (`src/components/format.ts`) [pedido: "cerca de 5.405 h quebra antes do h"]
- **B-16** — Na lista de Execuções, a caixa do projeto (`data-testid="run-projeto"`) não passa da borda do cartão em 390, 984 e 1272 px, e o texto que não cabe segue com reticências e `title` com o texto inteiro (já é assim no base, medido). "cópia temporária" não aparece como nome de projeto: o texto diz "projeto não identificado" (texto novo, nos três idiomas) [pedido: "cópia temporária"]. O corte de 21 px do pedido não foi reproduzido: ver Mensagens esperadas na base
- **B-17** — Os textos novos entram em `src/i18n/conversa.json` como `"Português": ["Espanhol", "Inglês"]`, com os mesmos `{lugares}`, e nenhuma chave se repete em outro JSON de `src/i18n` [pedido: "textos novos nos três idiomas"]
- **B-18** — A 1272 × 649 o Dashboard não rola, e as colunas mostram os mesmos cartões inteiros de antes (B-11). Nada disso muda o desenho além do que B-9 a B-14 pedem [pedido: "a 1272 × 649 o Dashboard não rola e cada coluna mantém os mesmos cartões inteiros"]

## Onde mexer (arquivo e função)
1. `src/server/tarefas.ts`: `marcosDaTarefa(fatos)`, pura, com os campos de `FatosDosMarcos` (`criadaEm`, `concluidaEm`, `cancelada`, `esperaVoce`, `esperando`, `ultimaEspera`, `primeiroAndamento`, `primeiroDespacho`, `ultimoAgente`) e a saída `Marcos` (`pedida`, `comecou`, `esperandoVoce`, `esperando`, `ultimoSinal`, `concluida`, `cancelada`). Uma leitura só de `item_evento`, agrupada por tarefa (`GROUP BY item`, com `json_extract(dados, '$.to')`), alimenta os campos; `tarefasDoOrca` põe `marcos` em cada tarefa. Medir: a leitura custa menos de 50 ms na cópia dos dados do dono (ver Armadilhas).
2. `src/server/factories.ts`: `TarefaDaFactory` ganha `marcos` (função `daTarefa`).
3. `src/server/quadro.ts`: `Cartao` ganha `marco: { passo, em } | null`, com `passo` em `pedida | comecou | esperandoVoce | esperando | ociosa | concluida`; a regra de `sem-sinal` vem de `quemTrabalha`.
4. `src/server/agile/conversas.ts`: `Historia` ganha `marcos` (os mesmos de `marcosDaTarefa`).
5. `src/components/format.ts`: `dataDoMarco(iso, agora)` (B-7, B-8, nulo sem data; o texto passa por `datas()`, como `dataCurta`, e não usa `dataCurta`, que não tem ano), `diaDoMarco(iso, agora)` (B-9, só `dd/mm` com o ano de outro ano), `horasDePessoa` com U+00A0 (B-15) e `subtituloPartes`, em que "cópia temporária" vira "projeto não identificado" (B-16: o cartão de Execuções, `Runs.tsx`, só mostra o que este texto devolve).
6. `src/components/Quadro.tsx`, `Meta`: `quadro-marco` (rótulo e dia, antes do "há") com a dica em `title`; a data sai da linha por último, pela mesma medida que tira workers, duração e custo (B-9, B-10); `quadro-bot` no nome (B-11).
7. `src/components/Tarefas.tsx`: colunas `tarefa-pedida`, `tarefa-comecou`, `tarefa-concluida` (B-12); `tarefa-meta` sem período.
8. `src/components/Factories.tsx`, `PaginaDaFactory`: colunas `factory-tarefa-*` (B-13).
9. `src/components/Conversa.tsx`, `Datas`: lista `datas-marco` com `data-passo` (`pedida`, `comecou`, `esperando-voce`, `esperando`, `ultimo-sinal`, `concluida`, `cancelada`), ordem de hora (B-14).
10. `src/lib/factories.ts`: `TarefaDaFactory` ganha `marcos` (o tipo que a página da factory recebe; B-13).
11. `src/app/globals.css`: `.run-projeto` e a linha dele (`.run-de`) para não passar do cartão (B-16). Só isso.
12. `src/i18n/conversa.json`: os textos novos (B-17).

## Armadilhas
- O `title` do `.quadro-desde` não existe quando há marco: IP-3 lê o `[title]` do meta, e dois títulos no meta fazem o teste falhar no modo estrito. A dica da data fica só em `quadro-marco`.
- Não criar regra nova: "Esperando você" e "sem ninguém" já têm dono (`quadro.ts`, `quemTrabalha`). O "com alguém" do cabeçalho é da mesma conta.
- O cliente formata a data com o relógio da página (`Date.now()`), que o teste fixa com `page.clock`. O servidor manda ISO em UTC e nunca formata a data de tela.
- Fuso: o `Intl` recebe `timeZone: "America/Sao_Paulo"`. Nada de `getHours()` nem de `getTimezoneOffset()`.
- Os nomes `passo` e `marco` servem a tela; "passo" também é o `agora` do cartão (F62, `cartaoDoPasso`). Não misturar: o `agora` some do cartão, a dica o guarda.
- A leitura de `item_evento` é uma consulta agrupada, não uma por tarefa. A lista de Traces já custou 2,3 s por causa de conta refeita a cada pedido: esta folha não pode repetir isso.
- Espaço que não quebra é U+00A0 (`\u00a0`), não U+202F.
- O `Quadro.tsx` não pode mudar o rótulo "N com alguém": é a conta do cabeçalho, e a regra de ociosa vem dela.
- Dado real não entra no repositório: os testes usam "Loja Aurora" e "Bot de engenharia".

## Context
Leitura feita antes de escrever (só leitura): `src/server/tarefas.ts` (`tarefasDoOrca`, `situacao`, `Tarefa`), `src/server/agile/conversas.ts` (`historia`, `Acontecimento`, `comecou`), `src/server/agile/arvore.ts` (`cartaoDe`, `desde`), `src/server/quadro.ts` (`Estado`, `ESTADO`, `quemTrabalha`), `src/components/Conversa.tsx` (`Datas`, `partes`), `src/components/Tarefas.tsx` (`Cartao`, `periodoDe`), `src/components/Factories.tsx` (`PaginaDaFactory`), `src/components/Quadro.tsx` (`cartao`, `resumo`), `src/components/format.ts` (`dataCurta`, `horasDePessoa`), `src/i18n/conversa.json` (as palavras "Pedida · Começou · Esperando desde · Atualizada"), `src/components/Runs.tsx` (`run-projeto`), `src/server/metrics.ts` (`projetoCurto`), `src/server/label.ts` (a "cópia temporária"). A amostra: `~/.local/state/obs-232/amostra/datas.js` e `datas.css`.

Testes novos: `tests/unit/datas-dos-passos.spec.ts` (DP-U1 a DP-U9: a função pura, o texto de data e de horas, e a leitura do banco com `tarefasDoOrca`) e `tests/e2e/datas-dos-passos.spec.ts` (DP-E1 a DP-E7, por rotas mockadas com dados inventados, e a factory e as Execuções pelo servidor com as fixtures). Testes antigos que mudam: `tests/e2e/quadro-tela.spec.ts` ("há 3 min" e "há 12 min" viram o marco), `tests/e2e/lista-de-tarefas.spec.ts` (a meta sem período) e `tests/e2e/dashboard-cena.ts` (o `cartao()` ganha `marco`, derivado do estado). `tests/e2e/idioma-principal.spec.ts` (IP-3: o texto e o `title` do cartão concluído, em inglês e espanhol, com `datas()`).

## Goal
Quem olha o quadro, a lista de Tarefas, a página de uma factory ou a linha do tempo de uma tarefa vê o dia e a hora de Brasília de cada marco, com o nome do passo, e nada da tela muda de tamanho além disso.

## Mensagens esperadas na base
Medido em 25/12 numa cópia de `HEAD` (pasta de medida em `/tmp`, fora da folha), com os testes novos e os quatro arquivos antigos reescritos.
- Unidade (`npm run typecheck` e vitest, eval_1): DP-U1 a DP-U9 vermelhos. `marcosDaTarefa` e `dataDoMarco` não existem (`is not a function`), `marcos` não existe em `Tarefa` (erro de tipo), e DP-U8 acha `5.405 h` com espaço comum.
- Build: `npm run build` cai no base enquanto `tests/unit/datas-dos-passos.spec.ts` existe, porque o `next build` checa os tipos de `tests/`. É vermelho esperado, e o build tem que passar depois da implementação.
- Tela, base com os testes novos: DP-E1, DP-E2, DP-E4, DP-E5 e DP-E6 vermelhos pela falta de `quadro-marco`, `quadro-bot`, `tarefa-pedida`, `factory-tarefa-*` e `datas-marco`. DP-E7 vermelho: "cópia temporária" aparece como nome de projeto em 390 px.
- DP-E3 verde no base (medido só pela contagem; a rodada final no base não foi feita): é a guarda de regressão. Os cartões inteiros por coluna a 1272 × 649 são `[1, 2, 1, 0, 2]` (planejada, andamento, esperando, com erro, concluída), medidos em 25/12. Esse é o `BASE_INTEIROS`; o valor `[2, 2, 2, 0, 3]` de uma medida anterior estava errado.
- LT-2 e QT-1 vermelhos no base só com as expectativas novas (esperado). Com o `HEAD` puro, passam.
- Já vermelhos no `HEAD`, sem relação com esta folha: IP-1, IP-2 e IP-3 (textos em espanhol do quadro e do painel, por exemplo "en la cola" no resumo da coluna).
- QT-5 e QT-10 falharam na primeira rodada porque a cópia usou a árvore de trabalho de `quadro-tela.spec.ts`, que tem a pausa nova de outra folha (`.ao-pausa`, `.quadro-cab .ao-vivo`), inexistente no HEAD. No HEAD puro, passam. Não é desta folha: ver Open Questions, item 8.
- Medida de leitura, 984 × 662, página da tarefa com título de duas linhas: documento de 662 px, sem rolagem; título (`h1`) de 84 px. O 688 px do pedido não se reproduziu com este título inventado. Fica como medida, não como critério.
- Corte de 21 px nas Execuções: não reproduzido. Com a fixture, o excesso do projeto é de 3 px a 390 px. Com um motivo longo e "cópia temporária", o base já põe reticências e `title`. O caso exato do dono precisa do dado real, que não entra no repositório.

- Protótipo na árvore de trabalho, 25/12: DP-E1 a DP-E7 verdes por `-g "DP-E"` (7 de 7, 44 s, build igual ao código).
- Protótipo, rodada dos 25 arquivos antigos (229 casos): 61 linhas vermelhas, 58 casos únicos. Medidos no base (HEAD~1 sem os testes de datas, um arquivo por vez, `-g` pelo título do `--list`): 24 já vermelhos no base (agile-epicos 10, agile-quadro 4, agile-relatorios 1, cartao-arrasta 1, idioma-principal 2, listas-idioma LI-5 1, numero-na-lista 4, padrao-em-tudo 1); 34 causados pelo protótipo (conversa-na-tarefa 18, factories 3, listas-idioma LI-1/LI-3/LI-4 3, numero-na-lista 5, periodo-tarefas-agile 4, tira-do-quadro 1). Causa dos 34: os mocks desses testes não trazem `marcos`, e o protótipo lê `marcos` em Conversa, Factories e na lista de Tarefas. Os mocks ganharam `marcos` com todas as chaves em `null`. Prova com o protótipo e os mocks novos, por `-g`, pela fila: 34 de 34 verdes (conversa-na-tarefa 18/18, incluindo os 4 variantes do A-11; factories 3/3; listas-idioma 3/3; numero-na-lista 5/5; periodo-tarefas-agile 4/4; tira-do-quadro 1/1).

## Rótulos
- Pedida
- Começou
- Esperando você desde
- Esperando desde
- Último sinal
- Concluída
- Cancelada
- Ociosa desde
- projeto não identificado

## Bordas
- entrada: data nula sai como nulo e a coluna mostra o traço (tests/unit/datas-dos-passos.spec.ts, DP-U7) — eval_1
- legado: tarefa sem evento gravado tem Pedida e Concluída pelo `createdAt` e pelo `closedAt`, sem Começou (tests/unit/datas-dos-passos.spec.ts, DP-U9, tarefa 202) — eval_1
- colisao: Começou pelo menor de passagem e despacho, mesmo quando o despacho vem antes (tests/unit/datas-dos-passos.spec.ts, DP-U2) — eval_1
- tempo: 02:15Z de 31/12 é 23:15 de 30/12 em Brasília e o dia é o de 30/12; com o relógio em 2027 o ano aparece (tests/unit/datas-dos-passos.spec.ts, DP-U5 e DP-U6) — eval_1
- falha: tarefa só com Pedida mostra traço em Começou e em Concluída, sem quebrar a linha (tests/e2e/datas-dos-passos.spec.ts, DP-E4, tarefa 102) — eval_2
- real: conferência manual do supervisor na tela do dono, com dados inventados, antes do aceite; nenhum dado real entra no repositório — n/a

## Success Criteria

```bash
# eval_1: tipos e unidade (a função pura, o texto de data e de horas, a leitura do banco com dois fusos; idioma e varredura verdes). Até 2 min no total.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 && timeout 80 npm run typecheck 2>&1 | tail -40 && TZ=Asia/Tokyo timeout 20 npx vitest run tests/unit/datas-dos-passos.spec.ts 2>&1 | tail -40 && TZ=UTC timeout 20 npx vitest run tests/unit/datas-dos-passos.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: telas. O build antes, pela fila de vagas e fora da trava; a prova de navegador numa só entrada na fila de telas (flock), com os casos por -g.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  source ~/miniconda3/etc/profile.d/conda.sh && conda activate dev-env || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8
  python3 ~/fabrica-uso/bin/vaga.py --sem-vaga datas-dos-passos -- npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/datas-dos-passos.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/lista-de-tarefas.spec.ts -g "DP-E|QT-1:|LT-2" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a função pura marcosDaTarefa, dataDoMarco e horasDePessoa com TZ de Tóquio e de UTC; leitura do banco de tarefasDoOrca; idioma e varredura do repositório verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-15, B-17]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "telas: quadro com o marco e 'Ociosa desde', lista de Tarefas e página da factory com as colunas, linha do tempo em ordem, Execuções sem estouro; cartões por coluna iguais à medida do base"
    runnable: bash
    check_type: deterministic
    verifies: [B-9, B-10, B-11, B-12, B-13, B-14, B-16, B-18]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Ciclo anterior

(nenhum: primeiro ciclo desta folha)

## Papéis
- supervisor: Teo | agentspec:architect:the-planner
- worker: Mauro | task-architect (contrato e testes; o código sai do laço)
- laço: `ESP=especialista-dados-ts`, em Haiku 5.5 high (o mesmo `ESP` do `fatia3.sh`)
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha (`git checkout -- <arquivos>` e remover os dois testes novos); estacionar com contexto. Nenhum dado é gravado: a função lê o banco e nada escreve.

## Observability Hooks
(none)

## Anti-Patterns
- editar os DP-U e DP-E para fazê-los passar, ou afrouxar a conta de uma data
- hora formatada no servidor ou data com `getHours()`
- uma regra nova de "esperando você" ou de "ociosa", fora de `quadro.ts`
- consulta de `item_evento` por tarefa dentro de um laço
- mexer no desenho além do que B-9 a B-14 pedem; cor fixa nova
- tocar nos arquivos de outro trabalho (ver Do-Not-Touch)

## Do-Not-Touch
- `src/components/data.ts`
- `src/components/AoVivo.tsx`
- `src/components/ao-vivo.css`
- `src/components/giro.ts`
- `src/components/Agile.tsx`
- `src/components/QuadroAgile.tsx`
- `src/components/Backlog.tsx`
- `src/components/Traces.tsx`
- `src/components/Desempenho.tsx`
- `src/components/Finops.tsx`
- `src/server/agile/arvore.ts`
- `src/server/traces.ts`
- `src/server/trace-passos.ts`
- `src/server/label.ts`
- `src/lib/quadro-agile.ts`
- `src/lib/agora-texto.ts`
- `src/app/tarefas/[numero]/page.tsx`
- `src/i18n/tokenomics.json` (fica para a folha 3)
- `config/tokenomics.json`
- `cvg/tasks/_state.yaml` (é de outro worker)
- `tests/e2e/ao-vivo-base.spec.ts`

## Open Questions
1. Último sinal sem comentário de agente usa o fim do último despacho (B-5). Confirmar, ou o dono diz qual outra hora vale.
2. "projeto não identificado" (B-16) é texto novo de produto: o dono aprova a frase nos três idiomas antes do aceite.
3. A espera do GitHub ("Esperando o teste do GitHub", `quadro.ts`) não é um dos cinco marcos. Proposta: o cartão continua com "Começou" e a espera do GitHub vai para a dica (`title`).
4. Tarefa cancelada: a coluna Concluída fica com traço (B-6). Confirmar.
5. Folha de 12 arquivos fora de tests/ (a conta do pedido). A tradução de Tokenomics (`src/i18n/tokenomics.json`) é o 13.º: vai para a folha 3. Se a medida pedir CSS fora dos 12 (tarefas.css, quadro.css, factories.css, conversa.css), a folha para e volta com a lista.
6. 984 × 662, página da tarefa com título de duas linhas: o pedido diz 688 px. Só medir e relatar; a medida não é critério de aceite desta folha.
7. Não conferido nesta folha: a leitura de `item_evento` abaixo de 50 ms na cópia dos dados do dono (o eval não mede; medir antes do aceite); os e2e da lista do `conferencia.py` além dos da folha (`quadro-cabe`, `cartao-arrasta`, `numero-na-lista`, `tokenomics-filtros`, `tempo-e-custo-cena`, `agile-*`, `conversa-na-tarefa`), rodados em 25/12 no protótipo, com 61 vermelhos (item 9); a prova contra o CSS da amostra (`datas.css`), que não foi feita além da leitura das medidas.
8. Resolvida em 25/12: o `HEAD` já traz a pausa de `painel-v1` (merge 2fb6e924), e `quadro-tela.spec.ts` tem `.ao-pausa`. O diff desta folha nesse arquivo é só QT-1 (a linha do dia e o "há") e o IP-3 do `idioma-principal.spec.ts`.
9. Resolvida em 25/12 para os 34 causados: os mocks de conversa-na-tarefa, factories, listas-idioma, numero-na-lista, periodo-tarefas-agile e tira-do-quadro ganharam `marcos`, e a prova dá 34 de 34 (ver Mensagens). Os 24 vermelhos que já estavam no base (agile-epicos, agile-quadro, agile-relatorios, cartao-arrasta, idioma-principal, LI-5, NL-1/2/3/9, padrao-em-tudo) não são desta folha: dono ou folha própria. Não foi medido se a causa deles é de código ou de ambiente.
