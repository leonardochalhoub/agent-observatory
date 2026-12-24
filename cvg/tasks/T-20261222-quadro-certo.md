---
id: T-20261222-quadro-certo
title: "Quadro Kanban com o status de verdade, e Concluída mostra todas"
titulo: "Quadro Kanban: status certo, brilho e todas as concluídas"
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
  - src/server/tarefas.ts
  - src/server/quadro.ts
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/i18n/principal.json
creates_paths:
  - tests/unit/situacao.spec.ts
  - tests/e2e/quadro-aberto.spec.ts
source_note: "F18a quadro-certo"
created: 2026-12-24T00:17:24Z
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
accepted_at: 2026-12-24T01:13:42Z
evidence_refs: []

tests:
  paths:
    - tests/unit/situacao.spec.ts
    - tests/e2e/quadro-aberto.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T00:41:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c18ea80ab326384e06d26c0a409e5f741895385a278ff59e0842b19cac47463c
accepted_tier: 1
accepted_attempt_id: 2bb8cecd-0dc8-4731-8e87-8fe5de623312
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c18ea80ab326384e06d26c0a409e5f741895385a278ff59e0842b19cac47463c
acceptance_record_digest: sha256:671609653ff1c5047a8db9872fcc42f1ed28d18a3d28bd64ff8a3f3ee5ea9b3f
---
Papel: worker Lara | especialista-telas; leia a definição dela e atue como tal.

# Quadro Kanban: cada tarefa no status certo, o brilho das colunas, e Concluída mostra todas

## Pedido do dono
"por que estas tarefas ficam no kanban como em andamento? uma está há 1 hora parada", "o que significa estar parada? precisa se enquadrar nos status", "por que em concluídas o kanban não mostra todas?" e "em dashboard, não quero apenas Quadro de tarefas, quero a nomenclatura correta do Kan Ban" (23/12). Causas, medidas no painel real em 23/12: o quadro acredita no Orca, onde a tarefa segue "em andamento" depois que o último agente sai; e o servidor manda só as 13 concluídas mais recentes, embora o botão diga "Ver todas (62)". Entre um agente e o próximo da mesma tarefa, 148 de 181 trocas levam até 10 minutos, e 142 de 158 conclusões vêm até 10 minutos depois do último agente: daí a folga.

Sobre a frase da coluna (23/12, 16h03): "o padrão é em andamento NUNCA estar sem ninguém" e "a menos que alguma falha ocorra e de fato algo esteja em andamento sem ninguém". Sobre o desenho (23/12, 16h30): "aqui quero melhorar a parte do Erro, está feio com texto na vertical. melhore isso. E aba de em andamento, não quero branco em cima, quero a mesma animação dos cards" e "deve brilhar estático se não tiver nada, e brilhar com movimento se houver algo". O bot Designer desenhou e deu 9,2 à amostra que o dono recebeu; estas são as medidas dela.

## Behavior
- **B-1** — Em andamento quer dizer que alguém trabalha na tarefa agora, ou que o último sinal dela tem no máximo 10 minutos ("Entre uma etapa e outra"). Passou disso, ela volta sozinha para Planejada; se já teve uma etapa, o cartão diz "Uma etapa terminou. A próxima está na fila." [pedido: "por que estas tarefas ficam no kanban como em andamento?"]
- **B-2** — A situação é uma só no painel inteiro: quadro, aba Tarefas, página da tarefa e aba Factories leem a mesma função. Com alguém trabalhando, a tarefa na fila também está em andamento. A que foi posta em espera depois que o agente começou fica em Esperando, com o motivo escrito, e só volta para Em andamento quando alguém começa depois da espera. Continua como o Orca diz: a que espera o dono, a concluída, a cancelada, a que o painel não conhece e a que falhou na última tentativa, que segue em Com erro [pedido: "precisa se enquadrar nos status"]
- **B-3** — "Ver todas (N)" abre as N concluídas do período, uma por cartão, e não manda para outra aba [pedido: "por que em concluídas o kanban não mostra todas?"]
- **B-4** — Acima de 900 px, só a lista da coluna aberta rola: o nome da coluna e "Mostrar menos" ficam à vista, e um degradê diz para que lado há mais cartões. Até 900 px, rola a página, e "Mostrar menos" fica preso embaixo da tela [pedido: "por que em concluídas o kanban não mostra todas?"]
- **B-5** — Mostrar todas não deixa o quadro mais lento: a soma de cada tarefa fica guardada e só é refeita quando um agente dela grava algo novo ou quando entra outro agente [pedido: "por que em concluídas o kanban não mostra todas?"]
- **B-7** — "Sem ninguém" só aparece quando uma falha deixou mesmo a tarefa sozinha: há um despacho aberto, e o agente dele não dá sinal. O resumo de Em andamento conta só o que existe ("2 com alguém · 1 entre etapas"), sem escrever zero [pedido: "o padrão é em andamento NUNCA estar sem ninguém"]
- **B-8** — Com erro vazia é um cartão baixo de 112 × 88 px, com o nome deitado, o zero na mesma linha e "Nenhum erro agora." à vista. Com tarefa dentro, tem a largura das outras [pedido: "está feio com texto na vertical"]
- **B-9** — Em andamento e Com erro perdem a linha de cima e ganham em volta o anel dos cartões, de 2 px, com brilho. Com algo dentro ele gira, 10 s por volta; sem nada fica parado, com o brilho em 60%. Com erro vazia fica cinza. "Pausar movimento" para os dois. O anel do primeiro erro acende em 240 ms [pedido: "deve brilhar estático se não tiver nada, e brilhar com movimento se houver algo"]
- **B-6** — O título do quadro é "Quadro Kanban" ("Tablero Kanban", "Kanban board") [pedido: "quero a nomenclatura correta do Kan Ban"]

