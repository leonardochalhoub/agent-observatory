---
id: T-20261222-tokenomics-r2-nu2
title: "Cobertura R-2 de tokenomics"
titulo: "R-2"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - tests/unit/idioma-cobertura.spec.ts
creates_paths:
  - tests/fixtures/idioma/tokenomics-topo.arquivos
source_note: "F18a tokenomics-r2-nu2"
created: 2026-12-28T00:43:32Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: 384
tracker_ref: task/384
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-28T02:46:23Z
evidence_refs: []

tests:
  paths:
    - tests/unit/idioma-cobertura.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-28T02:35:06Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a6c9c270f0a31bda056377378d195a6eee642da8f4e1694ba679883522fbdc8c
accepted_tier: 1
accepted_attempt_id: f318d321-e628-41d6-ab35-e80c70ffac01
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a6c9c270f0a31bda056377378d195a6eee642da8f4e1694ba679883522fbdc8c
acceptance_record_digest: sha256:ec16e1818036ce63471e41086478e142a249827c9db9fcc686f76ef1a81da422
---
Papel: worker Clara | especialista-telas.

## Pedido do dono
Pedido literal rastreável: "R-2 que inclui src/components/tokenomics/topo.tsx"; "Prova focal preexistente tests/unit/idioma-cobertura.spec.ts"; "avaliações sem suprimir erros".
Pedido literal: "R-2 que inclui src/components/tokenomics/topo.tsx". Prova focal preexistente: `tests/unit/idioma-cobertura.spec.ts`. Adicionar o inventário `tests/fixtures/idioma/tokenomics-topo.arquivos`; `src/components/tokenomics/topo.tsx` é somente leitura. NU-2 passou na origem atual e foi removido do escopo desta folha.

## Goal
Implementar R-2 incluindo `topo.tsx`, provado pelo inventário da fixture.

## Context
Na origem painel-v1 atual, NU-2 passou pela prova `tests/unit/numero-na-lista.spec.ts -t NU-2`; a cobertura fica fora da folha. Prova desta folha: `tests/unit/idioma-cobertura.spec.ts`. Não alterar GiroCompleto, giro.css, giro.json ou giro.ts.

## Behavior
- **B-1** [pedido: "R-2 que inclui src/components/tokenomics/topo.tsx"] A avaliação focal prova R-2 pelo inventário `tests/fixtures/idioma/tokenomics-topo.arquivos`, que contém `src/components/tokenomics/topo.tsx`.
- **B-3** [pedido: "Prova focal preexistente tests/unit/idioma-cobertura.spec.ts"] A avaliação roda `tests/unit/idioma-cobertura.spec.ts` com mensagens e código de saída preservados.

## Bordas
- legado: n/a — a prova cobre somente arquivos atuais e não relê dados ou arquivos antigos.
- entrada: [pedido: "R-2 que inclui src/components/tokenomics/topo.tsx"] (eval_1) o teste de idioma cobre o arquivo `topo.tsx` por meio do inventário.
- tempo: [pedido: "Prova focal preexistente tests/unit/idioma-cobertura.spec.ts"] (eval_1) o teste focal termina com status de saída preservado.
- falha: [pedido: "avaliações sem suprimir erros"] (eval_1) qualquer falha retorna erro sem suprimir mensagens nem status.
- colisao: [pedido: "R-2 que inclui src/components/tokenomics/topo.tsx"] (eval_1) o caminho `src/components/tokenomics/topo.tsx` aparece uma vez no inventário e não duplica entrada existente.
- real: n/a — esta folha só acrescenta um caminho ao inventário e valida com teste unitário focal, sem prova de interface.

## Vermelho na base
- Na origem `0ff5b65da82a69926ecf1be6c553d8b8e11c790f`, a prova R-2 falhou porque `src/components/tokenomics/topo.tsx` não está listado no inventário de idioma. NU-2 passou (1 teste) e está fora desta folha.

## A-n
- **A-1.** `tests/unit/idioma-cobertura.spec.ts` cobre R-2, incluindo `src/components/tokenomics/topo.tsx`.

## B-n
- **B-1** [pedido: "R-2 que inclui src/components/tokenomics/topo.tsx"] R-2 de idioma inclui `topo.tsx`.
- **B-3** [pedido: "avaliações sem suprimir erros"] A avaliação focal preserva falha e código de saída.

## eval_1
```bash
eval_1() {
  set -o pipefail
  npx vitest run tests/unit/idioma-cobertura.spec.ts --maxWorkers=2
}
```
O comando executa sem filtrar mensagens de erro nem neutralizar código de saída. Não há prova de tela nesta folha.

## Success Criteria
```bash
eval_1() {
  set -o pipefail
  npx vitest run tests/unit/idioma-cobertura.spec.ts --maxWorkers=2
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Prova focal R-2 com status de saída preservado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: [tests/fixtures/idioma/tokenomics-topo.arquivos]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Clara | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- atribuir cobertura R-2 sem verificar o inventário de arquivos
- reintroduzir NU-2 nesta folha

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`

## Open Questions
(none)
