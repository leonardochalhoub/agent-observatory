---
id: T-20261222-tokenomics-filtros-d
title: "Tokenomics: filtros da aba, cena com N factories e o quadro do Dashboard"
titulo: "Tokenomics: filtros, cena e quadro"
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
  - src/components/tokenomics/filtro.ts
  - src/components/tokenomics/cena.tsx
  - src/components/tokenomics/saiu.tsx
  - src/components/Quadro.tsx
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
creates_paths:
  - tests/unit/tokenomics-filtros.spec.ts
  - tests/e2e/tokenomics-filtros.spec.ts
source_note: "F18a tokenomics-filtros-d"
created: 2026-12-25T01:56:59Z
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
accepted_at: 2026-12-25T02:24:03Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-filtros.spec.ts
    - tests/e2e/tokenomics-filtros.spec.ts
signed_off: true
signed_off_by: supervisor:Íris
signed_off_at: 2026-12-25T01:59:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:963663e2161d1889cb4c6ebf818f982134d392f55961aff7cd0fd5d945e66487
accepted_tier: 1
accepted_attempt_id: 9e2534db-ffb4-4e50-94d5-18fcf3de2126
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:963663e2161d1889cb4c6ebf818f982134d392f55961aff7cd0fd5d945e66487
acceptance_record_digest: sha256:7f45e6fb765c0aa39ff8b73cc38f440543d716f78d26e331c947cde7fa2208b9
---
Papel: worker Lívia | especialista-telas; leia a definição dela e atue como tal.

# Tokenomics: filtros da aba, cena com N factories e quadro ao vivo (folha 2 da tarefa 293)

## Success Criteria

```bash
# eval_1: typecheck e a conta pura (cena, linha "Sem factory", endereço). Até 2 min.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-filtros.spec.ts 2>&1 | tail -40
}
# eval_2: telas. O build roda fora da trava; a trava só em volta do playwright, com -g escolhendo os casos (até 5 min de navegador).
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-filtros.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-equipe.spec.ts tests/e2e/tokenomics-acertos.spec.ts -g "TF-|TH-1|TH-6|TH-8|TH-12|TE-1|TE-8|TE-10|TA-3" 2>&1 | tail -40
}
```

## Pedido do dono
"Adicione nesta página os mesmos filtros que temos nas demais, para o relatório ser orgânico em relação ao tempo" (24/12, 18h26). "não é 1 pessoa e uma factory. é uma pessoa e N factories, cada uma com M agentes e Z tarefas" (24/12, 18h26). "aqui eu quero o quadro kanban atualizado como no dashboard." (24/12, 18h26). "você mostra poucos números, gráficos interativos" (24/12, 18h26).

Fonte: `SPEC_F91_TOKENOMICS_TEMPO.md` v3 (fora do repositório), R-1 a R-6, R-12 a R-15, anexo A, C, D e E; e `REVISAO_DESIGNER_F91.md` (A, F, G). Esta folha muda `page.tsx` inteiro. Não toque `equipe.tsx`, `engenheiro.tsx` nem `config/tokenomics.json`: são da tarefa 295.

Fora desta folha (folha 3, `tokenomics-filtros-datas`): De e Até, o período `intervalo` nas rotas, e o endereço antigo com `de` e `ate`.

