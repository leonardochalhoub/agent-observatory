---
id: T-20261222-traces-lista
title: "Redesenho da lista de Traces"
titulo: "lista de Traces no desenho aprovado"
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
  - src/components/Traces.tsx
  - src/i18n/traces.json
  - tests/e2e/traces-idioma.spec.ts
  - tests/e2e/traces-filtros.spec.ts
  - tests/e2e/traces-filtros-mais.spec.ts
  - tests/e2e/traces-temperatura.spec.ts
  - tests/unit/traces-opcoes.spec.ts
creates_paths:
  - src/components/traces-lista.css
  - tests/e2e/traces-lista.spec.ts
source_note: "F18a traces-lista"
created: 2026-12-27T23:50:56Z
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
accepted_at: 2026-12-28T02:36:11Z
evidence_refs: []

tests:
  paths:
    - tests/unit/traces-opcoes.spec.ts
    - tests/e2e/traces-idioma.spec.ts
    - tests/e2e/traces-filtros.spec.ts
    - tests/e2e/traces-filtros-mais.spec.ts
    - tests/e2e/traces-temperatura.spec.ts
    - tests/e2e/traces-lista.spec.ts
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-28T02:24:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ba42f5145e75b35fdcc31c3b1c8f338bca6792016b50bc195a7b2e0be19b8769
accepted_tier: 1
accepted_attempt_id: 2ac2fbdf-c4f7-4abc-9dd1-629cb87ca14c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ba42f5145e75b35fdcc31c3b1c8f338bca6792016b50bc195a7b2e0be19b8769
acceptance_record_digest: sha256:07093631d29c7143215b27befb2a279d38b0299e588c370d076821f75bb5c1a3
---
Papel: worker Lista | especialista-telas.

## Pedido do dono
A solicitação geral é: “Aba Traces está feia, pode ficar muito mais bonita! por favor ajude aqui com carinho. os Traces e Spans são muito importantes e visualizá-los bem é fundamental”. O pedido também diz: “pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2”. Esta segunda folha cobre a lista de Traces, R-3 e R-4, sobre a base atual com a primeira folha trace-escala LOCAL_SETTLED e a amostra aprovada pelo Designer; a amostra tem dados inventados.

## Goal
Aplicar à lista de Traces a linguagem visual aprovada, manter filtros e estatísticas e preservar entrada/saída, metadados e idiomas; em telas pequenas e grandes, nomes compridos permanecem legíveis sem sobreposição nem rolagem lateral.

## Context
A primeira folha está LOCAL_SETTLED. Seguir a amostra aprovada da revisão 2 e a decisão D2: a amostra é só a parte central; o que existe hoje e não aparece nela continua, no mesmo estilo. Escopo funcional desta folha: lista de Traces, R-3 e R-4; não alterar coleta nem dados. A base já tem TI-1 falhando por “· low”, registrado nos vermelhos; esse caso não deve ser selecionado como regressão desta folha.

## Behavior
- **B-1** [pedido: "Aba Traces está feia, pode ficar muito mais bonita!"] Lista de Traces adota a linguagem visual da amostra aprovada, integrada ao estilo atual e sem remover conteúdo legado. A-4.
- **B-2** [pedido: "os Traces e Spans são muito importantes e visualizá-los bem é fundamental"] Os dados da lista e as estatísticas continuam legíveis e associados aos traces corretos. A-4.
- **B-3** [pedido: "os Traces e Spans são muito importantes e visualizá-los bem é fundamental"] Nomes longos na lista não se sobrepõem nem geram rolagem lateral a 390 e 1272 px, em pt, es e en. A-3.
- **B-4** [pedido: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"] Nenhuma função atual de Traces (filtros, estatísticas, entrada e saída, metadados, idiomas) some; texto ou medida alterados têm motivo registrado. A-4.

## Bordas
- entrada: [pedido: "os Traces e Spans são muito importantes e visualizá-los bem é fundamental"] (eval_1) a lista carrega opções e dados de trace sem perder conteúdo; A-4.
- legado: [pedido: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"] (eval_2) filtros, estatísticas, entrada/saída, metadados e idiomas mantêm comportamento; A-4.
- colisao: [pedido: "Aba Traces está feia, pode ficar muito mais bonita!"] (eval_2) filtros combinados mantêm URL, pílulas e resultados coerentes; A-4.
- tempo: [pedido: "os Traces e Spans são muito importantes e visualizá-los bem é fundamental"] (eval_2) valores de temperatura e estatísticas preservam conteúdo na linha e no cartão; A-4.
- falha: [pedido: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"] (eval_2) idioma e nomes longos não cortam conteúdo nem causam rolagem lateral; A-3.
- real: [pedido: "Aba Traces está feia, pode ficar muito mais bonita!"] (eval_2) TI-3 roda e verifica idioma na lista; A-4.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/traces-opcoes.spec.ts --maxWorkers=1
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return $?
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-idioma.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/traces-filtros-mais.spec.ts tests/e2e/traces-temperatura.spec.ts tests/e2e/traces-lista.spec.ts -g "A-3:|A-4:|TL-[1-3]:|TF-(2|3|6):|TFM-(2|3):|TTP-(1|2):|TI-3:" --grep-invert "TI-1:"
}
```
A seleção E2E usa casos A-3/A-4 e TL focalizados, regressões TF-2/3/6, TFM-2/3 e TTP-1/2 por códigos reais, além de TI-3 como caso TI executável. TI-1 fica excluído por falhar na base com “· low” e constar nos vermelhos; build vem antes do flock.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Unidade curta: opções da lista de Traces"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 10
  - id: eval_2
    description: "Build e E2E focal da lista: responsividade, idiomas e preservação de filtros, estatísticas e conteúdo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/Traces.tsx, src/components/traces-lista.css, tests/e2e/traces-lista.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
```

## Exit Check
```bash
eval_2
```

## Papéis
- supervisor: Sofia | agentspec:architect:genai-architect
- worker: Lista | especialista-telas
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
