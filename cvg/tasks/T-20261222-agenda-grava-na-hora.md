---
id: T-20261222-agenda-grava-na-hora
title: "Agenda grava na hora: ritual e entrar/sair leem a guardada"
titulo: "Agenda grava na hora: ritual e entrar/sair leem a guardada"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 15
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - tests/unit/agenda-na-hora.spec.ts
  - src/app/api/agile/rituais/route.ts
  - src/app/api/agile/sprints/route.ts
creates_paths: []
source_note: "defeito: gravar na Agenda leva 7 a 15 s e trava o site"
created: 2026-12-26T12:31:22Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
evidence_refs: []

tests:
  paths:
    - tests/unit/agenda-na-hora.spec.ts
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-26T12:55:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c6aa3c35551cfb976f09bc1d28d1400b6998485bcbc1c76d93eef380b0c193e3
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T13:06:56Z
accepted_tier: 1
accepted_attempt_id: 31ce3e4b-7bfe-481d-937c-0a24d4a3d0c5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c6aa3c35551cfb976f09bc1d28d1400b6998485bcbc1c76d93eef380b0c193e3
acceptance_record_digest: sha256:154014d3d957c8450a7eb6d9fb23266cbae30a829c16a833f9235bee92372b80
---

# Agenda grava na hora: ritual e entrar/sair leem a guardada

## Pedido do dono
Criar ou mexer num ritual da Agenda leva 7 a 15 s e trava o site. Qualquer ação num ritual, e pôr ou tirar história da sprint (entrar/sair), leem a resposta guardada. Fechar a sprint grava pontos e situação, então precisa da conta nova, sem o limite de 1 s. Os testes não viram porque neles a conta nova chega na hora. RIT-4 e RIT-5 mudam de propósito (decisão de 25/12). As outras medidas do arquivo ficam.

## Behavior
- **B-1** — GIVEN a Agenda com uma resposta guardada de `/api/agile` WHEN uma ação num ritual é salva, ou uma história entra ou sai da sprint THEN a resposta sai com a guardada, sem montar a árvore aqui e sem esperar a conta nova; a árvore só é montada (uma vez) se não há guardada ou se a história não está nela [pedido: "leem a resposta guardada"]
- **B-2** — GIVEN uma sprint aberta com história dentro WHEN a sprint é fechada THEN pontos e situação vêm da conta nova pedida com `prontas.atualiza`, que começa depois do pedido e sem o limite de 1 s [pedido: "Fechar a sprint grava pontos e situação"]
- **B-3** — GIVEN a conta nova mais lenta que ESPERA_MS (1 s) WHEN a sprint é fechada THEN a conta nova que chega é usada e `arvore()` não é chamada; se a linha da conta nova falha, `arvore()` roda uma vez no pedido [pedido: "a conta nova chega na hora"]
- **B-4** — GIVEN tests/unit/agenda-na-hora.spec.ts WHEN a folha termina THEN RIT-1, RIT-2, RIT-3 e RIT-6 passam como estão, e RIT-4 e RIT-5 passam com a leitura da guardada [pedido: "As outras medidas do arquivo ficam."]

## Context
`arvoreParaGravar()` nas rotas `rituais/route.ts` e `sprints/route.ts` pede a conta nova a `runtime().prontas`. Essa fila espera só ESPERA_MS (1 s) e devolve a guardada; como a guardada não começou depois do pedido (`p.em >= chegou` falha), a rota chama `arvore(runtime().db)` na linha do servidor, que leva mais de 8 s. Os testes não pegavam isso porque, neles, a conta nova chega na hora.

A leitura (`arvoreParaLer`, em `rituais/route.ts`) já usa a resposta guardada em `runtime().naHora`. A decisão de 25/12 é que a escrita de ritual e entrar/sair faz o mesmo. Fechar a sprint é a exceção, porque grava pontos e situação e precisa da conta nova: `prontas.atualiza` (src/server/prontas.ts) põe a conta no fim da fila sem limite de espera e ela começa quando sai da fila, depois do pedido.

RIT-4 e RIT-5 exigem hoje "nunca a guardada"; por isso só passam no teste. Pela decisão de 25/12 elas mudam de propósito no mesmo commit deste contrato, e o executor não as reescreve.

## Goal
Salvar um ritual, e entrar ou sair de história da sprint, respondem com a resposta guardada sem montar a árvore aqui. Fechar a sprint usa a conta nova da linha à parte, e só monta a árvore aqui se essa linha falha. `tests/unit/agenda-na-hora.spec.ts` passa inteiro (RIT-1 a RIT-9).

## Bordas

- entrada: ações de ritual, entrar e sair com número de história, factory desconhecida 404 (eval_1)
- legado: sem resposta guardada a árvore é montada uma vez (eval_1)
- colisao: fechar usa a conta que começa depois do pedido, nunca a guardada (eval_1)
- tempo: conta nova mais lenta que ESPERA_MS; guardada vale de qualquer idade (eval_1)
- falha: conta nova rejeita ou não devolve 200 e a árvore sai no pedido uma vez (eval_1)
- real: n/a — o coordenador mede com uma cópia do banco depois da entrega

## Success Criteria

```bash
# eval_1: os tipos passam e os testes da folha (RIT-1 a RIT-9) passam
eval_1() {
  set -o pipefail
  npx tsc --noEmit 2>&1 | cat && timeout 120 npx vitest run tests/unit/agenda-na-hora.spec.ts 2>&1 | cat
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos passam e os testes RIT-1 a RIT-9 de agenda-na-hora passam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120

retry_policy:
  max_iterations: 15
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata: {}
```

## Exit Check

```bash
# Prova final: só passa se os tipos e os testes da folha passam.
eval_1
```

## Rollback Plan

Reverter o commit da folha. A rota volta a montar a árvore a cada gravação: o defeito de 7 a 15 s volta, sem perda de dados.

## Papéis
- supervisor: Helena | agentspec:architect:genai-architect
- worker: Nina | especialista-dados-ts
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none — no runtime observability required)

## Anti-Patterns
- **Don't** trocar `naHora` por `prontas` nas gravações de ritual e de entrar/sair para um teste passar — é o defeito de volta.
- **Don't** editar `tests/unit/agenda-na-hora.spec.ts` nem afrouxar um assert — o arquivo está fixo neste commit e é a prova.
- **Don't** chamar `arvore()` antes de a linha da conta nova falhar — fechar sem falha usa `atualiza`.

## Do-Not-Touch
- `src/server/prontas.ts` (não entra: `atualiza` já existe e começa depois do pedido; se parecer indispensável, parar e pedir novo contrato)
- `src/server/runtime.ts`
- `cvg/`, `tasks/`

## Open Questions
(none — fully specified)