## Behavior
- **B-1** — A cena mostra, uma a uma, você e cada factory com trabalho no período: nome, "M agentes · Z tarefas" com o recorte ("na semana"). O título diz quantas factories são ("6 factories"); com 1, "Uma pessoa. Uma factory.". Factory sem trabalho no período não entra. [pedido: "não é 1 pessoa e uma factory. é uma pessoa e N factories, cada uma com M agentes e Z tarefas"] Prova: TF-1 (eval_2); cenaDe (eval_1).
- **B-2** — "Sem factory" (as conversas com os bots e o resto) vem na resposta em `sem`, fora de `factories`. Sai em uma linha embaixo da cena, não entra no título nem na grade, e some quando `sem` não tem execução nem concluída. [pedido: "não é 1 pessoa e uma factory. é uma pessoa e N factories"] Prova: TF-3 (eval_2); linhaSemFactory (eval_1).
- **B-3** — Cada factory diz se está trabalhando agora, com desenho e com palavra: cheia com "● trabalhando agora", ou anel com "○ parada há N h" (N calculado de `ultimaAtividade` até `janela.geradoEm`). Ordem: trabalhando, esperando você, parada, sem registro; empate, pelo nome. A situação é a da aba Factories (D1). [pedido: "não é 1 pessoa e uma factory. é uma pessoa e N factories"] Prova: TF-1 (eval_2); cenaDe (eval_1).
- **B-4** — O cartão é um botão (`aria-pressed`) de 44 px de altura mínima. Clicar nele põe `factory=<id>` no endereço e filtra a página; "Todas as factories" (`cena-todas`) é o primeiro e volta a tudo. O escolhido tem borda de 2 px e "✓ filtrando". [pedido: "não é 1 pessoa e uma factory. é uma pessoa e N factories"] Prova: TF-2 (eval_2).
- **B-5** — A barra no alto tem o filtro de factory (`#f-f`) e os períodos Hoje, Semana, Mês e 6 meses, abrindo em Semana. Semana não aparece no endereço; os outros vão em `periodo`. [pedido: "Adicione nesta página os mesmos filtros que temos nas demais"] Prova: TF-4 (eval_2); doEndereco e paraEndereco (eval_1).
- **B-6** — Todo número, gráfico e frase que depende do tempo muda com o período e com a factory, e a página diz o recorte numa linha (`data-testid="recorte"`), por exemplo "Mostrando Escola Sem Diploma, no mês.". [pedido: "para o relatório ser orgânico em relação ao tempo"] Prova: TF-5 (eval_2).
- **B-7** — Sai a barra própria da aba ("Filtros", "Ir para" e o `#campos`). A busca de tarefa (`#f-t`) fica ao lado da frase do recorte (D4), e escolher uma tarefa continua possível. [pedido: "Adicione nesta página os mesmos filtros que temos nas demais"] Prova: TF-4 (eval_2).
- **B-8** — O quadro é o do Dashboard, a mesma peça `Quadro` (`data-testid="quadro"`); o título e a pílula vêm dela, como no Dashboard (hoje "Quadro de tarefas"; a folha do quadro-certo troca para "Quadro Kanban"). Fica fora do elemento `.tk`, num cartão com a borda de papel, com a altura dada pela propriedade `altura` (px, ligada a `livreDaColuna` para contar quantos cartões cabem por coluna; sem a ligação, uma coluna mostra um cartão só) e com o período e a factory escolhidos. [pedido: "aqui eu quero o quadro kanban atualizado como no dashboard."] Prova: TF-6 (eval_2).
- **B-9** — Ordem dos blocos nesta folha: cena, o quadro (no lugar do dia típico, que sai), o que saiu sem o "Quadro por situação", equipe, N vezes, autonomia, onde você entra e como contamos. A página não fica mais alta que hoje. [pedido: "você mostra poucos números, gráficos interativos"] Prova: TF-7 (eval_2).
- **B-10** — A cena cabe inteira na primeira tela de 1272 × 649 com seis factories: cartões de 196 × 108 px em 4 colunas; com "Todas as factories" são 7 botões, então 4 + 3. Em 984 px, 3 colunas; em 390 px, 2 colunas de 171 × 104; sem rolar para o lado. [pedido: "não é 1 pessoa e uma factory. é uma pessoa e N factories"] Prova: TF-1, TF-8, TF-9 e TF-10 (eval_2). TF-10 confere que a coluna Concluída mostra ao menos 3 cartões depois de rolar até o quadro, a 1272 × 649, com seis cartões simulados a partir da forma de `/api/quadro`.
- **B-11** — Trocar de período ou de factory responde em até 1 segundo; o que estava na tela fica, apagado (`data-pendente`), até o novo chegar. [pedido: "para o relatório ser orgânico em relação ao tempo"] Prova: TF-5 (eval_2).
- **B-12** — O botão "Ver com tudo junto" do bloco Engenheiro N vezes (a prop `verTudo` que `page.tsx` passa; `engenheiro.tsx` não muda) tira a factory do endereço e volta a tudo. Com uma factory escolhida, o texto do bloco continua dizendo que só vale para tudo junto até a tarefa 295. [pedido: "Adicione nesta página os mesmos filtros que temos nas demais"] Prova: TF-2 (eval_2).

