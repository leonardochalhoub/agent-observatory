---
id: T-20261222-aprendeu-tela
title: "Desempenho abre com o ciclo em quatro blocos, a faixa do que ainda pesa e as lições, e Tarefas ganha a linha do alto"
titulo: "Desempenho: o que a Factory aprendeu na primeira tela"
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
  - src/components/Desempenho.tsx
  - src/components/DesempenhoLicoes.tsx
  - src/components/desempenho.css
  - tests/fixtures/idioma/desempenho.arquivos
  - tests/e2e/desempenho-tela.spec.ts
  - tests/e2e/desempenho-tela-cena.ts
  - tests/e2e/desempenho-acabamento.spec.ts
  - tests/e2e/desempenho-acertos.spec.ts
  - tests/e2e/aprendeu-tela.spec.ts
  - tests/e2e/aprendeu-cena.ts
creates_paths:
  - src/components/DesempenhoCiclo.tsx
  - src/components/desempenho-ciclo.css
source_note: "F18a aprendeu-tela"
created: 2026-12-24T07:11:20Z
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
accepted_at: 2026-12-24T08:00:44Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/aprendeu-tela.spec.ts
    - tests/e2e/aprendeu-cena.ts
    - tests/e2e/desempenho-tela.spec.ts
    - tests/e2e/desempenho-tela-cena.ts
    - tests/e2e/desempenho-acabamento.spec.ts
    - tests/e2e/desempenho-acertos.spec.ts
signed_off: true
signed_off_by: supervisor:Isabel
signed_off_at: 2026-12-24T07:21:33Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4dc8f05a35504906f254ab70e0532c86b1ad734ffc670087c7cfb2af49d3bc18
accepted_tier: 1
accepted_attempt_id: 567c95d3-5a19-48df-b95a-0aead8122f55
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4dc8f05a35504906f254ab70e0532c86b1ad734ffc670087c7cfb2af49d3bc18
acceptance_record_digest: sha256:4d1d9fbc266326d71a0a667c9be496e953c1b098a29c1c8861de6e21586d315d
---
Papel: worker Bento | especialista-telas.

# Desempenho abre com o que a Factory aprendeu: a primeira tela, a faixa, a visão Lições e o alto da visão Tarefas (folha 2, aprendeu-tela)

## Pedido do dono
"A aba Performance precisa ser mais útil [...], porque as lições serão aprendidas via loop da dark factory. Ali precisa estar o suprassumo das informações sobre essas melhorias, mais do que temos hoje" (24/12, chat do Professor). "o dashboard main page deve caber na minha tela, sem barra de rolagem" (23/12, chat do Professor). "eu quero todas ao vivo, com opção de pausar" (23/12, chat do Tech Lead). "vamos analisar todas as tarefas e as causas das demoras" e "você compara a sua estimativa com a realidade" (23/12, chat do Tech Lead). Causa: a aba abre com quatro cartões sobre o prazo, e as lições ficam na terceira visão sem dizer se o erro voltou.

Origem completa: `SPEC_F73_ABA_APRENDEU.md` (v1), R-1 a R-5, R-7 e R-8, critérios A-1, A-2, A-3, A-4, A-5, A-7 e A-8; anexo A (formato), B (contas, já na folha 1), C (página e endereços), D (medidas), E (textos, já na folha 1) e G (bordas). Esta folha não faz as contas: consome os campos que a folha 1 entrega em `GET /api/desempenho`.

