---
id: T-20261222-factories-e-numeros-d
title: "Factories, Ingestão, Dashboard e FinOps: o nome da aba na faixa, o cartão em uma linha, e o número de cada linha da lista"
titulo: "Factories, números e títulos"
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
  - src/components/Factories.tsx
  - src/components/factories.css
  - src/components/Fontes.tsx
  - src/components/Dashboard.tsx
  - src/components/Finops.tsx
creates_paths: []
source_note: "F18a factories-e-numeros"
created: 2026-12-24T21:15:39Z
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
accepted_at: 2026-12-25T02:19:53Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lídia
signed_off_at: 2026-12-25T00:45:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2a4589c764940d8a35eaf766ce73736eae87d85e27ac3a78c4721deb32a9759f
accepted_tier: 1
accepted_attempt_id: dc1ecef8-a18b-4786-9bca-2b0b44189387
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2a4589c764940d8a35eaf766ce73736eae87d85e27ac3a78c4721deb32a9759f
acceptance_record_digest: sha256:89cd7a03571ede7fc6ca6846422ea834e93d919693c11643666416322d7d0266
---
Papel: worker Nina | especialista-telas.

# Factories, Ingestão, Dashboard e FinOps: o nome da aba na faixa, o cartão em uma linha, e o número de cada linha da lista

> **Why:** a aba Factories e a Ingestão levam o nome para a faixa, com um `h1` só no alto; o número de cada cartão cabe em uma linha; e a lista da faixa mostra, em cada linha, o número da aba aberta (Factories, Dashboard e FinOps), lido do que o servidor já manda.

## Pedido do dono

Trechos literais (23/12/2026, mensagem ao dono):

- "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão [...] deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"

Decisões que valem aqui: D1 (o nome da aba mora na faixa, não no corpo), D2 (um número por linha, o da aba aberta), D6 (a Ingestão diz que a leitura vale para todas as factories), D8 (cada número de cartão ocupa uma linha), D10 (o número sai do servidor, nunca de conta feita no navegador).

## Ciclo anterior

- causa: os cinco casos vermelhos eram erro de teste
- correcao: medir dentro da faixa, ler a resposta antes da pagina e usar metric.nanoUsd
- skill: factory-licoes

## Goal

Na aba Factories e na Ingestão, o nome da aba é o único `h1` da página e está na faixa; a página de uma factory (`/factories/<id>`) segue com o nome dela; os números do cartão de factory cabem numa linha de até 24 px; a Ingestão, com `factory=` no endereço, não muda a leitura; e a lista da faixa mostra o número de cada linha nas abas Factories (tarefas concluídas, de `/api/factories`), Dashboard (execuções, de `porFactory` de `/api/dashboard`) e FinOps (custo em dólar, de `byFactory` de `/api/finops`).

## Behavior

