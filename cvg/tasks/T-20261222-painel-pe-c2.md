---
id: T-20261222-painel-pe-c2
title: "Pé do painel e altura da página da tarefa"
titulo: "Painel sem dado coberto e sem rolar"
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
  - src/app/globals.css
  - src/app/tarefas/[numero]/tarefa.css
creates_paths: []
source_note: "F18a painel-pe"
created: 2026-12-25T02:58:22Z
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
accepted_at: 2026-12-25T03:14:56Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Simone
signed_off_at: 2026-12-25T03:09:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:cbfb3c639f56fce727cf9d4c758ac9e9c41aeeee0cf4e064c2c88ec6e8b5484d
accepted_tier: 1
accepted_attempt_id: 9b5779f3-0c86-4917-ba91-0f65013d2a1a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cbfb3c639f56fce727cf9d4c758ac9e9c41aeeee0cf4e064c2c88ec6e8b5484d
acceptance_record_digest: sha256:b40ab39af51dee0915c558a302fd173ac776a8985d8f64a84fad40a29abab069
---
Papel: worker Iris | especialista-telas; leia a definição dela e atue como tal.

# Pé do painel e altura da página da tarefa

## Pedido do dono
"no pé do painel do agente, sombra fina no lugar do esmaecimento que cobre dados"; "a página da tarefa a 1272x649 com o painel aberto não rola os 15 px do rodapé"; "o grafo abre sem cortar os WORKERS embaixo".

## Ciclo anterior

- causa: teste cortado ao copiar o preparo: arquivo nao carregava
- correcao: teste consertado e provado contra o codigo antes de assinar
- skill: nenhuma

## Goal
A 1272 x 649, nada de dado coberto, sem rolagem da página e a primeira fileira de WORKERS inteira.

## Context
CSS em src/app/globals.css (regra `.detalhe-corpo::after`) e src/app/tarefas/[numero]/tarefa.css (a linha `@media (min-width: 900px) and (max-height: 700px)`).

## Behavior
- **B-1** — globals.css: a regra `.detalhe-corpo::after` vira exatamente `content: ""; display: block; position: sticky; bottom: 0; height: 1px; flex: none; pointer-events: none; box-shadow: 0 -3px 6px var(--color-border);` (sem background). [pedido: "sombra fina no lugar do esmaecimento"]
- **B-2** — tarefa.css: dentro do `@media (min-width: 900px) and (max-height: 700px)` já existente, além de `.supervisor-botao`, pôr `.tarefa-faixa, .supervisor-lugar { min-height: 28px; }`. A regra precisa vencer `.tarefa-faixa` e `.supervisor-lugar` base: ponha o @media depois delas. [pedido: "não rola os 15 px do rodapé"]

## Bordas
- entrada: n/a — só estilo
- legado: janela alta não muda (o @media só vale até 700 px de altura, eval_2)
- colisao: a fonte da temperatura já mede 12 px na tela e não muda (tests/e2e/painel-nota.spec.ts PN-2)
- tempo: n/a — sem relógio
- falha: n/a — sem dado novo
- real: 1272 x 649 (tests/e2e/painel-pe.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: varredura do repositório
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && timeout 100 npx vitest run tests/unit/static.spec.ts 2>&1 | tail -30
}
# eval_2: o painel na tela
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build >/dev/null 2>&1 && timeout 300 npx playwright test tests/e2e/painel-pe.spec.ts 2>&1 | tail -30
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "varredura (vitest)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "painel do agente (playwright)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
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
- supervisor: Simone | agentspec:architect:genai-architect
- worker: Iris | especialista-telas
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
