---
id: T-20261222-factory-no-painel
title: "A factory da faixa vale no Dashboard, no Quadro e no FinOps"
titulo: "Factory escolhida na faixa vale em todas as visões"
status: ready
format_version: 3
profile: standard
effort: L
budget_iterations: 3
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/quadro.ts
  - src/components/Quadro.tsx
  - src/components/Dashboard.tsx
  - src/components/Finops.tsx
  - src/lib/idioma.ts
  - src/components/quadro.css
creates_paths:
  - src/i18n/factory-na-aba.json

source_note: "SPEC_F70 (factory em todas as abas), corte do painel-v1 com a faixa já mergeada"
created: 2026-12-24T19:30:00Z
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

tests:
  na: "testes do supervisor, commitados antes do bind: tests/unit/factory-no-quadro.spec.ts e tests/e2e/factory-no-painel.spec.ts"
---
Papel: worker Malu | task-architect (corte e testes); o executor é o especialista de telas, com o especialista de dados no servidor (`src/server/quadro.ts`).
Esforço: L. Modelo de partida: Sonnet 5.6 `low`. Sete caminhos de escrita (seis de código e um de textos), dois acima do limite de L na tabela do 3.8: a supervisora decide antes da assinatura (ver Perguntas abertas). O executor não corta caminho.

# A factory escolhida na faixa vale no Dashboard, no Quadro e no FinOps

## Pedido do dono

Trecho literal (23/12/2026, chat do Professor, 15:54): "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão [...] deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"

## Context

- A faixa (`src/components/FactoryNoTopo.tsx`, já no painel-v1) mostra a factory escolhida e a lista. `useFactory()` (mesmo arquivo) devolve o id escolhido, ou `null` quando não há escolha, o formato é inválido ou tem mais de 64 letras.
- Hoje, o Dashboard e o FinOps somam todas as factories. Com a escolha, a aba inteira tem de mostrar só a factory escolhida, sem pedido novo ao servidor no Dashboard e no Quadro.
- `src/server/quadro.ts`: o cartão traz só `factory` (o nome). O filtro precisa do id. `factoryDaTarefa(t, dona)` (de `src/server/factories.ts`, o mesmo do `porFactory`) dá o id de cada tarefa.
- `src/components/Quadro.tsx`: `ColunaQuadro` mostra e conta `cs = c.cartoes`; `numeros`, `emOrdem`, o trecho mandado ao mover e a posição dita no vão são da coluna inteira (regra de filtro ligado da SPEC_F61, anexo A).
- `src/components/Dashboard.tsx`: `mostraTitulo("Dashboard")` já existe; `escolhe()` troca só `periodo` e mantém `factory=` (não repita isso). O `/api/dashboard` e o `/api/quadro` continuam sem `factory=`.
- `src/components/Finops.tsx`: `<h1>{t("FinOps")}</h1>` na linha 321 sai; o título vai para a faixa com `mostraTitulo("FinOps")`. `porFabrica` (linha 256) e o cartão "Por factory" (linha 422) dividem por `data.total.nanoUsd` hoje.
- Textos novos: `src/i18n/factory-na-aba.json` (novo). `src/lib/idioma.ts` junta o arquivo em `TEXTOS` (linha 19).
- Regra de texto: a chave é o texto em português; sem chave repetida em outro JSON (`tests/unit/idioma.spec.ts`).
- Dados de teste inventados: "Factory Aurora" (id `aurora`, repositório `f-tree`) e "Factory Brisa" (id `brisa`, repositório `f-brisa`), gerados no teste. Nada real.

## Goal

Com uma factory escolhida na faixa, Dashboard, Quadro e FinOps mostram só essa factory, com a faixa dizendo a mesma coisa que os números, e sem pedido novo ao servidor no Dashboard e no Quadro.

## Behavior

