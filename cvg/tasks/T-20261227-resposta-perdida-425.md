---
id: T-20261227-resposta-perdida-425
title: "reler o transcrito quando o worker termina antes do texto final"
titulo: "Teste Simples espera o texto final antes de dar a pergunta por falha"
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
  - src/server/teste-simples.ts
  - tests/unit/teste-simples-orca.spec.ts
creates_paths:
  - tests/unit/teste-simples-race-resposta.spec.ts
source_note: "defeito visto pelo dono na prévia em 27/12; teste escrito antes"
created: 2026-12-27T18:25:00Z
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
signed_off: true
evidence_refs: []
tests:
  paths:
    - tests/unit/teste-simples-race-resposta.spec.ts
signed_off_by: supervisor:Nara
signed_off_at: 2026-12-27T19:23:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1d9428e793b325579c1be95425b8e9dc4a1cc704ce5e8d584aa39cedeba835d1
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T19:26:48Z
accepted_tier: 1
accepted_attempt_id: 582273e3-d146-44ee-a3c8-2c5b3dc00f0c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1d9428e793b325579c1be95425b8e9dc4a1cc704ce5e8d584aa39cedeba835d1
acceptance_record_digest: sha256:f419f238f563e49ec07b4f2ad4c38c7d02269ca2f01d786f746f3f8ff0555b71
---
Papel: worker Lia | especialista-dados-ts.

## Pedido do dono
"o que tem no iraque de recursos naturais?" deu "worker terminou sem resposta final legível".

## Behavior
- **B-1** — Em `src/server/teste-simples.ts`, quando o primeiro worker já terminou com sucesso e `worker-read` ainda não traz texto final do assistente, o servidor relê até 4 vezes, esperando 1 s, 2 s, 3 s e 4 s (respeitando o prazo total e o cancelamento), e conclui com a resposta assim que ela aparece. O texto final do Codex chega cerca de 1,5 s depois do `worker_done`. [pedido: "o que tem no iraque de recursos naturais?"]
- **B-2** — Sem texto depois das releituras, a falha segue a mesma: "worker terminou sem resposta final legível". Erro do `worker-read`, worker que falhou e cancelamento encerram na hora, como hoje. [pedido: "worker terminou sem resposta final legível"]

## Context
O trecho é o `if (!respostaLida)` do laço (perto da linha 357). Só o texto do assistente vale como resposta, nunca o resumo do `worker_done` nem saída de ferramenta. O teste novo já está escrito: não o edite para passar. Se um teste antigo de `teste-simples-orca.spec.ts` estourar o prazo por causa das esperas, dê a ele um prazo maior, sem mudar asserções.

## Goal
Uma pergunta respondida pelo worker não vira falha por causa de 1,5 s.

## Bordas
- entrada: tests/unit/teste-simples-race-resposta.spec.ts — primeira leitura sem texto, a seguinte com a resposta
- legado: eval_1 — testes do Teste Simples seguem verdes
- colisao: n/a — uma pergunta por vez
- tempo: eval_1 — releituras limitadas a 10 s
- falha: eval_1 — sem texto nunca, a falha é a mesma
- real: n/a — transcrito simulado na forma real

## Vermelho na base
`tests/unit/teste-simples-race-resposta.spec.ts`: é o defeito que a folha conserta.

## Success Criteria

```bash
# eval_1: tipos e testes do Teste Simples
eval_1() {
  npm run typecheck && npx vitest run tests/unit/teste-simples-race-resposta.spec.ts tests/unit/teste-simples-orca.spec.ts tests/unit/teste-simples-pergunta.spec.ts tests/unit/teste-simples-orfa.spec.ts tests/unit/static.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "releitura do transcrito"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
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
```

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Nara | agentspec:architect:genai-architect
- worker: Lia | especialista-dados-ts
- juiz: Vera | claude-best-practices-specialist

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes para passarem
- marcar etapa sem registro

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
