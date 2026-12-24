---
id: T-20261222-coluna-esperando-texto
title: "Coluna Esperando diz o que espera, sem número solto"
titulo: "Coluna Esperando: esperam outra coisa"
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
  - src/components/Quadro.tsx
  - src/i18n/principal.json
  - tests/unit/espera-do-github.spec.ts
creates_paths: []
source_note: "F18a coluna-esperando-texto"
created: 2026-12-24T03:35:50Z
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
accepted_at: 2026-12-24T03:38:21Z
evidence_refs: []

tests:
  paths:
    - tests/unit/espera-do-github.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T03:36:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9ada846c560a5a6cbe9c6c01a96ed418068db5fd44003ed344c9f0a2c4057209
accepted_tier: 1
accepted_attempt_id: 66655d02-af24-4bc1-8a79-0924369b1ded
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9ada846c560a5a6cbe9c6c01a96ed418068db5fd44003ed344c9f0a2c4057209
acceptance_record_digest: sha256:43b826577a605bf2adecbb8d5efe69410255c1074586c373a138b93549747e1f
---
Papel: worker Lara | especialista-telas; leia a definição dela e atue como tal.

# Coluna Esperando diz o que espera, sem número solto

## Pedido do dono
Em 24/12, 0h30, a coluna Esperando ficou com "8 outra coisa", que sozinho não diz nada. Com ninguém esperando o dono, a linha passa a ser só "esperam outra coisa" (o número já está em cima); com um cartão, "espera outra coisa". Quando há alguém esperando o dono, continua "2 esperam você · 6 outra coisa".

## Behavior
- **B-1** — Na coluna Esperando, com ninguém esperando o dono, o resumo é "espera outra coisa" com um cartão e "esperam outra coisa" com mais de um, sem número [pedido: "o número já está em cima"]
- **B-2** — Com alguém esperando o dono, nada muda: "2 esperam você · 6 outra coisa" [pedido: "Quando há alguém esperando o dono, continua"]

## Onde mexer (arquivo e função)
1. `src/components/Quadro.tsx`, `resumo`, caso `esperando`: com `voce === 0` e `outra > 0`, devolve `t("espera outra coisa")` ou `t("esperam outra coisa")`.
2. `src/i18n/principal.json`: as duas chaves, iguais às de `tests/fixtures/idioma/principal.json`, no mesmo lugar.

## Armadilhas
- Coluna sem cartão nenhum continua como hoje.
- Não mexa no teste: ele já está certo. Está em `touches_paths` só porque mudou junto com este contrato.

## Context
Testes já no repositório: EG-5 em `tests/unit/espera-do-github.spec.ts`. A tela roda no fechamento, não no laço.

## Goal
O dono lê a linha e entende o que a coluna espera.

## Mensagens esperadas na base
- EG-5: `expected '9 outra coisa' to be 'esperam outra coisa'`.

## Rótulos
- texto novo: "espera outra coisa" e "esperam outra coisa"

## Bordas
- entrada: 0, 1 e 9 cartões; um de cada tipo (tests/unit/espera-do-github.spec.ts, eval_1)
- legado: com alguém esperando o dono, o texto de hoje (tests/unit/espera-do-github.spec.ts, eval_1)
- colisao: n/a — função pura, sem estado
- tempo: n/a — nada depende da hora
- falha: n/a — não há erro novo a tratar
- real: três idiomas (tests/unit/idioma-principal.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, o texto da coluna e as traduções
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/espera-do-github.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o texto da coluna Esperando (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Lara | especialista-telas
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
