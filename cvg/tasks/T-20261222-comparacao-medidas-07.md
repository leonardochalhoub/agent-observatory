---
id: T-20261222-comparacao-medidas-07
title: "Mostrar percentis e maior na comparação de durações"
titulo: "medidas da comparação"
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
  - src/server/metrics.ts
  - src/server/contas-tarefas.ts
  - src/i18n/arquitetura.json
  - tests/unit/tempo-real-dados359.spec.ts
  - tests/e2e/tempo-real-cabecalho.spec.ts
creates_paths: []
source_note: "F18a comparacao-medidas-07"
created: 2026-12-27T09:39:51Z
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
accepted_at: 2026-12-27T12:10:24Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tempo-real-dados359.spec.ts
    - tests/e2e/tempo-real-cabecalho.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T09:47:09Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7a6642ff6cb86342a4aa606cda88e06826af95abad56950b9986b37f5ce9ac05
accepted_tier: 1
accepted_attempt_id: 7bb3fe9a-8dc2-4fbf-9f15-7376e8e4cd7e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7a6642ff6cb86342a4aa606cda88e06826af95abad56950b9986b37f5ce9ac05
acceptance_record_digest: sha256:37468af1fdb6338f009e906035ede90a04926ba65968189d26508f5416b4cefa
---
Papel: worker Rui | especialista-telas.

## Pedido do dono
> Comparações sempre com mediana, p90 e p99.

## Context
R-11 da revisão exige medidas compartilhadas. TR-4 usa um limite anterior de 20 no componente, embora a resposta de comparacaoTempo já forneça p90/p99 a partir de 10. A resposta ainda não expõe o maior obtido pela mesma função. A coordenação confirmou que R-11 vale na comparação.

## Goal
Exibir a cauda a partir de dez casos e o maior para a amostra curta da comparação de trabalho e espera.

## Behavior
- **B-1** — Nas duas durações mostrar mediana e casos; com dez ou mais, mostrar p90 e p99. Com oito ou nove, mostrar maior e omitir p90 e p99. A coorte mínima existente de oito não muda. [pedido: "Comparações sempre com mediana, p90 e p99."]
- **B-2** — Expor o maior de cada duração usando a saída de medidas já calculada; aceitar representações anteriores sem o maior sem inventar valor. A coorte, os quantis, a URL Desempenho e o dado persistido não mudam. [pedido: "Comparações sempre com mediana, p90 e p99."]
- **B-3** — Usar as traduções pt/es/en e o mesmo formatador de duração. Manter o restante do resumo, a procedência e a navegação. [pedido: "Comparações sempre com mediana, p90 e p99."]

## Bordas
- entrada: coortes sintéticas em nove, dez, 19 e 20 casos. (eval_1)
- legado: sete casos preservam o descarte e representação legada sem maior omite o campo. (eval_1)
- colisao: duração de espera e trabalho usam as medidas de suas próprias séries. (eval_1)
- tempo: mesma duração, formatação e janela, inclusive na transição nove para dez. (eval_2)
- falha: amostra curta sem percentil não inventa p90 ou p99. (eval_2)
- real: TR-4 usa fixture sintética, rota e contagem explícitas. (eval_2)

## Success Criteria

```bash
eval_1() {
  npm ci --no-audit --no-fund || return
  npm run typecheck || return
  npx vitest run tests/unit/tempo-real-dados359.spec.ts tests/unit/medidas.spec.ts
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return
  npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts -g 'TR-4 comparação' --workers=1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos e medidas da coorte
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Exibição das duas durações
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
- worker: Rui | especialista-telas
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
