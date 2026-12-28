---
id: T-20261222-duracao-zero
title: "Ocultar duração sem execução registrada"
titulo: "Ocultar duração sem execução registrada"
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
  - src/components/Conversa.tsx
creates_paths:
  - tests/e2e/duracao-zero-432.spec.ts
source_note: "F18a duracao-zero"
created: 2026-12-27T23:05:55Z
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
accepted_at: 2026-12-28T00:20:35Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/duracao-zero-432.spec.ts
signed_off: true
signed_off_by: supervisor:Davi
signed_off_at: 2026-12-27T23:12:17Z
signed_off_sig: hmac-sha256-v3:705d1b9b:17c4d5b09b856bba64d8d56007297715f12d05bbe46f8fe4c13623296cf8de5f
accepted_tier: 1
accepted_attempt_id: 68633886-0aae-49ee-bb28-002474e09786
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:17c4d5b09b856bba64d8d56007297715f12d05bbe46f8fe4c13623296cf8de5f
acceptance_record_digest: sha256:1a502d99e2029f53c982c1c49328ceeb97a1be229bae136f711a87a0725c426e
---
Papel: worker Bia | especialista-telas.

## Pedido do dono
- P2: "o sistema fala que a tarefa levou 0 minutos, mas na mesma tela vemos que rodou 36 horas"
- R-4: "O painel de detalhes NÃO DEVE dizer que a tarefa levou 0 min do começo ao fim: sem execução registrada, a frase da duração some, e o tempo do pedido ao fim continua."
- A-4: "Teste nos três idiomas: tarefa como a 319 não mostra duração de 0 min; tarefa com execução continua mostrando a sua."
- Bordas literais adicionais: "tarefa sem execução não mostra frase de duração", "Preservar o intervalo do pedido ao fim.", "caso com execução registrada mantém sua duração.", "não exibir zero em nenhum dos três idiomas.", "provar português, espanhol e inglês no navegador.", "usar caso representativo sem execução, junto com caso que registra duração."

## Goal
No painel de detalhes, omitir a frase da duração quando não há execução registrada, manter o tempo do pedido ao fim e continuar exibindo duração registrada nos três idiomas.

## Context
O teste entregue `tests/e2e/duracao-zero-432.spec.ts` é Playwright. A prova A-4 cobre os três idiomas, a tarefa sem execução e o caso com duração de 36 horas. A execução de navegador usa eval_2, com `npm run build` antes de adquirir `/tmp/agent-observatory-e2e.lock`. A eval_1 é tsc e unidade, sem navegador.

## Behavior
- **B-1** [pedido: "O painel de detalhes NÃO DEVE dizer que a tarefa levou 0 min do começo ao fim: sem execução registrada, a frase da duração some, e o tempo do pedido ao fim continua."] Sem execução registrada, não renderizar frase que diga 0 min; preservar o tempo do pedido ao fim.
- **B-2** [pedido: "Teste nos três idiomas: tarefa como a 319 não mostra duração de 0 min; tarefa com execução continua mostrando a sua."] Em português, espanhol e inglês, omitir duração zero sem execução e exibir a duração quando houver execução.

## Bordas
- entrada: [pedido: "tarefa sem execução não mostra frase de duração"] (eval_2) tarefa sem execução não mostra frase de duração.
- legado: [pedido: "Preservar o intervalo do pedido ao fim."] (eval_2) preservar o intervalo do pedido ao fim.
- colisao: [pedido: "caso com execução registrada mantém sua duração."] (eval_2) caso com execução registrada mantém sua duração.
- tempo: [pedido: "não exibir zero em nenhum dos três idiomas."] (eval_2) não exibir zero em nenhum dos três idiomas.
- falha: [pedido: "provar português, espanhol e inglês no navegador."] (eval_2) provar português, espanhol e inglês no navegador.
- real: [pedido: "usar caso representativo sem execução, junto com caso que registra duração."] (eval_2) usar caso representativo sem execução, junto com caso que registra duração.

## eval_1
```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run typecheck && npx vitest run tests/unit/duracao-do-passo.spec.ts --maxWorkers=1
}
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/duracao-zero-432.spec.ts -g A-4
}
```
## eval_2

eval_1 é TypeScript e unidade sem navegador. eval_2 executa o build antes da trava do Playwright.

## Success Criteria
```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run typecheck && npx vitest run tests/unit/duracao-do-passo.spec.ts --maxWorkers=1
}
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/duracao-zero-432.spec.ts -g A-4
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "TypeScript e unidade sem navegador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "A-4 Playwright nos três idiomas, sem execução e com execução"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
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
  output_artifacts: [tests/e2e/duracao-zero-432.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_2
```

## Papéis
- supervisor: Davi | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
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
