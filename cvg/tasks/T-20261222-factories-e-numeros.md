---
id: T-20261222-factories-e-numeros
title: "Factories e Ingestão mostram o nome da aba na faixa, e o cartão de Factories cabe em uma linha por número"
titulo: "Factories e números"
status: ready
format_version: 3
profile: standard
effort: L
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Factories.tsx
  - src/components/factories.css
  - src/components/Fontes.tsx
creates_paths:
  - tests/e2e/factories-e-numeros.spec.ts
source_note: "F18a factories-e-numeros"
created: 2026-12-24T20:57:18Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/factories-e-numeros.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Nina | especialista-telas.

# Factories e Ingestão mostram o nome da aba na faixa, e o cartão de Factories cabe em uma linha por número

> **Why:** a aba Factories e a Ingestão levam o nome para a faixa, como as outras abas, para a página ter um único `h1` no alto; e o número de cada cartão de factory cabe numa linha, em qualquer largura, para a conta ser lida de relance.

## Pedido do dono

Trechos literais (23/12/2026, mensagem ao dono):

- "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão [...] deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"

Decisões que valem aqui: D1 (o nome da aba mora na faixa, não no corpo), D6 (a Ingestão diz que a leitura vale para todas as factories), D8 (cada número de cartão ocupa uma linha).

## Goal

Na aba Factories e na Ingestão, o nome da aba é o único `h1` da página e está na faixa, no alto; a página de uma factory (`/factories/<id>`) segue com o nome dela; os números do cartão de factory cabem numa linha de até 24 px, sem passar do cartão; e a Ingestão, com `factory=` no endereço, não muda a leitura.

## Behavior

- **B-4** (R-3, D1): GIVEN a aba Factories ou a Ingestão WHEN a página abre THEN o nome da aba é o único `h1` da página e está dentro da faixa, no alto; a página de uma factory (`/factories/<id>`) mantém o `h1` com o nome dela [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-5** (R-19, D8): GIVEN a aba Factories, em 1272, 984 e 390 px, com um número de 1.234 concluídas WHEN o cartão mostra "25 nesta semana" THEN cada número ocupa uma linha de até 24 px e nada passa do cartão [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-6** (R-9, Ingestão): GIVEN a Ingestão com `factory=` no endereço WHEN a página abre THEN a leitura não muda, a faixa diz "A leitura vale para todas as factories." e a lista de fontes é a mesma de sem factory [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]

## Bordas

- entrada: `factory=` com 64 letras é ignorada na Ingestão (tests/e2e/factories-e-numeros.spec.ts, AS-12, eval_2); id malformado continua 400 na API, sem mudança nesta folha.
- legado: `/factories/padaria` abre com o nome da factory no `h1`, como hoje (tests/e2e/factories-e-numeros.spec.ts, AS-8, eval_2).
- colisao: n/a — esta folha não troca dado na tela; a troca de factory é das folhas de faixa.
- tempo: n/a — nenhum número de tempo muda aqui.
- falha: n/a — o cartão não tem pedido novo nesta folha; o cartão com número longo é o caso de AS-9.
- real: 1.234 concluídas com "25 nesta semana" no mesmo cartão, nos três tamanhos (tests/e2e/factories-e-numeros.spec.ts, AS-9, eval_2).

## Context

- A faixa (`FactoryNoTopo.tsx`) já tem o `h1` com `data-testid="faixa-titulo"` e lê o título que a página entrega com `mostraTitulo` (`Caminho.tsx`). Esta folha só entrega o título da aba: `Factories.tsx` chama `mostraTitulo("Factories")` na lista (sem factory na página) e tira o `h1` do corpo dela; `Fontes.tsx` chama `mostraTitulo("Ingestão")` e tira o `h1` do corpo. Os detalhes de factory (`Titulo` com `Factory` e `h1` com `nomeDe(f)`) não mudam.
- Os textos já existem: "Factories", "Ingestão" e "A leitura vale para todas as factories." estão em `src/i18n/casca.json`. Nenhum texto novo nesta folha; `src/i18n` fica fora da escrita.
- O cartão de factory: `factories.css` tem `.factory-numeros dd` com 16 px e entrelinha 22 px; o número longo quebra linha e passa de 24 px. A correção é de CSS no `dd` (sem quebra de linha e sem fonte maior); o texto não muda.
- Esta folha não usa `mostraNumeros`: os números da lista ficam para a folha B (Dashboard e FinOps). A folha A não depende da folha 1 (`task/factory-no-painel-c2`) em nenhum arquivo.
- Testes: `tests/e2e/factories-e-numeros.spec.ts` (criado por esta folha; AS-8 só com Factories e Ingestão, AS-9, AS-12). O servidor de prova é `OBS_FACTORIES` gerado no teste, com as seis factories inventadas de `tests/e2e/agile-epicos-cena.ts`. Janela 1440 × 900; a conta do cartão é a mesma de AS-9. O número de 1.234 entra interceptando `/api/factories` e trocando todo campo `concluidas` por 1234 no JSON da resposta.
- Regressão: `tests/e2e/factories.spec.ts`, `tests/e2e/fontes-caminho.spec.ts`, `tests/e2e/aba-escondida.spec.ts` e `tests/e2e/controles-tipografia.spec.ts` contam `h1`; se quebrarem por causa do `h1` que sai do corpo, o caso é desta folha e o teste entra nos touches antes do laço.
- Nada real: só nomes inventados, nada de caminho pessoal.

## Success Criteria

```bash
# eval_1: tipos; sem tela
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40
}

# eval_2: telas com o build antes e o servidor de produção; uma trava por arquivo, só no playwright
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$(conda info --base 2>/dev/null)/envs/dev-env/lib"
  npm run build 2>&1 | tail -40
  git checkout -q -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/factories-e-numeros.spec.ts -g "AS-8|AS-9|AS-12" 2>&1 | tail -40
  flock /tmp/agent-observatory-e2e.lock timeout 300 npx playwright test tests/e2e/factories.spec.ts tests/e2e/fontes-caminho.spec.ts 2>&1 | tail -40
  flock /tmp/agent-observatory-e2e.lock timeout 300 npx playwright test tests/e2e/aba-escondida.spec.ts tests/e2e/controles-tipografia.spec.ts 2>&1 | tail -40
}

```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (typecheck); sem tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "AS-8 (Factories e Ingestão), AS-9 e AS-12 na tela com o servidor de produção; e os quatro arquivos de regressão de h1 e de faixa"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 600

retry_policy:
  max_iterations: 3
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
set -o pipefail
cd "$(git rev-parse --show-toplevel)"
npm run typecheck 2>&1 | tail -40
npm run build 2>&1 | tail -40
git checkout -q -- next-env.d.ts
flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/factories-e-numeros.spec.ts -g "AS-8|AS-9|AS-12" 2>&1 | tail -40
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
