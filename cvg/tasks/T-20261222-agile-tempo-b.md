---
id: T-20261222-agile-tempo-b
title: "Aba Agile: a linha do tempo dos épicos e a escolha das visões"
titulo: "Agile: a linha do tempo"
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
  - src/lib/idioma.ts
  - src/components/Agile.tsx
  - src/components/ComoTrabalhamos.tsx
  - tests/e2e/agile-tempo.spec.ts
  - tests/unit/passagens.spec.ts
  - tests/fixtures/idioma/agile-tempo.arquivos
  - tests/fixtures/agile-epico/agile-tempo.json
creates_paths:
  - src/lib/passagens.ts
  - src/components/LinhaDoTempo.tsx
  - src/components/tempo.css
  - src/i18n/agile-tempo.json
source_note: "F18a agile-tempo-b"
created: 2026-12-25T12:39:48Z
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
accepted_at: 2026-12-25T13:00:39Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-tempo.spec.ts
    - tests/unit/passagens.spec.ts
    - tests/fixtures/idioma/agile-tempo.arquivos
    - tests/fixtures/agile-epico/agile-tempo.json
signed_off: true
signed_off_by: supervisor:Paula
signed_off_at: 2026-12-25T12:42:52Z
signed_off_sig: hmac-sha256-v3:705d1b9b:242989c801c016e0e455b1aec2f36f69eeb866628f08f9d18cee0b27b0823407
accepted_tier: 1
accepted_attempt_id: b19165f3-dca8-4765-9f82-d7bb8e07e28e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:242989c801c016e0e455b1aec2f36f69eeb866628f08f9d18cee0b27b0823407
acceptance_record_digest: sha256:054746945cced3bc839922ce31339d2cd18a768ba866b293450d04f7cdaf619a
---
Papel: worker Nina | especialista-telas; leia a definição dela e atue como tal.

# Aba Agile: a linha do tempo e a escolha das visões

## Pedido do dono
"Nesta aba podem existir Épicos, e dentro dos épicos, histórias. Quero isso bem completo [...] ser muito bonito é fundamental" (23/12). Aprovado no mesmo dia: "Aprovo". A proposta aprovada dizia: "Backlog por épico, linha do tempo com cada passagem de situação, página do épico e seis relatórios".
"eu quero todas ao vivo, com opção de pausar" (Tech Lead, 23/12).
"quero que apareça date times utc-3 dos milestones importantes" (22/12).
"Em todas as visões eu quero poder filtrar pela factory como padrão esse botão" (23/12).
"que traduza tudo, menos os inputs do usuário e os traces etc." (22/12).
"acontece bastante isso no site, já te pedi para resolver" (sobre a busca que falhou, 23/12).

Esta folha entrega só a visão "Linha do tempo" da aba Agile e a escolha das visões (lista no celular). Não há página do épico aqui (parte 2) nem rota nova (parte 1, `agile-trabalho`, que esta folha lê como dependência).

