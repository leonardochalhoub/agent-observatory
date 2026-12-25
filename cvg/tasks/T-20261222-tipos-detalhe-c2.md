---
id: T-20261222-tipos-detalhe-c2
title: "Dar ao detalhe do tipo a altura da janela"
titulo: "Detalhe do tipo até o rodapé"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/TiposDeTarefas.tsx
  - src/components/tipos-de-tarefas.css
creates_paths: []
source_note: "F18a tipos-detalhe"
created: 2026-12-25T18:41:33Z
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
accepted_at: 2026-12-25T19:04:14Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-25T18:57:54Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7409775b9cfdf88340b5ba8ebbe367f6cd916024cc258858efff2e3c77f51d04
accepted_tier: 1
accepted_attempt_id: 8e681d70-6a88-4d8c-b189-438bbd6b2fc9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7409775b9cfdf88340b5ba8ebbe367f6cd916024cc258858efff2e3c77f51d04
acceptance_record_digest: sha256:1cdb71332717f7fa4884ddfb54cee31f5df23a3d5d205196e0a1d7775ee50e6c
---
Papel: worker Davi | especialista-telas.

# Tipos de Tarefas: o detalhe usa a altura da janela

## Pedido do dono
- "você fala sobre tipo de tarefa. não temos uma tabela para isso. Crie, já com metadados completos, e adicione uma opção Tipos de Tarefas dentro do menu"

## Contrato
- Só `src/components/tipos-de-tarefas.css` e `src/components/TiposDeTarefas.tsx`. Testes TT-17 e TT-18 já escritos; não mexa em `tests/`.

## Context
- Hoje `.tipos-detalhe` fica com cerca de 108 px a 1272 × 649 e sobra espaço até o rodapé. A regra de altura do detalhe e a da lista estão no CSS da tela. No escuro, algo (classe `card` ou regra global de `h2`) apaga o título: confira a especificidade.

- **Desenho obrigatório:** não calcule a altura do detalhe com `calc` e número fixo (`--tipos-fora` e afins sobram 43 px). A partir de 900 px a altura vem do layout: `.tipos` em coluna flex com a altura que sobra na janela até o rodapé, `.tipos-corpo` com `flex: 1; min-height: 0`, e o detalhe esticado nessa linha com `overflow-y: auto`. Se precisar de um número do shell, meça no elemento (`getBoundingClientRect` e `ResizeObserver`) e passe por variável CSS. A lista continua sem linha cortada (TT-16).

## Behavior
- **B-1** — A 1272 × 649 e a 984 × 662, o detalhe vai até o rodapé (folga de 0 a 24 px), rola por dentro (`overflow-y: auto`) e a página não rola [pedido: "Tipos de Tarefas dentro do menu"]
- **B-2** — O `h2` do detalhe usa `var(--color-ink)` e peso 600 [pedido: "já com metadados completos"]
- **B-3** — Cada `[data-barra]` tem `aria-label` com o número de casos, no texto de `contagem(casos, "{n} caso", "{n} casos")`, e `role="img"` [pedido: "já com metadados completos"]

## Bordas
- entrada: n/a — sem entrada nova
- legado: a lista segue sem linha cortada (TT-16 em eval_2)
- colisao: n/a — sem nomes novos
- tempo: n/a — sem data
- falha: n/a — sem gravação
- real: n/a — conferido na prévia a 1272 × 649, claro e escuro

## Ciclo anterior

- causa: a altura do detalhe saia de constantes fixas e sobravam 43 px nos dois niveis
- correcao: a altura vem do layout, sem numero fixo
- skill: factory-licoes

## Goal
O detalhe aproveita a altura da janela e o título se lê no escuro.

## Success Criteria

```bash
# eval_1: tipos
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -15 || return 1
}
# eval_2: só os casos de tela do que muda (B-1 a B-3, e a lista de antes)
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tipos-tela.spec.ts -g "TT-(9|10|12|16|17|18):" 2>&1 | grep -vE "^\s+at " | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "altura do detalhe, título no escuro, rótulo das barras, lista sem corte"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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
  required_tools: [bash]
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

## Rollback Plan
- Reverter os dois arquivos. Nada grava.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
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
