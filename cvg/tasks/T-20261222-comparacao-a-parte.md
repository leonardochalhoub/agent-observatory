---
id: T-20261222-comparacao-a-parte
title: "Comparação à parte com ciclo anterior"
titulo: "comparação independente da tarefa"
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
  - src/app/globals.css
  - src/app/tarefas/[numero]/page.tsx
  - src/components/Graph.tsx
  - src/components/RunTabs.tsx
  - src/i18n/arquitetura.json
  - src/server/contas-tarefas.ts
  - src/server/metrics.ts
  - src/server/respostas-worker.ts
  - src/server/tarefas.ts
  - src/server/tempo-coorte.ts
  - tests/e2e/arquitetura-da-tarefa.spec.ts
  - tests/e2e/tempo-real-cabecalho.spec.ts
  - tests/unit/tempo-real-dados359.spec.ts
  - tests/fixtures/make.ts
  - tests/fixtures/idioma/detalhe.arquivos
creates_paths:
  - src/app/api/comparacao-tempo/route.ts
  - src/components/ComparacaoDoGrupo.tsx
source_note: "F18a comparacao-a-parte"
created: 2026-12-28T08:45:08Z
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
accepted_at: 2026-12-28T09:55:55Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/arquitetura-da-tarefa.spec.ts
    - tests/e2e/tempo-real-cabecalho.spec.ts
    - tests/unit/tempo-real-dados359.spec.ts
    - tests/fixtures/make.ts
    - tests/fixtures/idioma/detalhe.arquivos
signed_off: true
signed_off_by: supervisor:Davi
signed_off_at: 2026-12-28T09:31:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:547e863202143774a26a872c75f1e093081f43003522379fc8a0a2b279f7e325
accepted_tier: 1
accepted_attempt_id: 20e2ac41-9493-4965-a33c-21747036481f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:547e863202143774a26a872c75f1e093081f43003522379fc8a0a2b279f7e325
acceptance_record_digest: sha256:e04bd7b9708dc22f928e5a9186a7562b2dad22dea35ca11803db4f6ce7b152ea
---
Papel: worker Lina | especialista-telas.

## Pedido do dono
O pedido literal é: "comparação à parte", "detalhe rápido", "preservar compatibilidade", "comparação visível", "coorte e filtros atuais" e "testes dirigidos". Separar a comparação temporal da tarefa em uma requisição independente e manter o detalhe rápido e as assinaturas legadas compatíveis. Integrar somente os 12 caminhos de produto já descritos neste contrato; os testes dirigidos estão nos cinco caminhos declarados no cabeçalho.

## Goal
Disponibilizar a comparação temporal da tarefa por uma requisição independente, mantendo o detalhe rápido e compatibilidade das assinaturas legadas.

## Contexto e decisão
A comparação fica fora da resposta do detalhe e é carregada separadamente. A seleção da coorte usa provisoriamente a fila existente. `runTree` e `tarefaArquitetura` mantêm assinaturas legadas. A proposta de implementação restringe-se aos dez caminhos listados em `touches_paths` e aos dois em `creates_paths`; nenhum outro caminho de produto é autorizado.

## Behavior (B-n)
- **B-1** [pedido: "comparação à parte"] `GET /api/comparacao-tempo` entrega a comparação separada do payload de detalhe e aceita os filtros atuais, preservando semântica e valores.
- **B-2** [pedido: "detalhe rápido"] O detalhe da tarefa não embute a comparação; a tela faz pedido independente e traduz o estado de espera em PT/ES/EN.
- **B-3** [pedido: "preservar compatibilidade"] `runTree` e `tarefaArquitetura` mantêm suas assinaturas legadas; dados e filtros legados permanecem intactos.
- **B-4** [pedido: "comparação visível"] A área reservada da comparação mantém altura estável no viewport desktop e estreito durante a espera.
- **B-5** [pedido: "coorte e filtros atuais"] Rota e conta aplicam os filtros atuais, usando temporariamente a fila existente como fonte da coorte.
- **B-6** [pedido: "testes dirigidos"] Os testes dos cinco caminhos declarados cobrem rota, espera, filtros e compatibilidade sem alterar testes fora do escopo.

## Bordas
- entrada: [pedido: "comparação à parte"] (eval_1) GET com filtros válidos entrega a comparação independente e valores esperados.
- legado: [pedido: "preservar compatibilidade"] (eval_1) assinaturas legadas e payloads fora do campo removido continuam intactos.
- colisao: [pedido: "detalhe rápido"] (eval_2) resposta de detalhe não contém comparação e componente solicita o recurso separadamente.
- tempo: [pedido: "comparação visível"] (eval_2) estados de espera mantêm dimensões estáveis nos viewports 1272 px e 390 px e nos idiomas PT/ES/EN.
- falha: [pedido: "coorte e filtros atuais"] (eval_1) filtros inválidos mantêm tratamento atual e falhas da rota não viram zero.
- real: [pedido: "testes dirigidos"] (eval_2) testes E2E dirigidos executam interface renderizada com dados sintéticos.

## Success Criteria
- eval_1 roda tipos e `npx vitest run tests/unit/tempo-real-dados359.spec.ts tests/unit/idioma.spec.ts --testTimeout=20000`; a unidade reporta contagem de testes executados.
- eval_2 roda `npm run build` antes da trava e depois `npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts tests/e2e/arquitetura-da-tarefa.spec.ts --grep 'TR-|AT comparação' --workers=1 --timeout=60000`; a tela reporta contagem de testes executados.
- A rota GET separada responde com filtros atuais e valores esperados.
- Detalhe não contém comparação e o componente a carrega independentemente.
- Espera traduzida em PT/ES/EN mantém altura em 1272 px e 390 px.
- Compatibilidade legada permanece preservada.

```bash
eval_1() {
  set -e
  timeout 600s npm run typecheck
  timeout 600s npx vitest run tests/unit/tempo-real-dados359.spec.ts tests/unit/idioma.spec.ts --testTimeout=20000
}
eval_2() {
  set -e
  timeout 600s npm run build
  timeout 600s env LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" PATH="$HOME/.local/state/obs-f18a/bin:$PATH" flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts tests/e2e/arquitetura-da-tarefa.spec.ts --grep 'TR-|AT comparação' --workers=1 --timeout=60000
}
```
## Exit Check
```bash
eval_1 && eval_2
```

## DOD
COMPLETE quando os critérios acima passarem no checkout de implementação e a entrega listar os arquivos tocados; falhas devem ser relatadas sem ocultação.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Unidade dirigida de comparação, filtros e compatibilidade"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-5]
    terminal: true
    expected_duration_sec: 20
  - id: eval_2
    description: "Build seguido dos E2E dirigidos de espera, idioma e layout"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-4, B-6]
    terminal: true
    expected_duration_sec: 60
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
  output_artifacts: [src/app/globals.css, src/app/tarefas/[numero]/page.tsx, src/components/Graph.tsx, src/components/RunTabs.tsx, src/i18n/arquitetura.json, src/server/contas-tarefas.ts, src/server/metrics.ts, src/server/respostas-worker.ts, src/server/tarefas.ts, src/server/tempo-coorte.ts, src/app/api/comparacao-tempo/route.ts, src/components/ComparacaoDoGrupo.tsx]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Davi | agentspec:architect:genai-architect
- worker: Lina | especialista-telas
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
