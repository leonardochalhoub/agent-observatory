---
id: T-20261222-site-liga-sem-conta
title: "Ligar runtime sem conta de donas"
titulo: "IDs declarados sem banco"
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
  - src/server/runtime.ts
creates_paths:
  - tests/unit/runtime-declaradas.spec.ts
source_note: "F18a site-liga-sem-conta"
created: 2026-12-28T06:22:13Z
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
accepted_at: 2026-12-28T06:50:54Z
evidence_refs: []

tests:
  paths:
    - tests/unit/runtime-declaradas.spec.ts
signed_off: true
signed_off_by: supervisor:Davi
signed_off_at: 2026-12-28T06:31:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:112f891b9f073ef87063d657a584feefa6e97dad480a2ae6869d211fbed7ec9c
accepted_tier: 1
accepted_attempt_id: 853cfaa1-26a6-4d2f-a33b-5586a0cce000
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:112f891b9f073ef87063d657a584feefa6e97dad480a2ae6869d211fbed7ec9c
acceptance_record_digest: sha256:9ff223c5ffdcc6f2bd9e28ad9c5dd62b68f1299fd14e755bdfa0fa9ee28053df
---
Papel: worker Lia | especialista-dados-ts.

## Pedido do dono
"src/server/runtime.ts, em runtime(), chama donasDe(db) ao ligar, na linha principal: ela lê e monta todas as tarefas do Orca (tarefasDoOrca, repositorios, donasPeloProjeto) só para pegar declaradas.map((d) => d.id), que é o que lerDeclaracao().declaradas já devolve sem banco."

"Entrega independente: removemos essa conta da inicialização, com os mesmos IDs, preservando OBS_SO_CONTAS e banco sem mudança."

## Goal
Remover da inicialização de `runtime()` a conta de `donasDe(db)` usada somente para obter IDs declarados; usar `lerDeclaracao().declaradas.map((d) => d.id)` e manter os mesmos IDs e o comportamento de `OBS_SO_CONTAS`, sem alterar o banco.

## Context
Na base `painel-v1`, `src/server/runtime.ts` chama `donasDe(db)` ao ligar para alimentar `urlsDeCamadas` com `declaradas.map((d) => d.id)`. Essa chamada calcula também tarefas do Orca, repositórios e donas pelo projeto, embora `lerDeclaracao().declaradas` forneça os IDs sem banco. A mudança deve ficar na linha principal da inicialização e preservar o fluxo alternativo `OBS_SO_CONTAS`.

## Ciclo anterior (A+B: 23,068 s do curl até HTTP no Node dentro dos 29,792 s)
O ciclo anterior mediu 23,068 s entre o `curl` e a resposta HTTP no Node, dentro de 29,792 s totais. Esta folha trata somente de retirar a conta redundante de `donasDe(db)` durante a inicialização; não repete A/B. A validação focal é funcional e determinística, sem depender da carga ou de medição de tempo.

## Behavior
- **B-1** [pedido: "chama donasDe(db) ao ligar, na linha principal"] Na inicialização principal, obter os IDs declarados diretamente de `lerDeclaracao().declaradas.map((d) => d.id)` para montar as URLs de camadas.
- **B-2** [pedido: "ela lê e monta todas as tarefas do Orca (tarefasDoOrca, repositorios, donasPeloProjeto) só para pegar declaradas.map((d) => d.id)"] A inicialização não deve chamar `donasDe(db)` para obter esses IDs nem disparar as contas de tarefas do Orca, repositórios e donas pelo projeto.
- **B-3** [pedido: "que é o que lerDeclaracao().declaradas já devolve sem banco"] Os IDs usados na montagem devem ser exatamente os IDs retornados pelas declarações, na mesma ordem, sem consulta ou dependência do banco para obtê-los.
- **B-4** [pedido: "ela lê e monta todas as tarefas do Orca (tarefasDoOrca, repositorios, donasPeloProjeto) só para pegar declaradas.map((d) => d.id)"] Preservar os IDs e as URLs de camadas que a versão anterior produzia para as mesmas declarações.
- **B-5** [pedido: "Entrega independente: removemos essa conta da inicialização, com os mesmos IDs, preservando OBS_SO_CONTAS e banco sem mudança."] Preservar o caminho de `OBS_SO_CONTAS=1`, sem ligar ingestão, vigia ou `aquece` quando essa variável seleciona a volta.
- **B-6** [pedido: "Entrega independente: removemos essa conta da inicialização, com os mesmos IDs, preservando OBS_SO_CONTAS e banco sem mudança."] Não mudar schema, dados, escrita, migração ou ciclo de vida do banco; a remoção é somente da conta desnecessária na inicialização.

## Bordas
- entrada: [pedido: "lerDeclaracao().declaradas já devolve sem banco"] (eval_1) declarações sintéticas fornecem IDs ordenados; a inicialização usa exatamente essa lista sem depender de consultas ao banco.
- legado: [pedido: "ela lê e monta todas as tarefas do Orca (tarefasDoOrca, repositorios, donasPeloProjeto) só para pegar declaradas.map((d) => d.id)"] (eval_1) IDs e URLs de camadas permanecem iguais aos esperados para a fixture inventada.
- colisao: [pedido: "ela lê e monta todas as tarefas do Orca (tarefasDoOrca, repositorios, donasPeloProjeto) só para pegar declaradas.map((d) => d.id)"] (eval_1) provar que a linha de inicialização não invoca `donasDe(db)` nem seus cálculos indiretos para obter os IDs.
- tempo: [pedido: "Entrega independente: removemos essa conta da inicialização, com os mesmos IDs, preservando OBS_SO_CONTAS e banco sem mudança."] (eval_1) prova não usa cronômetro, benchmark, carga nem duração de parede; afirma diretamente as chamadas e os valores.
- falha: [pedido: "preservando OBS_SO_CONTAS e banco sem mudança"] (eval_1) caminho `OBS_SO_CONTAS=1` continua sem ativar o caminho principal nem alterar banco ou iniciar ingestão/vigia/aquecimento.
- real: [pedido: "src/server/runtime.ts, em runtime()"] (eval_1) novo teste unitário `tests/unit/runtime-declaradas.spec.ts` chama `runtime()` com dependências controladas e espiona as entradas reais relevantes, sem fixture privada, arquivo de fonte ou servidor sob carga.

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/runtime-declaradas.spec.ts --maxWorkers=1
}
```
O teste novo deve deixar vermelha a implementação atual por observar a chamada a `donasDe(db)` na inicialização principal; a prova deve ser independente da carga e dos tempos de execução. Após a mudança, deve afirmar que a leitura declarada fornece os IDs na ordem esperada, que `donasDe(db)` não foi chamada para obtê-los e que o ramo `OBS_SO_CONTAS=1` preserva seu comportamento. Este contrato descreve a prova; não cria nem executa o teste.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/runtime-declaradas.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "IDs declarados usados sem donasDe(db), preservando URLs e OBS_SO_CONTAS"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
  required_tools: [git, bash, python]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/runtime.ts, tests/unit/runtime-declaradas.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Davi | agentspec:architect:genai-architect
- worker: Lia | especialista-dados-ts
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

## Exit Check
```bash
eval_1
```