## Behavior
- **B-1** — O endereço é `/agile?visao=tempo`. Com `dias=7` a janela são 7 dias (de 18/12 a 24/12, no dia de referência 24/12/2026). Sem `dias`, ou com outro valor, é Tudo: do dia do primeiro pedido até hoje, no máximo 90 dias. [pedido: "linha do tempo com cada passagem de situação"]
- **B-2** — `trechos` e `tempo` em `src/lib/passagens.ts` batem com `tests/fixtures/agile-epico/contas.mjs`. No mesmo instante vale a situação mais forte (andamento, esperando, planejada); sem nenhuma aberta, "nada". A duração sai como "47 min", "1 h 8 min" ou "2 d 11 h". [pedido: "linha do tempo com cada passagem de situação"]
- **B-3** — Factories na ordem de `/api/agile`. Dentro de cada uma, os épicos pela hora do primeiro trecho; "Ainda sem épico" por último e sem link. Canceladas não entram. Épico sem nada na janela não aparece, e factory sem linha também não. [pedido: "linha do tempo com cada passagem de situação"]
- **B-4** — O desenho é em porcentagem, uma coluna por dia de Brasília (`periodRange`). O nome da data aparece a cada `k` dias, com `k` o menor que deixa 56 px ou mais entre dois. Quando todas as histórias do épico estão prontas, o sinal "Tudo pronto em {data}" fica no fim do último trecho. [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-5** — Cada linha tem um botão de faixa, com `aria-haspopup="dialog"` e rótulo "Ver as passagens de {nome}". Ao abrir, um `popover="auto"` mostra as passagens com a mais nova em cima, com data, hora de Brasília e duração, dentro da janela. Esc fecha e devolve o foco à faixa. Épico aberto é estado da página e não vai ao endereço. [pedido: "linha do tempo com cada passagem de situação"]
- **B-6** — As duas visões se atualizam sozinhas em até 30 s, com o épico e a lista de passagens ainda abertos, e a pausa segura tudo sem mudar o que se vê. [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-7** — A linha do tempo segue a factory escolhida no alto da página: com a factory escolhida, só as linhas dela. Factory sem história diz "Ainda não há histórias em {factory}.". [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"]
- **B-8** — Os textos da visão estão em `src/i18n/agile-tempo.json`, nos três idiomas, sem texto solto (`idioma.spec.ts`, `idioma-principal.spec.ts`). Nome de épico e título de história, escritos por pessoa ou agente, não são traduzidos. [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."]
- **B-9** — As visões seguem a ordem fixa: Épicos, Quadro, Backlog, Linha do tempo, Relatórios, Como trabalhamos, Agenda; só aparece a que já existe (Relatórios ainda não). A 1272 px são botões numa linha; a 390 e a 360 px são uma lista do próprio aparelho, com o título "Agile" inteiro. No celular, a linha do tempo vira `.lt-lista`: um cartão por épico, com link para a página dele, datas e "7 de 9 histórias prontas", sem botões de período, e com todos os épicos mesmo com `dias=7`. [pedido: "Backlog por épico, linha do tempo com cada passagem de situação"]
- **B-10** — Quando a rota falha, a visão mostra "Não foi possível carregar os dados." com "Tentar de novo", que volta com os dados quando a rota volta. [pedido: "acontece bastante isso no site, já te pedi para resolver"]
- **B-11** — Nada rola para o lado a 1272, 984, 390 e 360 px. As cores são `var(--...)` do tema, claro e escuro, sem cor fixa em `.ts` ou `.tsx`, o CSS é a cópia pronta de `tempo.css`, e o `visoes.css` que já está no painel não muda. [pedido: "ser muito bonito é fundamental"]

## Onde mexer (arquivo e função)
1. `src/lib/passagens.ts` (novo): `trechos(listas, agora)`, `tempo(ms, int)` e `linhas(agile, passagens, agora, desde)`, copiados de `contas.mjs` e tipados.
2. `src/components/LinhaDoTempo.tsx` (novo): a visão (faixas, popover, lista do celular, período, legenda e sinal de pronto).
3. `src/components/tempo.css` (novo): `cp tests/fixtures/agile-epico/tempo.css src/components/tempo.css`. Não editar à mão. `src/components/visoes.css` já está no painel: não mexer.
4. `src/i18n/agile-tempo.json` (novo): `cp` de `tests/fixtures/agile-epico/agile-tempo.json`, sem a chave repetida (ver "Chaves e fontes").
5. `src/lib/idioma.ts`: registra a tabela `agile-tempo.json`.
6. `src/components/Agile.tsx`: a visão `tempo` em `?visao=tempo`, a troca com `pushState` (como `como` já faz), a pílula e o passo de `dados`, `tentar`, `factory` e `cab` a cada visão.
7. `src/components/ComoTrabalhamos.tsx`: na lista `VISOES` (linha 64), acrescente só `["tempo", "Linha do tempo"]` entre `backlog` e `como`. A Agenda continua por último.
8. `tests/fixtures/idioma/agile-tempo.arquivos` (novo): lista `src/components/LinhaDoTempo.tsx` para o teste procurar texto solto.

## Armadilhas
- O mock de `/api/agile` (`/\/api\/agile(\?.*)?$/`) não pega `/api/agile/trabalho`. Os testes de tela precisam do mock da rota nova: a supervisora o escreve no teste pronto.
- As cores moram em variáveis de `.agile`: a visão inteira fica dentro de um `.agile`.
- `.agile button` zera todo botão, e `globals.css` dá borda a todo `th` e `td`. O CSS pronto já conta com isso: importe `agile.css` antes.
- Até 700 px a barra do título vira uma linha só (`ao-vivo.css`); é o que `visoes.css` conserta. Sem ele, "Agile" quebra no meio em inglês.
- O contêiner da linha do tempo usa `overflow: clip`, não `hidden`: `hidden` prende o cabeçalho que gruda no alto.
- Dia de Brasília: `America/Sao_Paulo`, com `FUSO = 3 h`. Meia-noite de Londres não serve.
- Relógio: a visão lê `Date.now()` só pela referência de `contas.mjs` (`AGORA`), uma vez por render.
- Rode cada arquivo de teste sozinho: vitest e playwright com vários arquivos saem 0 se um deles existir.
- O repositório é público: só a cena inventada em teste, fixture ou comentário.

## Context
A árvore da aba (`Agile.tsx`) e o aviso ao vivo (`useLiveCalmo(30_000)`, `useBatida(30_000)`) já existem em `origin/painel-v1`. A parte 1 (`agile-trabalho`) entrega `GET /api/agile/trabalho` com `Trabalho`; esta folha depende dela. Os testes e a cena são escritos pela supervisora antes do bind e não pelo executor: `tests/unit/passagens.spec.ts`, `tests/e2e/agile-tempo.spec.ts`, e o mock da rota nova. A marcação de referência é `tests/fixtures/agile-epico/marcacao-tempo.txt`: copie a estrutura, as classes, os atributos e a ordem.

## Goal
Em `/agile?visao=tempo`, a aba mostra uma linha do tempo por épico, dia a dia, com as passagens de situação de cada história, tirada de `/api/agile` e `/api/agile/trabalho`, e a escolha das visões em ordem fixa, com lista no celular.

## Mensagens esperadas na base
`eval_1` falha porque `src/lib/passagens.ts` não existe; `eval_2` falha porque a visão `?visao=tempo` não existe.

## Rótulos
Textos de tela, todos em `agile-tempo.json`: "Linha do tempo", "7 dias", "Tudo", "Épico", "Ainda sem épico", "Em andamento", "Esperando", "Planejada", "Sem trabalho aberto", "O que aconteceu de fato. Aqui não há prazo.", "Ver as passagens de {nome}", "Tudo pronto em {data}", "Nada aconteceu nos últimos 7 dias.", "Ainda não há histórias em {factory}.". Nomes de situação (`andamento`, `esperando`) são chaves de dado no código, não texto de tela.

## Bordas
- entrada: `dias=0`, `dias=abc` e `dias=7` com aspas viram Tudo (B-1); factory sem história (B-7); épico com `<b>` no nome, sem escapar (B-8) (tests/e2e/agile-tempo.spec.ts, eval_2).
- legado: passagem com situação desconhecida sai da conta (B-2); épico sem trecho na janela não aparece (B-3) (tests/unit/passagens.spec.ts, eval_1).
- colisao: outras folhas já mudaram `Agile.tsx` (Quadro, Backlog, Agenda): acrescente só o ramo de `visao=tempo`, com o mesmo `cab` e a mesma factory do Quadro (tests/unit/idioma.spec.ts, eval_1).
- tempo: meia-noite de Brasília; 31/12 e 01/01 na mesma janela; história reaberta, com trechos sem buraco; duas mudanças no mesmo milissegundo (B-2, B-4) (tests/unit/passagens.spec.ts, eval_1).
- falha: a visão mostra o bloco de erro com "Tentar de novo" (B-10); a rota nova responde 500 e a visão continua de pé com `/api/agile` respondendo (tests/e2e/agile-tempo.spec.ts, eval_2).
- real: n/a — a prova com dados de verdade (ensaio de nota 9 ou mais e a soma do custo) é da supervisora, numa cópia do banco, fora do repositório.

Fora do alcance desta folha:
- `src/server/` inteiro (parte 1, `agile-trabalho`)
- `src/app/agile/epicos/[chave]/page.tsx`, `src/components/PaginaDoEpico.tsx`, `src/components/epico.css` (parte 2)
- `src/i18n/agile-epico.json` e `tests/e2e/agile-epicos.spec.ts` (parte 2)
- `src/components/Quadro*`, `src/components/Backlog*` e os relatórios (partes 280 e 283)
- `src/components/detalhe*`, `src/i18n/detalhe.json` e `src/i18n/tokenomics.json` (outras telas)
- `tests/unit/passagens.spec.ts`, `tests/e2e/agile-tempo.spec.ts`, `tests/fixtures/agile-epico/*` (escritos pela supervisora)
- Não contar com `grep -c` para decidir nada: conte com `| wc -l`. Nenhuma saída de teste, tipo ou build vai para `/dev/null`.

## Chaves e fontes (decidido)
- `agile-tempo.json` da fixture já vem sem as chaves que o painel tem ("Linha do tempo", "Épico" e as outras): copie como está (ID-1 recusa chave repetida). Os nomes que faltam nele o painel já traduz.
- "Ver mais {n}" não está em `agile-tempo.json`: está em `src/i18n/tokenomics.json` (linha 282) e é da parte 2. Esta folha não a acrescenta.
- Passagens e custos têm como chave o número da história como texto (`passagens[h.numero]`), como em `contas.mjs`. Épicos, pela chave (`EP-1`).
- Visões, nesta ordem e com estes valores: `""` Épicos, `quadro` Quadro, `backlog` Backlog, `tempo` Linha do tempo, `como` Como trabalhamos, `agenda` Agenda.

## Success Criteria

```bash
# eval_2: a visão no navegador, depois do build. O build roda fora da trava; a trava só no teste de tela.
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>&1 | tail -5
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-tempo.spec.ts 2>&1 | tail -60 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/como-trabalhamos.spec.ts -g "CT-1 " 2>&1 | tail -60
}
# eval_1: tipos e unidade de passagens e idioma (até 2 min); cada arquivo sozinho
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/passagens.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/idioma-principal.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: trechos e tempo contra contas.mjs, linhas e ordem, e idioma sem texto solto (unidade, até 2 min)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-8]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a visão /agile?visao=tempo no navegador: endereço e dias, faixas e popover, factory, ao vivo, falha, visões em ordem e nada rolando para o lado (e2e, depois do build)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-4, B-5, B-6, B-7, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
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
eval_2
eval_1
```

## Papéis
- supervisor: Paula | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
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
