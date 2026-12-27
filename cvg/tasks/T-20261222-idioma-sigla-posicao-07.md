---
id: T-20261222-idioma-sigla-posicao-07
title: "Posiciona sigla e lista de idiomas fora dos controles"
titulo: "sigla e lista de idiomas sem colisão"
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
  - src/components/idioma.css
  - tests/e2e/bandeira-sigla.spec.ts
  - tests/e2e/menu-da-barra.spec.ts
creates_paths: []
source_note: "F18a idioma-sigla-posicao-07"
created: 2026-12-27T08:46:06Z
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
accepted_at: 2026-12-27T09:36:24Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/bandeira-sigla.spec.ts
    - tests/e2e/menu-da-barra.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T08:54:32Z
signed_off_sig: hmac-sha256-v3:705d1b9b:169f0d7ccec7e1ecef1190cca484cb10649dc7a5d96f619d83f1fc320cdeafd4
accepted_tier: 1
accepted_attempt_id: 685dcf6b-ebd8-46dd-b25c-3f8136c96c06
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:169f0d7ccec7e1ecef1190cca484cb10649dc7a5d96f619d83f1fc320cdeafd4
acceptance_record_digest: sha256:ec3be40bc699b253dc96aa11b18c6e5ebb944c328af5fb7bd3f146fad5de88c4
---
Papel: worker Lia | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
BS-14 mede topo 11 px após selecionar espanhol em 390 px. O contrato detalhe-idioma-d, requisito 10, exige o topo a partir de 12 px e a base até 40 px, com a sigla ao lado do botão. Na cena BORDA colisão, a lista de idiomas intercepta o clique sobre Mais páginas a 1248 × 790. O contrato menu-da-barra-c2 exige que os cartões se alternem ao clicar um no outro. Antes de mudar posição, meça as caixas da lista e dos dois botões. A porta 4400 é da prévia.

## Goal
Ajustar a posição da sigla e impedir que a lista de idiomas cubra o botão Mais páginas.

## Behavior
- **B-1** [pedido: "os defeitos confirmados foram corrigidos"] Em 360 e 390 px, ao mudar para es ou en, a sigla fica no intervalo de 12 a 40 px e não cruza texto do topo, conforme BS-14. A animação, a duração e a posição ao lado do botão continuam.
- **B-2** [pedido: "os defeitos confirmados foram corrigidos"] Com a lista de idiomas aberta, o botão Mais páginas recebe um clique real, abre o menu e fecha a lista. O inverso continua funcionando. A lista mantém os alvos dos idiomas, segue dentro da janela e preserva foco e Esc.

## Bordas
- entrada: es e en em 360 e 390 px após a escolha. (eval_2)
- legado: sigla desktop e o balão de nome existente. (eval_2)
- colisao: Mais abre sem clicar através da lista de idiomas a 1248 × 790, e alterna de volta. (eval_2)
- tempo: a duração e o fechamento da sigla não mudam. (eval_2)
- falha: Esc fecha a lista e mantém o foco no disparador. (eval_2)
- real: as cenas existentes clicam em controles reais da página. (eval_2)

## Success Criteria

```bash
eval_1() {
  npm run typecheck
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build &&
    npx playwright test tests/e2e/bandeira-sigla.spec.ts tests/e2e/menu-da-barra.spec.ts -g 'BS-14:|BORDA colisao:' --workers=1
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
    description: Posição da sigla e alternância dos menus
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
- worker: Lia | especialista-telas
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
