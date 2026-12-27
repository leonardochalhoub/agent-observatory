---
id: T-20261227-percurso-registro-420
title: "gravar cada marco da pergunta do Teste Simples enquanto ela anda"
titulo: "Gravar cada passo da pergunta do Teste Simples enquanto ela anda"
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
  - src/server/teste-simples.ts
  - src/app/api/teste-simples/route.ts
creates_paths:
  - tests/unit/teste-simples-percurso.spec.ts
source_note: "tarefa 420 (cópia de teste da 390), requisito R-19; o teste é escrito antes do bind e não muda no laço"
created: 2026-12-27T15:25:00Z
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
    - tests/unit/teste-simples-percurso.spec.ts
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-27T15:19:59Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e8cc1178ff944738aed6333801f376c183249209bae2a38a74d964b8e6e84045
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T15:30:00Z
accepted_tier: 1
accepted_attempt_id: 6baf45c5-a6d4-436d-ad54-0b6d39640cd2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e8cc1178ff944738aed6333801f376c183249209bae2a38a74d964b8e6e84045
acceptance_record_digest: sha256:02c30f20bce002cafae5722a7f9a099af3dd359b2c2f9b2c92bbe81cd336fbde
---
Papel: worker Lia | especialista-dados-ts.

## Pedido do dono
"Teste Simples DEVE mostrar o mapa da Factory com a pergunta andando etapa por etapa, pelos registros reais"

## Behavior
- **B-1** — GIVEN uma pergunta em andamento WHEN o Dispatch do SUPERVISOR fica conhecido, e logo depois de cada mudança seguinte no laço (`supervisorMs` marcado, Dispatch do WORKER identificado, `primeiroWorkerMs` marcado, resposta lida), THEN `executaPergunta` chama `p.aoAndar?.(cópia independente do registro)`, sem repetir cópia igual à anterior; um erro lançado por `aoAndar` é ignorado e o fluxo segue. [pedido: "pergunta andando etapa por etapa"]
- **B-2** — GIVEN a rota POST WHEN ela chama `executaPergunta` THEN passa `aoAndar` que grava a cópia no histórico com a mesma `grava`, de modo que o GET em andamento já devolve o marco provado. [pedido: "pelos registros reais"]
- **B-3** — GIVEN uma falha no meio WHEN o fluxo termina THEN os marcos já provados continuam no registro e o que não foi provado segue `null`. [pedido: "pelos registros reais"]

## Context
`src/server/teste-simples.ts` monta o registro em memória e a rota só o grava no começo e no fim. A mudança é pequena: um campo opcional `aoAndar` no parâmetro de `executaPergunta`, uma função local que compara o JSON do registro com o último enviado, chamada depois de gravar `registro.supervisor.dispatch` e logo depois de cada um dos outros quatro pontos de B-1, e `aoAndar: grava` na rota. Não muda o formato do registro, o pedido enviado ao SUPERVISOR nem os marcadores. Não acrescente campo novo.

## Goal
O histórico local ganha uma linha a cada marco provado, enquanto a pergunta anda.

## Bordas
- entrada: n/a — nenhuma entrada nova
- legado: eval_1 — os testes atuais do Teste Simples seguem verdes
- colisao: n/a — a rota já roda uma pergunta por vez
- tempo: eval_1 — hora só sai de `em` mais o tempo medido
- falha: tests/unit/teste-simples-percurso.spec.ts — erro em `aoAndar` e worker que falha
- real: n/a — Orca de mentira; a pergunta real é conferida na tela

## Vermelho na base
`tests/unit/teste-simples-percurso.spec.ts`: os quatro casos falham porque a base não tem `aoAndar`; é o que a folha conserta.

## Success Criteria

```bash
# eval_1: tipos e testes do Teste Simples
eval_1() {
  test -f tests/unit/teste-simples-percurso.spec.ts && npm run typecheck && npx vitest run tests/unit/teste-simples-percurso.spec.ts && npx vitest run tests/unit/teste-simples-orca.spec.ts tests/unit/teste-simples-pergunta.spec.ts tests/unit/teste-simples-desligado.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e testes dos marcos gravados durante a pergunta"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 10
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

Reverter o commit: o histórico volta a ter só a linha do começo e a do fim.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Caio | agentspec:test:test-generator
- worker: Lia | especialista-dados-ts
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar o teste para ele passar
- gravar hora ou marco sem prova

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
