---
id: T-20261227-percurso-texto-420
title: "trocar o texto proibido e encostar o balao dentro do mapa"
titulo: "Trocar o texto de espera e manter o balão dentro do mapa"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)
touches_paths:
  - src/components/PercursoPergunta.tsx
  - src/i18n/principal.json
  - src/components/fluxo.css
  - tests/e2e/teste-simples-percurso.spec.ts
  - tests/e2e/teste-simples-percurso-consertos.spec.ts
creates_paths: []
source_note: "tarefa 420: NU-2 do painel-v1 proíbe a palavra; balão sobra 11 px no Release"
created: 2026-12-27T16:40:00Z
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
signed_off: true
evidence_refs: []
tests:
  na: "tests/unit/numero-na-lista.spec.ts já existe e reprova hoje"
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-27T16:35:25Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3e848618c686570296735c01855a9f1240e3f2e99396fe2a3850a9c18059b2d4
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T16:45:38Z
accepted_tier: 1
accepted_attempt_id: cce9f197-3bc3-4b8c-8fb7-2795bceb088e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3e848618c686570296735c01855a9f1240e3f2e99396fe2a3850a9c18059b2d4
acceptance_record_digest: sha256:6275bd2d332c112a3a85a908d58355e3eac07308b107f7e04ba61b2b06674875
---
Papel: worker Rui | frontend-developer.

## Pedido do dono
"Teste Simples DEVE mostrar o mapa da Factory com a pergunta andando etapa por etapa, pelos registros reais, e a escolha entre ver tudo ou só o teste."

## Behavior
- **B-1** — O texto "Aguardando registro" vira "Sem registro ainda" (espanhol "Aún sin registro", inglês "No record yet") no componente, em `principal.json` e nos dois testes de tela que o citam. [pedido: "pelos registros reais"]
- **B-2** — Em `fluxo.css`, o balão usa `transform:translate(-100%,-50%)`, para ficar dentro da ficha e do mapa. Nada mais muda. [pedido: "mostrar o mapa da Factory"]

## Context
Troca de texto e de uma regra CSS (`.fluxo .fluxo-balao`). Não mude nenhum teste além dessa troca de texto.

## Goal
A conferência do projeto fica verde e o balão não alarga o mapa.

## Bordas
- entrada: n/a — sem entrada
- legado: eval_2 — telas anteriores seguem verdes
- colisao: eval_1 — chave sem repetição (idioma)
- tempo: n/a — sem datas
- falha: eval_1 — a palavra proibida reprova
- real: n/a — sem serviço externo

## Vermelho na base
`tests/unit/numero-na-lista.spec.ts` (NU-2) reprova hoje; é o que a folha conserta.

## Success Criteria

```bash
# eval_1: tipos, idioma, palavra proibida e balão
eval_1() {
  npm run typecheck && npx vitest run tests/unit/numero-na-lista.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts && grep -q 'translate(-100%,-50%)' src/components/fluxo.css
}

# eval_2: telas tocadas
eval_2() {
  npm run build && npx playwright test tests/e2e/teste-simples-percurso.spec.ts tests/e2e/teste-simples-percurso-consertos.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "telas do percurso"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Rui | frontend-developer
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes para passarem
- marcar etapa sem registro

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