## Onde mexer (arquivo e função)
1. `src/server/tarefas.ts`:
   - Constante `FOLGA_MS = 10 * 60_000` e função interna `situacao(item: OrcaItem, agora: number): string | null`, nesta ordem: (a) situação diferente de `planned`, `waiting` e `in_progress` volta como veio; (b) há despacho `working`: em `waiting`, só vale `in_progress` se algum deles começou depois da espera (`startedAt` maior que `espera.instante`; sem ele, que `updatedAt`), senão volta `waiting`; nas outras duas, `in_progress`; (c) situação diferente de `in_progress` volta como veio; (d) o último despacho pela ordem de início (use a `ordem` que já existe no arquivo) é `failed` ou `stopped`: volta `in_progress`; (e) o último sinal é o maior instante entre `item.updatedAt` e os `settledAt` não nulos de todos os despachos: com `agora - sinal > FOLGA_MS`, `planned`; senão, `in_progress`. Dez minutos cravados ainda é em andamento.
   - `tarefasDoOrca(db, agora = clock())`, e o campo `estado` passa a ser `situacao(item, agora)`. Nada mais muda nela, e quem a chama com um argumento só não muda.
2. `src/server/quadro.ts`:
   - `tarefasDoOrca(db, agora.getTime())` em `quadro`.
   - Sai `CONCLUIDAS_NO_QUADRO` e o corte: em toda coluna, um cartão para cada tarefa que o `total` conta.
   - `ESTADO.ocioso.texto` vira "Entre uma etapa e outra", e entra `ESTADO.semNinguem = { codigo: "sem-sinal", texto: "Sem ninguém agora" }`.
   - `quemTrabalha(db, tarefas, agora: number): Map<number, { workers: number; semNinguem: boolean }>`, no lugar de `contaWorkers`, com uma chamada só de `estadosDe` para as duas contas, sobre as execuções dos despachos `working`. `workers` é a contagem de hoje. `semNinguem`: há despacho `working`, em todos eles o painel conhece alguma execução, e nenhuma está viva (vivo é `criado`, `andamento`, `esperando` e `ocioso`). Despacho sem execução conhecida não conta como sozinho: o painel ainda não leu a sessão.
   - Ao montar os cartões da coluna `andamento`, a tarefa com `semNinguem` leva `ESTADO.semNinguem` e o motivo "O agente parou sem avisar.".
   - Em `colunaDe`: `trabalhando` é `t.estado !== "waiting"` e haver despacho `working`: à espera, o despacho que ficou aberto não conta como trabalho, e a coluna é Esperando com o motivo escrito. `espera` é `t.espera?.text ?? null` sem olhar a situação, porque a tarefa à espera com alguém trabalhando agora chega como `in_progress`; e a planejada conhecida, sem falha, com algum despacho, leva o motivo "Uma etapa terminou. A próxima está na fila.".
   - Função interna `totalDe(db: Db, t: Tarefa): Metric`, no lugar de `metricOfRuns(db, t.execucoes)` no cartão. Guarda `{ chave, total }` por número da tarefa num `WeakMap` cuja chave é o `db`; `chave` junta as `t.execucoes` e o `max(ended_at)` delas, lido de `run` numa consulta com `json_each(?)`. Chave igual devolve o total guardado; chave diferente soma de novo.
