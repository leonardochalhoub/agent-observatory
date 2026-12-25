---
id: T-20261222-tokenomics-24h
title: "Tokenomics: as 24 horas de cada dia, as duas contas, De e Até"
titulo: "Tokenomics: 24 horas, De e Até"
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
  - src/components/tokenomics/dia.tsx
  - src/components/tokenomics/filtro.ts
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
  - src/components/tokenomics/cena.tsx
  - src/components/tokenomics/saiu.tsx
  - tests/e2e/tokenomics-historia.spec.ts
  - tests/e2e/tokenomics-equipe.spec.ts
creates_paths:
  - src/components/tokenomics/horas24-conta.ts
  - src/components/tokenomics/horas24.tsx
  - tests/e2e/tokenomics-24h.spec.ts
  - tests/unit/tokenomics-24h.spec.ts
  - tests/fixtures/idioma/tokenomics-24h.arquivos
source_note: "F18a tokenomics-24h"
created: 2026-12-25T04:03:11Z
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
accepted_at: 2026-12-25T04:26:47Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-24h.spec.ts
    - tests/unit/tokenomics-24h.spec.ts
    - tests/e2e/tokenomics-historia.spec.ts
    - tests/e2e/tokenomics-equipe.spec.ts
    - tests/fixtures/idioma/tokenomics-24h.arquivos
signed_off: true
signed_off_by: supervisor:Marta
signed_off_at: 2026-12-25T04:04:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4b7dcac3e6c3047d8aa34ab4502f9e9bad14cdaa7f9dcb3acff17f3a7b85e27a
accepted_tier: 1
accepted_attempt_id: 0be50fbf-8653-44eb-b0f8-cb67c9a922b5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4b7dcac3e6c3047d8aa34ab4502f9e9bad14cdaa7f9dcb3acff17f3a7b85e27a
acceptance_record_digest: sha256:7d386f6af323dc56786f9aa07d54e739afe7f323ad23842c00eb562328e9a838
---
Papel: worker Lina | especialista-telas.

# Tokenomics: as 24 horas do recorte, as duas contas, De e Até (tarefa 311)

## Success Criteria

```bash
# eval_1: a conta pura (horas24-conta.ts): tipos e unidade, em até 2 min (timeout 120). Cobre dias, cor, minutos, título, duas contas e o endereço com De e Até.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 120 sh -c 'npm run typecheck && npx vitest run tests/unit/tokenomics-24h.spec.ts --maxWorkers=2' 2>&1 | tail -40
}
# eval_2: telas inteiras (24 horas, título, duas contas, De e Até, larguras, ordem).
# O build roda fora da trava; a trava (flock) só em volta do playwright, em dois processos:
#   1) o arquivo novo sozinho (tests/e2e/tokenomics-24h.spec.ts, T24-1 a T24-9);
#   2) os casos antigos que medem o que a folha muda, escolhidos com -g: TH-1 e TE-1 (ordem, com b2), TH-11 (duas fotos),
#      TA-3 (rolagem e contraste de .tk, que agora tem o bloco novo), TF-10 (o quadro, mais embaixo, em 1272 × 649).
# Orçamento de navegador: 4 min. Estimativa de 9 casos novos + 5 antigos: passa de 3 min porque cada caso sobe o servidor e abre a aba (não medido nesta folha).
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-24h.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-equipe.spec.ts tests/e2e/tokenomics-acertos.spec.ts tests/e2e/tokenomics-filtros.spec.ts -g "TH-1 |TH-11 |TE-1 |TA-3 |TF-10 " 2>&1 | tail -40
}
```

## Pedido do dono
"essa parte foca numa média de dias calmos. Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos." (24/12, 18h26) "aqui está a quantidade de minutos e o período em date time para você comparar número de horas." (24/12, 18h26) "você mostra poucos números, gráficos interativos" (24/12, 18h26) "Adicione nesta página os mesmos filtros que temos nas demais, para o relatório ser orgânico em relação ao tempo" (24/12, 18h26) "você falou na tarefa do tokenomics que destas milhares de horas apenas 400~ eram dos agentes. Se isso é verdade, o dashboard está levando ao erro." (24/12, 19h33)

