---
id: T-20261222-licao-higienizada-c2
title: "Higieniza as lições em Desempenho"
titulo: "Higieniza as lições em Desempenho"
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
  - src/server/desempenho.ts
creates_paths: []
source_note: "F18a licao-higienizada"
created: 2026-12-26T20:22:51Z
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
accepted_at: 2026-12-26T20:49:27Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T20:38:33Z
signed_off_sig: hmac-sha256-v3:705d1b9b:874183c2be0e7224f82dc7a86b8f9dabd9bbb15f356cf603b77a5f56bf23b5da
accepted_tier: 1
accepted_attempt_id: 229f7366-c6de-4cbb-84a8-baaa3729f78a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:874183c2be0e7224f82dc7a86b8f9dabd9bbb15f356cf603b77a5f56bf23b5da
acceptance_record_digest: sha256:9848fb4baefb6ff1827571249b94bee2444a0551ca63b13263634c3acb30e405
---
Papel: worker Otto | especialista-dados-ts.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
Prova unitária benigna da revisão do SHA da suíte.

## Ciclo anterior

- causa: duas lições distintas colapsam após limpar a chave de agrupamento
- correcao: preservar chave original em memória, limpar apenas os campos projetados e cobrir duas lições distintas com o mesmo rótulo limpo
- skill: typescript

## Goal
O texto de lição sai higienizado.

## Behavior
- **B-1** — O texto fictício que imita um campo de senha deve ser higienizado antes de sair em `Linha.licao`; manter o restante da resposta e sua forma atual. [pedido: "os defeitos confirmados foram corrigidos"]

## Evidência
`montaDesempenho` passa o texto do fato `licao` para `Linha.licao.frase` sem a limpeza disponível em `src/server/redact.ts`. O teste unitário existente verifica o contrato de saída com texto comum, mas não esta borda de privacidade.

## Prova
O patch acrescenta um caso a `tests/unit/desempenho.spec.ts`, usando `PASSWORD=MARCADOR-PUBLICO-FICTICIO`; exige ausência do marcador original e presença da marca `[REDIGIDO:`. Não é credencial. Na base, `D-P0` falha primeiro na ausência do marcador: `Linha.licao.frase` o conserva. A segunda expectativa também fica sem a marca de redação.

## Bordas
- entrada: fato sintético `licao` em tarefa fictícia, sem banco real. (eval_1)
- legado: texto comum, campos `onde` e `motivo` preservam o contrato existente. (eval_1)
- colisao: não confundir limpeza com remoção de texto inocente nem com alteração de campos vizinhos. (eval_1)
- tempo: sem relógio, sleep, rede ou espera. (eval_1)
- falha: marcador não aparece na resposta e marca de redação aparece. (eval_1)
- real: n/a — a prova inspeciona apenas objetos sintéticos em memória.

## Implementação permitida
- `src/server/desempenho.ts`. Use o higienizador existente. Preserve o texto comum e a estrutura de saída.
- O teste da folha já está commitado e deve permanecer intacto.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run --maxWorkers=1 tests/unit/desempenho.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Prova unitária sintética focal do contrato
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 30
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

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Otto | especialista-dados-ts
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