3. `src/components/Quadro.tsx`:
   - `MOTIVOS_DO_PAINEL` ganha "Uma etapa terminou. A próxima está na fila." e "O agente parou sem avisar.". `VAZIA.erro` vira "Nenhum erro agora.".
   - Em `resumo`, a coluna `andamento` junta com " · " só as partes maiores que zero, nesta ordem: `t("{n} com alguém", …)` para `andamento`, `t("{n} entre etapas", …)` para `ocioso` e `t("{n} sem ninguém", …)` para `sem-sinal`. Sem cartão nenhum, o resumo fica vazio.
   - No cartão `ocioso` ou `sem-sinal`, a linha `quadro-agora` mostra `traduz(c.estado.texto)`.
   - `gira(c: Coluna)`: em `andamento`, algum cartão com o código `andamento`; em `erro`, algum cartão; nas outras, `false`. `ColunaQuadro` põe `data-anel="gira"` ou `data-anel="parado"` só nessas duas colunas e, nelas, antes do cabeçalho, `<span className="quadro-anel" aria-hidden="true" />`.
   - Em `Quadro`, o botão de pausa aparece quando alguma coluna gira (`temMovimento`, no lugar de `temAndamento`).
   - Componente novo `Rola({ nome, children })`: `<div className="quadro-moldura">` com, dentro, `<div className="quadro-rola" data-testid="coluna-rola" role="region" aria-label={nome}>`. Mede a caixa a cada desenho (`useLayoutEffect` sem lista), a cada rolagem e quando a caixa ou uma `.quadro-lista` dentro dela muda de altura (`ResizeObserver`, porque a altura verdadeira de um cartão só vem quando ele aparece): com cartão escondido acima, a moldura leva `data-acima=""`; com cartão escondido abaixo, `data-abaixo=""` (folga de 1 px). `tabIndex={0}` só quando há algo escondido de um dos lados; senão, sem o atributo. Só troca o estado quando a medida muda.
   - `ColunaQuadro`: `cabe` é `cs.length > limite`; fechada, a `Lista` com os primeiros `limite`; aberta, tudo dentro de `<Rola nome="Concluída, 183 tarefas">` (nome da coluna traduzido, `int(c.total)` e `t("tarefas")`), com os grupos "Esperam você" e "Esperam outra coisa" onde já existem. O botão continua fora de `Rola`. Sai o parágrafo `quadro-resto`.
   - O `<h2>` diz `t("Quadro Kanban")`.
4. `src/components/quadro.css`: saem as regras `.quadro-resto`. Entram:
   - `.quadro-mais[aria-expanded="true"]`: `position: sticky; bottom: 8px; min-height: 44px; background: var(--color-subtle)`; acima de 900 px, `position: static`.
   - `.quadro-moldura { position: relative; min-width: 0 }`, `.quadro-rola { display: grid; gap: 8px; min-width: 0 }` e, nos cartões dentro dela, `content-visibility: auto; contain-intrinsic-size: auto 150px`.
   - Em `@media (min-width: 901px)`, `.quadro-rola`: `max-height: max(360px, min(100dvh - 200px, 720px)); overflow-y: auto; overscroll-behavior: auto; scrollbar-width: thin; scrollbar-gutter: stable; scrollbar-color: var(--color-control-border) transparent`; com `:focus-visible`, contorno de 2px em `var(--color-ink)` a 2px de distância; e os degradês, sem pegar clique: `.quadro-moldura[data-acima]::before` com 16px no topo e `.quadro-moldura[data-abaixo]::after` com 32px embaixo, de `var(--color-subtle)` a transparente.
   - A grade, com bordas em múltiplos de 4 px (sem isso, com o zoom do Windows em 150%, o anel que gira mostra um degrau) e a sobra repartida entre as colunas:
```css
.quadro-grade {
  --c: (100% - 48px) / 5;
  display: grid; gap: 12px; margin-top: 6px;
  grid-template-columns:
    round(var(--c), 4px) calc(round(var(--c) * 2, 4px) - round(var(--c), 4px)) calc(round(var(--c) * 3, 4px) - round(var(--c) * 2, 4px))
    calc(round(var(--c) * 4, 4px) - round(var(--c) * 3, 4px)) minmax(0, 1fr);
}
@media (min-width: 901px) {
  .quadro-grade[data-erro="vazia"] {
    --c: (100% - 160px) / 4.1;
    grid-template-columns: round(var(--c), 4px) calc(round(var(--c) * 2, 4px) - round(var(--c), 4px)) calc(round(var(--c) * 3.1, 4px) - round(var(--c) * 2, 4px)) 112px minmax(0, 1fr);
  }
}
```
   - O anel e o brilho, logo depois das regras de `--cor` das colunas:
```css
.quadro-coluna[data-anel] { position: relative; border-color: transparent; box-shadow: none; }
.quadro-coluna[data-anel]::before { content: ""; position: absolute; inset: -1px; border-radius: 14px; box-shadow: 0 0 var(--raio) color-mix(in srgb, var(--brilho) var(--forca), transparent); pointer-events: none; }
.quadro-coluna[data-anel="gira"] { --forca: 45%; }
.quadro-coluna[data-anel="parado"] { --forca: 27%; }
.quadro-coluna[data-coluna="andamento"] { --raio: 18px; --brilho: var(--run-g); --anel-a: var(--run-a); --anel-b: var(--run-b); --anel-c: var(--run-c); }
.quadro-coluna[data-coluna="erro"] { --raio: 14px; --brilho: var(--erro-g); --anel-a: var(--erro); --anel-b: color-mix(in srgb, var(--erro) 60%, light-dark(var(--color-subtle), var(--color-ink))); --anel-c: var(--erro); }
.quadro-coluna[data-coluna="erro"][data-vazia] { --brilho: var(--color-muted); --anel-a: var(--color-border); --anel-b: var(--color-muted); --anel-c: var(--color-border); }
.quadro-anel { position: absolute; inset: -1px; container-type: size; overflow: hidden; border-radius: 14px; pointer-events: none; }
.quadro-anel::before {
  content: ""; position: absolute; left: 50%; top: 50%; width: calc(100cqw + 100cqh); height: calc(100cqw + 100cqh); translate: -50% -50%;
  background: conic-gradient(from 135deg, var(--anel-a), var(--anel-b) 25%, var(--anel-c) 50%, var(--anel-a) 75%, var(--anel-a));
}
.quadro-anel::after { content: ""; position: absolute; inset: 2px; border-radius: 12px; background: var(--color-subtle); }
.quadro-coluna[data-anel="gira"] > .quadro-anel::before { animation: quadro-gira 10s linear infinite; }
.quadro[data-pausado] .quadro-anel::before { animation-play-state: paused; }
.quadro-coluna[data-coluna="erro"][data-anel="gira"]::before { animation: quadro-acende 240ms ease-out; }
.quadro-coluna[data-coluna="erro"][data-anel="gira"] > .quadro-anel::before { animation: quadro-acende 240ms ease-out, quadro-gira 10s linear infinite; }
.quadro[data-pausado] .quadro-coluna[data-coluna="erro"] > .quadro-anel::before { animation-play-state: running, paused; }
@keyframes quadro-acende { from { opacity: 0; } }
:where(.quadro-coluna[data-anel] > :not(.quadro-anel)) { position: relative; }
```
   - Saem as regras do trilho (`writing-mode`, a coluna de 56 px). No lugar, em `@media (min-width: 901px)`, `.quadro-coluna[data-coluna="erro"][data-vazia]`: `align-self: start; gap: 4px; min-height: 88px`; nela, `.quadro-coluna-cab` com `grid-template-columns: minmax(0, 1fr) auto; column-gap: 4px`; `h3` e `.quadro-total` em 15/20; `.quadro-total` em `var(--color-muted)`; e `.quadro-resumo` só para o leitor de tela.
   - `.quadro-cartao[data-estado="sem-sinal"] { border: 2px dotted var(--semsin); }`.
5. `src/i18n/principal.json` fica idêntico a `tests/fixtures/idioma/principal.json`.

## Armadilhas
- A função `situacao` recebe `agora` de fora. Não chame `Date.now()`: o painel tem relógio próprio (`clock()`), e os testes fixam a hora.
- `useLayoutEffect` sem lista de dependências só não entra em laço porque o estado novo só é gravado quando muda.
- `quadro-gira` já existe no arquivo: não escreva outra. Um teste antigo recusa animação em elemento da página: anime só `::before` e `::after`, como acima.
- A media query nova vem depois das regras gerais de `.quadro-mais` e `.quadro-rola`.
- Não mexa nos testes, em `src/server/factories.ts` nem no filtro de período.

## Context
Os testes já estão no repositório. Novos: `tests/unit/situacao.spec.ts` (SI-1 a SI-5) e `tests/e2e/quadro-aberto.spec.ts` (QA-1 a QA-3). Ajustados, porque diziam a regra antiga: `tests/unit/quadro.spec.ts` (QD-1, QD-2 e QD-4; novos QD-8 e QD-9), `tests/e2e/quadro-tela.spec.ts` (QT-1, QT-3 e QT-5; novos QT-10 e QT-11), `tests/e2e/idioma-principal.spec.ts`, a cena `tests/e2e/dashboard-cena.ts` e `tests/fixtures/idioma/principal.json`.