## Context
- Os tipos são os da produção, da folha 1 (branch `task/aprendeu-dados`): `Desempenho`, `LinhaLicao` e `LinhaCausa` em `src/server/desempenho.ts`; `Ciclo`, `Lado`, `Forma` e `Leitura` em `src/server/aprendeu.ts`.
- Folha 1 (`aprendeu-dados`) entrega os campos novos: `ciclo`, `pedidoEntrega` e, em cada `licoes[]`, `forma`, `leitura`, `antes`, `depois`, `voltouEm`. Em cada `causas[]`, o campo `licao` (usado pela folha 3). A folha 2 não muda a resposta do servidor.
- A amostra aprovada (`~/.local/state/professor/270/tela.css` e `tela.js`) é o desenho e o comportamento. Copie as regras de `tela.css` que valem para a primeira tela, a faixa, o trilho, as Lições e o alto de Tarefas, trocando `ap-` pelas classes do site. A visão "Ponto de partida" da amostra NÃO entra (D2). A visão Causas da amostra é da folha 3.
- Cores: as cores `--passou`, `--aberta`, `--fio`, `--trilho`, `--tom-1`, `--tom-3`, `--grafite` já existem em `src/components/desempenho.css`, no seletor `.desempenho`. Use essas. Não crie cor fixa em `.ts` ou `.tsx`.
- Semana: a semana começa na segunda-feira (F5, `src/lib/period.ts`). A faixa mostra "Do pedido à entrega" com a semana atual e a passada (D6).
- A amostra mostrou que o pedido à entrega fica no lado direito da faixa (`.prazo` em `tela.js`). Isso resolve onde o campo `pedidoEntrega` aparece (ver Dúvidas).