- **B-4** (R-3, D1): GIVEN a aba Factories ou a Ingestão WHEN a página abre THEN o nome da aba é o único `h1` da página e está dentro da faixa, no alto; a página de uma factory (`/factories/<id>`) mantém o `h1` com o nome dela [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-5** (R-19, D8): GIVEN a aba Factories, em 1272, 984 e 390 px, com um número de 1.234 concluídas WHEN o cartão mostra "25 nesta semana" THEN cada número ocupa uma linha de até 24 px e nada passa do cartão [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-6** (R-9, Ingestão): GIVEN a Ingestão com `factory=` no endereço WHEN a página abre THEN a leitura não muda, a faixa diz "A leitura vale para todas as factories." e a lista de fontes é a mesma de sem factory [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-7** (R-7, R-10, anexo B): GIVEN a aba Factories, o Dashboard ou o FinOps com a lista da faixa aberta WHEN a lista abre THEN a linha de cada factory mostra o número dela na aba: Factories, as tarefas concluídas no período (`concluidas` de `/api/factories`, o mesmo número do cartão); Dashboard, as execuções no período (`execucoes.total` de `porFactory` de `/api/dashboard`); "Todas as factories" mostra o total; a linha fica vazia, nunca com zero, enquanto o número não chega [pedido: "que ao clicar aparece a lista das outras factories, para mudar"]
- **B-9** (FinOps, anexo B): GIVEN FinOps WHEN a lista da faixa abre THEN a linha de cada factory diz o custo dela em dólar ("≈ US$ …", de `byFactory`), e a soma das factories com "Sem factory" fecha no total em nanodólares [pedido: "que ao clicar aparece a lista das outras factories, para mudar"]

## Bordas

- entrada: `factory=` com 64 letras é ignorada na Ingestão (tests/e2e/factories-e-numeros.spec.ts, AS-12, eval_2); id malformado continua 400 na API, sem mudança nesta folha.
- legado: `/factories/padaria` abre com o nome da factory no `h1`, como hoje (tests/e2e/factories-e-numeros.spec.ts, AS-8, eval_2); resposta do Dashboard sem `porFactory` deixa a linha sem número, sem quebrar a lista (tests/e2e/factories-numeros-dashboard-finops.spec.ts, AS-15, eval_2).
- colisao: n/a — esta folha não troca de factory; a troca é da folha de faixa.
- tempo: n/a — cada número é o do período que a aba mostra, sem relógio próprio.
- falha: n/a — sem pedido novo com factory nesta folha; a linha sem número enquanto o dado não chega é o caso de AS-15.
- real: 1.234 concluídas com "25 nesta semana" no mesmo cartão, nos três tamanhos (tests/e2e/factories-e-numeros.spec.ts, AS-9, eval_2); a soma das linhas de execução no Dashboard é igual ou maior que o total, porque uma execução de duas factories conta nas duas (tests/e2e/factories-numeros-dashboard-finops.spec.ts, AS-13, eval_2).

## Context

- A faixa (`FactoryNoTopo.tsx`) já tem o `h1` com `data-testid="faixa-titulo"`; `Caminho.tsx` traz `mostraTitulo`, `mostraNumeros` e os tipos `Numeros` (`{ texto, total, porId }`). Vêm das folhas 1 e 2 (`task/numero-na-lista`, já mergeada nesta branch). Esta folha não cria arquivo de faixa nem de contexto.
- Títulos: `Factories.tsx` chama `mostraTitulo("Factories")` na lista (sem factory na página) e tira o `h1` do corpo dela, mantendo o pílula ao vivo; `Fontes.tsx` chama `mostraTitulo("Ingestão")` e tira o `h1` do corpo. Os detalhes de factory (`Titulo` com `Factory` e `h1` com `nomeDe(f)`) não mudam.
- Números (anexo B, `draft-3/body.md`): Factories chama `mostraNumeros` com `texto = (n) => plural(n, "{n} tarefa", "{n} tarefas")` (o texto do anexo: "{n} tarefas") e `porId[id] = concluidas` de cada factory de `/api/factories` (a lista traz a factory "Sem factory" como `sem`, e entra na conta). `total` é a soma de `porId`. Dashboard chama `mostraNumeros` com `porId[id] = porFactory[id].execucoes.total` e `total = execucoes.total` do topo da resposta; o anexo B não tem linha para o Dashboard, então esta escolha (aceita pelo coordenador) fica marcada como fora do anexo. FinOps chama `mostraNumeros` com "≈ US$ {valor}", o `usd` de `byFactory[id]`, com duas casas.
- Os textos já existem: "Factories", "Ingestão", "A leitura vale para todas as factories.", "{n} tarefas" e "{n} tarefa" estão nas tabelas de `src/i18n`. Nenhum texto novo nesta folha; `src/i18n` fica fora da escrita.
- Cartão de factory: `factories.css` tem `.factory-numeros dd` com 16 px e entrelinha 22 px; o número longo quebra linha e passa de 24 px. A correção é de CSS no `dd` (sem quebra de linha e sem fonte maior); o texto não muda.
- Limite do que a Dashboard e a FinOps mostram: o `h1` delas e a lista de Execuções, Traces e Desempenho não são desta folha. O B-10 também não é desta folha.
- Testes: `tests/e2e/factories-e-numeros.spec.ts` (AS-8, AS-9, AS-12, AS-16) e `tests/e2e/factories-numeros-dashboard-finops.spec.ts` (AS-13, AS-14, AS-15), com o servidor de prova em `OBS_FACTORIES`, gerado no teste, com as seis factories inventadas de `tests/e2e/agile-epicos-cena.ts`. Janela 1440 × 900.
- Regressão: `tests/e2e/factories.spec.ts`, `tests/e2e/fontes-caminho.spec.ts`, `tests/e2e/aba-escondida.spec.ts`, `tests/e2e/controles-tipografia.spec.ts`, `tests/e2e/finops-faixa.spec.ts` e `tests/e2e/pagina-inicial.spec.ts` contam `h1` ou a faixa; se quebrarem por causa do `h1` que sai do corpo ou da lista nova, o caso é desta folha e o teste entra nos touches antes do laço.
- Nada real: só nomes inventados, nada de caminho pessoal.

## Success Criteria

```bash
# eval_1: tipos e a tabela de textos; sem tela
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
    timeout 110 npm run typecheck 2>&1 | tail -40 && \
    timeout 110 nice -n 10 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: o site compilado e a tela da folha, em uma entrada só na fila do navegador; os testes antigos rodam no fechamento
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
    npm run build 2>&1 | tail -40 && \
    git checkout -q -- next-env.d.ts && \
    flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/factories-e-numeros.spec.ts tests/e2e/factories-numeros-dashboard-finops.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (typecheck); sem tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-7, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "AS-8, AS-9, AS-12 e AS-16 (Factories e Ingestão), AS-13 a AS-15 (Dashboard e FinOps), na tela com o servidor de produção; e os seis arquivos de regressão de h1 e de faixa"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-7, B-9]
    terminal: true
    expected_duration_sec: 900

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 90
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
# o mesmo eval_1 e eval_2 do Success Criteria, na ordem
set -o pipefail
cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
  timeout 110 npm run typecheck 2>&1 | tail -40 && \
  timeout 110 nice -n 10 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40 && \
  npm run build 2>&1 | tail -40 && \
  git checkout -q -- next-env.d.ts && \
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/factories-e-numeros.spec.ts tests/e2e/factories-numeros-dashboard-finops.spec.ts 2>&1 | tail -40
```

## Papéis
- supervisor: Lídia | agentspec:architect:genai-architect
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
