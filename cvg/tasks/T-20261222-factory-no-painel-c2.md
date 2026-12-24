---
id: T-20261222-factory-no-painel-c2
title: "A factory da faixa vale no Dashboard, no Quadro e no FinOps"
titulo: "Factory escolhida vale em todas as visões"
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
  - src/server/quadro.ts
  - src/components/Quadro.tsx
  - src/components/Dashboard.tsx
  - src/components/Finops.tsx
  - src/lib/idioma.ts
  - src/components/quadro.css
  - src/components/dashboard.css
  - src/app/globals.css
  - src/i18n/factory-na-aba.json
creates_paths:
  - src/i18n/factory-na-aba.json
source_note: "F18a factory-no-painel"
created: 2026-12-24T19:11:44Z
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
accepted_at: 2026-12-24T20:20:33Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lídia
signed_off_at: 2026-12-24T19:48:37Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3120815715ff41b6ed2561f9f029f42ed65eede269959f8d80541eeb321f8edb
accepted_tier: 1
accepted_attempt_id: 96b4b7ce-86df-4151-98cb-370e127cf50e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3120815715ff41b6ed2561f9f029f42ed65eede269959f8d80541eeb321f8edb
acceptance_record_digest: sha256:5f261a24b513d9c75feef1f760967213d792256966b6fb0211fd894c4d2e773a
---
Papel: worker Malu | especialista-telas.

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

## Ciclo anterior

- causa: o teste FP-9 tinha erro de tipos; o codigo do executor estava certo ate ali
- correcao: rodar o typecheck com o teste novo antes de assinar, e -g do eval entre aspas duplas
- skill: factory-licoes

## Goal

Com uma factory escolhida na faixa, Dashboard, Quadro e FinOps mostram só essa factory, com a faixa dizendo a mesma coisa que os números, e sem pedido novo ao servidor no Dashboard e no Quadro.

## Behavior

