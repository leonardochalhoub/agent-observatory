---
id: T-20261222-procedencia-resumo-07
title: "Fonte das durações do resumo de Execuções"
titulo: "E-PROV-TEMPO: proveniência da árvore"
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
  - src/components/RunTabs.tsx
  - src/i18n/fonte.json
  - tests/e2e/procedencia.spec.ts
creates_paths: []
source_note: "F18a procedencia-resumo-07"
created: 2026-12-27T08:08:31Z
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
accepted_at: 2026-12-27T08:32:33Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/procedencia.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T08:13:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fe465d95cabfa9f58b11ae815c8ccc67b1a5fc121a971983069e7af4cda296e0
accepted_tier: 1
accepted_attempt_id: a4441a34-5927-4a64-b1f3-8c816f2c9767
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fe465d95cabfa9f58b11ae815c8ccc67b1a5fc121a971983069e7af4cda296e0
acceptance_record_digest: sha256:babce2c7cdb6a4b26626f5e42908d7c7840dfd0a0569ec8356be923618578a3d
---
Papel: worker Otto | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
A prova E-PROV da tela do grafo encontrou Trabalho, Espera e Agente-horas como durações de texto puro no resumo. A nova prova usa a fixture solo-main e o mecanismo existente de fonte. O relógio da última resposta da interface Ao vivo é omitido da varredura somente quando o seletor e HH:mm:ss coincidem. O contrato fonte é E-PROV: toda métrica de todas as telas aponta o arquivo e a linha que explicam o valor.

## Goal
Atribuir as três durações do resumo à origem associada àquela execução e explicar a regra de cada duração.

## Behavior
- **B-1** [pedido: "os defeitos confirmados foram corrigidos"] Trabalho, Espera e Agente-horas com valor, inclusive zero, são acionáveis pelo mecanismo Num existente. Sem dado continua sem botão. Escape fecha o painel.
- **B-2** [pedido: "os defeitos confirmados foram corrigidos"] O painel apresenta linhas dos registros que sustentam a medida e a regra correspondente. O resumo usa totalRuns da árvore, com trechosDasExecucoes e vidasDasExecucoes. Trabalho é a união dos trechos, Espera é decorrido menos trabalho e Agente-horas soma as vidas de agentes sem unir as sobreposições.
- **B-3** [pedido: "os defeitos confirmados foram corrigidos"] Conservar valores exibidos, recorte, rótulos nos três idiomas, apresentação do resumo e cartão de pausas/reinício. Nenhuma mudança na fórmula, escrita, esquema, preço, login ou escopo de acesso.


`src/server/metrics.ts` é referência de leitura para as fórmulas vigentes. O teste já foi incluído antes da assinatura.

## Bordas
- entrada: solo-main expõe as três durações e permite consultar a fonte de cada uma (eval_2).
- legado: manter dados e sem dado com as regras vigentes; o botão Num só envolve a duração existente (eval_1, eval_2).
- colisao: fonte restrita aos runs passados pelo resumo e os três campos mantêm chaves distintas (eval_2).
- tempo: leitura da fonte e instante do registro permanecem distintos; o relógio Ao vivo continua estado de interface (eval_2).
- falha: não introduzir fonte ou regra genérica como resposta a um número que tem fórmula e registros específicos (eval_2).
- real: dados da API de prova vêm dos registros da fixture e não de interpolação ou mock de procedência (eval_2).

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
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/procedencia.spec.ts -g "E-PROV-TEMPO:" --workers=1 2>&1 | tail -40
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
    description: Fonte das durações do resumo na execução solo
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
- worker: Otto | especialista-telas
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
