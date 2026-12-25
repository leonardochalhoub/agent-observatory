---
id: T-20261222-tokenomics-24h-semana
title: "Tokenomics: a Semana das 24 horas é a do calendário"
titulo: "Tokenomics: Semana das 24 horas"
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
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics/horas24-conta.ts
  - tests/e2e/tokenomics-24h.spec.ts
  - tests/unit/tokenomics-24h.spec.ts
creates_paths: []
source_note: "F18a tokenomics-24h-semana"
created: 2026-12-25T04:41:59Z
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
accepted_at: 2026-12-25T04:50:14Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-24h.spec.ts
    - tests/unit/tokenomics-24h.spec.ts
signed_off: true
signed_off_by: supervisor:Marta
signed_off_at: 2026-12-25T04:43:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:903ba3793bd2ab22ff2049a5e044a65758cb21a08c71f14d5b2ddf5509dc40a8
accepted_tier: 1
accepted_attempt_id: 86635fb9-0377-4508-81d9-d4448933e9bd
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:903ba3793bd2ab22ff2049a5e044a65758cb21a08c71f14d5b2ddf5509dc40a8
acceptance_record_digest: sha256:d0ba525586aabd5acb362968a6edf45bb9ba31989dc1725300fc005d467deb4a
---
Papel: worker Lina | especialista-telas.

# Tokenomics: a Semana das 24 horas é a do calendário (tarefa 311, tokenomics-24h-semana, XS)

