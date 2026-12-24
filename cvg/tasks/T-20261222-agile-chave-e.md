---
id: T-20261222-agile-chave-e
title: "Aba Agile: a chave com a sigla da factory e a resposta na hora"
titulo: "Agile: chave e resposta na hora"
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
  - src/server/agile/arvore.ts
  - src/server/runtime.ts
  - tests/unit/agile-arvore.spec.ts
  - tests/unit/agile-registro.spec.ts
  - tests/integration/respostas-prontas.spec.ts
  - tests/unit/desempenho-na-hora.spec.ts
creates_paths: []
source_note: "F18a agile-chave-e"
created: 2026-12-24T11:07:40Z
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
accepted_at: 2026-12-24T11:20:48Z
evidence_refs: []

tests:
  paths:
    - tests/unit/agile-arvore.spec.ts
    - tests/unit/agile-registro.spec.ts
    - tests/integration/respostas-prontas.spec.ts
    - tests/unit/desempenho-na-hora.spec.ts
signed_off: true
signed_off_by: supervisor:Júlia
signed_off_at: 2026-12-24T11:10:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9f5a109246b86cc11377d7c36ac7851480c503bf78370db7fc3bbfe5e0a6ee99
accepted_tier: 1
accepted_attempt_id: de737d5d-fba9-4938-bc92-cb2f49581748
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9f5a109246b86cc11377d7c36ac7851480c503bf78370db7fc3bbfe5e0a6ee99
acceptance_record_digest: sha256:7e282bcdf69ffd78ae82179534c23ba40b6701eeb535e43698415ad128e0f872
---
Papel: worker Davi | especialista-dados-ts.

# Aba de épicos: chave da história e a rota Agile na fila da hora

## Pedido do dono
> Cada história DEVE mostrar a chave, o nome inteiro, a situação
>
> entrada em ROTAS e na lista das aquecidas ao ligar, do jeito que a 265 deixar.
>
> Na prévia, a mediana de cinco pedidos da aba fica abaixo de 100 ms.
>

## Goal
Corrigir dois defeitos que a folha `agile-registro` deixou em `origin/painel-v1` (PR 367): (1) a chave de cada história era `OBS-<n>` para todas; (2) `/api/agile` não entrava em `SEIS` nem usava a fila da hora, então a rota esperava a conta a cada pedido.

## Context
Base painel-v1 com o servidor da aba (PR 367) já dentro: `src/server/agile/arvore.ts` e `src/server/runtime.ts`.

## Behavior
- **B-1** — chave da história = sigla da factory da história + "-" + número da tarefa: `OBS-249` é a sigla do agent-observatory; `sem-factory` tem sigla `AVU`; sem sigla no registro, as três primeiras letras do id em maiúsculas (`horta` → `HOR`). Vale para toda história, inclusive sem épico [pedido: "Cada história DEVE mostrar a chave, o nome inteiro, a situação"]
- **B-2** — `GET /api/agile` usa a fila da hora (`naHora`), como `/api/desempenho`: a rota sai de `runtime.ts` por `DA_HORA = [DESEMPENHO, /api/agile]`, tanto no `reply` (a `pesada` escolhe a fila) quanto no `aquece` (`SEIS` ganha `/api/agile`, sem consulta: ela é ignorada) [pedido: "entrada em ROTAS e na lista das aquecidas ao ligar, do jeito que a 265 deixar."]
- **B-3** — a resposta sai em até 1 s mesmo com o banco mudando, e a mediana de pedidos fica abaixo de 100 ms na prévia [pedido: "Na prévia, a mediana de cinco pedidos da aba fica abaixo de 100 ms."]
- **B-4** — a lista `SEIS` de `runtime.ts` passa a ter sete caminhos: as seis de hoje mais `/api/agile`. `tests/integration/respostas-prontas.spec.ts` acompanha (sete abas, `SETE`) e ganha o caso RI-8 (`/api/agile` com 200, `x-dados-de` e até 1 s) [pedido: "entrada em ROTAS e na lista das aquecidas ao ligar, do jeito que a 265 deixar."]

## Contas e testes
- A chave da tarefa sai das duas unidades de `tests/unit/agile-arvore.spec.ts`: AR-1 espera `LAU-202` (loja-aurora com sigla LAU no registro de teste) e AR-9 espera `LAU-501`, `HOR-504` e `AVU-506`. Cada número tem a conta no comentário.
- `tests/unit/agile-registro.spec.ts` R-9: a proibida é a pasta do registro real (`~/.local/share/factory` e o que estiver dentro dela). O checkout fica dentro da pasta pessoal, então comparar com a pasta pessoal inteira é errado.

## Guardrails
- Não mude a regra de factory nem a árvore além da chave. A conta de pontos e de situação não muda.
- Não altere a resposta de `/api/agile` além da chave e do que a fila da hora exige.
- Não toque nos e2e (são da outra entrega) nem em `tests/integration/respostas-prontas.spec.ts` além do trecho desta folha.

## Bordas
- entrada: loja sem registro de sigla, sem-factory, factory com id longo (B-1; eval_1)
- legado: `/api/desempenho` segue na fila da hora como hoje (B-2; eval_2)
- colisao: a rota responde mesmo com a conta do banco em curso: fila da hora (B-3; eval_2)
- tempo: a resposta é a da última conta pronta, com `x-dados-de` (RI-8; eval_2)
- falha: sem registro, `AVU` e as três letras continuam valendo (B-1; eval_1)
- real: n/a — a mediana na prévia é medida depois do merge, pelo confere-272.py

## Success Criteria

```bash
# eval_1: tipos e unidade (chave e R-9)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/agile-arvore.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/agile-registro.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/desempenho-na-hora.spec.ts 2>&1 | tail -40
}
# eval_2: compila e roda a integração da fila da hora (respostas prontas, sete abas) e a rota Agile
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  npx vitest run tests/integration/respostas-prontas.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/integration/agile-api.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a unidade da chave"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "fila da hora e a rota, no servidor compilado"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4]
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
  timeout_minutes: 40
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

## Perguntas abertas
- Confirmar com o dono que a chave é `<sigla>-<número>` (decisão desta folha, pedida pela coordenação).
- A mediana de 100 ms é prova de aceite na prévia, não de integração: fica fora da fila.

## Papéis
- supervisor: Júlia | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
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
