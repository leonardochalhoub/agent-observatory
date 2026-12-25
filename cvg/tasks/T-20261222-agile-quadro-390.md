---
id: T-20261222-agile-quadro-390
title: "O Quadro no celular com nomes de épico grandes"
titulo: "Quadro a 390 px: título e listas no lugar"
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
  - src/components/agile.css
  - tests/e2e/agile-quadro.spec.ts
creates_paths: []
source_note: "F18a agile-quadro-390"
created: 2026-12-25T10:20:40Z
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
accepted_at: 2026-12-25T10:33:14Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-quadro.spec.ts
signed_off: true
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-25T10:22:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c44eced137c25542973a290726efb4478aee3777dca0a2e8c5a18198411e880f
accepted_tier: 1
accepted_attempt_id: c61c5e60-6009-4302-80f9-fef39549f2f9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c44eced137c25542973a290726efb4478aee3777dca0a2e8c5a18198411e880f
acceptance_record_digest: sha256:ce8c324d0efaec8c96f6b3df9aacc0accda95bc6bbfc8da4683c7143eabed25c
---
Papel: worker Vera | especialista-telas; leia a definição dela e atue como tal.

# O Quadro a 390 px com nomes de épico grandes (conserto da tarefa 280)

## Pedido do dono
"Quero isso bem completo [...] ser muito bonito é fundamental" (23/12). "o Quadro a 390 px com os dados reais (título Agile na vertical e lista de visões só com a setinha)" (25/12).

## Behavior
- **B-18** — Até 700 px, no quadro, o título "Agile" fica em uma linha e a lista de visões e a de épicos dividem a linha, com qualquer tamanho de nome de épico. [pedido: "título Agile na vertical e lista de visões só com a setinha"] Prova: AQ-13 (eval_2).

## Onde mexer (arquivo e função)
1. `src/components/agile.css`: uma regra nova, logo depois da regra de `.agile-cab > select.agile-visao` (max-width 374px):
   `@media (max-width: 700px) { .agile .agile-cab .qe-barra select { width: 0; min-width: 100%; } }`
   Nada mais muda, em nenhum arquivo.

## Armadilhas
1. A causa, medida na prévia em 25/12: `.agile-cab` é uma grade `1fr auto`; o select de épico toma a largura do maior nome e a coluna 1 vai a 22 px. `max-width` e `contain` não resolvem; `width: 0; min-width: 100%` resolve (colunas 162 + 188).
2. `quadro-epico.css` e `visoes.css` têm sha travado: não mude.

## Context
- Base: `origin/painel-v1` depois do PR 479.

## Bordas
- entrada: nome de épico de 50 letras (tests/e2e/agile-quadro.spec.ts, eval_2).
- legado: n/a — só estilo.
- colisao: n/a — só estilo.
- tempo: n/a — só estilo.
- falha: n/a — só estilo.
- real: n/a — medido na prévia, só leitura; o dono confere.

## Goal
No celular, o título e as duas listas do Quadro ficam no lugar com nomes de épico reais.

## Success Criteria

```bash
# eval_1: tipos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 60 npm run typecheck 2>&1 | tail -20 && grep -q "min-width: 100%" src/components/agile.css
}
# eval_2: build e os casos do quadro no celular
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -30 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-quadro.spec.ts -g "AQ-9 |AQ-13 |A-13 " 2>&1 | tail -30
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a regra no estilo"
    runnable: bash
    check_type: deterministic
    verifies: [B-18]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "build e os casos AQ-9, AQ-13 e A-13"
    runnable: bash
    check_type: deterministic
    verifies: [B-18]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 15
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

## Papéis
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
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
