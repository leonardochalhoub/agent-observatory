---
id: T-20261222-caminho-passos-visiveis-07
title: "Passos do Trace cabem na faixa estreita"
titulo: "passos do Trace visíveis na faixa"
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
  - src/components/caminho.css
  - tests/e2e/ate-o-span.spec.ts
creates_paths: []
source_note: "F18a caminho-passos-visiveis-07"
created: 2026-12-27T08:45:06Z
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
accepted_at: 2026-12-27T09:20:25Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/ate-o-span.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T08:54:02Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c99f15489ece7dae691734094729410e727c79fc38192b129c33a869d7e25ce5
accepted_tier: 1
accepted_attempt_id: 32072fd5-b16b-4dba-96d8-e4adb5975096
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c99f15489ece7dae691734094729410e727c79fc38192b129c33a869d7e25ce5
acceptance_record_digest: sha256:e257c59a9ff37a27eea4da9a0b4988b3eaea1362d6b0ba34ad03478c8592d2b9
---
Papel: worker Nina | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
AS-3 passa em largura 1248 e falha em 984. A geometria focal a 984 mostrou caixas de 38,8 / 72,7 / 65,3 / 71 / 225,4 px. Os textos nos links intermediários receberam 5, 0 e 9 px, pouco para exibir texto ou reticências, porque o prefixo e o separador não cedem. Com cinco passos, o destino atual tinha 203 px. A regra aprovada é a de ate-o-span, requisito 5. Use a prova existente e não abra servidor na porta 4400.

## Goal
Manter os cinco passos do caminho legíveis dentro da faixa estreita.

## Behavior
- **B-1** [pedido: "os defeitos confirmados foram corrigidos"] A 984 × 662 e a 1248 × 790, todos os cinco passos permanecem visíveis, com pelo menos 40 px por passo como mede AS-3. O texto longo cede por reticências, com o nome inteiro no title.
- **B-2** [pedido: "os defeitos confirmados foram corrigidos"] A faixa não força rolagem lateral nem cresce para além da altura já aprovada. Mantenha ordenação, destino dos links, foco, cores e teclado. Preserve o menu de passos no celular e a data no Trace.

## Bordas
- entrada: cinco passos com último nome bem comprido a 984 × 662. (eval_2)
- legado: 1248 × 790 e caminho de Trace sem span inválido. (eval_2)
- colisao: prefixo e separador não consomem toda a largura do texto. (eval_2)
- tempo: a data da execução continua na faixa e a troca de rota preserva o recorte. (eval_2)
- falha: span ausente não introduz passo falso. (eval_2)
- real: navegue pelos links da cena real de AS-2 e meça AS-3 sem simular classes do CSS. (eval_2)

## Success Criteria

```bash
eval_1() {
  npm run typecheck
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build &&
    npx playwright test tests/e2e/ate-o-span.spec.ts -g 'AS-[234]:' --workers=1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Geometria e navegação dos passos de Trace
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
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

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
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
