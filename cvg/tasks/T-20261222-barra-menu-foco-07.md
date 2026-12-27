---
id: T-20261222-barra-menu-foco-07
title: "Menu Mais páginas com foco visível"
titulo: "Menu cabe e revela o destino ao foco"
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
  - src/components/mais-paginas.css
  - tests/e2e/bots-tela.spec.ts
  - tests/e2e/barra-e-menu.spec.ts
creates_paths: []
source_note: "F18a barra-menu-foco-07"
created: 2026-12-27T09:07:05Z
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
accepted_at: 2026-12-27T09:50:51Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/bots-tela.spec.ts
    - tests/e2e/barra-e-menu.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T09:27:23Z
signed_off_sig: hmac-sha256-v3:705d1b9b:54efa92c124982ccd70ddbe510cc2199564496e36699eb6b13074f21fa8dc2a0
accepted_tier: 1
accepted_attempt_id: ac0ba911-4b65-4be3-b808-c615b7fa1b16
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:54efa92c124982ccd70ddbe510cc2199564496e36699eb6b13074f21fa8dc2a0
acceptance_record_digest: sha256:0022818c5548bfb71681f113c43467d42f81d73df4fc255daae6d31bddffe9c1
---
Papel: worker Nina | especialista-telas.

## Pedido do dono
> conserte os defeitos de tela confirmados no corte da versão 0.7

## Context
Na base, o último destino perde 0,999 px em 984 × 662 e 1 px em 899 × 700. Em 390 × 600, o topo do menu sai da janela. O ciclo anterior limitou a altura e preservou os alvos, mas o aceite ainda registrou interseção de 0,9583333 após foco. Use as medidas privadas btl3-base-geom.log e btl3-folha-geom.log para distinguir o recorte pela janela do recorte pelo próprio menu.

## Goal
Manter o cartão Mais páginas na janela e permitir alcançar todos os destinos.

## Behavior
- **B-1** — O menu cabe na janela a 984 × 662, 899 × 700, 390 × 600 e 390 × 800. A 1248 × 790 preserva a posição aprovada. [pedido: "conserte os defeitos de tela confirmados"]
- **B-2** — O menu rola internamente quando necessário. Ao navegar em ambos os sentidos pelo teclado, o destino focado fica inteiramente visível. Os alvos conservam 64 px e o texto fica inteiro. Escape devolve o foco ao botão de abertura. [pedido: "conserte os defeitos de tela confirmados"]
- **B-3** — Preservar os oito destinos, a ordem, o teclado, o clique fora e os quatro layouts de Bots. [pedido: "conserte os defeitos de tela confirmados"]

## Bordas
- entrada: menu com oito destinos. (eval_2)
- legado: em 1248×790 e 390×800 o cartão já cabe. (eval_2)
- colisao: preservar âncora horizontal e largura móvel. (eval_2)
- tempo: medir o menu aberto em cada viewport. (eval_2)
- falha: lista maior que o espaço disponível permanece acessível pelo teclado. (eval_2)
- real: BTL-3 e guardas do menu A-5 nos outros idiomas. (eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm ci --no-audit --no-fund 2>&1 | tail -40 || return
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  npm run build 2>&1 | tail -40 || return
  npx playwright test tests/e2e/bots-tela.spec.ts tests/e2e/barra-e-menu.spec.ts -g "BTL-3:|A-5 nos outros idiomas" --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Geometria do menu e do quadro de Bots e navegação
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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