- **B-1** (Dashboard, R-9, A-8): GIVEN o Dashboard com um período e sem factory WHEN a pessoa escolhe uma factory na faixa THEN um objeto só alimenta a página (`p` com `porFactory[id]` do `/api/dashboard` por cima, e o quadro com o `concluidasAntes` daquela factory em `porFactory` do `/api/quadro`): dele saem os cinco indicadores, as variações e os avisos, e NÃO há pedido novo a `/api/dashboard` nem a `/api/quadro`; a tela muda em até 200 ms [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-2** (Quadro, filtro ligado, SPEC_F61 anexo A): GIVEN o Dashboard com a factory escolhida WHEN a coluna é montada THEN a coluna mostra, conta ("ver todas", total, frase embaixo, filtro de texto, coluna de erro vazia, coluna aberta no celular) só os cartões que passam em `passa(item)`; `numeros`, `emOrdem`, o trecho mandado ao mover e a posição dita no vão continuam da coluna inteira [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-3** (Quadro, mover com filtro ligado): GIVEN uma coluna com a factory escolhida e um cartão visível WHEN a pessoa move esse cartão THEN o trecho mandado ao servidor traz também os cartões escondidos da outra factory na ordem da coluna inteira [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-4** (Quadro, servidor): GIVEN `/api/quadro` WHEN o período tem tarefas de duas factories declaradas e uma sem factory THEN cada cartão traz `factoryId` igual a `factoryDaTarefa(t, dona)` (id declarado ou `sem-factory`); cada coluna traz `revisaoDe: Record<string, number>`, cuja soma é a quantidade da coluna em Revisão; `factory` (nome) fica como está [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-5** (Dashboard, R-14, E): GIVEN uma factory sem tarefa no quadro e sem execução no período WHEN a pessoa a escolhe THEN o Dashboard diz "A factory «{nome}» ainda não tem tarefas." com o nome sem o prefixo "Factory ", oferece o botão "Todas as factories", e as cinco colunas ficam com "Nada aqui por enquanto" [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-7** (FinOps, A-4, D9 do anexo D): GIVEN o FinOps com uma factory escolhida WHEN a página carrega THEN o pedido a `/api/finops` leva `factory=<id>`, e as fontes, a lista de "Últimas operações" e "Quanto leva e quanto custa" saem só dela; `fabrica` de "Quanto leva e quanto custa" é a da faixa quando há, senão o campo da lista como hoje [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-8** (FinOps, espera, D5): GIVEN o FinOps com dados WHEN a pessoa escolhe outra factory THEN o que estava na tela fica com `aria-busy`, opacidade .55 e `inert` até o novo chegar (1 a 9 s); se o pedido falhar, o antigo sai e entra o erro; a espera não tem limite de 200 ms [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-9** (FinOps, "Por factory"): GIVEN o FinOps com uma factory escolhida WHEN o cartão "Por factory" mostra as barras THEN ele continua com todas as factories, e cada fatia divide pela soma de `byFactory` (não por `data.total`), de modo que as fatias fecham em 100% [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-10** (FinOps, "Últimas operações"): GIVEN o campo Factory de "Últimas operações" com uma escolha guardada de antes WHEN a lista de uma só factory aparece THEN o campo some, e a lista não fica vazia por causa da escolha guardada [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-11** (FinOps, título, R-3, D1): GIVEN o FinOps WHEN a página abre THEN o nome "FinOps" vem da faixa (`mostraTitulo("FinOps")`), e não há `h1` da página [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-13** (Quadro, altura da linha do título, F63 cabe): GIVEN o Dashboard a mais de 900 px de largura com a conexão ao vivo ainda não aberta (`/api/stream` segurado 1,5 s) WHEN a página abre THEN a linha `.quadro-cab` tem 28 px, o aviso "reconectando…" tem o botão de 24 px, e a conta de cartões por coluna já nasce igual à de depois (2, 3, 3, 0, 4 na cena de teste) [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-14** (Dashboard, "Ver a fonte" e links): GIVEN uma factory escolhida WHEN a pessoa abre "Ver a fonte" ou segue um link da página THEN `fonteDe` leva `factory=<id>` (`/api/provenance` já aceita) e os links passam por `comFactory` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-12** (entrada, legado, colisão, falha; G): GIVEN `?factory=` malformado (mais de 64 letras, aspas ou `<`) THEN a aba ignora e mostra tudo; GIVEN `?factory=` de um id que não existe THEN a aba diz "A factory «{id}» não existe." com o botão "Todas as factories"; GIVEN três trocas em menos de 1 s THEN a aba mostra só a última; GIVEN `/api/finops` fora do ar THEN o erro entra no lugar do dado antigo [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]

## Bordas

- entrada: `?factory=` com mais de 64 letras, com aspas ou `<`, ignorado nas três abas e mostra tudo (tests/e2e/factory-no-painel.spec.ts, FP-6, eval_2)
- entrada: `?factory=` de um id que não existe mostra a frase com o id e o botão "Todas as factories" (tests/e2e/factory-no-painel.spec.ts, FP-6, eval_2)
- legado: `/finops?factory=brisa` abre filtrado com o título na faixa; `/?factory=brisa` idem (tests/e2e/factory-no-painel.spec.ts, FP-7, eval_2)
- colisao: três trocas no FinOps em menos de 1 s mostram só a última (tests/e2e/factory-no-painel.spec.ts, FP-5, eval_2)
- tempo: n/a — a conta por tarefa é a do servidor na hora (`factoryDaTarefa`, tests/unit/factory-no-quadro.spec.ts, QF-1); a tela só mostra o que chega
- falha: `/api/finops` com erro: o dado antigo sai e entra o erro (tests/e2e/factory-no-painel.spec.ts, FP-5, eval_2)
- tempo: a linha do título fica com 28 px enquanto a conexão não abre; a conta de cada coluna não muda ao assentar (tests/e2e/factory-no-painel.spec.ts, FP-8, eval_2)
- real: "Sem factory" com uma tarefa só e uma factory declarada sem tarefa (tests/unit/factory-no-quadro.spec.ts, QF-2, eval_1; tests/e2e/factory-no-painel.spec.ts, FP-3, eval_2)

## Testes antigos que mudam

Nenhum: `main h1` só some no FinOps, e nenhum caso antigo exige o título dele ali. O executor não altera `tests/`.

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
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/factory-no-painel.spec.ts tests/e2e/finops-idioma.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/caixa-brilho.spec.ts -g "FP-|FI-1|FI-2|QT-2|QT-3|QT-8|CB-4" 2>&1 | tail -40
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
    verifies: [B-1, B-2, B-3, B-5, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14]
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

## Não está nesta folha

- Execuções, Traces, Desempenho, Factories e Ingestão (outra folha, SPEC_F70 folhas 3 e 4).
- Agile e Tarefas (folha `faixa-da-factory` 2 e 3, já no painel-v1).
- Mudança de `/api/dashboard` e `/api/quadro` para pedir `factory=`: não muda.

## Papéis
- supervisor: Lídia | agentspec:architect:genai-architect
- worker: Malu | especialista-telas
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
