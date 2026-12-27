---
id: T-20261222-tarefa-faixa-altura-07
title: "Faixa da tarefa cabe em 390 px"
titulo: "Mantém controles em uma linha."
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
  - src/components/factory-no-topo.css
  - tests/e2e/pagina-ao-vivo.spec.ts
creates_paths: []
source_note: "F18a tarefa-faixa-altura-07"
created: 2026-12-27T06:52:53Z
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
accepted_at: 2026-12-27T07:05:16Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/pagina-ao-vivo.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T06:58:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:015b1761917d1a49299d56759cea2330a51e1de8e326706e0e4ccc55f35cee49
accepted_tier: 1
accepted_attempt_id: 1172127c-4ad6-44ae-8c49-936e415bec91
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:015b1761917d1a49299d56759cea2330a51e1de8e326706e0e4ccc55f35cee49
acceptance_record_digest: sha256:5f4d1bf6870b23f1996f9c00e977e3a373289007770fc66b88de21e8016081ef
---
Papel: worker Lia | especialista-telas.

## Pedido do dono
> conserte os defeitos de tela confirmados no corte da versão 0.7

## Context
PA-3 e PA-13 tinham teto desatualizado em 984 px. layout-final-279 aprovou 45 px para a faixa com Ao Vivo abaixo de 1200 px para acomodar o alvo de 44 px. Com a tolerância existente, 45 + 0,5 = 45,5 px em 984. PA-3 passa. Em 390 px PA-13 ainda reproduz duas linhas e 93 px devido ao flex-wrap no caso de nome de factory comprido e caminho. Na amostra isolada, manter uma linha na faixa da tarefa a 390 px fez PA-3 e PA-13 passarem. Permanecem os tetos de 40,5 px em 1272 e 48,5 px em 390.

## Goal
Manter os controles da faixa numa linha na página da tarefa em 390 px, inclusive com nome comprido e caminho.

## Behavior
- **B-1** — Em 390×844, seta, nome, caminho e Ao vivo ficam contidos na faixa da tarefa com altura de até 48,5 px. [pedido: "conserte os defeitos de tela confirmados"]
- **B-2** — Nos três recortes o seletor pode abrir sem aumentar a faixa nem cruzar o caminho ou a pílula. O alvo do Ao vivo permanece com 44 px no mobile. [pedido: "conserte os defeitos de tela confirmados"]
- **B-3** — Preservar as medidas de 1272×649 e as de 984×662 aprovadas em layout-final-279. A correção de produto fica restrita à faixa da tarefa no recorte móvel. [pedido: "conserte os defeitos de tela confirmados"]

## Bordas
- entrada: fábrica com nome curto e factory com nome comprido e caminho. (eval_2)
- legado: 1272 com 40,5 px e 984 com 45,5 px de teto. (eval_2)
- colisao: pílula, caminho e seta sem sobreposição. (eval_2)
- tempo: abrir e fechar a lista não muda a altura da faixa. (eval_2)
- falha: nenhuma rolagem lateral em 390 px. (eval_2)
- real: fixture de caminho e factory com dados fictícios. (eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/pagina-ao-vivo.spec.ts -g "PA-(3|13) " --workers=1 2>&1 | tail -40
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
    description: Altura da faixa da tarefa e posicionamento dos controles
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