Fonte: `SPEC_F91_TOKENOMICS_TEMPO.md` v4 (fora do repositório), R-8 a R-11, R-14, anexo A, B e E; `REVISAO_DESIGNER_F91.md` (B, as 24 horas: medidas e cores). A folha `tokenomics-filtros` (que entrou antes) deixou De e Até de fora; esta folha os traz como B-8 próprio (R-4 e A-2 da spec: campos como no FinOps, `periodo=intervalo`, endereço antigo com `de` e `ate`).

## Estado da base
Base: `task/tokenomics-seletor` em `91870957`: o merge de `4f07e696` (painel-v1, PR #450) sobre a folha do seletor aceita (`bf9f95db`). Entre `5cfb6ae0` e `91870957` não há arquivo de tokenomics mudado em `src` ou `tests` (são 10 arquivos de outras abas).

- A folha do seletor já entregou: `#f-f` não existe mais; a factory vem do seletor do alto (`FactoryNoTopo`, `?factory=`) por `useFactory()`, com `factoryDoAlto` em `filtro.ts`; os testes ligados ao `#f-f` (TF-2, TF-4, TH-7, TH-8, TE-6 e TS-1/TS-2) já estão trocados. Esta folha não mexe na factory nem no seletor.
- A página tem um `main` com dois `div.tk` (o primeiro leva a barra e a cena; o segundo, as caixas), o grupo "Período" (`role="group"`), o quadro em `#b2q`, e o recorte em `data-testid="recorte"`.
- Já existem na base: `horasDoDia` (por factory e dia, 24 minutos) e `horasAbertas` por linha de dia e factory (`src/server/tokenomics.ts`, `linhaDoDia`). `Quadro.tsx` já tem a chave `intervalo` (rótulo "no período").

## Context
- Antes desta folha a página tem a cena, a barra de filtros, o quadro e a foto da esteira no bloco "O que saiu". O bloco "O dia" (gráfico do dia típico) já saiu com a folha filtros; esta folha põe no lugar dele o bloco das 24 horas (`#b2`), entre a cena e o quadro (R-13).
- Fração de hora (regra do coordenador): cada hora que já passou conta a fração dela que passou (a hora em curso aos 30 min conta 0,5). Título: n = soma das frações com agente; m = soma de todas. Dado cheio dá n = m ("90,5 de 90,5"). Às 12h00 a hora das 12h não conta.
- Hoje (período `dia`): 24 barras, uma por hora de São Paulo. Semana, Mês e De e Até: uma linha por dia, 24 células. 6 meses: uma linha por semana, com a média dos dias que já passaram aquela hora.
- Conta de agentes: minutos de agente da hora ÷ minutos de relógio que já passaram (60 numa hora acabada; os minutos decorridos na hora em curso). Dia antes de 12/12 é "sem registro" (nulo), nunca zero (D3).
- Título: "Houve agente trabalhando em {n} de {m} horas.", com n e m em frações de hora (uma casa decimal). Sem `horasDoDia` na resposta, diz "sem dado" (nunca zero).
- As duas contas, lado a lado: horas de agente (soma das 24 horas de cada dia ÷ 60) e horas de conversa aberta (a soma de `horasAbertas` das linhas "todas" do recorte, como no Dashboard). Por factory, sem linha daquela factory no dia, a conversa aberta é "sem dado" (nunca zero).
- Dados inventados: "Padaria Aurora", "Horta Vizinha", "Oficina do Vale" e "Sem factory". Nenhum número real.

## Behavior
- **B-1** — Em Hoje, as 24 horas são 24 barras (`.h24-barra`, `data-hora`); a altura é a média de agentes da hora, e a hora que ainda não começou não tem barra cheia. [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: T24-1 (eval_2); TK24-U5 (eval_1).
- **B-2** — Semana, Mês e De e Até: uma linha por dia (`.h24-linha`, uma célula `.h24-cel` por hora, com `data-dia`, `data-hora` e `data-valor`); 6 meses: uma linha por semana com a média. Cor por faixa 0, 1, 3, 6 e 12+ (classes `f0` a `f5`). Dia antes de 12/12 é sem registro (`fs`, valor vazio), não zero. Zero de um dia com registro é a faixa 0. [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: T24-2 e T24-7 (eval_2); TK24-U1, TK24-U2, TK24-U3 e TK24-U6 (eval_1).
- **B-3** — O título diz em quantas horas que já passaram houve agente trabalhando (`data-testid="h24-titulo"`): "Houve agente trabalhando em {n} de {m} horas.", com uma casa decimal; sem hora passada, "Nenhuma hora passou ainda neste recorte.". "Dia típico" não aparece em nenhum texto da página. [pedido: "essa parte foca numa média de dias calmos."] Prova: T24-1 e T24-3 (eval_2); TK24-U7 e TK24-U7b (eval_1).
- **B-4** — Mouse, foco, teclado (setas ←, →, ↑, ↓) e toque (tap) mostram no painel `data-testid="painel-hora"` o dia, a hora, os agentes e de qual factory (com a lista "Factory: minutos" quando é o dia). Clicar no rótulo de um dia (`.h24-rotulo`, ou de uma semana, em 6 meses) põe `periodo=intervalo` com `de` e `ate` desse dia ou dessa semana. [pedido: "você mostra poucos números, gráficos interativos"] Prova: T24-1, T24-4 e T24-6 (eval_2).
- **B-5** — Ao lado do título, as duas contas em `data-testid="duas-contas"`: "{agente} h de agente trabalhando" e "{aberta} h de conversa aberta, como no Dashboard"; a frase "Horas de agente somam o trabalho de cada agente. A conversa aberta conta do começo ao fim, mesmo parada: é a conta do Dashboard." fica embaixo. Com uma factory sem linha de conversa aberta naquele recorte, a segunda parte é "conversa aberta: sem dado". [pedido: "aqui está a quantidade de minutos e o período em date time para você comparar número de horas."] Prova: T24-5 (eval_2); TK24-U8 e TK24-U8b (eval_1).
- **B-6** — Em 1272 × 649, 984 × 662 e 390 × 844 a página não rola para o lado; o bloco aparece em cada uma. O toque numa célula de 390 px mostra o painel. [pedido: "você mostra poucos números, gráficos interativos"] Prova: T24-6 (eval_2).
- **B-7** — Quando o recorte começa antes de 12/12 (Mês, 6 meses, De e Até), a página diz "A conta começa em 12/12, o primeiro dia das factories." e as células antes dessa data são "sem registro". [pedido: "Adicione nesta página os mesmos filtros que temos nas demais, para o relatório ser orgânico em relação ao tempo"] Prova: T24-7 (eval_2).
- **B-8** — Barra de filtros com `#f-de` e `#f-ate` (campos `type="date"`, rótulos "De" e "Até", como no FinOps). Escolher as duas põe `periodo=intervalo&de=aaaa-mm-dd&ate=aaaa-mm-dd` no endereço, e a frase do recorte diz "de dd/mm a dd/mm". Um endereço antigo com só `de` e `ate` abre no intervalo. Data que não existe, ou `de` depois de `ate`, cai para Semana. A conta da página e do quadro usam o fim escolhido, limitado ao fim da resposta. [pedido: "Adicione nesta página os mesmos filtros que temos nas demais, para o relatório ser orgânico em relação ao tempo"] Prova: T24-8 (eval_2); TK24-U9, TK24-U9b e TK24-U9c (eval_1).
- **B-9** — Ordem dos blocos: a cena (`#b1`), as 24 horas (`#b2`), o quadro (`#b2q`). A foto da esteira sai (D9); as do observatório e da via láctea ficam, no bloco das 24 horas (TH-11 conta duas). [pedido: "você mostra poucos números, gráficos interativos"] Prova: T24-9 (eval_2); TH-1 e TE-1 (eval_2, ordem com `b2`); TH-11 (eval_2, duas figuras).

## Onde mexer (arquivo e função)
1. `src/components/tokenomics/horas24-conta.ts` (novo): `DESDE` ("2026-12-12"), `diasEntre`, `semanasDe`, `faixa`, `minutosDoDia` (nulo antes de 12/12; "" soma as factories), `decorridos`, `agentesNaHora`, `contaDoTitulo` (frações, B-3), `duasContas`, `celulasDaLinha`, `porFactoria` e `agoraSP` (relógio de São Paulo). Sem `Date.now()`.
2. `src/components/tokenomics/horas24.tsx` (novo): `Horas24` (barras em Hoje; grade nos demais; painel `painel-hora`; teclas ←, →, ↑, ↓; seleção que some quando a grade encolhe). Não tem `h2` nem `h3` novos: o título é `h24-titulo`.
3. `src/components/tokenomics/dia.tsx`: fica só `Foto` (`saiu.tsx` importa). Saem `Dia` (linha 120), `Grafico`, `Intro`, `UmaTarefa`, `BarraDeTempo` e `emCurso`.
4. `src/components/tokenomics/filtro.ts`: `Periodo` com `"intervalo"`; `Escolha` ganha `de?` e `ate?` (só existem com o intervalo, então os `toEqual` antigos seguem verdes); `doEndereco` lê `periodo=intervalo`, `de` e `ate`, e o endereço antigo só com `de` e `ate`; `paraEndereco` escreve os três. `doEndereco` continua lendo `factory` (é `factoryDoAlto`, na página, que valida).
5. `src/app/tokenomics/page.tsx`: a escolha `e` (a que a página já monta com `factoryDoAlto`) ganha o intervalo; a consulta usa `periodo=…`, e `&from=&to=` no intervalo; `periodRange("intervalo", …, { from, to })`; `ate` do intervalo; barra com `#f-de` e `#f-ate`; `<section id="b2">` com `<Horas24>` dentro do primeiro `div.tk`, depois de `#b1`.
6. `src/components/tokenomics.css`: regras `.tk .h24*`, com o prefixo `.tk .h24` (vence `.tk section button:not(.num)`, que dá 44 px de altura e 12 px de padding).
7. `src/i18n/tokenomics.json`: 20 textos novos em pt, es e en (os de `Houve agente…`, `Nenhuma hora…`, `… h de agente trabalhando`, `… h de conversa aberta…`, `conversa aberta: sem dado`, a frase das contas, `A conta começa em 12/12…`, `agentes trabalhando por hora`, `As 24 horas de hoje`, `As 24 horas do recorte`, `… sem registro`, `… agente(s) trabalhando`, `… em média de …`, `… min`, `… sem trabalho registrado`, `Passe o mouse…`, `de {de} a {ate}`). "De" e "Até" já existem em `finops.json`: não repetir. Saem os textos que só o gráfico antigo usava (`Dia típico…`, `Num dia típico…`, `No pico…`, `Ver os números dia a dia`, `Pico`, `Em média juntos`, e os de "Uma tarefa dentro do dia").
8. `src/components/tokenomics/cena.tsx`: `RECORTE` (linha 6) ganha `intervalo` ("nas datas escolhidas"). `src/components/tokenomics/saiu.tsx` (linha 157): sai a foto da esteira (`<Foto nome="esteira">`, D9).

Arquivos fora de `tests/`: 9 (horas24-conta.ts, horas24.tsx, dia.tsx, filtro.ts, page.tsx, tokenomics.css, tokenomics.json, cena.tsx, saiu.tsx). Dentro da tela: o seletor do alto nunca é reimplementado. Testes: `tests/unit/tokenomics-24h.spec.ts`, `tests/e2e/tokenomics-24h.spec.ts`, `tests/fixtures/idioma/tokenomics-24h.arquivos` (só `horas24.tsx`: é a tela nova; `dia.tsx` já está em `tokenomics-historia.arquivos`), e os ajustes de TH-1, TH-11 e TE-1 (ver "Testes antigos a ajustar").

## Armadilhas
- `.tk section button:not(.num)` põe `min-height: 44px` e `padding: 8px 12px` em todo botão da aba. Sem o prefixo `.tk .h24`, a célula de 24 colunas vira um botão de 44 px e as células se sobrepõem (T24-6 cobre isso).
- Seleção guardada por linha: quando a grade passa de 7 linhas para 1 (clicar num dia), a seleção antiga aponta para uma linha que não existe. Sem o `escolhida.g < grupos.length`, a página cai no erro do Next (T24-4 cobre isso).
- Fim do intervalo: a página tinha `ate = dados.janela.ate` fixo. Com o intervalo, o fim é o escolhido, limitado ao fim da resposta (T24-8 cobre isso).
- Semana é a janela da resposta: 18/12 a 24/12, sete linhas. Os números de 21/12 a 24/12 (T24-3 e T24-5) são do intervalo `?periodo=intervalo&de=2026-12-21&ate=2026-12-24`, não da Semana.
- Título com uma casa decimal: "12,0 de 12,0", "82,0 de 84,0". Inteiro não passa.
- Seletor de factory: é só o do alto (`escolheNoTopo`, em `tokenomics-topo.ts`); não há `#f-f`.
- Na fixture, `dias` é trocado inteiro pelas linhas de conversa aberta (`ABERTA`). Os outros números da página, que vêm de `dias`, não se afirmam nos testes T24.
- Texto novo passa por `tk(...)`, e a chave já existente em outra tabela não se repete (`todas as factories` está em `principal.json`; `De` e `Até` em `finops.json`). O teste de idioma (ID-1) pega a repetição.
- Hora de São Paulo: `agoraSP` usa `Intl` com `America/Sao_Paulo`. O relógio do teste é `geradoEm` de `2026-12-24T12:00:00-03:00`.
- Cor só por token: a rampa é `color-mix` de `--tk-fact` com `--tk-paper`; nenhuma cor fixa em `.ts` ou `.tsx`.
- Nada real em teste, contrato ou commit: factories, dias de horas e números são inventados.

## Testes antigos a ajustar (em `testes.patch`, contra `91870957`)
Sem `test.fixme` nesta folha. Cada troca muda só o que o comportamento novo muda, e tem o motivo:
- `tests/e2e/tokenomics-historia.spec.ts`, TH-1: a ordem vira `b1, b2, b2q, …` (o bloco das 24 horas entre a cena e o quadro, B-9).
- `tests/e2e/tokenomics-equipe.spec.ts`, TE-1: a mesma ordem.
- `tests/e2e/tokenomics-historia.spec.ts`, TH-11: duas figuras (céu e via láctea, no bloco das 24 horas); a esteira saiu (D9).
- `tests/e2e/tokenomics-24h.spec.ts` (novo): T24-1 a T24-9.
- `tests/unit/tokenomics-24h.spec.ts` (novo): TK24-U1 a TK24-U9c.
- `tests/fixtures/idioma/tokenomics-24h.arquivos` (novo): `src/components/tokenomics/horas24.tsx`.

Conferidos na base e que não precisam de troca: TH-2 e TH-4 (a cena não muda; o gráfico antigo já saiu na folha 293), TH-13 e TA-3 (o texto já não cita o dia típico; TA-3 mede rolagem e contraste de `.tk`, e o bloco novo entra nessa medida: por isso TA-3 está em eval_2), TF-4 e TF-10 (TF-10 rola até o quadro, que desce; TF-10 está em eval_2 por isso), TF-U2 e TF-U3 (`doEndereco` continua lendo `factory`; o seletor do alto não mudou esse contrato), TH-12 (mede rolagem e contraste de página inteira em seis combinações; a parte nova já está em TA-3 e T24-6, então fica fora de eval_2 para caber no orçamento).

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: dias, cor, minutos, título em frações, duas contas, altura da hora e o endereço com De e Até (até 2 min)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5, B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "as 24 horas na tela: barras e grade, título, painel com mouse, teclado e toque, as duas contas, o recorte antes de 12/12, De e Até, a largura sem rolagem, a ordem, e os casos antigos que medem o que muda (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 600  # build (fora da trava) + dois processos de playwright (orçamento de navegador: 4 min)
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
Você abre a Tokenomics na semana, vê as 24 horas de cada dia com o que cada factory trabalhou, lê quantas horas tiveram agente e as duas contas lado a lado, e escolhe De e Até como nas outras abas. A factory continua no seletor do alto.

## Mensagens esperadas na base (antes desta folha, em `91870957`)
- TK24-U1 a TK24-U9c: `Failed to load url @/components/tokenomics/horas24-conta` (o módulo não existe antes desta folha).
- T24-1 a T24-9: `h24-titulo` não aparece, `#f-de` não existe, e a ordem não tem `b2`.
- TH-1 e TE-1: a lista de ids não tem `b2` (falha por ordem).
- TH-11: uma figura (a esteira), e o teste espera duas.
- Rodado nesta folha de contrato: o `horas24-conta.ts` do `proto.patch` aplicado sobre a base (o `proto.patch` inteiro não aplica nem em `91870957` nem em `d665e7a1`: as pré-imagens são de bases diferentes). Resultado: 10 de 13 unidades passam. TK24-U7 falha porque o protótipo conta a hora das 12h inteira (n = 83, não 82,33: a regra de fração não está lá). TK24-U9 e TK24-U9c falham porque o `filtro.ts` do protótipo não entrou nesse teste parcial. O e2e não rodou (sem `next build`, conforme o pedido).

## Bordas
- entrada: dia antes de 12/12 é sem registro (nulo), e hora sem minuto é zero, não sem dado (tests/unit/tokenomics-24h.spec.ts)
- legado: endereço com só `de` e `ate`, sem `periodo`, abre no intervalo (tests/unit/tokenomics-24h.spec.ts)
- colisao: clicar num dia com a grade de sete linhas já montada troca a grade, e a seleção antiga não quebra a página (tests/e2e/tokenomics-24h.spec.ts)
- tempo: hora em curso com 20 minutos passados conta 20/60 no título e na média (tests/unit/tokenomics-24h.spec.ts)
- falha: data inexistente, e `de` depois de `ate`, caem para Semana; factory sem linha de conversa aberta mostra "sem dado" (tests/unit/tokenomics-24h.spec.ts)
- real: a página compilada com dados inventados, em 1272 × 649, 984 × 662 e 390 × 844, com as horas, o painel e as duas contas (eval_2)

## Rótulos
- texto novo: os 20 de `tokenomics.json` listados no item 7 de "Onde mexer".
- texto que sai: "Dia típico…", "Num dia típico…", "No pico…", "Ver os números dia a dia", "Em média juntos", "Pico", "Uma tarefa dentro do dia" e os textos do bloco de uma tarefa, do gráfico antigo.

## Dúvidas (não resolvidas nesta folha)
1. **Título.** Regra do coordenador: cada hora que passou conta a fração dela que passou. Com dado cheio sai n = m ("90,5 de 90,5" no dado do dono). Com o dado inventado da tela, às 12h00, "82,0 de 84,0"; às 12h20, "82,3 de 84,3".
2. **Rótulo do intervalo.** A base já tem `intervalo` em `Quadro.tsx` com "no período"; esta folha propõe "nas datas escolhidas" no recorte (`cena.tsx`). São dois rótulos para o mesmo recorte: o dono escolhe um.
3. **Alvo de toque em 390 px.** Com 24 colunas, cada célula tem cerca de 10 px de largura; o design pede colunas de duas horas (12 de 26 px) e o alvo de 44 px. Não implementado: o Designer decide.
4. **Fotos da aba.** Resolvido pelo coordenador: sai só a da esteira (D9); observatório e via láctea ficam no bloco das 24 horas (TH-11 conta duas).
5. **Conversa aberta por factory.** Resolvido na base: a API manda `horasAbertas` em cada linha de dia e factory (`linhaDoDia`, em `src/server/tokenomics.ts`). Sem linha da factory naquele dia, a conversa aberta dela é "sem dado".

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
