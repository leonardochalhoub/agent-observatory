---
id: T-20261222-vigia-custo-revisao-356
title: "Custo positivo do Vigia e janela da última hora"
titulo: "Custo do Vigia com precisão"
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
  - src/components/format.ts
  - src/components/Vigia.tsx
  - src/i18n/principal.json
  - tests/e2e/vigia-cartao.spec.ts
creates_paths:
  - tests/unit/vigia-custo.spec.ts
source_note: "F18a vigia-custo-revisao-356"
created: 2026-12-26T16:23:10Z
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
accepted_at: 2026-12-26T16:42:14Z
evidence_refs: []

tests:
  paths:
    - tests/unit/vigia-custo.spec.ts
    - tests/e2e/vigia-cartao.spec.ts
signed_off: true
signed_off_by: supervisor:vigia-guia
signed_off_at: 2026-12-26T16:30:13Z
signed_off_sig: hmac-sha256-v3:705d1b9b:83e54087273b6f7bfcc735874c1db2e06fa1afb90f104745d85abfae62f8f6d9
accepted_tier: 1
accepted_attempt_id: d1eff75c-b254-4d29-9505-4f530dc65f35
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:83e54087273b6f7bfcc735874c1db2e06fa1afb90f104745d85abfae62f8f6d9
acceptance_record_digest: sha256:12c26fc6d85c9581a3319d74dd4f928267ea5931f8fceab4f33b65de1bfb2492
---
Papel: worker vigia-custo | especialista-telas.

## Context

O olho, o cartão e as análises do Vigia usam `dolar` de `src/components/format.ts`. Até 20 casas decimais exibem valores como US$ 0,000008. Acima desse limite de precisão a saída decimal pode ser zero para um custo positivo. O campo horário representa as últimas 3.600 s. Já vem do servidor separado do acumulado do dia.

O primeiro laço passou, mas ID-4 recusou o texto livre montado com crase no novo ramo científico de format.ts. Preserve a apresentação localizada no ramo científico, inclusive subnormais, e passe a auditoria de idioma existente.

## Pedido do dono

estou achando que o vigia não está fazendo nada em um dia, 0,00 ?? não é possível isso. Se estiver em quantidade qualquer, sei lá, USD 0,000008 , eu quero que apareça.

## Goal

Exibir todo custo positivo e identificar a janela da última hora.

## Behavior

- **B-1** [pedido: "Se estiver em quantidade qualquer, sei lá, USD 0,000008 , eu quero que apareça."] Um custo positivo continua positivo no texto do olho, do cartão e do histórico de chamadas. Preserve a saída localizada existente quando positiva. Se arredondaria a zero no ramo pequeno, use notação científica localizada com até dois algarismos significativos, inclusive para o menor número positivo em JavaScript.
- **B-2** [pedido: "estou achando que o vigia não está fazendo nada em um dia, 0,00 ??"] Sem gasto na última hora, o olho mostra o custo do dia sem acrescentar zero horário. Um custo horário positivo continua visível como antes. O cartão exibe o valor sob “Custo na última hora” (“Coste en la última hora”, “Cost in the last hour”). Preserve zero numérico e “sem dado” onde a grandeza é exibida.

## Bordas

- entrada: custo zero, ausente, positivo abaixo de centavo e positivo abaixo de 20 casas (eval_1, eval_2).
- legado: separador do idioma, unidade US$, aproximação, taxas positivas e estados do olho preservados (eval_2).
- colisao: n/a — apresentação a partir do instantâneo por consulta, sem estado gravado.
- tempo: janela móvel da última hora com sinal fresco e distinção do custo diário (eval_2).
- falha: ausência do custo continua “sem dado” (eval_2).
- real: navegador usa apenas fixtures sintéticas (eval_2). O SUPERVISOR confere a prévia localmente.

## Success Criteria

```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/vigia-custo.spec.ts tests/unit/vigia-tela.spec.ts tests/unit/idioma.spec.ts --maxWorkers=2
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run build 2>&1 | tail -40
  local rc=$?
  git restore -- next-env.d.ts
  [ "$rc" = 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/vigia-cartao.spec.ts tests/e2e/vigia-olho.spec.ts -g 'VC-2|VE-4'
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "Precisão do formatador e estados do custo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "Precisão, janela da última hora e contraste com ausência no navegador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 140
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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

## Papéis
- supervisor: vigia-guia | agentspec:architect:genai-architect
- worker: vigia-custo | especialista-telas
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
