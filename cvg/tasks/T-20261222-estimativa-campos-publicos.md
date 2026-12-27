---
id: T-20261222-estimativa-campos-publicos
title: "Projeta os campos públicos da estimativa"
titulo: "Projeta os campos públicos da estimativa"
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
  - src/server/tokenomics.ts
  - tests/unit/tokenomics-estimativas.spec.ts
creates_paths: []
source_note: "F18a estimativa-campos-publicos"
created: 2026-12-26T20:22:50Z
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
accepted_at: 2026-12-26T20:35:56Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-estimativas.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T20:25:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a9f0dbf2dc51542bb66cf964cfc6cda23d7d5db8d147aefe2b59b0aed8429f8a
accepted_tier: 1
accepted_attempt_id: 04a92e0b-a444-4701-8239-03b69abe35aa
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a9f0dbf2dc51542bb66cf964cfc6cda23d7d5db8d147aefe2b59b0aed8429f8a
acceptance_record_digest: sha256:2f4f3a860ce4dd4084412c693714640773ba1eacba41f1094fb9dc7aec2d598b
---
Papel: worker Otto | especialista-dados-ts.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
Prova unitária benigna da revisão do SHA da suíte.

## Goal
A terceira estimativa publica somente os campos do contrato.

## Behavior
- **B-1** — A estrutura pública da terceira estimativa contém somente `prs`, `prsLidos`, `entregas`, `min`, `max` e `porTamanho`; campo interno/desconhecido não deve constar no objeto que segue ao consumidor. [pedido: "os defeitos confirmados foram corrigidos"]

## Evidência
`lerEstimativas` aceita `terceira` como objeto arbitrário e a resposta de Tokenomics repassa o objeto inteiro. O teste vigente espera que o objeto fixture seja preservado, inclusive sem uma checagem de projeção/allowlist.

## Prova
O patch mantém a expectativa exata existente em `tests/unit/tokenomics-estimativas.spec.ts` e injeta nela apenas `campoInterno: MARCADOR-PUBLICO-FICTICIO`; a igualdade verifica a projeção pelos campos do contrato. Na base, `TK-E2` falha na igualdade exata porque o objeto lido inclui `campoInterno` além das chaves públicas.

## Bordas
- entrada: JSON sintético em arquivo temporário e marcador público fictício. (eval_1)
- legado: campos públicos de `TERCEIRA` e demais leituras continuam iguais. (eval_1)
- colisao: remover somente chave não contratada; não renomear nem recalcular campos públicos. (eval_1)
- tempo: sem rede, relógio ou espera; leitura local temporária síncrona. (eval_1)
- falha: igualdade exata detecta qualquer campo excedente na projeção. (eval_1)
- real: n/a — a prova inspeciona apenas objetos sintéticos em memória.

## Implementação permitida
- `src/server/tokenomics.ts`. Projete as seis chaves já esperadas na leitura. Preserve valores e cálculos existentes.
- O teste da folha já está commitado e deve permanecer intacto.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run --maxWorkers=1 tests/unit/tokenomics-estimativas.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Prova unitária sintética focal do contrato
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 30
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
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
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Otto | especialista-dados-ts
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
