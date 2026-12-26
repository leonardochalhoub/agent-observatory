---
id: T-20261222-r1-fluxo-dados
title: "Contar o que há em cada etapa do fluxo da Factory"
titulo: "Fluxo da Factory: os números"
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
  - src/server/respostas-worker.ts
  - CLAUDE.md
  - tests/unit/fluxo.spec.ts
  - tests/e2e/fluxo-rota.spec.ts
creates_paths:
  - src/lib/fluxo.ts
  - src/server/fluxo.ts
  - src/app/api/factories/fluxo/route.ts
source_note: "tarefa 329, R-2 e R-3"
created: 2026-12-25T00:00:00Z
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
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/unit/fluxo.spec.ts
    - tests/e2e/fluxo-rota.spec.ts
signed_off_by: supervisor:Otto
signed_off_at: 2026-12-26T02:21:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:bb969c30df79603b78d893f6ea96b5ad9e0a98b49d773bba2f42de6ef1369ef6
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T02:33:14Z
accepted_tier: 1
accepted_attempt_id: 54bb61c4-3408-4137-b397-ef8763e6cf56
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bb969c30df79603b78d893f6ea96b5ad9e0a98b49d773bba2f42de6ef1369ef6
acceptance_record_digest: sha256:f2618c438cfeb5ddb5275c4ba3572b147e78f53a0aebe5a6efaa0b18d8a994c8
---

# Fluxo da Factory: os números

Papel: worker Caio | especialista-dados-ts.

## Pedido do dono
- "um gráfico interativo que mostre tudo que está acontecendo nas factories (ou factory, pode ser filtrado, igual todo o resto)"
- "se têm workers, se tem spec em análise, se tem teste, se tem lição"

## Context
Reaproveitar, sem tabela nem coluna nova: `quadro()` (coluna Planejada, `agora` e `factoryId` dos cartões), `lerPassos()`, `lerFatos()`, `tarefasDoOrca`, `factoryDaTarefa` e `donasDe`. A rota segue a de `src/app/api/quadro/route.ts`, com `factory` lido por `lerRecorte`, e entra no mapa de `respostas-worker.ts` (sem isso o servidor no ar responde 500).

## Behavior
- **B-1** — GIVEN uma cena conhecida THEN `fluxo()` devolve, por etapa, `n` e uma lista com `n` itens (texto, link da tarefa, worker, especialista, desde) [pedido: "mostre tudo que está acontecendo nas factories"]
- **B-2** — GIVEN `factory` THEN etapas e listas são só dela [pedido: "pode ser filtrado, igual todo o resto"]
- **B-3** — GIVEN fonte ausente THEN `n` é `null` (sem a pasta dos passos; sem tarefas do Orca; sem `desempenho.jsonl`); com arquivo de passo ruim, `registro: "parcial"`, a etapa com itens leva `parcial: true` e a sem itens fica `null`; 0 só quando a fonte respondeu vazio [pedido: "se têm workers"]
- **B-4** — GIVEN `GET /api/factories/fluxo` THEN a semana é o padrão, o intervalo pede `from` e `to`, valor inválido é 400, e a rota responde no servidor compilado [pedido: "gráfico interativo"]

## Contrato
Tipos em `src/lib/fluxo.ts`: `ETAPAS` = pedido, spec, aprova, plano, implementa, verifica, evidencia, pr, release, retorno; `Etapa { n: number|null, parcial: boolean, itens }`; `RespostaFluxo { periodo, registro: "lido"|"ausente"|"parcial", etapas }`.
`fluxo(db, periodo, agora, { factory: string|null, custom? })`.

| Etapa | Fonte | O que conta |
|---|---|---|
| pedido | quadro, coluna Planejada | tarefas |
| implementa / verifica / evidencia / pr | `agora` dos cartões: escrevendo / conferindo / testando / entregando | um item por passo |
| release | tarefas `done` com fim (`terminadaEm`, senão `atualizadaEm`) no período: a conta de `concluidas` de `factories` | tarefas |
| retorno | fatos `licao` do período em `desempenho.jsonl`, texto igual conta uma vez, `redact` | lições |
| spec, aprova, plano | sem fonte provada (a fila também vale antes do aceite e da entrega) | `n: null` |

Ambiente, Acesso, Pipeline, Medidores e o selo de risco não são etapas e não entram na resposta.

## Goal
A rota diz, por etapa, o que a origem prova e o que falta.

## Bordas
- entrada: período, intervalo e factory inválidos dão 400 (eval_1, FX-5)
- legado: sem pasta de passos, sem Orca e sem fatos dá "sem dado" (eval_1, FX-3)
- colisao: dois passos da mesma etapa e da mesma tarefa contam dois; lição repetida conta uma (eval_1, FX-1)
- tempo: a semana de São Paulo corta concluídas e lições (eval_1, FX-1)
- falha: arquivo de passo quebrado não derruba a resposta (eval_1, FX-4)
- real: a rota no servidor compilado (eval_2, FR-1)

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  set -o pipefail
  timeout 110 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 110 npx vitest run tests/unit/fluxo.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts tests/unit/docs.spec.ts 2>&1 | tail -40
}

# eval_2: a rota no servidor compilado; o build fora da trava
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/fluxo-rota.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "cena conhecida, filtro, sem dado, rota e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 100
  - id: eval_2
    description: "a rota responde no servidor compilado"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o merge da folha; não há dado nem esquema.

## Papéis
- supervisor: Otto | agentspec:architect:genai-architect
- worker: Caio | especialista-dados-ts
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- 0 onde a fonte não existe; número sem item na lista
- escrever em qualquer fonte; mensagem de erro com caminho
- editar teste para passar

## Do-Not-Touch
- `cvg/`
- `src/server/db.ts`
- `src/server/quadro.ts`
- `src/server/agora.ts`
- `src/server/factories.ts`
- `src/server/adapters/`
- `config/`

## Open Questions
(none)
