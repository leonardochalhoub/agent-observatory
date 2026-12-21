---
id: T-20261221-comando-variavel
title: "o id da folha no comando do supervisor pode vir numa variável do mesmo comando"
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
source_note: "F12b: só 54 de 436 executores soltos têm comando com id na janela; supervisores passam o spec por variável (--issue $S)"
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
signed_off_at: 2026-12-21T06:19:55Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T06:22:59Z
evidence_refs: []

tests:
  paths:
    - tests/unit/ligar-por-comando.spec.ts
acceptance_record_digest: sha256:6363e04fc7f6a4efe02768c1f9d1d952bc20a884bee7cc21675baac78415460f
signed_off_sig: hmac-sha256-v3:705d1b9b:f0ed43021d13516eb4769ccfd49a8dd790f2350672bb3aa810c70565449a6daa
accepted_tier: 1
accepted_attempt_id: a0753c5f-a695-4950-be46-9063a916ea4f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f0ed43021d13516eb4769ccfd49a8dd790f2350672bb3aa810c70565449a6daa
---

Papel: worker Nina | agentspec:python:python-developer; leia a definição dele e atue como tal.

# o id da folha no comando do supervisor pode vir numa variável do mesmo comando

## Pedido do dono
temos muitos workers soltos, e modelo não declarado. está estranho isso. sua orientação é usar um supervisor que receba tarefas e envie para workers especialistas, que podem chamar outros workers especialistas

## Behavior
- **B-1** — em `proveByComando` (`src/server/derive.ts`), a chamada Bash que lança o loop é a de um comando que contém `cvg loop` e traz o id da folha do executor (o `task_id` sem o sufixo numérico) como palavra inteira em qualquer lugar do comando, não só logo depois de `--issue`: `S=cvg/tasks/<id>.md; … cvg loop --issue "$S"` liga como `--issue cvg/tasks/<id>.md`; a janela, o candidato único, a ordem das provas e o `echo` sem `cvg loop` seguem como estão e a evidência não carrega o comando [pedido: "workers soltos"]
- **B-2** — id de outra folha ou de outro ciclo (`-c2` contra a folha sem ciclo) no comando continua sem ligar [pedido: "workers soltos"]

## Context
A folha ligar-por-comando (PR 206) exigia `--issue <caminho>/<id>.md`. Nos dados reais, 436 executores seguem soltos e só 54 têm um comando `cvg loop` com o id na janela; os supervisores guardam o spec numa variável (`S=…; … --issue "$S"`), que a regra antiga não lê. O teste `tests/unit/ligar-por-comando.spec.ts` ganhou o caso `variavel` (falha na base: aresta esperada e nenhuma achada).

## Goal
O executor do loop liga ao supervisor que lançou o comando mesmo quando o spec vai por variável.

## Bordas
- entrada: comando com `cvg loop` e o id só dentro de variável liga (tests/unit/ligar-por-comando.spec.ts)
- legado: os casos já cobertos pela folha anterior seguem verdes (tests/unit/ligar-por-comando.spec.ts)
- colisao: dois supervisores na janela seguem sem ligar (tests/unit/ligar-por-comando.spec.ts)
- tempo: chamada fora da janela segue sem ligar (tests/unit/ligar-por-comando.spec.ts)
- falha: id só em `echo`, sem `cvg loop`, segue sem ligar (tests/unit/ligar-por-comando.spec.ts)
- real: n/a — a contagem nos dados reais sai no relatório da F12b

## Success Criteria

```bash
# eval_1: o teste da folha. Na base falha na asserção do caso "variavel" (esperava aresta do supY, veio vazio).
eval_1() {
  test -f tests/unit/ligar-por-comando.spec.ts && npx vitest run tests/unit/ligar-por-comando.spec.ts
}
# eval_2: guarda da área (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/ligar-executores.spec.ts tests/unit/executor-cvg.spec.ts tests/unit/especialista-cvg.spec.ts tests/unit/fabrica.spec.ts tests/unit/exec-lista.spec.ts tests/unit/tipo-juiz.spec.ts tests/unit/dispatch.spec.ts tests/unit/tree.spec.ts tests/unit/finops-projetos.spec.ts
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
    description: "id da folha em variável do comando liga; os casos da folha anterior seguem iguais"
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
- ligar com dois candidatos
- cor nova fixa ou texto de mensagem real em fixture

## Do-Not-Touch
- os testes existentes e o teste da folha, que já está escrito e não se altera

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