## Behavior
- **B-1** — A primeira tela conta o ciclo em quatro blocos, nesta ordem: Erro, Lição, Trava e Ganho. Cada bloco leva à lista que o explica: Erro a Tarefas (`/desempenho?visao=tarefas`); Lição às Lições sem filtro (`?visao=licoes`); Trava às Lições com `?licao=trava`; Ganho às Lições com `?licao=ajudou`. O botão de voltar do navegador volta à tela anterior. Os números: `ciclo.erro.passaram` com "de {n}", `ciclo.licoes.escritas` (no número "lição escrita"/"lições escritas, {n} nesta semana"), `ciclo.travas.n` com "de {total de lições}", `ciclo.ganho.ajudaram` com "de {total de lições}". [pedido: "Ali precisa estar o suprassumo das informações sobre essas melhorias"]
- **B-2** — Logo abaixo, a faixa diz "Ainda pesa:" com a causa que mais pesa no período (botão que abre a visão Causas com aquela causa aberta e o foco nela), "{tempo}, {pct}% do tempo a mais", se já tem lição e se o erro voltou ("tem lição, e o erro voltou em {n} de {m} tarefas", "tem lição, e o erro não voltou em {m} tarefas", "ainda sem lição"), e à direita "Do pedido à entrega: {tempo atual} · semana passada, {tempo passado}". A causa e o tempo são os da primeira linha da visão Causas, em todo período e em toda factory. Sem nada que tenha passado do previsto, a faixa diz "Nada passou do previsto neste período.". [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-3** — Cada lição é uma linha, na ordem da folha 1 (voltou, cedo, nao-voltou, ajudou). A linha mostra a causa, a frase da lição (`licao`, sem traduzir), a etiqueta "trava" ou "só texto" (`forma`), o selo com a leitura ("o erro voltou", "cedo para dizer", "não voltou", "ajudou"), a data "desde {data}", e duas barras de "antes" e "depois" com "{com} de {de} · {pct}%". Sem tarefa depois (`depois.de` 0), a linha não mostra percentual nem barra: diz "cedo para dizer". Lado sem tarefa medida (`de` 0): antes diz "não era medida", depois diz "nenhuma ainda"; sem percentual e sem barra cheia (amostra, `tela.js`, linha 17). Abrir a linha (seta com `aria-expanded` e o nome da causa; a linha inteira também abre) lista as N tarefas de `voltouEm`, cada uma com link para `/desempenho?tarefa=<n>` e os minutos da causa. As barras partem de zero, na mesma escala em todas as linhas (escala escrita: "Barras de 0 a {max}."). [pedido: "Ali precisa estar o suprassumo das informações sobre essas melhorias"]
- **B-4** — "Ajudou" só aparece quando a folha 1 deu `leitura === "ajudou"`. Sem isso, a linha diz "o erro voltou" ou "cedo para dizer" com a base ("{n} de 15 tarefas depois"). Nenhum texto da aba soma lições, nem mostra "US$" ou dinheiro poupado. [pedido: "Ali precisa estar o suprassumo das informações sobre essas melhorias"] (regra D1 e F2)
- **B-5** — O cartão de Erro compara esta semana com a passada: o apoio diz "{tempo} a mais · semana passada, {n} de {m}" quando `ciclo.erro.passada` não é nulo; quando é nulo, o apoio é "{tempo} a mais · só as estimadas antes" e a comparação NÃO aparece (não vira zero). O pedido à entrega (B-2) mostra as duas semanas. [pedido: "você compara a sua estimativa com a realidade"]
- **B-6** — O alto da visão Tarefas diz "{n} comparadas · {pct}% não passaram do previsto", só essa linha, sem apoio extra (anexo A): `numeros.comparadas` e a soma de abaixo com dentro sobre as comparadas. Os elementos são `[data-testid=desempenho-comparadas]` (com "{n} comparadas") e `[data-testid=desempenho-dentro]` (com "{pct}% não passaram do previsto"), dentro de `[data-testid=desempenho-alto]`. "espera não registrada" vai para o pé de Tarefas. Abrir o link da página de uma tarefa (`/desempenho?tarefa=<n>` sem `visao`) abre a visão Tarefas com a linha aberta e à vista. [pedido: "você compara a sua estimativa com a realidade"] (D5)
- **B-7** — A 1272 × 649, com deviceScaleFactor 1.5, a primeira tela inteira cabe na janela: os quatro blocos, a faixa, o trilho e três lições aparecem inteiros, com o rodapé à vista e sem rolagem. Com uma factory escolhida, são duas lições. As alturas são as mesmas nos três idiomas (pt, es, en). A 984 × 662 e a 390 × 844 nada rola para o lado. Contraste de 4,5:1 ou mais nos textos (medido). Com a aba aberta, um número novo aparece sozinho em até 1 minuto (a rota é consultada de novo a cada 30 s, `useLiveCalmo(30_000)`). [pedido: "o dashboard main page deve caber na minha tela, sem barra de rolagem"] [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-8** — O trilho tem as visões Lições, Causas e Tarefas, com a contagem de cada uma; à direita, os filtros das lições (ou, em Tarefas, o interruptor "Ver só o que passou"). Os filtros são "Todas", "O erro voltou", "Cedo para dizer", "Ajudou" e "Trava", com `licao-filtro-<chave>` (`todas`, `voltou`, `cedo`, `ajudou`, `trava`). Endereços (anexo C): `/desempenho` abre Lições; `?visao=causas` e `?visao=tarefas` abrem a visão pedida; valor desconhecido abre Lições; `?licao=<valor desconhecido>` mostra todas. Trocar de visão ou de filtro usa `pushState`, e trocar de visão apaga `licao` e `tarefa`. As lições mostram 3 linhas (2 com uma factory escolhida) e "Ver todas ({n})" para o resto; a linha inteira é clicável, e o botão de verdade é a seta. [pedido: "A aba Performance precisa ser mais útil"]

## Classes e testids que a prova usa
- `.desempenho-cab` (cabeçalho); `.desempenho-ciclo` (os quatro blocos, com `[data-testid=ciclo-erro|ciclo-licao|ciclo-trava|ciclo-ganho]` em cada `<button>`); `[data-testid=desempenho-pesa]` (faixa), `[data-testid=pesa-causa]` (botão da causa), `[data-testid=desempenho-prazo]` (pedido à entrega); `.desempenho-trilho` (visões e filtros); `[data-testid=visao-<chave>]`, `[data-testid=licao-filtro-<chave>]`.
- `.desempenho-caixa` (a caixa de Lições e a de Tarefas); cada lição é `[data-licao-i="<posição>"]` (o índice na ordem da tela, porque uma causa pode ter várias lições); a seta é `button[aria-expanded]` com o nome da causa.
- `.desempenho-barra` (trilha) com `i` dentro (preenchimento); todas partem do mesmo x.
- `[data-testid=desempenho-alto]` com `[data-testid=desempenho-comparadas]` e `[data-testid=desempenho-dentro]`.
- `footer` (o `Rodape.tsx` do site, M15, M25).

## Medidas (anexo D, uma por uma; tolerância de 2 px por peça)
Todas as medidas são de `x, y, largura × altura`, em px. A prova usa essas medidas na página inteira, com o menu novo da barra. A faixa de caminho não entra (anexo D).

**1272 × 649 (a página tem exatamente 649)**
- M1 Cabeçalho: y 64, h 36.
- M2 Ciclo: x 24, y 110, 1224 × 106; borda de 1 px, raio 12 px; quatro colunas iguais.
- M3 Bloco do ciclo: padding 11 / 20 / 9 / 18 (topo, direita, baixo, esquerda).
- M4 Rótulo: 12/16, peso 600, cor muted, com desenho de 14 px.
- M5 Número: 28/33, peso 700; em Erro na cor `--passou`.
- M6 Apoio ao lado do número: 16/20, peso 600, muted.
- M7 Frase: 13/17, cor ink.
- M8 Apoio: 12/16, muted.
- M9 Seta de 9 px entre blocos (pseudo-elemento).
- M10 Faixa: x 24, y 222, h 44; texto 14/20, sem caixa; botão de 32 px de altura, peso 600, sublinhado.
- M11 Trilho: x 24, y 270, h 36; visões de 30 px de altura, 14/500; filtros de 28 px, 13/500, recuo 10, raio 14, vão 6.
- M12 Caixa (Lições): x 24, y 314, h 267; cabeçalho 28 px (12/16, 500); três linhas de 66 px; pé de 36 px. Colunas `1fr 128 330 176 32`, vão 20, recuo `0 12 0 18`.
- M13 Escala no cabeçalho: texto "0 … 26%" (o máximo é o da escala).
- M14 Causa da linha: 14/18, peso 600; frase 13/17 em duas linhas; etiqueta de 20 px; antes e depois em colunas `50 / 118 / 1fr`, barras de 8 px; selo de 24 px, 12/16 600; seta de 18 px.
- M15 Rodapé (`footer` do site, `Rodape.tsx`): y 600, h 49.

**984 × 662**
- M16 Ciclo: y 154, 936 × 146, em 2 × 2; blocos de 72 px; coluna do número de 84 px; recuo 9 / 18; rótulos "1. Erro" a "4. Ganho"; sem setas.
- M17 Faixa: y 308, h 52.
- M18 Trilho: y 368, h 44; filtros com alvo de 44 px.
- M19 Caixa (Lições): y 420, h 363; cabeçalho 28 px (`1fr 286 156 24`); linhas de 95 px; pé de 45 px.
- M20 Rodapé: y 797.

**390 × 844**
- M21 Ciclo: x 16, y 248, 358 × 290; quatro blocos de 72 px; coluna do número de 78 px; recuo 10 / 14; setas para baixo.
- M22 Faixa: y 550, h 104.
- M23 Trilho: y 666, h 150, com filtros de 44 px (44 px sem eles).
- M24 Caixa (Lições): y 826, h 656; linhas de 182 px; sem cabeçalho; pé de 105 px com "Barras de 0 a N%.".
- M25 Rodapé: h 133.

Os números de tela saem de `src/components/format.ts` (`int`, `dataCurta` e o que já existe). Nenhum número é escrito à mão no componente.

## Textos
Os textos são de `F73_TEXTOS.json` (folha 1; 103 textos, em pt, es e en). Esta folha só os usa. A lista dos que a tela usa está em "Rótulos". Um, nenhum e muitos têm textos próprios (`lição escrita`, `lições escritas, …`, `{n} depende…`, `{n} dependem…`, `as {n} dependem…`, `nenhuma depende…`). O número entra em `<b>` pela função `comNumero`, que já existe, sem partir o texto.

## Armadilhas
- A visão Lições é a padrão: `/desempenho` sem `visao` abre Lições. As visões antigas de Tarefas e os testes que abrem `/desempenho` esperando linhas precisam de `?visao=tarefas`.
- Cada bloco do ciclo é um `<button>`, e a seta da lição é o botão de verdade (`aria-expanded`, com o nome da causa). A linha inteira é clicável, mas não é o botão.
- Não ligue `setInterval` novo: a atualização ao vivo já existe (`useLiveCalmo`). Não use `Date.now()` nos componentes; o relógio vem de `clock()` no servidor e de `agora` na resposta.
- As barras partem de zero: a escala é o maior percentual entre todas as linhas, não o de cada linha.
- A faixa com uma factory escolhida toma 36 px e some uma lição (anexo D).
- Não mexa em `src/i18n`: os textos entram pela folha 1.
- Não mexa na visão Causas nem em `DesempenhoCausas.tsx`: é a folha 3.

- A folha 3 muda `DesempenhoCausas` ao mesmo tempo: chame `<DesempenhoCausas linhas={causas} aberta={causaAberta} abre={setCausaAberta} {...{ comparadas: data.numeros.comparadas, base: data.numeros.base }} />` (o spread, para o tsc passar antes e depois dela). O botão da faixa (`pesa-causa`) faz pushState para `visao=causas` e põe em `aberta` a causa da primeira linha.

## Arquivos
Produto (a folha toca): `src/components/Desempenho.tsx`, `src/components/DesempenhoLicoes.tsx`, `src/components/desempenho.css`; novos: `src/components/DesempenhoCiclo.tsx` e `src/components/desempenho-ciclo.css`.
Testes: novo `tests/e2e/aprendeu-tela.spec.ts` e cena nova `tests/e2e/aprendeu-cena.ts` (já escrita); ajustes dos antigos em `tests/e2e/desempenho-tela.spec.ts`, `tests/e2e/desempenho-tela-cena.ts`, `tests/e2e/desempenho-acabamento.spec.ts` e `tests/e2e/desempenho-acertos.spec.ts`; `tests/fixtures/idioma/desempenho.arquivos` ganha `src/components/DesempenhoCiclo.tsx`.

## Bordas
- entrada: `?licao=xyz` mostra todas as lições (eval_2, AT-8); factory sem tarefa mostra "0 de 0" no Erro e "Nada passou do previsto neste período." na faixa (eval_2, AT-2 e AT-9); `?visao=causas&periodo=6meses` abre a visão de Causas (folha 3, só o endereço aqui).
- legado: lição sem `forma` aparece como "só texto" (eval_2, AT-9); a conta de `travas.soTexto` e a lição gravada duas vezes são da folha 1.
- colisao: duas causas com o mesmo tempo, na ordem de `CAUSAS`, e a faixa mostra a primeira (eval_2, AT-9).
- tempo: lição com `depois.de` 0 vira "cedo para dizer", sem percentual nem barra (eval_2, AT-9); a semana passada sem base tira a comparação do Erro (eval_2, AT-5); a semana que começa na segunda é da folha 1.
- falha: sem o arquivo de fatos, a aba abre com 0 lições e o aviso (eval_2, AT-9); a falha da rota mostra o `Estado` de hoje (eval_2, DT-7).
- real: n/a — a cena tem 13 lições nas quatro leituras, 15 comparadas e 7 passaram, mas nenhum número real entra no contrato; a conferência com o painel real é da Professora (`confere.py`).

## Rótulos
Uma linha por rótulo que sai desta folha (o `conferencia.py` procura cada um nos e2e). Os textos novos estão em `F73_TEXTOS.json` e não entram aqui.
- Tarefas comparadas
- Não passaram do previsto
- Horas perdidas acima do previsto
- Causa que mais pesa
- O que a Factory aprendeu
- Minutos perdidos por tarefa com a mesma causa, antes e depois da mudança.

## Goal
Em uma olhada, quem abre Desempenho sabe o que deu errado, o que a Factory aprendeu, o que já barra o erro sozinho e se adiantou, na tela de 1272 × 649, sem rolagem, nos três idiomas e nos dois temas.

## Success Criteria

```bash
# eval_1: typecheck, texto e cor sem a regra quebrada, e a tabela de textos
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts 2>&1 | tail -40
}
# eval_2: a primeira tela, as Lições e o alto de Tarefas no navegador
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/aprendeu-tela.spec.ts tests/e2e/desempenho-tela.spec.ts tests/e2e/desempenho-acabamento.spec.ts tests/e2e/desempenho-acertos.spec.ts -g "AT-|DT-1|DT-2|DT-3|DT-4|DT-5|DT-6|DT-7|DT-8|DA-1|DA-T1" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a regra de cor e de número e a tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a primeira tela a 1272 × 649 com deviceScaleFactor 1.5, a 984 e a 390, as lições, a faixa, o alto de Tarefas e os antigos que mudam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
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
- supervisor: Isabel | agentspec:architect:genai-architect
- worker: Bento | especialista-telas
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