- **B-1** (Dashboard, R-9, A-8): GIVEN o Dashboard com um período e sem factory WHEN a pessoa escolhe uma factory na faixa THEN os quatro indicadores (custo, agentes, tempo e aceitas) mostram `porFactory[id]` do `/api/dashboard` já recebido, e NÃO há pedido novo a `/api/dashboard` nem a `/api/quadro`; a tela muda em até 200 ms [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-2** (Quadro, filtro ligado, SPEC_F61 anexo A): GIVEN o Dashboard com a factory escolhida WHEN a coluna é montada THEN a coluna mostra, conta ("ver todas", total, frase embaixo, filtro de texto, coluna de erro vazia, coluna aberta no celular) só os cartões que passam em `passa(item)`; `numeros`, `emOrdem`, o trecho mandado ao mover e a posição dita no vão continuam da coluna inteira [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-3** (Quadro, mover com filtro ligado): GIVEN uma coluna com a factory escolhida e um cartão visível WHEN a pessoa move esse cartão THEN o trecho mandado ao servidor traz também os cartões escondidos da outra factory na ordem da coluna inteira [decisão: regra de filtro ligado, SPEC_F61 anexo A]
- **B-4** (Quadro, servidor): GIVEN `/api/quadro` WHEN o período tem tarefas de duas factories declaradas e uma sem factory THEN cada cartão traz `factoryId` igual a `factoryDaTarefa(t, dona)` (id declarado ou `sem-factory`); cada coluna traz `revisaoDe: Record<string, number>`, cuja soma é a quantidade da coluna em Revisão; `factory` (nome) fica como está [decisão do corte: o filtro precisa do id]
- **B-5** (Dashboard, R-14, E): GIVEN uma factory sem tarefa no quadro e sem execução no período WHEN a pessoa a escolhe THEN o Dashboard diz "A factory «{nome}» ainda não tem tarefas." com o nome sem o prefixo "Factory ", oferece o botão "Todas as factories", e as cinco colunas ficam com "Nada aqui por enquanto" [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-6** (Dashboard, B, D2): GIVEN o Dashboard com uma factory escolhida WHEN a lista da faixa abre THEN cada linha diz "{n} em andamento" com os cartões de Em andamento daquela factory (contados pelo `factoryId`, no navegador); "Todas as factories" tem o total e "Sem factory" tem os cartões com `factoryId` `sem-factory` [decisão: D2, um número por linha]
- **B-7** (FinOps, A-4, D9 do anexo D): GIVEN o FinOps com uma factory escolhida WHEN a página carrega THEN o pedido a `/api/finops` leva `factory=<id>`, e as fontes, a lista de "Últimas operações" e "Quanto leva e quanto custa" saem só dela; `fabrica` de "Quanto leva e quanto custa" é a da faixa quando há, senão o campo da lista como hoje [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-8** (FinOps, espera, D5): GIVEN o FinOps com dados WHEN a pessoa escolhe outra factory THEN o que estava na tela fica com `aria-busy`, opacidade .55 e `inert` até o novo chegar (1 a 9 s); se o pedido falhar, o antigo sai e entra o erro; a espera não tem limite de 200 ms [decisão: anexo D, "Se o pedido novo falhar, o antigo sai"]
- **B-9** (FinOps, "Por factory"): GIVEN o FinOps com uma factory escolhida WHEN o cartão "Por factory" mostra as barras THEN ele continua com todas as factories, e cada fatia divide pela soma de `byFactory` (não por `data.total`), de modo que as fatias fecham em 100% [decisão: anexo D]
- **B-10** (FinOps, "Últimas operações"): GIVEN o campo Factory de "Últimas operações" com uma escolha guardada de antes WHEN a lista de uma só factory aparece THEN o campo some, e a lista não fica vazia por causa da escolha guardada [decisão: anexo D]
- **B-11** (FinOps, título, R-3, D1): GIVEN o FinOps WHEN a página abre THEN o nome "FinOps" vem da faixa (`mostraTitulo("FinOps")`), e não há `h1` da página [decisão: D1]
- **B-13** (Quadro, altura da linha do título, F63 cabe): GIVEN o Dashboard a mais de 900 px de largura com a conexão ao vivo ainda não aberta (`/api/stream` segurado 1,5 s) WHEN a página abre THEN a linha `.quadro-cab` tem 28 px, o aviso "reconectando…" tem o botão de 24 px, e a conta de cartões por coluna já nasce igual à de depois (2, 3, 3, 0, 4 na cena de teste) [pedido do coordenador: QT-2, QT-3, QT-8 e CB-4 vermelhos na base por esta causa]
- **B-12** (entrada, legado, colisão, falha; G): GIVEN `?factory=` malformado (64 letras, aspas ou `<`) THEN a aba ignora e mostra tudo; GIVEN `?factory=` de um id que não existe THEN a aba diz "A factory «{id}» não existe." com o botão "Todas as factories"; GIVEN três trocas em menos de 1 s THEN a aba mostra só a última; GIVEN `/api/finops` fora do ar THEN o erro entra no lugar do dado antigo [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]

## Bordas

- entrada: `?factory=` com 64 letras, com aspas ou `<`, ignorado nas três abas e mostra tudo (tests/e2e/factory-no-painel.spec.ts, FP-6, eval_2)
- entrada: `?factory=` de um id que não existe mostra a frase com o id e o botão "Todas as factories" (tests/e2e/factory-no-painel.spec.ts, FP-6, eval_2)
- legado: `/finops?factory=brisa` abre filtrado com o título na faixa; `/?factory=brisa` idem (tests/e2e/factory-no-painel.spec.ts, FP-7, eval_2)
- colisao: três trocas no FinOps em menos de 1 s mostram só a última (tests/e2e/factory-no-painel.spec.ts, FP-5, eval_2)
- tempo: n/a — a conta por tarefa é a do servidor na hora (`factoryDaTarefa`, tests/unit/factory-no-quadro.spec.ts, QF-1); a tela só mostra o que chega
- falha: `/api/finops` com erro: o dado antigo sai e entra o erro (tests/e2e/factory-no-painel.spec.ts, FP-5, eval_2)
- tempo: a linha do título fica com 28 px enquanto a conexão não abre; a conta de cada coluna não muda ao assentar (tests/e2e/factory-no-painel.spec.ts, FP-8, eval_2)
- real: "Sem factory" com uma tarefa só e uma factory declarada sem tarefa (tests/unit/factory-no-quadro.spec.ts, QF-2, eval_1; tests/e2e/factory-no-painel.spec.ts, FP-3, eval_2)

## Testes antigos que mudam

- `tests/e2e/finops-idioma.spec.ts`, `tests/e2e/aba-escondida.spec.ts` (linha 85), `tests/e2e/controles-tipografia.spec.ts` (linha 71–90) e `tests/e2e/menu-da-barra.spec.ts` (linha 228–234, 272): leem `main h1` só no caso do FinOps; o executor troca o seletor do caso FinOps para o título da faixa (`faixa-titulo`). Os outros casos ficam como estão.

## Do-Not-Touch

- `src/server/dashboard.ts`
- `src/server/factories.ts`
- `src/components/FactoryNoTopo.tsx`
- `src/components/Caminho.tsx`
- `src/components/data.ts`
- `src/app/api/quadro/route.ts`
- `src/app/api/finops/route.ts`

## Success Criteria

```bash
# eval_1: tipos, unidade do servidor e do idioma; até 2 min, sem tela. Cada arquivo roda sozinho: vitest com vários arquivos sai 0 se um existir.
eval_1() {
  set -o pipefail
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 110 nice -n 10 npx vitest run tests/unit/factory-no-quadro.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 110 nice -n 10 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 110 nice -n 10 npx vitest run tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 110 nice -n 10 npx vitest run tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: telas (Dashboard, Quadro, FinOps) com servidor de produção. O build fica fora da trava; a trava só em volta do Playwright.
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts || return 1
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/factory-no-painel.spec.ts tests/e2e/finops-idioma.spec.ts tests/e2e/aba-escondida.spec.ts tests/e2e/menu-da-barra.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/caixa-brilho.spec.ts -g 'FP-|finops|aba escondida|menu|QT-2|QT-3|QT-8|CB-4' 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade do servidor e do idioma; sem tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-12]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Dashboard, Quadro e FinOps na tela, com servidor de produção e OBS_FACTORIES de duas factories inventadas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13]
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
  timeout_minutes: 70
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
set -o pipefail
cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && \
  npm run typecheck 2>&1 | tail -40 && \
  timeout 110 nice -n 10 npx vitest run tests/unit/factory-no-quadro.spec.ts --maxWorkers=2 2>&1 | tail -40
```

## Perguntas abertas (registrar na entrega; não decidir sozinho)

- Sete caminhos de escrita (seis de código, incluindo o CSS da linha do título, e um novo de textos) passam do limite de L na tabela do 3.8 (cinco). A folha ficou inteira porque o pedido pede uma folha só; a supervisora decide entre aceitar, dividir em duas folhas (servidor e Quadro; FinOps) ou tirar um caminho.
- CSS: `src/components/quadro.css` entrou na lista (B-13, pedido do coordenador). Se o executor precisar de `src/components/dashboard.css` (1272 × 649), para e pergunta: sem ele na lista, o gate recusa a escrita.
- Os textos de "não existe" (id desconhecido) e "ainda não tem tarefas" são os do anexo E; o texto de id desconhecido é uma frase nova, a confirmar.

## Não está nesta folha

- Execuções, Traces, Desempenho, Factories e Ingestão (outra folha, SPEC_F70 folhas 3 e 4).
- Agile e Tarefas (folha `faixa-da-factory` 2 e 3, já no painel-v1).
- Mudança de `/api/dashboard` e `/api/quadro` para pedir `factory=`: não muda.

## Rollback Plan

`git revert` do commit da folha. O servidor mantém o campo `factory` (nome); o `factoryId` e o `revisaoDe` novos são aditivos.

## Observability Hooks

n/a — folha de tela e de contas; sem log novo.

## Anti-Patterns

- Não recalcular `factoryDaTarefa` no navegador; o servidor manda `factoryId`.
- Não usar `waitForTimeout` nem limite de 200 ms para provar que o servidor não foi esperado: segurar a resposta com `page.route` e ver a tela mudar.
- Não apagar o dado antigo antes do pedido novo chegar (FinOps), salvo no erro.


## Open Questions

- Ver "Perguntas abertas" acima: o corte de seis caminhos, o CSS que pode faltar e o texto do id desconhecido.
- Builder de L: `agent` e `execution_backend` estão em `claude` (o validador exige um dos quatro: glm, claude, codex, kimi). A supervisora confirma ou troca.
