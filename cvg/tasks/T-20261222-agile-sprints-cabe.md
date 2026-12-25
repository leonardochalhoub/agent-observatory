---
id: T-20261222-agile-sprints-cabe
title: "Sprint na aba Agile: a barra cabe na página inteira"
titulo: "Barra da sprint cabe na página"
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
  - src/components/Agile.tsx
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
  na: "teste do supervisor (S-7 em tests/e2e/sprints.spec.ts), commitado antes do bind"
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

# A barra da sprint cabe na página inteira (tarefa 302, folha XS de 2 pontos)

## Pedido do dono
- "se em 22/12/2026 iniciou uma sprint (botão de iniciar, depois botão de Fechar a sprint, depois review do que foi feito, quais histórias vão de uma sprint pra outra" (24/12/2026 21:10)

## Regra de CSS provada

`.agile-cab > .sprint-barra { order: 10; flex: 0 0 100%; min-width: 0; flex-wrap: wrap }`, sem `overflow: hidden` e sem `flex: 1 1 0`. Sem o `order: 10` a barra divide os controles em três linhas.

## Goal
Na aba Agile sem factory escolhida, 1272 × 649 com o resumo e as seis factories, a página cabe em 649 px, sem linha própria para a barra; a barra fica na linha do percentual do resumo, e diz a factory da sprint (R-2).

Na tela real, a barra da sprint inteira fica visível: o botão Iniciar não some nem sai da janela em 984, 1248 e 1272 px, com as histórias e os controles da aba.

## Behavior
- **B-8** — Com histórias e os controles da tela real (busca, medida, Abrir todos), o botão da barra cabe inteiro na janela e na própria barra, nada rola para o lado, e o rodapé fica dentro da janela nas larguras de desktop. [pedido: "botão de iniciar"] Prova: S-7 (e S-6).

## Onde mexer
1. `src/components/Agile.tsx` e `src/components/sprints.css`: `Resumo` recebe `children` e a `SprintBarra` passa a ser a terceira coluna do `.agile-resumo` (sai do `.agile-cab`; sem dados, não aparece). A barra recebe `nomes={data.factories}` e mostra `<span className="sprint-factory" data-testid="sprint-factory">` com o nome da factory antes de "Sprint N". CSS provada na tela real (649 px): `.agile-resumo:has(> .sprint-barra) { grid-template-columns: auto minmax(0, 1fr) minmax(0, 440px); column-gap: 24px; padding-block: 4px; }`, `.agile-resumo > .sprint-barra { min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; }`, `.sprint-factory` em 13px/600; abaixo de 900 px a grade tem uma coluna. As regras de `.agile-cab > .sprint-barra` saem.

## Armadilhas
- O corte de hoje vem de `overflow: hidden` e de `flex: 1 1 0` no `.agile-cab > .sprint-barra`: a barra fica com 60 px para 645 de conteúdo.

## Bordas
- entrada: /agile sem factory em 1272 × 649, com as seis factories e histórias, S-7 (tests/e2e/sprints.spec.ts)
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
# eval_2: a barra, a página em 1272 × 649 sem factory, e o botão inteiro, no navegador (build e trava do e2e)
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
- `src/i18n/agile.json`
- `tests/e2e/sprints.spec.ts`
- `src/server/agile/sprints.ts`
