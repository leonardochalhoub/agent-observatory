---
id: T-20261221-fabrica-absorvido
title: "a linha fabrica_role sai da lista de Execuções; a sessão real do supervisor é a única que aparece"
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
  - src/server/metrics.ts
  - tests/unit/fabrica-absorvido.spec.ts
creates_paths: []
source_note: "F12b: 117 de 300 linhas da lista são fabrica_role (nós sintéticos do runs.jsonl, sem modelo) que duplicam o supervisor real"
created: 2026-12-21T05:53:55Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T06:53:15Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T06:57:53Z
evidence_refs: []

tests:
  paths:
    - tests/unit/fabrica-absorvido.spec.ts
acceptance_record_digest: sha256:9bec64e3eb160aadef80d80a4e006e4980bf721325fc92fbe28fbbf6b051a162
signed_off_sig: hmac-sha256-v3:705d1b9b:c41eee9142f936fec7f369fc694c718e6ac4cbf8a6eeeed0d16e1bbbcca6f642
accepted_tier: 1
accepted_attempt_id: 651495b9-77dc-4982-9d9c-ffd096915ef0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c41eee9142f936fec7f369fc694c718e6ac4cbf8a6eeeed0d16e1bbbcca6f642
---

Papel: worker Nina | agentspec:python:python-developer; leia a definição dele e atue como tal.

# a linha fabrica_role sai da lista de Execuções; a sessão real do supervisor é a única que aparece

## Pedido do dono
temos muitos workers soltos, e modelo não declarado. está estranho isso. sua orientação é usar um supervisor que receba tarefas e envie para workers especialistas, que podem chamar outros workers especialistas

## Behavior
- **B-1** — a lista paginada de Execuções (`listRuns` com `page`, em `src/server/metrics.ts`) não traz mais nenhuma execução `kind: "fabrica_role"` (a linha sintética do `factory/runs.jsonl`, que duplicava o supervisor e não tinha modelo): só as abríveis de `openable` que não são `fabrica_role`; a sessão real do supervisor, com o executor ligado como worker, é a única que aparece [pedido: "workers soltos"]
- **B-2** — a contagem `all` da lista paginada e a de `runPorId` (consulta por `page.id`, que repete a regra em SQL) continuam iguais: a consulta SQL de `runPorId` também deixa de contar `source = 'fabrica' AND role = 'supervisor'` como abrível [pedido: "workers soltos"]
- **B-3** — a execução `fabrica_role` segue abrindo por id (`listRuns` com `page.id`, a lista sem `page`, a árvore e a proveniência não mudam), e nenhum total muda: as linhas que saem não têm custo [pedido: "supervisor que receba tarefas e envie para workers especialistas"]

## Testes antigos
Nenhum teste de unidade contradiz a folha (unidade 459/459 no protótipo). Os e2e que usam a linha da Fábrica (`cartao`, `grafo-status`, `grafo-tela`, `juiz-tela`, `cartao-agente`, `cartao-c`) a obtêm por `/api/runs` sem `limit` (lista completa) ou por id, que não mudam. Um e2e foi contradito no protótipo (115 verdes, 1 vermelho): `grafo-tela.spec.ts` "id que a lista não mostra … não abre grafo" tratava todo id fora da lista como 'Execução não encontrada'; o registro da Fábrica (supervisor) agora sai da lista e abre por id, então a migração (já feita, antes do bind) o tira da amostra de escondidos; as demais asserções ficam iguais. A conferência o roda de novo com os outros.

## Context
Medido na F12b: 117 das 300 linhas mais recentes da lista são `fabrica_role`, nós do registro da fábrica sem modelo que duplicam o supervisor real (regras do dono: nenhum nó sem dados, nenhum dado duplicado). O papel e o especialista do registro já vão para a sessão real do supervisor quando executores a ligam (`deriveAgentes`); o que falta é a linha sintética deixar de ser raiz. O `openable` (componente) segue aceitando a linha, porque `abre` (RunTabs, grafo) a usa para abrir por id; só a lista paginada deixa de trazê-la.

## Goal
A lista de Execuções mostra uma linha por supervisor real e nenhuma linha sintética da Fábrica.

## Bordas
- entrada: n/a — sem entrada nova; a lista paginada filtra por tipo
- legado: a linha da Fábrica abre por id e a lista completa segue com ela (tests/unit/fabrica-absorvido.spec.ts)
- colisao: n/a — a sessão real e a linha sintética tinham a mesma folha; só a real fica
- tempo: n/a — a lista não depende de janela de tempo
- falha: n/a — sem sessão real a linha também sai da lista e abre por id (tests/unit/fabrica-absorvido.spec.ts)
- real: n/a — a contagem na prévia sai no relatório da F12b

## Success Criteria

```bash
# eval_1: o teste da folha. Na base falha na asserção da lista (veio [fabrica_role, fabrica_role, main], esperava só a sessão real).
eval_1() {
  test -f tests/unit/fabrica-absorvido.spec.ts && npx vitest run tests/unit/fabrica-absorvido.spec.ts
}
# eval_2: guarda da área (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/fabrica.spec.ts tests/unit/dados.spec.ts tests/unit/tree.spec.ts tests/unit/exec-lista.spec.ts tests/unit/papel.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/juiz-ledger.spec.ts tests/unit/ligar-por-comando.spec.ts tests/unit/ligar-executores.spec.ts
}
# eval_3: tipos
eval_3() {
  npm run typecheck
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a lista paginada não traz fabrica_role; a contagem all é a mesma na lista e por id; a linha abre por id"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "guarda: testes da área seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_3
    description: "guarda: typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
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
eval_1
eval_2
eval_3
```

## Rollback Plan

Reverter `metrics.ts`; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- apagar a linha da Fábrica do banco, da lista completa ou da árvore: ela só deixa de ser raiz da lista paginada
- cor nova fixa ou texto de mensagem real em fixture

## Do-Not-Touch
- os testes existentes e o teste novo da folha, que já está escrito e não se altera

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
