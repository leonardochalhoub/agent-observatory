---
id: T-20261222-tempo-real-fonte-359
title: "Fonte de tempo real 359"
titulo: "fonte unica de tempo"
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
  - src/components/RunTabs.tsx
  - src/components/Graph.tsx
  - src/components/foto.ts
  - src/i18n/arquitetura.json
  - tests/e2e/tempo-real-cabecalho.spec.ts
creates_paths: []
source_note: "F18a tempo-real-tela-359"
created: 2026-12-26T18:13:52Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: 359
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T00:23:08Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tempo-real-cabecalho.spec.ts
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-26T20:12:53Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9d430959aa6587eafebca7f16387eb254518711c418efae9938fdc875fb12080
accepted_tier: 1
accepted_attempt_id: 9fbc621c-3d93-4f11-914a-33912ad19c57
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9d430959aa6587eafebca7f16387eb254518711c418efae9938fdc875fb12080
acceptance_record_digest: sha256:38d8c6c89313b9fe601ee94489d59fa77dc461e83e05adf9ea05c6bff38d81d6
---
Papel: worker fonte-unica | task-architect.

## Pedido do dono
A spec v3 do item 359 define início e fim do mesmo grupo como os extremos do decorrido e diz "Tela e exportação DEVEM compartilhar os valores." A primeira folha preserva a semântica legada de `Node.startedAt`. Na captura da TR-3, o cabeçalho mostra 30 min enquanto os detalhes mostram 19 h 20 min, porque RunTabs e Graph ainda derivam extremos dos nós.

## Goal
Fazer cabeçalho e PNG simples consumirem os mesmos `tempo.inicio`, `tempo.fim` e `tempo.decorridoMs`; usar extremos de nós só como fallback se o resumo estiver ausente.

## Context
`runTree` retorna nós legados com `startedAt`/`endedAt` e `tempo` separado. `RunTabs` calcula cabeçalho pelos nós. `Graph` repete esse cálculo na `fotoDaExecucao`. TR-3 fornece resumo de 25/12 22:00Z a 26/12 17:30:20.876Z (19 h 30 min 20,876 s), com 10 min de trabalho e 19 h 20 min 20,876 s de espera. Os nós sintéticos têm outra janela: 26/12 12:00Z–12:30Z. TR-4 remove `tempo` para provar o fallback legado.

## Behavior
- **B-1** [pedido: "início e fim do mesmo grupo"] Quando `tempo` existe, cabeçalho usa `tempo.inicio`, `tempo.fim` e `tempo.decorridoMs` apesar dos nós divergirem. TR-3 prova início, fim e duração.
- **B-2** [pedido: "Tela e exportação DEVEM compartilhar os valores."] PNG simples usa os mesmos extremos e decorrido da tela; TR-3 compara as linhas renderizadas e `exif:UserComment` com a fixture.
- **B-3** [pedido: "Node.startedAt"] Sem `tempo` no payload, cabeçalho e PNG usam o intervalo dos nós como fallback. TR-4 prova início e duração.
- **B-4** [pedido: "mesmo grupo"] Preservar custo, tokens, equipe, linhas temporais do resumo e duração separada do despacho; `d.total.durationMs` não substitui o tempo da execução simples.

## Bordas
- entrada: resumo distinto dos timestamps dos nós e payload legado sem resumo (eval_2)
- legado: fallback para extremos dos nós só sem `tempo` (eval_2)
- colisao: timestamps divergentes dos filhos não substituem os extremos do resumo (eval_2)
- tempo: resumo atravessa a meia-noite UTC−3; validar soma e duração (eval_2)
- falha: resumo ausente aciona fallback; com resumo presente não misturar fontes (eval_2)
- real: n/a — só fixtures sintéticas do teste

## eval_1
```bash
eval_1() {
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```
Confirma a interface de produção de `runTree.tempo`; se ficar verde, o laço prossegue para eval_2 sem bloquear.

## eval_2
```bash
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts --grep "TR-3|TR-4" --workers=1
}
```
A cena roda em 1272 × 649; TR-3 compara cabeçalho e PNG simples com o resumo, e TR-4 compara o fallback com os nós.

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: fonte-unica | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts --grep "TR-3|TR-4" --workers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Resumo de produção do grupo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
  - id: eval_2
    description: "Cabeçalho e PNG simples compartilham os extremos do resumo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [tests/e2e/tempo-real-cabecalho.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Rollback Plan
Reverter contrato e teste desta folha.

## Observability Hooks
(none)

## Anti-Patterns
- Não deixar RunTabs/Graph recalcular extremos de nó quando o resumo existe.
- Não trocar duração do despacho pela duração das execuções.

## Do-Not-Touch
- `src/app/tarefas/[numero]/page.tsx`, testes de catálogo e IA-4/IA-6 da folha vizinha.

## Open Questions
(none)