## Goal
O dono olha o quadro e acredita nele: em andamento só o que anda, "Ver todas" mostra todas, e o brilho diz de longe onde há trabalho e onde há erro.

## Mensagens esperadas na base (medidas em 23/12)
- QD-1: `a falha antiga não conta: vale a última tentativa, e sem ninguém volta para a fila: expected { coluna: 'andamento', …(10) } to match object`; QD-2: `as 16 do dia, da mais nova para a mais antiga: expected [ 114, 113, 112, 111, 110, 109, …(7) ]`; QD-8: `nada mudou: a segunda leitura não soma de novo`.
- SI-1: `a etapa terminou há 10 min cravados`; SI-2: `na fila, mas alguém já trabalha: expected 'planned' to be 'in_progress'`; SI-3: `expected [ [ 1, 'andamento' ], …(6) ] to deeply equal`.
- SI-4: `espera escrita depois do início do despacho: expected { quadro: [ 'andamento', …(1) ], …(3) } to deeply equal { quadro: [ 'esperando', …(1) ], …(3) }`; SI-5: `começou depois da espera, mesmo com o item mudado mais tarde`, porque a lista, a página e a aba Factories ainda dizem `waiting`.
- QD-9: `expected { coluna: 'andamento', …(10) } to match object { coluna: 'andamento', …(3) }`.
- QT-1: `Expected: "Quadro Kanban"`, `Received: "Quadro de tarefas"`; QT-3: `Com erro vazia: 267,267,294,56,267`, com `Expected: 112` e `Received: 56`; QT-5: `os dois cartões com alguém, e o anel da coluna deles`; QT-6: `getByText(/Entre uma etapa e outra$/)` com `element(s) not found`; QT-10: `Cannot read properties of null (reading 'getBoundingClientRect')`; QT-11: `Expected: "2 com alguém"`, `Received: "2 com alguém · 0 sem ninguém"`.
- QA-1: `toHaveAttribute` sem elemento, nas duas janelas; QA-2 e QA-3: `locator.evaluate: Timeout 10000ms exceeded`.
- IP-1: `es: textos iguais ao português que não estão na tabela`; IP-3, IP-5 e IP-7: falta o texto novo na tradução.

## Rótulos
- texto trocado: "Quadro de tarefas" vira "Quadro Kanban"; "Sem ninguém agora" vira "Entre uma etapa e outra"; "Nenhuma tarefa com erro." vira "Nenhum erro agora."
- texto novo: "Uma etapa terminou. A próxima está na fila.", "O agente parou sem avisar." e "N entre etapas"
- texto que sai: "As outras N estão na aba Tarefas"

## Bordas
- entrada: tarefa sem despacho nenhum, situação que o painel não conhece ou ausente (tests/unit/situacao.spec.ts, eval_1)
- legado: concluída com um despacho que ficou aberto; estado do Orca gravado antes dos campos novos (tests/unit/quadro.spec.ts, eval_1)
- colisao: cartão que muda de coluna com a coluna aberta (tests/e2e/quadro-tela.spec.ts, eval_2)
- tempo: 10 minutos cravados e 1 segundo depois; tarefa marcada há 17 horas; espera escrita antes, depois e no mesmo instante do início do despacho, e espera sem hora (tests/unit/situacao.spec.ts, eval_1)
- falha: última tentativa que falhou há 2 dias continua em Com erro; agente que parou sem avisar vira "sem ninguém" (tests/unit/situacao.spec.ts e tests/unit/quadro.spec.ts, eval_1)
- real: 183 concluídas, o mês real mais cheio, nas janelas do dono, 1248 × 790 e 984 × 662, e no celular (tests/e2e/quadro-aberto.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, a situação de cada tarefa, o quadro, as outras abas que leem a mesma função e as traduções
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/situacao.spec.ts tests/unit/quadro.spec.ts tests/unit/idioma.spec.ts tests/unit/tarefas-lista.spec.ts tests/unit/factories.spec.ts
}
# eval_2: o quadro na tela, a coluna aberta com 183 cartões e os três idiomas
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-tela.spec.ts tests/e2e/quadro-aberto.spec.ts tests/e2e/idioma-principal.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a situação de cada tarefa, igual em todas as abas, quem ficou sem ninguém, um cartão para cada concluída e a soma guardada (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "o quadro na tela, o anel e o brilho das duas colunas, a coluna aberta com 183 cartões em três janelas e os textos nos três idiomas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 180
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

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Lara | especialista-telas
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