## Onde mexer (arquivo e função)
1. `src/components/tokenomics/filtro.ts`:
   - `Periodo` vira `"dia" | "semana" | "mes" | "6meses"`. `Escolha` passa a `{ p: Periodo; f: string; t: string | null }`; `INICIO` vira `{ p: "semana", f: "", t: null }`.
   - `doEndereco(busca: string, ids: readonly string[])`: `periodo` válido ou Semana; `factory` só se estiver em `ids`; `tarefa` lido como hoje. Entrada ruim é ignorada.
   - `paraEndereco(e: Escolha): string`: Semana sai do endereço; `factory` e `tarefa` como hoje.
   - `CenaFactory = { id; nome; estado: "trabalhando" | "esperando-voce" | "parada" | "sem-registro"; agentesAgora; execucoes; concluidas; ultimaAtividade: string | null }`, o formato de `factories` em `src/server/factories.ts`.
   - `cenaDe(fs: CenaFactory[]): CenaFactory[]`: recebe só `factories` da resposta (o `sem` nunca está aqui). Sai o que tem `execucoes === 0 && concluidas === 0`. Ordem: trabalhando, esperando-voce, parada, sem-registro; empate, pelo nome.
   - `linhaSemFactory(sem: CenaFactory): CenaFactory | null`: devolve `sem` se tem execução ou concluída; senão `null`.
   - Sai `comDado` e `datasDe`.
2. `src/app/tokenomics/page.tsx`:
   - Lê `/api/factories?periodo=…` (resposta `{ periodo: {chave, rotulo}, avisos, factories, sem }`) e `/api/quadro?periodo=…`, com a factory de `useFactory()`. `/api/tokenomics` continua para o resto da página.
   - Sai a barra `.barra` com "Filtros" e "Ir para", o `#campos`, o `#indice`. Entra a barra nova: select `#f-f`, grupo com os quatro períodos (`aria-pressed`) e a busca `#f-t` ao lado do recorte (`data-testid="recorte"`).
   - `verTudo` do Engenheiro: `muda` com `f: ""` (B-12).
   - O quadro vai depois de `#b1`, num `<section id="b2q">` fora de `<div className="tk">`, com `<Quadro … altura={…} />`. Depois, volta a `.tk` com `#b3` em diante.
   - `altura` (420 px) vai para `Quadro`, que o passa a `ColunaQuadro` e a `useColuna`, e de lá a `useCabem`: a conta de cartões usa a altura dada, medida a partir do topo do quadro.
   - Estado de pendente: a última resposta boa fica na tela com `data-pendente` até a nova chegar (B-11).
3. `src/components/tokenomics/cena.tsx`: reescrita. Recebe `factories` e `sem` da resposta. IDs de teste fixos: `cena-titulo` (título), `cena-factory` (cada cartão, botão com `aria-pressed`), `cena-todas` (o primeiro, "Todas as factories"), `cena-sem-factory` (a linha de baixo, com `linhaSemFactory`).
4. `src/components/tokenomics/saiu.tsx`: sai a função `Quadro` (o bloco "Quadro por situação") e as duas chamadas `<Quadro c=… />`. Nada mais muda.
5. `src/components/Quadro.tsx`: propriedade opcional `altura?: number` (px). Sem ela, tudo como hoje. Com ela, `livreDaColuna` usa esse valor no lugar de `window.innerHeight - rodape - topo`. O teste "cabe na tela" do Dashboard segue verde sem mudar.
6. `src/components/tokenomics.css`: grade da cena (3 × 2; 2 colunas em 390) e a moldura do quadro; nenhuma regra de `.tk h3`, `.tk ul`, `.tk p` ou `.tk section button` atinge o quadro.
7. `src/i18n/tokenomics.json`: textos novos em pt, es e en, com as mesmas `{chaves}`. Textos que saem somem da tabela.

