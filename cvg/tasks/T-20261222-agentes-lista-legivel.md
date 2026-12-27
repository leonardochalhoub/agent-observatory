---
id: T-20261222-agentes-lista-legivel
title: "Legibilidade da lista de agentes"
titulo: "Duas linhas legíveis para a identidade de agente"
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
  - src/components/Lista.tsx
  - src/components/lista.css
  - src/i18n/lista.json
  - tests/e2e/lista-agentes388.spec.ts
creates_paths: []
source_note: "F18a agentes-lista-legivel"
created: 2026-12-27T12:33:33Z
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
accepted_at: 2026-12-27T12:52:31Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/lista-agentes388.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-27T12:37:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:30a38958cea312c78f2ee2b03e8afd3f1b943c1a97a9218435158d07fd261f06
accepted_tier: 1
accepted_attempt_id: 095b1041-d3bf-4d24-9c55-33dd27af9c6f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:30a38958cea312c78f2ee2b03e8afd3f1b943c1a97a9218435158d07fd261f06
acceptance_record_digest: sha256:e24d65b6272c3fe9441f42d5c45cd6fde2f19627ed0ac48ed4337b393512c853
---
Papel: worker Lia | especialista-telas.

## Pedido do dono
Na tela de agentes: Coluna Agente com largura mínima que mostre o nome inteiro, sem quebrar palavra no meio. Primeira linha: nome, ou “Sem nome registrado” em tom apagado. Segunda linha, menor: papel e tipo de sessão separados por “ · ”, sem repetir. Nada colado. O motivo técnico sai da célula e continua na resposta do servidor; se usar explicação, só uma curta em Ver a fonte em pt/es/en. Especialidade, modelo e esforço cada um com valor ou “—”. Uma linha comum tem no máximo duas linhas a 1272px, também legível a 390px com rolagem lateral, sem redesenhar outras listas.

## Goal
Ajustar a lista de agentes para apresentar os campos com hierarquia visual clara, suportar as larguras solicitadas e manter o motivo técnico na resposta do servidor. Limitar as alterações de produto aos três arquivos declarados.

## Context
O escopo de produto é `src/components/Lista.tsx`, `src/components/lista.css` e `src/i18n/lista.json`. A supervisão comitará `tests/e2e/lista-agentes388.spec.ts` antes do bind. A tela deve conservar o motivo técnico na resposta do servidor e, se apresentar explicação, fazê-lo somente de forma curta em “Ver a fonte”, nos idiomas pt/es/en.

## Behavior
- **B-1** [pedido: "Coluna Agente com largura mínima que mostre o nome inteiro, sem quebrar palavra no meio."] A Coluna Agente tem largura mínima suficiente para mostrar o nome completo, sem quebrar palavra no meio.
- **B-2** [pedido: "Primeira linha: nome, ou “Sem nome registrado” em tom apagado. Segunda linha, menor: papel e tipo de sessão separados por “ · ”, sem repetir."] A primeira linha contém o nome ou o fallback em tom apagado. A segunda linha, menor, contém papel e tipo de sessão separados por “ · ”, sem repetir.
- **B-3** [pedido: "Nada colado."] Manter espaço visual entre os conteúdos da célula.
- **B-4** [pedido: "O motivo técnico sai da célula e continua na resposta do servidor; se usar explicação, só uma curta em Ver a fonte em pt/es/en."] O motivo técnico não aparece na célula e continua na resposta do servidor; eventual explicação curta aparece em “Ver a fonte” e tem conteúdo em pt/es/en.
- **B-5** [pedido: "Especialidade, modelo e esforço cada um com valor ou “—”."] Especialidade, modelo e esforço aparecem como campos distintos, cada um com valor ou “—”.
- **B-6** [pedido: "Uma linha comum tem no máximo duas linhas a 1272px, também legível a 390px com rolagem lateral, sem redesenhar outras listas."] A linha comum ocupa no máximo duas linhas a 1272px; a 390px permanece legível com rolagem lateral. Não redesenhar outras listas.

## Bordas
- entrada: [pedido: "Coluna Agente com largura mínima que mostre o nome inteiro, sem quebrar palavra no meio."] (eval_1) Tipos válidos para a implementação da coluna e seu conteúdo.
- legado: [pedido: "O motivo técnico sai da célula e continua na resposta do servidor; se usar explicação, só uma curta em Ver a fonte em pt/es/en."] (eval_1) A resposta do servidor continua carregando o motivo técnico e a implementação mantém compatibilidade com os dados existentes.
- colisao: [pedido: "Segunda linha, menor: papel e tipo de sessão separados por “ · ”, sem repetir."] (eval_2) Quando papel e tipo de sessão compartilham a célula, aparecem uma vez cada e com o separador pedido.
- tempo: [pedido: "Uma linha comum tem no máximo duas linhas a 1272px"] (eval_2) A composição da linha comum não excede duas linhas na largura de 1272px.
- falha: [pedido: "Especialidade, modelo e esforço cada um com valor ou “—”."] (eval_2) Campo ausente ou vazio apresenta “—” sem apagar os valores dos demais campos.
- real: [pedido: "também legível a 390px com rolagem lateral, sem redesenhar outras listas."] (eval_2) A lista de agentes fica legível a 390px com rolagem lateral e as demais listas mantêm seu desenho.

## eval_1
Verificação estática de tipos com `npx tsc --noEmit`.

## eval_2
Build de produção e teste de tela da lista de agentes, com dependência de biblioteca do dev-env e execução Playwright serializada pelo lock especificado.

## Success Criteria
```bash
eval_1() {
  npx tsc --noEmit
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-agentes388.spec.ts
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Verificação estática de tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
  - id: eval_2
    description: "Build e teste E2E da lista de agentes nas larguras e estados especificados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
retry_policy:
  max_iterations: 1
  circuit_breaker_no_progress: 1
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/Lista.tsx, src/components/lista.css, src/i18n/lista.json]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
eval_2
```

## Papéis
- supervisor: Rosa | agentspec:architect:genai-architect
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
