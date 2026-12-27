---
id: T-20261222-tempo-real-reuso-359
title: "Reusar comparação de tempo por tarefa 359"
titulo: "uma comparação por resposta"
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
  - src/server/tarefas.ts
  - tests/unit/tempo-real-dados359.spec.ts
creates_paths: []
source_note: "item 359, spec v3: /home/leochalhoub/.local/share/factory/specs/359/v3.md"
created: 2026-12-26T23:43:00Z
tags: []
owner: (none)
priority: P1
severity: refactor
due_date: (none)
precondition: "de3564a8; NC e comparativo já verdes"
blocked_reason: (none)
security_class: (none)
source_action_item: 359
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T02:49:36Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tempo-real-dados359.spec.ts
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-27T02:46:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7215418422010ffe3ca8799b1eb5c045e9f8dcc108a4bef31d426ce72bc7b70c
accepted_tier: 1
accepted_attempt_id: 14d9c150-a1a1-46a8-b245-ae33900d293f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7215418422010ffe3ca8799b1eb5c045e9f8dcc108a4bef31d426ce72bc7b70c
acceptance_record_digest: sha256:61a79a6df24e442ff9ef087cbe696df6ff923e27dcbf16947f449f100e319e85
---
Papel: worker reuso | task-architect.

## Pedido do dono
O item 359 pede "comparar no máximo uma vez por tarefa por resposta e compartilhar o resultado entre despachos, sem cache global, sem perder valores ou filtros." A medição observada na mesma cópia read-only foi 19.471 ms para tarefaArquitetura da tarefa 320 contra 952 ms no painel-v1, e 3.301 ms para runTree contra 21 ms no painel-v1.

## Goal
Calcular `comparacaoTempo` no máximo uma vez por tarefa e por resposta de `tarefaArquitetura`, compartilhando o resultado entre todos os despachos dessa tarefa sem perder valores nem o filtro usado.

## Context
Em `de3564a8`, `tarefaArquitetura()` chama `comparacaoTempo(db, numero, filtroTempo)` dentro do `map` dos despachos. Os parâmetros são os mesmos para todos os despachos da resposta. Uma fixture sintética com oito casos e dois despachos para a tarefa 359 confirma duas entradas reais em uma resposta, embora o resultado seja o mesmo. O teste de integração usa `vi.spyOn` na exportação real `comparacaoTempo` e não compara duração de relógio.

No código atual, a prova focal falha porque a entrada real é chamada duas vezes. O objetivo é mover a chamada para fora do `map` e propagar o único resultado para cada despacho, preservando a conta, coorte, parâmetros, href e a resposta já cobertos pelos testes existentes. A deduplicação é local à montagem da resposta; não usar cache global para compartilhar o valor.

## Behavior
- **B-1** [pedido: "comparar no máximo uma vez por tarefa por resposta"] Em uma resposta de `tarefaArquitetura`, chamar a entrada real `comparacaoTempo` no máximo uma vez para cada número de tarefa; com dois despachos da tarefa 359, o spy observa exatamente uma chamada.
- **B-2** [pedido: "compartilhar o resultado entre despachos"] Todos os despachos da mesma resposta recebem o mesmo objeto de comparação calculado, com os valores esperados para a fixture de oito casos.
- **B-3** [pedido: "sem perder valores ou filtros"] A chamada única recebe o mesmo banco, número e objeto de filtros; preservar mediana, caudas, `href`, trabalho, espera, totais e resultados já cobertos pela suíte focal.
- **B-4** [pedido: "sem cache global"] Fazer o reuso dentro da resposta local, sem novo cache global, sem depender de cronômetro e sem enfraquecer os testes de valores/filtros.
- **B-5** [pedido: "comparar no máximo uma vez por tarefa por resposta"] O teste deve invocar `tarefaArquitetura` com cenário real de integração e contar a entrada exportada real por spy; não substituir por teste isolado de helper.

## Bordas
- entrada: [pedido: "Prove contagem via teste de integração/spy da entrada real"] (eval_1) dois despachos devem acionar uma única chamada da entrada real.
- legado: [pedido: "sem perder valores ou filtros"] (eval_1) manter o payload de cada despacho e os valores já afirmados na fixture.
- colisao: [pedido: "compartilhar o resultado entre despachos"] (eval_1) todos os despachos da tarefa usam a mesma comparação da resposta.
- tempo: [pedido: "comparar no máximo uma vez por tarefa por resposta"] (eval_1) não usar duração como assert; contar chamadas da entrada.
- falha: [pedido: "sem cache global"] (eval_1) a deduplicação não pode depender de estado global entre respostas ou bancos.
- real: [pedido: "sem alterar produto"] (eval_1) fixture sintética percorre `tarefaArquitetura` e o spy observa `comparacaoTempo` real, sem dados privados.

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=1
}
```
A prova R-3 usa dois despachos sintéticos na mesma tarefa e exige uma chamada com o banco, número e filtro esperados, além dos valores idênticos nos dois retornos. No candidato `de3564a8`, a prova fica vermelha funcionalmente em `toHaveBeenCalledTimes(1)`, recebendo 2; os demais asserts do arquivo continuam protegendo valores, filtros e bordas do comparativo.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Uma entrada de comparação por tarefa; despachos compartilham resultado e preservam campos"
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
  output_artifacts: [src/server/tarefas.ts, tests/unit/tempo-real-dados359.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: reuso | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter a chamada única e o teste R-3 se a comparação deixar de preservar argumentos ou valores; manter a cobertura original do comparativo.

## Observability Hooks
(none)

## Anti-Patterns
- Chamar `comparacaoTempo` no corpo do `map` de despachos.
- Cachear resultado globalmente para reduzir a quantidade de chamadas.
- Contar tempo de parede para afirmar que a implementação é mais rápida.
- Alterar filtros ou trocar expectativas de valores por asserts de existência.

## Do-Not-Touch
- `src/server/metrics.ts`: a entrada real `comparacaoTempo` é medida pelo teste, não deve ser alterada nesta folha.
- `src/server/desempenho.ts`, `src/server/factories.ts` e `src/lib/medidas.ts`: manter seleção, fábrica e estatísticas existentes.
- Nenhum arquivo de dados privados.

## Open Questions
(none)
