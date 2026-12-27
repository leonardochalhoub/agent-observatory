---
id: T-20261227-tempo-zero-conta
title: "Conta de execução registrada e pontos tardios"
titulo: "Conta da execução registrada"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: any
parent: (none)
depends_on: []
touches_paths:
  - src/server/agile/arvore.ts
  - src/server/contas-tarefas.ts
  - tests/unit/tempo-zero.spec.ts
  - tests/unit/agile-arvore.spec.ts
creates_paths: []
tests:
  paths:
    - tests/unit/tempo-zero.spec.ts
    - tests/unit/agile-arvore.spec.ts
source_note: "spec 412 v1; pedido literal P2; revisão-2/plano/diagnostico.md"
created: 2026-12-27T00:00:00Z
tags: [agile, tempo, custo, estimativa-tardia]
source_action_item: 412
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: "Reutilizar a conta de 359 e vínculos existentes no Agile; não gravar dados."
blocked_reason: (none)
security_class: local-data
tracker_ref: (none)
execution_backend: any
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Conta | especialista-dados-ts.

## Pedido do dono
> Corrigir 0 min somando tempo e custo das filhas sem duplicação, com indicação de soma. Sem filhas ou agentes, mostrar sem execução registrada em vez de zero ou comparação. Marcar ponto inserido após o fim como dado depois e excluir da comparação.

## Goal
Fornecer o tempo, custo quando conhecido, e origem da execução registrada para a história. Excluir a estimativa do dono posterior ao fecho. A interface é da folha seguinte.

## Context
O primeiro andamento e o fecho são marcos administrativos. Uma transição dentro do mesmo minuto sem execuções gera atualmente uma fração de minuto que aparece como medição. Consultar somente os vínculos explícitos já fornecidos pelo Agile e pelas execuções dos despachos. O compartilhamento de épico e a proximidade de números não demonstram parentesco. Não gravar vínculos ou dados. O resumo da atividade reutiliza tempoDoGrupo da 359 e as fontes de intervalos e custo já usadas por tarefas. Preserve separadamente os marcos da conversa. O código local da tentativa anterior confirmou que a condição Date.parse(ponto.em) > Date.parse(terminadaEm) resolve a comparação; implemente essa condição junto à prova de ausência de execução.

## Behavior
- **B-1** [pedido: "somando tempo e custo das filhas sem duplicação, com indicação de soma"] Quando houver vínculo explícito com execução nas filhas e não houver execução própria, agregar execuções por identidade e entregar a origem da soma. Reusar a janela e união de intervalos da 359 e o custo da lista deduplicada. Sem vínculo demonstrado, não inferir parentesco.
- **B-2** [pedido: "Sem filhas ou agentes, mostrar sem execução registrada em vez de zero ou comparação."] Quando somente os marcos administrativos existirem no mesmo minuto, sem despacho, agentes ou vínculo, retornar medição e comparação nulas. Manter as horas administrativas. Explicitar no modelo a origem ou ausência de execução de forma que a tela seguinte possa explicar o estado.
- **B-5** [pedido: "Marcar ponto inserido após o fim como dado depois e excluir da comparação."] Um ponto estritamente posterior ao fecho não participa da comparação; o ponto antes ou no instante do fecho conserva a comparação da medição disponível. Manter o valor e a data da estimativa para exibição.
- **B-6** [pedido: "somando tempo e custo das filhas sem duplicação"] Preservar a regressão da 359 sobre união de intervalos e distinção de espera e agente-horas.

## Bordas
- entrada: história concluída sem despachos (eval_1).
- legado: comparação de escolha anterior e janela da 359 (eval_1).
- colisao: intervalos sobrepostos e execução repetida são contabilizados uma vez no agregado (eval_1).
- tempo: ponto exatamente no fecho é elegível (eval_1).
- falha: ausência de vínculo e de execução retorna ausência, sem gravar dado (eval_1).
- real: n/a — validação privada de observação é feita depois da folha, em leitura.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck && npx vitest run tests/unit/tempo-zero.spec.ts tests/unit/agile-arvore.spec.ts tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos, união da 359, ausência de execução e procedência dos pontos A-1"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-5, B-6]
    terminal: true
    expected_duration_sec: 110
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/agile/arvore.ts, src/server/contas-tarefas.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Davi | agentspec:architect:genai-architect
- worker: Conta | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter somente os arquivos da folha e repetir as provas.

## Observability Hooks
(none)

## Anti-Patterns
- Inferir filhas pelo número, título ou épico.
- Usar tempo de conversa como tempo de execução.
- Definir outra fórmula de união ou somar custo com duplicatas.

## Do-Not-Touch
- Interface, testes selados, dados persistentes e demais histórias.

## Open Questions
(none)