Base: `origin/painel-v1` em `4413a237` (PR #453, a folha 24h já mergeada). Correção da folha 24h (tarefa 293, folha 3): o bloco das 24 horas recuava sete dias a partir de hoje (`inicioDaSemana`, `page.tsx` linha 194), e a página inteira conta a Semana do calendário, desde segunda. Esta folha troca só isso.

## Success Criteria

```bash
# eval_1: a conta pura e o tipo, em até 2 min (timeout 120). Inclui o exemplo A-4 da SPEC (TK24-U7c: "90,5 de 90,5").
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 120 sh -c 'npm run typecheck && npx vitest run tests/unit/tokenomics-24h.spec.ts --maxWorkers=2' 2>&1 | tail -40
}
# eval_2: só os casos que mudam com a Semana do calendário: T24-2 (quatro linhas), T24-4 (seleção com a grade de quatro linhas),
# T24-8 (data inválida cai para as quatro linhas), T24-10 (o campo De e a grade começam em 21/12; a janela que começa em 23/12).
# O build roda fora da trava; a trava (flock) só em volta do playwright. Orçamento de navegador: até 3 min (quatro casos, cada um sobe o servidor).
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-24h.spec.ts -g "T24-2 |T24-4 |T24-8 |T24-10 " 2>&1 | tail -40
}
```

## Pedido do dono
Pedido do dono (folha 24h, 24/12): "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos." e "Adicione nesta página os mesmos filtros que temos nas demais, para o relatório ser orgânico em relação ao tempo".

Fonte: `SPEC_F91_TOKENOMICS_TEMPO.md` v4 (fora do repositório, em `~/.local/share/agent-observatory-specs/` e `~/.local/state/professor/tmp/`): A-3 e A-4, R-4, R-9, R-10. `REVISAO_DESIGNER_F91.md` (B, as 24 horas).

Conta que confirma a Semana de 21/12 a 24/12 (não de 18/12 a 24/12):
- A-3 soma quatro dias: 42,7 + 99,8 + 168,7 + 187,9 = 499,1 (o texto diz 499,0 com arredondamento), e são quatro valores, um por dia de segunda a quinta.
- A-4: título "90,5 de 90,5" = 21/12, 22/12 e 23/12 com 24 horas cada (72) + 24/12 das 0h às 17h (18 horas) + a hora das 18h com 29 min passados (29 ÷ 60 = 0,48): 72 + 18 + 0,48 = 90,48, que com uma casa é 90,5. Os dois números só fecham com segunda 21/12 até 24/12 18h29.
- Os 18/12 a 20/12 da janela da resposta não entram, e 25/12 a 27/12 são futuros.

## Context
- Antes desta folha a página tem a cena, a barra de filtros, o quadro e a foto da esteira no bloco "O que saiu". O bloco "O dia" já saiu com a folha filtros; a folha 24h pôs no lugar dele o bloco das 24 horas (`#b2`), entre a cena e o quadro (R-13).
- Fração de hora (regra do coordenador): cada hora que já passou conta a fração dela que passou (a hora em curso aos 30 min conta 0,5). Título: n = soma das frações com agente; m = soma de todas. Dado cheio dá n = m. Às 12h00 a hora das 12h não conta.
- Hoje (período `dia`): 24 barras, uma por hora de São Paulo. Semana: uma linha por dia do calendário, de segunda até hoje, com 24 células por linha; os dias depois de hoje não viram linha. Mês e De e Até: uma linha por dia, 24 células. 6 meses: uma linha por semana, com a média dos dias que já passaram aquela hora.
- O campo De (`#f-de`) e a primeira linha da grade são o mesmo dia: o começo do recorte que `periodRange` calcula (segunda da Semana, primeiro dia do Mês), cortado pelo começo da resposta.
- Conta de agentes: minutos de agente da hora ÷ minutos de relógio que já passaram (60 numa hora acabada; os minutos decorridos na hora em curso). Dia antes de 12/12 é "sem registro" (nulo), nunca zero (D3).
- Título: "Houve agente trabalhando em {n} de {m} horas.", com n e m em frações de hora (uma casa decimal). Sem `horasDoDia` na resposta, diz "sem dado" (nunca zero).
- As duas contas, lado a lado: horas de agente (soma das 24 horas de cada dia ÷ 60) e horas de conversa aberta (a soma de `horasAbertas` das linhas "todas" do recorte, como no Dashboard). Por factory, sem linha daquela factory no dia, a conversa aberta é "sem dado" (nunca zero).
- Dados inventados: "Padaria Aurora", "Horta Vizinha", "Oficina do Vale" e "Sem factory". Nenhum número real.

## Behavior
- **B-1** — Em Hoje, as 24 horas são 24 barras (`.h24-barra`, `data-hora`); a altura é a média de agentes da hora, e a hora que ainda não começou não tem barra cheia. [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: T24-1 (eval_2); TK24-U5 (eval_1).
- **B-2** — Semana: uma linha por dia do calendário, de segunda até hoje (em 24/12, quatro linhas: 21/12 a 24/12; 96 células). Mês e De e Até: uma linha por dia; 6 meses: uma linha por semana com a média. Os seletores são `.h24-linha`, `.h24-cel` (com `data-dia`, `data-hora` e `data-valor`), `.h24-rotulo`. Cor por faixa 0, 1, 3, 6 e 12+ (classes `f0` a `f5`). Dia antes de 12/12 é sem registro (`fs`, valor vazio), não zero. Zero de um dia com registro é a faixa 0. [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: T24-2, T24-7 e T24-10 (eval_2); TK24-U1, TK24-U2, TK24-U3 e TK24-U6 (eval_1).
- **B-3** — O título diz em quantas horas que já passaram houve agente trabalhando (`data-testid="h24-titulo"`): "Houve agente trabalhando em {n} de {m} horas.", com uma casa decimal; sem hora passada, "Nenhuma hora passou ainda neste recorte.". "Dia típico" não aparece em nenhum texto da página. Exemplo A-4 da SPEC: com dado cheio, a semana de 21/12 a 24/12 às 18h29 dá "90,5 de 90,5". [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: T24-1 e T24-3 (eval_2); TK24-U7, TK24-U7b e TK24-U7c (eval_1).
- **B-4** — Mouse, foco, teclado (setas ←, →, ↑, ↓) e toque (tap) mostram no painel `data-testid="painel-hora"` o dia, a hora, os agentes e de qual factory (com a lista "Factory: minutos" quando é o dia). Clicar no rótulo de um dia (`.h24-rotulo`, ou de uma semana, em 6 meses) põe `periodo=intervalo` com `de` e `ate` desse dia ou dessa semana. [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: T24-1, T24-4 e T24-6 (eval_2).
- **B-5** — Ao lado do título, as duas contas em `data-testid="duas-contas"`: "{agente} h de agente trabalhando" e "{aberta} h de conversa aberta, como no Dashboard"; a frase "Horas de agente somam o trabalho de cada agente. A conversa aberta conta do começo ao fim, mesmo parada: é a conta do Dashboard." fica embaixo. Com uma factory sem linha de conversa aberta naquele recorte, a segunda parte é "conversa aberta: sem dado". [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: T24-5 (eval_2); TK24-U8 e TK24-U8b (eval_1).
- **B-8** — Barra de filtros com `#f-de` e `#f-ate` (campos `type="date"`, rótulos "De" e "Até", como no FinOps). O campo De mostra o começo do recorte: na Semana, a segunda-feira (21/12 em 24/12). Escolher as duas põe `periodo=intervalo&de=aaaa-mm-dd&ate=aaaa-mm-dd` no endereço, e a frase do recorte diz "de dd/mm a dd/mm". Um endereço antigo com só `de` e `ate` abre no intervalo. Data que não existe, ou `de` depois de `ate`, cai para Semana. A conta da página e do quadro usam o fim escolhido, limitado ao fim da resposta. [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: T24-8 e T24-10 (eval_2); TK24-U9, TK24-U9b e TK24-U9c (eval_1).

## Onde mexer (arquivo e função)
1. `src/components/tokenomics/horas24-conta.ts`: sai `inicioDaSemana` (recuo de sete dias a partir de hoje). O resto fica como na folha 24h.
2. `src/app/tokenomics/page.tsx`: o import de `inicioDaSemana` sai, e o `Horas24` recebe `de={de}` (o de `diasDo`, que já é a segunda da Semana, cortada pela resposta). `ate` não muda.
3. Os demais arquivos da folha 24h (`horas24.tsx`, `filtro.ts`, `cena.tsx`, `saiu.tsx`, `dia.tsx`, `tokenomics.css`, `tokenomics.json`) não mudam nesta folha.

## Armadilhas
- Semana é a semana do calendário, de segunda a hoje. Em 24/12 (quinta), são quatro linhas: 21/12 a 24/12. Recuar sete dias a partir de hoje dá 18/12 e não é a Semana; é o que `inicioDaSemana` fazia.
- A janela da resposta (18/12 a 24/12) só corta o começo: não define a Semana.
- O campo De e a grade vêm do mesmo `de`. Se um dia mudar um e não o outro, T24-10 pega.
- Dias depois de hoje (25/12 a 27/12) não viram linha, mesmo que a janela da resposta chegue até lá; o `ate` é cortado pelo fim da resposta, que é o dia de `geradoEm`.
- `.tk section button:not(.num)` põe `min-height: 44px` em todo botão da aba: as células da grade estão no prefixo `.tk .h24`. Não mexer nisso aqui.
- Título com uma casa decimal: "12,0 de 12,0", "82,0 de 84,0", "90,5 de 90,5". Inteiro não passa.
- Seletor de factory é só o do alto (`escolheNoTopo`); não há `#f-f`.
- Cor só por token; nenhuma cor fixa em `.ts` ou `.tsx`.
- Nada real em teste, contrato ou commit: factories, dias de horas e números são inventados.

## Testes antigos a ajustar (em `testes.patch`, contra `4413a237`)
Sem `test.fixme` nesta folha. Só o que a Semana do calendário muda:
- `tests/e2e/tokenomics-24h.spec.ts`, T24-2: quatro linhas e 96 células (21/12 a 24/12), em vez de sete e 168 (18/12 a 24/12). Os checks de célula (22/12 às 3h, faixa 0; 22/12 às 9h, faixa 1) ficam; o de 18/12 sai, porque 18/12 não está na Semana.
- `tests/e2e/tokenomics-24h.spec.ts`, T24-4: o comentário diz quatro linhas (o teste em si não muda: 23/12 e 24/12 continuam na grade).
- `tests/e2e/tokenomics-24h.spec.ts`, T24-8: "mês 13" cai para Semana, com quatro linhas (era sete).
- `tests/e2e/tokenomics-24h.spec.ts`, T24-10 (novo): o campo De em 21/12; a primeira célula é 21/12 às 0h e a última é 24/12 às 23h; nenhuma célula de 25/12; com a janela da resposta começando em 23/12, o campo De e a grade começam em 23/12, com duas linhas.
- `tests/unit/tokenomics-24h.spec.ts`, TK24-U7c (novo): o exemplo A-4, 90,48 nos dois números (conta: 72 + 18 + 29 ÷ 60).

Os ajustes da folha 24h (v2: TH-1, TE-1, TH-11 e os demais) seguem valendo e não mudam.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: dias, cor, minutos, título em frações (inclui o exemplo A-4 da SPEC: 90,5 de 90,5), duas contas, altura da hora e o endereço com De e Até (até 2 min)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5, B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a Semana do calendário na tela: quatro linhas de 21/12 a 24/12, o campo De igual à primeira célula, dias futuros fora da grade, a seleção com a grade de quatro linhas, a data inválida cai para a mesma Semana (e2e, flock e -g nos casos que mudam)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-8]
    terminal: true
    expected_duration_sec: 600  # build (fora da trava) + um processo de playwright com quatro casos (até 3 min de navegador)
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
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

## Goal
Você abre a Tokenomics na Semana e vê as 24 horas dos dias da semana de hoje (de segunda até hoje), com o campo De no mesmo dia da primeira linha; os dias que ainda não chegaram não viram linha.

## Mensagens esperadas na base (antes desta folha, em `4413a237`, pelo código: não rodei o e2e)
- T24-2 e T24-8: sete linhas (18/12 a 24/12), porque `inicioDaSemana` recua sete dias a partir de hoje.
- T24-10: o campo De mostra 21/12 (vem de `periodRange`) e a primeira célula é 18/12: o campo e a grade não batem.
- T24-4: passa, porque 23/12 e 24/12 estão nas duas grades. O comentário é que diz sete.
- TK24-U7c: passa já na base (é guarda do título, que não muda; não rodei a unidade contra a base sem a troca).

## Bordas
- entrada: Semana com dias depois de hoje (25/12 a 27/12): não viram linha nem célula (tests/e2e/tokenomics-24h.spec.ts)
- legado: abrir sem `periodo` (Semana, padrão) começa na segunda 21/12, e não em sete dias antes de hoje (tests/e2e/tokenomics-24h.spec.ts)
- colisao: clicar no dia 23/12 com a grade de quatro linhas da Semana troca a grade, e a seleção antiga não quebra a página (tests/e2e/tokenomics-24h.spec.ts)
- tempo: 24/12 às 18h29 com dado cheio dá "90,5 de 90,5", com a hora das 18h contada em 29/60 (tests/unit/tokenomics-24h.spec.ts)
- falha: resposta que começa em 23/12, depois da segunda: o campo De e a grade começam em 23/12, sem linha antes da resposta (tests/e2e/tokenomics-24h.spec.ts)
- real: a Semana na página compilada com dados inventados: campo De em 21/12, quatro linhas, 96 células, e a última célula em 24/12 (eval_2)

## Rótulos
- sem texto novo nesta folha. Os textos da folha 24h (`tokenomics.json`) ficam como estão.

## Dúvidas (não resolvidas nesta folha)
1. **Horas de hoje que ainda não chegaram (hachura).** A prévia mostra essas células hachuradas como "sem registro". Em `horas24.tsx`, todo valor nulo vira a classe `fs` (hachura, `tokenomics.css`), e nulo também é hora futura (`decorridos` = 0). A frase do painel diz "ainda não começou"; só o dia antes de 12/12 diz "sem registro". O contrato v2 não pede a hachura para hora futura: B-2 e B-7 só falam de dia antes de 12/12. A SPEC_F91 não fala de hora futura nem de hachura (R-9 e A-4 só falam de horas que passaram). O `REVISAO_DESIGNER_F91.md` não manda hachurar hora futura: em "Reprova" diz "hachura em dado medido", usa hachura para estimativa (equipe) e para o balde em curso no FinOps ("Hachurado = hora em curso", `src/lib/dias.ts`). Não mudei. Decisão do coordenador: (a) manter a hachura de "sem registro" para hora futura; (b) hora futura vazia, com borda, como a célula zero do designer, e a legenda sem "sem registro"; (c) hachurar só a hora em curso, como no FinOps.
2. **Sete linhas do Designer.** O `REVISAO_DESIGNER_F91.md` (B) escreve "Semana: mapa de calor de 7 linhas × 24 colunas". A folha mostra só os dias até hoje (quatro linhas em 24/12), porque o coordenador pediu que os dias futuros não virem linha. Se o Designer quer as sete linhas, com as três futuras vazias, é outra decisão.
3. **Título.** Regra do coordenador (fração de hora, acima). Com dado cheio, n = m; o exemplo A-4 dá "90,5 de 90,5".
4. **Alvo de toque em 390 px.** Com 24 colunas, cada célula tem cerca de 10 px de largura; o design pede colunas de duas horas (12 de 26 px) e o alvo de 44 px. Não implementado: o Designer decide.
5. **Rótulo do intervalo.** `Quadro.tsx` tem `intervalo` como "no período"; a cena propõe "nas datas escolhidas". São dois rótulos para o mesmo recorte: o dono escolhe um.

## Papéis
- supervisor: Marta | agentspec:architect:genai-architect
- worker: Lina | especialista-telas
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
