---
id: T-20261222-agile-sprints-barra
title: "Sprint na aba Agile: a barra cabe na linha do título"
titulo: "Barra da sprint sem corte"
status: ready
format_version: 3
profile: lite
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/sprints.css
creates_paths: []
source_note: "F18a agile-sprints-barra (tela real a 984, 1248 e 1272 px)"
created: 2026-12-25T06:00:00Z
tags: []
owner: (none)
priority: P1
severity: bug
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
tests:
  na: "teste do supervisor (S-6 em tests/e2e/sprints.spec.ts), commitado antes do bind"
signed_off: true
signed_off_by: supervisor:Lúcia
signed_off_at: 2026-12-25T05:29:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3894ab21c976a0878c3fd11ba4250312d27c9371c4fac8a2e36b501eb5bc6de1
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T05:35:17Z
accepted_tier: 1
accepted_attempt_id: b2e90ca6-cd0e-467a-bbde-695914c1dfb2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3894ab21c976a0878c3fd11ba4250312d27c9371c4fac8a2e36b501eb5bc6de1
acceptance_record_digest: sha256:66cec6e34459112162c7f141f9c50e1be555962c19dbc7e23e2dce49422b071b
---
Papel: worker Bia | especialista-telas.

# A barra da sprint cabe na linha do título (tarefa 302, folha XS)

## Pedido do dono
- "se em 22/12/2026 iniciou uma sprint (botão de iniciar, depois botão de Fechar a sprint, depois review do que foi feito, quais histórias vão de uma sprint pra outra" (24/12/2026 21:10)

## Regra de CSS provada

`.agile-cab > .sprint-barra { order: 10; flex: 0 0 100%; min-width: 0; flex-wrap: wrap }`, sem `overflow: hidden` e sem `flex: 1 1 0`. Sem o `order: 10` a barra divide os controles em três linhas.

## Goal
Na tela real, a barra da sprint inteira fica visível: o botão Iniciar não some nem sai da janela em 984, 1248 e 1272 px, com as histórias e os controles da aba.

## Behavior
- **B-8** — Com histórias e os controles da tela real (busca, medida, Abrir todos), o botão da barra cabe inteiro na janela e na própria barra, nada rola para o lado, e o rodapé fica dentro da janela nas larguras de desktop. [pedido: "botão de iniciar"] Prova: S-6.

## Onde mexer
1. `src/components/sprints.css` (muda): a barra vai para linha própria, com `flex-basis: 100%`, quebra (`flex-wrap: wrap`) e sem `overflow: hidden`, em toda largura. Nada mais muda.

## Armadilhas
- O corte de hoje vem de `overflow: hidden` e de `flex: 1 1 0` no `.agile-cab > .sprint-barra`: a barra fica com 60 px para 645 de conteúdo.

## Bordas
- entrada: barra com histórias e controles reais, S-6 (tests/e2e/sprints.spec.ts)
- legado: sem sprints.jsonl, S-1 (tests/e2e/sprints.spec.ts)
- colisao: n/a — só CSS
- tempo: n/a — só CSS
- falha: n/a — só CSS
- real: n/a — foto na prévia com dados reais, depois da entrega

## Success Criteria

```bash
# eval_1: tipos e as proibições de cor (sem tela)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck 2>&1 | tail -40 && timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a barra inteira em 984, 1248, 1272 e 390 px, com histórias e controles, no navegador (build e trava do e2e)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sprints.spec.ts --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e proibições de cor"
    runnable: bash
    check_type: deterministic
    verifies: [B-8]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "a barra inteira nas quatro medidas, no navegador"
    runnable: bash
    check_type: deterministic
    verifies: [B-8]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 30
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

## Sem prova
- A aparência fina da barra: nenhum teste compara pixels.

## Papéis
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Do-Not-Touch
- `src/components/Agile.tsx`
- `src/i18n/agile.json`
- `tests/e2e/sprints.spec.ts`
- `src/server/agile/sprints.ts`