## Armadilhas
- A página tem UM só `<main>` em volta de tudo; dentro dele, `<div className="tk">`, o quadro em `section#b2q` fora de `.tk`, e outro `<div className="tk">`.
- Passe `altura={520}` ao `Quadro` (TF-10).
- Os quatro botões de período ficam num `<div role="group" aria-label={...}>` com o texto "Período" da tabela (TH-6 e TH-8).
- O código do ciclo anterior já está na pasta: só o grupo dos períodos falta.
- Ordem dos blocos: equipe, depois Engenheiro N vezes, depois autonomia (B-9; TE-1 e TH-1).
- As janelas de equipe, autonomia, onde você entra e como contamos devolvem o foco a quem abriu, como hoje: não chame `setJanela` direto (TE-8).
- Nada rola para o lado em 1272: a regra `.tk .cena { grid-template-columns: 1fr 1fr }` de hoje não pode sobrar em volta da grade de 4 cartões (TA-3, TE-10, TH-12).
- A página tem um só `<main>`; o que ficar sem uso (ex.: `Cartao` em `saiu.tsx`) sai.
- Não mexa em `equipe.tsx`, `engenheiro.tsx` nem em `config/tokenomics.json`.
- `.tk h3`, `.tk ul`, `.tk p` e `.tk section button` mudam os cartões do quadro: o quadro não pode estar dentro de `.tk`.
- `livreDaColuna` dá negativo no meio de uma página comprida: por isso o `altura`.
- "parada há N h" depende do relógio: o teste confere o formato (`/○ parada há \d+ h/`), não o número.
- A altura da cena precisa caber nos pisos: duas linhas de 108 px com 12 de vão (228 px), mais título, frase e barra. Se não couber em 649 px, o número medido vai para o teste, não um palpite.
- Texto que precisa caber numa linha ("Escola Sem Diploma" em 196 px; "Observatory" em 171 px no celular): medir com `~/.local/state/professor/bin/mede-texto.mjs` junto com o build.
- Hora de São Paulo: os testes usam `timezoneId: "America/Sao_Paulo"`.

## Testes antigos a ajustar (em `testes.patch`, na mesma folha)
Rodados contra o protótipo com o `LD_LIBRARY_PATH` do dev-env (`antigos-trio.log`): 11 passam e 16 falham. Os 16 ficaram `test.fixme` no patch, com o motivo escrito ao lado (TH-1, TH-2, TH-3, TH-4, TH-5, TH-7, TH-8, TH-11, TH-13, TA-1, TA-2, TA-3, TE-1, TE-6, TE-8, TE-11): eles afirmam a ordem com o dia típico, o "Quadro por situação", os números do padrão Tudo e textos que saíram. Reescrever na folha `tokenomics-24h` e nas folhas seguintes; não estão cobertos pelo eval desta folha. O "cabe na tela" de `cartao.spec.ts` e `faixa-da-factory.spec.ts` passa com `-g "cabe na tela"` (`antigos-cabe.log`).
O patch já está em `testes.patch`: o TH-6 de `tokenomics-historia` vira `test.fixme` (os períodos 3 dias, datas e Tudo saem daqui e vão para a folha `tokenomics-filtros-datas`); o `tokenomics-acertos` troca o "Quadro por situação" pelo `data-testid="quadro"`. O `tests/unit/tokenomics.spec.ts` não muda: ele lê `tests/fixtures/tokenomics-amostra.html`, não a página.
- `tests/e2e/tokenomics-historia.spec.ts` linhas 148, 160 e 171: `#f-p` com `"3"`, `"outro"` e `"tudo"` passam a `"dia"`, `"semana"`, `"mes"` e `"6meses"`.
- `tests/e2e/tokenomics-historia.spec.ts` linha 59: "Dia típico…" sai da cena.
- `tests/e2e/tokenomics-acertos.spec.ts` linha 100: "Quadro por situação" sai; passa a `data-testid="quadro"`.
- `tests/unit/tokenomics.spec.ts` linha 82: o trecho de `AMOSTRA` que lê `$("f-p").innerHTML` ajusta ao novo seletor.
- `casca` e `nome-na-aba`: conferir com `python ~/fabrica/bin/conferencia.py`.

