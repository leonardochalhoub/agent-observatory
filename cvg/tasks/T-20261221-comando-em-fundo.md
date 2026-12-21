---
id: T-20261221-comando-em-fundo
title: "o comando do loop em segundo plano liga o executor que nasce até 30 min depois"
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
  - src/server/derive.ts
  - tests/unit/ligar-por-comando.spec.ts
creates_paths: []
source_note: "F12b: 87 executores soltos têm o comando do loop com o id, mas em segundo plano (a chamada devolve em ~2 s); mediana 130 s até o executor nascer"
created: 2026-12-21T05:53:55Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T07:20:36Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T07:23:54Z
evidence_refs: []

tests:
  paths:
    - tests/unit/ligar-por-comando.spec.ts
acceptance_record_digest: sha256:a0cda0a07b15f323170981a43331e4ac54b988152fdb5321c8c7528cfb41e0ff
signed_off_sig: hmac-sha256-v3:705d1b9b:bc4118c42c991d34c2249fa59ce6486b5fec1b6f9951526a6157890d73aadc5a
accepted_tier: 1
accepted_attempt_id: 230aa76c-b3b9-440d-8b95-e4518078e373
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bc4118c42c991d34c2249fa59ce6486b5fec1b6f9951526a6157890d73aadc5a
---

Papel: worker Nina | agentspec:python:python-developer; leia a definição dele e atue como tal.

# o comando do loop em segundo plano liga o executor que nasce até 30 min depois

## Pedido do dono
temos muitos workers soltos, e modelo não declarado. está estranho isso. sua orientação é usar um supervisor que receba tarefas e envie para workers especialistas, que podem chamar outros workers especialistas

## Behavior
- **B-1** — em `proveByComando` (`src/server/derive.ts`), o fim da janela de uma chamada Bash com `cvg loop` e o id da folha é o maior entre o instante do resultado e o da chamada mais 30 minutos (sem resultado, a chamada segue em curso): o loop lançado em segundo plano (`nohup … &`, `run_in_background`) devolve em segundos e o executor nasce depois; o candidato único, a ordem das provas, o `echo` sem `cvg loop` e a evidência sem o comando seguem como estão [pedido: "workers soltos"]
- **B-2** — executor que nasce mais de 30 minutos depois da chamada, ou de outra folha ou ciclo, segue sem ligar [pedido: "workers soltos"]

## Testes antigos
Nenhum teste existente contradiz a folha (unidade 459/459 no protótipo). O caso `fora` do teste da folha anterior (chamada que começa depois do executor) segue sem ligar.

## Context
Medido na F12b: 87 executores soltos têm um comando `cvg loop` com o id da folha, mas lançado em segundo plano: o resultado volta em ~2 s e o executor nasce depois (mediana 130 s, máximo 2383 s), fora da janela exata da folha anterior. Nas 300 mais recentes, 20 ligam com a janela de 30 minutos. Os demais soltos recentes (261) foram lançados por scripts auxiliares sem o id no comando; ficam soltos, sem ligação inventada. Simplificação: 30 minutos fixos (upgrade: ler o fim do processo em segundo plano).

## Goal
O executor do loop lançado em segundo plano liga ao supervisor que o lançou.

## Bordas
- entrada: n/a — mesma leitura da folha anterior (só o id da folha e o tempo)
- legado: os casos da folha anterior seguem iguais (tests/unit/ligar-por-comando.spec.ts)
- colisao: dois supervisores na janela seguem sem ligar (tests/unit/ligar-por-comando.spec.ts)
- tempo: executor que nasce 31 min depois da chamada não liga; o que nasce em segundos depois de uma chamada de 2 s liga (tests/unit/ligar-por-comando.spec.ts)
- falha: id só em `echo`, sem `cvg loop`, segue sem ligar (tests/unit/ligar-por-comando.spec.ts)
- real: n/a — a contagem nos dados reais sai no relatório da F12b

## Success Criteria

```bash
# eval_1: o teste da folha. Na base falha na asserção do caso "fundo" (esperava aresta do supG, veio vazio).
eval_1() {
  test -f tests/unit/ligar-por-comando.spec.ts && npx vitest run tests/unit/ligar-por-comando.spec.ts
}
# eval_2: guarda da área (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/ligar-executores.spec.ts tests/unit/executor-cvg.spec.ts tests/unit/especialista-cvg.spec.ts tests/unit/fabrica.spec.ts tests/unit/exec-lista.spec.ts tests/unit/tipo-juiz.spec.ts tests/unit/dispatch.spec.ts tests/unit/tree.spec.ts tests/unit/fabrica-absorvido.spec.ts
}
# eval_3: tipos
eval_3() {
  npm run typecheck
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "comando do loop em segundo plano liga o executor que nasce até 30 min depois; depois disso, ou de outra folha, não liga"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "guarda: testes da área seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
  - id: eval_3
    description: "guarda: typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
eval_3
```

## Rollback Plan

Reverter `derive.ts`; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- ler do comando mais que o id da folha, ou guardar o comando na evidência
- ligar com dois candidatos ou além da janela
- cor nova fixa ou texto de mensagem real em fixture

## Do-Not-Touch
- os testes existentes e o teste da folha, que já está escrito e não se altera

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
