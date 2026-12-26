---
id: T-20261222-codex-precos-355
title: "Calcular o custo dos modelos Luna e Sol"
titulo: "Custo dos modelos Luna e Sol"
status: ready
format_version: 3
profile: lite
effort: XS
budget_iterations: 2
agent: any
execution_backend: any
depends_on: []
source_note: "Tarefa 355, piloto Codex"
created: 2026-12-26T15:15:00Z
touches_paths:
  - config/prices.json
  - tests/unit/pricing.spec.ts
creates_paths: []
signed_off: true
accepted: true
tests:
  paths:
    - tests/unit/pricing.spec.ts
signed_off_by: dono:item-355:e5139
signed_off_at: 2026-12-26T15:26:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f9df083c179de2ee8ded8587bb2040b0227e4ae78120a4adb38bfa1a8c00a662
accepted_by: leochalhoub
accepted_at: 2026-12-26T15:29:47Z
accepted_tier: 1
accepted_attempt_id: b76f43a0-ecb1-4380-833e-4caeeb7b0696
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f9df083c179de2ee8ded8587bb2040b0227e4ae78120a4adb38bfa1a8c00a662
acceptance_record_digest: sha256:6842f4414f96b6bfbf44d46ec36ee1c3770319c87cc1596fa458ed08482922dd
---

# Custo dos modelos Luna e Sol

## Pedido do dono

"preço oficial dos dois em config/prices.json" e "conferência de que uma sessão Codex aparece com custo".

## Goal

O painel calcula o custo estimado das sessões Luna e Sol com a tarifa padrão publicada pela OpenAI.

## Behavior

- **B-1** — GIVEN uma chamada com modelo Luna ou Sol WHEN o painel calcula o custo THEN usa a tarifa padrão curta até 272.000 tokens de entrada e a longa acima, contando cache [pedido: "preço oficial dos dois em config/prices.json"].
- **B-2** — GIVEN uma sessão Codex real com contagem válida WHEN o painel importa a sessão THEN apresenta custo calculado [pedido: "conferência de que uma sessão Codex aparece com custo"].

## Context

Os testes já estão escritos. Edite apenas config/prices.json. Use o padrão das linhas OpenAI existentes. Fonte https://developers.openai.com/api/docs/pricing, conferida em 26/12/2026. Por milhão de tokens, na ordem entrada, leitura de cache, saída, escrita de 30 minutos, escrita de 12 horas: Sol curto 2, 0,10, 10, 2,50, 5. Sol longo 4, 0,20, 15, 5, 10. Luna curto 0,10, 0,01, 0,50, 0,125, 0,25. Luna longo 0,20, 0,02, 0,75, 0,25, 0,50. Use 26/12/2026 como início da vigência da tarifa conferida.

## Bordas

- entrada: a faixa conta a entrada nova e a entrada em cache (eval_1).
- legado: a tarifa Astra e as linhas Anthropic seguem valendo (eval_1).
- colisao: cada modelo tem duas faixas com limites diferentes (eval_1).
- tempo: a vigência começa em 26/12/2026 (eval_1).
- falha: uso inválido segue aparecendo sem custo (eval_1).
- real: o SUPERVISOR confere a sessão do piloto em banco isolado (eval_2).

## Success Criteria

```bash
eval_1() {
  npx vitest run tests/unit/pricing.spec.ts --maxWorkers=2
}
eval_2() {
  npx vitest run tests/unit/codex.spec.ts --maxWorkers=2
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "as tarifas dos dois modelos passam na fronteira"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "a ingestão e o custo Codex seguem funcionando"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 30
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 10
  sandbox_type: host
  emit: [pass, fail, retry_with_reason, parked_with_context]
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis

- supervisor: Ada | agentspec:architect:genai-architect
- worker: Luna | agentspec:python:python-developer
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan

Reverta as quatro linhas das duas tabelas de preço.

## Observability Hooks

Prova de custo em uma sessão real, em banco temporário.

## Do-Not-Touch

- (none)

