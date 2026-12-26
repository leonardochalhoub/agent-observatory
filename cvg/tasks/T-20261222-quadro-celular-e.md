---
id: T-20261222-quadro-celular-e
title: "Mobile board: column header stays visible"
titulo: "Quadro no celular: a setinha volta a ficar à vista"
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
  - src/components/quadro.css
  - tests/e2e/quadro-aberto.spec.ts
creates_paths: []
source_note: "tarefa 339; SPEC_232 v8, R-13 e R-14, prova A-7 (folha 3 da 232)"
created: 2026-12-26T07:00:00Z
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

tests:
  paths:
    - tests/e2e/quadro-aberto.spec.ts
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T07:14:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e672c681b1302f1e3eb1d75fc5a06c1cf73cf76a6cfe3ac39e0f01e75ea9b368
accepted_by: leochalhoub
accepted_at: 2026-12-26T07:22:25Z
accepted_tier: 1
accepted_attempt_id: d2e79528-aa9b-4762-90b4-9d93ca2402d6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e672c681b1302f1e3eb1d75fc5a06c1cf73cf76a6cfe3ac39e0f01e75ea9b368
acceptance_record_digest: sha256:c66bc9f607b2c462c79da33f74c186ad8feecb09525b30b3844c2481f2ca47c7
---

Papel: worker Caio | especialista-telas.

# Quadro no celular: a setinha da coluna aberta fica à vista

## Pedido do dono
"realmente um kanban menor responsivo" (23/12, sobre a foto do quadro).

## Behavior
- **B-1** — A 390 px, com uma coluna aberta, a página rola inteira e o cabeçalho da coluna (com a setinha) continua à vista no alto em qualquer altura da coluna, como antes das colunas lado a lado. [pedido: "realmente um kanban menor responsivo"] Prova: QA-3.

## Ciclo anterior
- causa: a folha `-d` parou por carga da máquina; a prova completa pesava demais para a folha S e o teto de tempo estourou com a máquina ocupada.
- correcao: a prova agora é curta e só dos casos do quadro que passam na base (QA-3, que é o defeito, mais QC-1 a QC-9 que já estão verdes na base), rodada depois do build e só com o playwright preso no flock.
- skill: nenhuma mudança de skill.

## Vermelho na base
- tests/e2e/quadro-aberto.spec.ts QA-3 falha no código de hoje: é o defeito que esta folha conserta.

## Context
- Um `sticky` não atravessa um ancestral com rolagem lateral. Caminho curto: até 900 px, um ouvinte de `scroll`/`resize` da janela desloca o cabeçalho com `translateY` entre 0 e (altura da coluna - altura do cabeçalho); acima de 900 px nada muda.
- A faixa que passa com o dedo não muda: QC-1 a QC-9 seguem verdes.
- O conserto já está escrito e passou em QA-3 e QC-1 a QC-9 à mão: rode `git apply ~/.local/state/obs-232/teo/339-setinha-d.patch` e confira.
- Não edite teste.

## Goal
No celular, a setinha da coluna aberta fica à vista enquanto a página rola.

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 120 npm run typecheck 2>&1 | tail -20 && timeout 120 nice -n 10 npx vitest run tests/unit/pecas-do-quadro.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -20
}
# eval_2: build fora da trava; depois, só o playwright com flock; QA-3 e os casos QC do celular
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -30 && flock /tmp/agent-observatory-e2e.lock bash -c 'set -o pipefail; npx playwright test tests/e2e/quadro-aberto.spec.ts tests/e2e/quadro-no-celular.spec.ts -g "QA-3|QC-" 2>&1 | tail -40'
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a unidade do quadro"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build, QA-3 e QC-1 a QC-9 no navegador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 260
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Bordas
- entrada: 390 px (eval_2)
- legado: acima de 900 px o cabeçalho segue com o sticky de hoje, QA-1 (n/a — a regra nova só vale até 900 px)
- colisao: a faixa lateral continua passando com o dedo, QC-2 e QC-3 (eval_2)
- tempo: n/a — só posição na tela
- falha: n/a — sem dado novo
- real: n/a — dados inventados da cena

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Teo | agentspec:architect:the-planner
- worker: Caio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Do-Not-Touch
- `src/app/globals.css`

## Rollback Plan
Reverter os arquivos da folha.

## Observability Hooks
(none)

## Anti-Patterns
- editar teste para fazê-lo passar
- dar rolagem própria à lista da coluna (QA-3 proíbe)

## Open Questions
(none)
