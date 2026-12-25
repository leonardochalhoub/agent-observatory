---
id: T-20261222-centavo-chegada-total
title: "Tokenomics: arrival measure carries the total of calls"
titulo: "A chegada conta quantas chamadas há na janela"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 1
agent: any
parent: (none)
depends_on: [T-20261222-centavo-cliques-formato]
supersedes: (none)

touches_paths:
  - src/server/gastos.ts
  - src/lib/gastos.ts
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "spec F96 tokenomics-centavo, parte 2 (pedido do dono em 24/12/2026, spec v2): folha 2 de 2 (tela)"
created: 2026-12-25T04:30:00Z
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
execution_backend: claude
evidence_refs: []
signed_off: true
signed_off_by: supervisor:Vera
signed_off_at: 2026-12-25T06:42:17Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T06:46:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d977f03cd18ff665f172a4475504a97e3bbff37e3d6af17b912fd8a740c0b75d
accepted_tier: 1
accepted_attempt_id: 769fad7d-f165-4154-84e6-d3b9d6f08e46
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d977f03cd18ff665f172a4475504a97e3bbff37e3d6af17b912fd8a740c0b75d
acceptance_record_digest: sha256:5c43be5f6399ab3cbfff374ad7d39bd98bc87ae77070b1a6ad5557831349c01b
---

## Pedido do dono
- P1 (25/12/2026, coordenador, sobre a foto a 1272): "Diga o que ela mede (e por que só 1 chamada tem tempo), dê nome ao número na tela, acerte o singular nos três idiomas e, se o dado não existe na maioria, a linha diz isso em vez de mostrar um número de uma chamada só."

## Context
A linha `[data-chegada]` mostra `read_at − ts` (quanto a chamada demora para aparecer no painel) de todas as chamadas das últimas três horas, só as lidas depois de o servidor subir (`chegadaDe`, `src/server/gastos.ts`). Ela não é da fatia aberta. Logo depois de o servidor religar, quase nenhuma chamada tem tempo medido, e a tela mostrava "mediana 30,9 s, maior 30,9 s, em 1 chamadas".

## Goal
A resposta diz quantas chamadas há nas três horas, com ou sem tempo medido.

## Behavior
- **B-1** total. `chegadaDe` devolve, além da medida, `total`: quantas chamadas há nas três horas, com ou sem tempo medido. Sem nenhuma medida continua `null`. Em `src/lib/gastos.ts` o tipo de `chegada` aceita `total` opcional. [pedido: "Diga o que ela mede"] Prova: eval_1.
## Testes
Já escrito: `tests/unit/chamadas-servidor.spec.ts` (CH-5 com `total`).

## Bordas
- entrada: sem chamada medida segue `null`, em `tests/unit/chamadas-servidor.spec.ts` (CH-6).
- legado: `total` opcional no tipo, respostas antigas seguem válidas (eval_1).
- colisao: n/a — campo novo.
- tempo: chamada fora das três horas não entra no total, CH-5 em `tests/unit/chamadas-servidor.spec.ts`.
- falha: n/a — mesma consulta.
- real: n/a — dados inventados.

## Success Criteria

```bash
# eval_1: tipos e a conta do servidor
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npx vitest run tests/unit/chamadas-servidor.spec.ts 2>&1 | tail -40 || return 1
  npm run typecheck 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "total da chegada e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 1
  circuit_breaker_no_progress: 1
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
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

## Papéis
- supervisor: Vera | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
`git revert` do commit: volta a linha antiga; nada é gravado no banco.

## Observability Hooks
(none)

## Anti-Patterns
- gravar qualquer coisa no banco ou mudar quando o tempo é medido;
- mostrar número de tempo quando a maioria não tem o dado.

## Do-Not-Touch
- src/components/data.ts
- src/components/format.ts
- src/components/tokenomics/chamadas.tsx
- src/server/db.ts
- src/server/ingest.ts

## Open Questions
(none)
