---
id: T-20261222-factory-nas-execucoes-c2
title: "Em Execuções, o número de cada factory é o que a aba mostra"
titulo: "Factory nas execuções"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/metrics.ts
creates_paths: []
source_note: "F18a factory-nas-execucoes"
created: 2026-12-24T14:43:59Z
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
accepted_at: 2026-12-24T15:02:37Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Renata
signed_off_at: 2026-12-24T14:56:38Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f9035b7e7a3411e5ce617b921fa858fe579111d821768c0640955b1b9f40a9ca
accepted_tier: 1
accepted_attempt_id: cbdd3a99-6217-430f-bb96-225680eade27
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f9035b7e7a3411e5ce617b921fa858fe579111d821768c0640955b1b9f40a9ca
acceptance_record_digest: sha256:d0399c04c861fedffdfa318bd35b3607e7176fc619cd3b7df322cc7c884978eb
---
Papel: worker Davi | especialista-dados-ts.

# Em Execuções, o número de cada factory é o que a aba mostra

## Pedido do dono
- P1, 23/12/2026 15:54: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão".
- R-10 (spec v8): "a linha que trabalhou para mais de uma factory".
- A-8: "no máximo 10% acima da medida antes da mudança".

## Ciclo anterior

- causa: cena do teste errada: o worker chamado herda a factory de quem chamou
- correcao: a diferença entra por uma tarefa de outra factory; o código do 1º laço passa
- skill: task-spec

## Goal
`porFactory` de `/api/runs` passa a usar a mesma regra do filtro `factory=`. A soma pode passar do total, só em Execuções.

## Context
Hoje `listRuns` (src/server/metrics.ts) conta `porFactory` pela dona da linha, entre as linhas sem escolha. O filtro usa outra regra: `sessoesDe` (src/server/recorte.ts) pega as sessões com `dona === id`, sem `fabrica_role`, e `execucoesDe(db, sessoes)` diz quais abrem como linha; um worker chamado por uma sessão de OUTRA factory vira linha na factory dele.

## Behavior
- **B-1** — Para cada factory declarada e `sem-factory`, `porFactory[id]` é o `count` do pedido com `factory=id` e os mesmos `periodo`, `q`, `workers` e `project` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] (NE-1, NE-2)
- **B-2** — Uma execução com trabalho de duas factories conta nas duas; toda linha sem escolha conta em pelo menos uma [pedido: "a linha que trabalhou para mais de uma factory"] (NE-1)
- **B-3** — A conta é feita numa passada só: nenhuma consulta nem `execucoesDe` por factory (as arestas `spawn` são lidas uma vez) [pedido: "no máximo 10% acima da medida antes da mudança"] (NE-1)

## Onde mexer
- `src/server/metrics.ts`, `listRuns`: para `porFactory`, as candidatas são as linhas de `base` com os mesmos cortes de `passam` (sem `fabrica_role`, projeto, período, soltos, `casa`), mas SEM o corte `openable` de sem-escolha; a linha conta em `f = dona.get(id)` se `openable` com `child = chamada por spawn de uma sessão com a mesma dona, ou role judge`. Sessão sem entrada em `dona` não conta (o filtro também não a mostra). Entradas zeradas para toda declarada e `sem-factory` continuam (`contaPorFactory`).
- `count`, `runs`, `grupos` e `antigos` não mudam.

## Armadilhas
- Sem `porFactory` pedido, o custo da função não muda: não leia arestas nesse caminho.
- Não mude `execucoesDe` para quem já a usa.

## Mensagens esperadas na base
- NE-1 (dia e semana): `porFactory` vem menor que o esperado (horta sem a linha do worker chamado).

## Rótulos
Nenhum texto de tela.

## Success Criteria

```bash
# eval_1: tipos e o teste novo
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 240 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/factory-nas-execucoes.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: os antigos que leem /api/runs
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 300 npx vitest run tests/unit/factory-nas-contas-rotas.spec.ts tests/unit/runs-id-rapido.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e o teste novo (NE-1, NE-2)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "os testes antigos de /api/runs seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Bordas
- entrada: factory desconhecida segue 200 com zero (tests/unit/factory-nas-contas-rotas.spec.ts, NC-11, eval_2)
- legado: sem `limit` e com `factory=` não há `porFactory` (NC-9, eval_2)
- colisao: worker chamado por outra factory vira linha na dele e a de quem chamou continua (tests/unit/factory-nas-execucoes.spec.ts, NE-1, eval_1)
- tempo: dois períodos, dia e semana (NE-1, eval_1)
- falha: busca que não casa dá zero em todas (NE-2, eval_1)
- real: n/a — dado real não entra no repositório público; a conferência por factory e o tempo se fazem na prévia

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Renata | agentspec:architect:genai-architect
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