## Context
- A aba já promete R-1 a R-8 e R-14 a R-20 de `SPEC_F76_TOKENOMICS.md`; esta folha mantém o que não conflita.
- Dados inventados: "Loja Aurora", "Horta Vizinha", "Caixa Norte", "Escola Sem Diploma", "Oficina do Vale", "Mirante Sul" e "Sem factory". Nenhum número ou nome real.
- Testes novos, na pasta da folha: `unit/tokenomics-filtros.spec.ts` (TF-U1, TF-U1b, TF-U1c, TF-U2, TF-U3) e `e2e/tokenomics-filtros.spec.ts` (TF-1 a TF-9). Copiar para `tests/unit/` e `tests/e2e/` na hora de rodar.

## Goal
Você abre a Tokenomics na semana de agora, escolhe a factory e o período como nas outras abas, vê quem trabalha agora em cada factory e o quadro do Dashboard, ao vivo, no mesmo recorte.

## Mensagens esperadas na base (antes desta folha)
- TF-1: `expected 2 to be 6` (a cena atual não tem cartões por factory).
- TF-4: `expected 0 to be 4` (os períodos são Tudo, Últimos 7, Últimos 3 e Escolher datas).
- TF-6: `expected 0 to be > 0` (o quadro está no `.tk`, sem `altura`).
- TF-U1: `cenaDe is not a function`.

## Rótulos
- texto trocado: "Tudo (…)" vira "Semana", "Hoje", "Mês" e "6 meses".
- texto novo: "N factories", "● trabalhando agora", "○ parada há N h", "✓ filtrando", "Sem factory", "Mostrando {quem}.". O título do quadro não é texto novo: é o do componente `Quadro`.
- texto que sai: "Filtros", "Ir para", "Quadro por situação", "Abrir o quadro", "Fechar o quadro", "Dia típico", "Escolher datas".

## Bordas
- entrada: factory sem tarefa nem execução no período; endereço com `periodo` ou `factory` inválido (tests/unit/tokenomics-filtros.spec.ts, TF-U1 e TF-U3; tests/e2e/tokenomics-filtros.spec.ts, TF-1).
- legado: endereço com `periodo=tudo`, o valor de antes desta folha (tests/unit/tokenomics-filtros.spec.ts, TF-U3).
- colisao: clicar numa factory com a tarefa escolhida; a tarefa sai (tests/e2e/tokenomics-filtros.spec.ts, TF-2).
- tempo: troca de período com a resposta atrasada (tests/e2e/tokenomics-filtros.spec.ts, TF-5).
- falha: `sem` sem execução nem concluída some da página, sem zero (tests/unit/tokenomics-filtros.spec.ts, TF-U1c).
- real: seis factories em 1272 × 649, 984 × 662 e 390 × 844 (tests/e2e/tokenomics-filtros.spec.ts, TF-1, TF-8 e TF-9).

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a cena (cenaDe), a linha Sem factory (linhaSemFactory) e o endereço (doEndereco e paraEndereco)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a cena com seis factories, o filtro, o Engenheiro com Ver com tudo junto, o quadro fora de .tk, a ordem e a troca de período (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
    terminal: true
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
- supervisor: Íris | agentspec:architect:genai-architect
- worker: Lívia | especialista-telas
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
