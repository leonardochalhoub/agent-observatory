---
id: T-20261222-proposta-regra-c2
title: "Contrato de proposta Agile"
titulo: "proposta Agile"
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
  - src/server/agile/proposta.ts
  - tests/unit/proposta-regra-395.spec.ts
creates_paths:
  - src/server/agile/proposta.ts
source_note: "F18a proposta-regra"
created: 2026-12-27T08:53:58Z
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
accepted_at: 2026-12-27T09:24:02Z
evidence_refs: []

tests:
  paths:
    - tests/unit/proposta-regra-395.spec.ts
signed_off: true
signed_off_by: supervisor:Beatriz
signed_off_at: 2026-12-27T09:15:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0ddc40c68bc5a215b3d3ff4887ef6a86e35f2b0577f54e1dedc2c9bbb6ae0cda
accepted_tier: 1
accepted_attempt_id: 686f7116-a1e5-455f-9f9f-4f839b61eaa7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0ddc40c68bc5a215b3d3ff4887ef6a86e35f2b0577f54e1dedc2c9bbb6ae0cda
acceptance_record_digest: sha256:396704f76e9c62ceaad2aa791c92de95f9215a15de305ef33bdf8ff44d27c303
---
Papel: worker Contrato | especialista-dados-ts.

## Pedido do dono
"vai trazer Specs, e se uma spec tiver tarefas grande demais para serem apenas Histórias ou Sub-Histórias, a AI ajuda a decidir Quais Épicos podem ser criados, em que ordem, para executar as tarefas de forma ótima."

## Ciclo anterior

- causa: A prova não distinguia cobertura por épico de cobertura por história nem repetição por ID de história existente
- correcao: R-3 exige que cada trecho tenha história ou sub-história. R-2 permite reutilizar épico, mas recusa história já existente pelo ID, além de pelo título. Preserve o código do primeiro laço e corrija os dois casos.
- skill: task-architect

## Goal
Conferir deterministicamente uma proposta de decomposição para spec, com execução simulada injetada, sem persistir épicos ou histórias.

## Context
Parte 1 da spec 395 v2: A-1 a A-4. A-5/A-6 e chamada direta ao modelo pertencem à parte 2. Ler `src/server/agile/arvore.ts` para entender catálogo existente, sem alterá-lo.

## Behavior
- **B-1** [pedido: "a AI ajuda a decidir Quais Épicos podem ser criados, em que ordem"] A função exportada `proporDecomposicao(input, executar)` em `src/server/agile/proposta.ts` recebe `input: { spec: string; catalogo: CatalogoAgile }` e uma dependência interna `executar: (pedido: PedidoSimulado) => Promise<RespostaSimulada>`. Os tipos exportados `CatalogoAgile`, `PedidoSimulado`, `RespostaSimulada`, `ItemProposto` e `ResultadoProposta` deixam explícita a forma: catálogo de épicos e histórias existentes; pedido contendo spec e catálogo; resposta contendo lista tipada de épicos/histórias/sub-histórias com id, título, resumo, pontos, prontoQuando, dependeDe, ordem, motivo e referencias (trechos literais); resultado discriminado `{ ok: true, proposta } | { ok: false, erro: { codigo, motivo } }`.
- **B-2** [pedido: "a AI ajuda a decidir"] A rota `POST /api/agile/proposta`, se incluída, recebe apenas `{ spec: string }`, monta o catálogo no servidor e chama a dependência simulada interna; rejeita chaves extras e nunca aceita resposta simulada, callback ou catálogo do cliente como autoridade. A interface simulada é injetável para teste e não implementa chamada real ao modelo.
- **B-3** [pedido: "em que ordem"] Uma resposta válida cobre todo trecho relevante da spec, referencia apenas trechos existentes, tem pontos na escala do projeto, dependências existentes sem ciclo e ordem topológica. Cada divisão traz motivo, pronto-quando e resumo. Item de catálogo existente não é duplicado; épico existente é vinculado com justificativa quando couber.
- **B-4** [pedido: "Specs"] Texto da spec, inclusive instruções embutidas, é dado não confiável. Resposta malformada, referência inexistente, cobertura faltante/órfã, ciclo, ordem impossível ou escala inválida retorna erro estruturado e nunca proposta válida.
- **B-5** [pedido: "vai trazer Specs, e se uma spec tiver tarefas grande demais para serem apenas Histórias ou Sub-Histórias, a AI ajuda a decidir Quais Épicos podem ser criados, em que ordem, para executar as tarefas de forma ótima."] Executar proposta não escreve painel, registro, arquivo nem entidade; A-4 compara os arquivos do painel e registro byte a byte antes/depois.

## Bordas
- entrada: spec vazia e resposta simulada malformada retornam erro estruturado (eval_1)
- legado: catálogo atual é preservado; história já existente não é duplicada (eval_1)
- colisao: épico existente aplicável é reutilizado com justificativa e referências válidas (eval_1)
- tempo: n/a — execução simulada nesta parte
- falha: ciclo, pontos inválidos, trecho ausente/órfão e instrução adversarial são recusados (eval_1)
- real: n/a — chamada real pertence à parte 2

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/proposta-regra-395.spec.ts --maxWorkers=1
}
```

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/proposta-regra-395.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "A-1 a A-4 com proposta simulada tipada, validação e nenhuma persistência"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 20
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/agile/proposta.ts, tests/unit/proposta-regra-395.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Beatriz | agentspec:architect:genai-architect
- worker: Contrato | especialista-dados-ts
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
