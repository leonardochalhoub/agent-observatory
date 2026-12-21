---
id: T-20261221-ligar-por-comando-c2
title: "ligar o executor do cvg loop ao supervisor cuja chamada de ferramenta lançou o loop da mesma folha"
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
source_note: "F12b: 155 de 175 folhas soltas foram lançadas por supervisores cujo comando registra o id da folha"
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
signed_off_at: 2026-12-21T06:02:28Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T06:07:14Z
evidence_refs: []

tests:
  paths:
    - tests/unit/ligar-por-comando.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:9fbe692fba9559bde15f4c616a99a71ee4320ad1aa0d00ea9507870f53757281
accepted_tier: 1
accepted_attempt_id: 389e2b0b-4ecf-487b-b409-6b2d4f569601
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9fbe692fba9559bde15f4c616a99a71ee4320ad1aa0d00ea9507870f53757281
acceptance_record_digest: sha256:7df1f7828591b6d9778e9114e1d69adfc0de88179f6503f3bffeb920c6042a2b
---

Papel: worker Nina | agentspec:python:python-developer; leia a definição dele e atue como tal.

# ligar o executor do cvg loop ao supervisor cuja chamada de ferramenta lançou o loop da mesma folha

## Pedido do dono
temos muitos workers soltos, e modelo não declarado. está estranho isso. sua orientação é usar um supervisor que receba tarefas e envie para workers especialistas, que podem chamar outros workers especialistas

## Ciclo anterior

- causa: o c1 (Haiku 5.5 high) chegou a GREEN na 1ª iteração (258 s), mas o gate de blast radius recusou: a seção Do-Not-Touch do spec citava `src/server/derive.ts` (o próprio arquivo de touches_paths) e o gate o leu como proibido
- correcao: Do-Not-Touch sem nenhum caminho de touches_paths; c2 reabre com o mesmo contrato e o mesmo degrau (falha de desenho, não de modelo)
- skill: fabrica-licoes, Painel: Do-Not-Touch nunca cita arquivo de touches_paths nem do teste do eval; o gate trata todo caminho citado nessa seção como proibido

## Behavior
- **B-1** — em `src/server/derive.ts`, `deriveExecutors` liga o executor do `cvg loop` (sessão Claude em `cvg-wt-*`, nem juiz nem subagente, com `task_id`) ao supervisor cuja chamada da ferramenta `Bash` lançou o loop da mesma folha: o comando contém `cvg loop` e `--issue <caminho>/T-AAAAMMDD-<folha>.md` (também dentro de `folha.py fundo <nome> -- cvg loop …`), e o id é igual ao `task_id` do executor sem o sufixo numérico final; o início do executor está entre o instante da chamada e o do resultado (sem resultado, a chamada segue em curso). A aresta é `spawn`, origem `loop`, não inferida, e a evidência cita o id da folha, nunca o resto do comando [pedido: "workers soltos"]
- **B-2** — dois supervisores ou mais com chamada que cobre o início do mesmo executor não ligam, e nenhuma outra prova (F8a, folha) desempata; chamada que começa depois do executor, folha ou ciclo diferente (`-c2` não casa com a folha sem ciclo) e comando sem `cvg loop` (o id só em `echo`) não ligam [pedido: "workers soltos"]
- **B-3** — a ordem das provas é: registro da folha, comando, depois a F8a e a folha do runs.jsonl; quando o comando liga, as outras não rodam para esse executor (a pasta do executor no resultado de outra sessão não desvia a ligação) [pedido: "supervisor que receba tarefas e envie para workers especialistas"]
- **B-4** — só o id da folha e o tempo da chamada são lidos: corpo de chamada que não é JSON ou sem `command` é ignorado sem quebrar o `derive`, e executor sem comando segue pelas provas de antes, como hoje [pedido: "modelo não declarado"]

## Context
Medido na F12b: sobram 477 executores soltos de 1233; a F12 (registro) só vale daqui em diante. O supervisor que lança o loop o faz por `cvg loop --issue cvg/tasks/<id>.md` ou por `folha.py fundo`, e a chamada fica no transcript dele com o instante. A F8a só lê o resultado da ferramenta, onde o loop não aparece; por isso nada ligava. Leitura do comando limitada ao id da folha (regra do coordenador, F12b). O `derive` já tem `ligaExecutor`, `proveExecutor` e `proveByFolha`; esta folha acrescenta a prova do comando antes delas. A chamada em segundo plano devolve na hora e o executor pode nascer depois da janela: o `fundo` roda em primeiro plano, então fica como simplificação comentada no código.

## Goal
O executor do loop aparece como worker do supervisor que o lançou sempre que a chamada que o lançou está no transcript, e fica solto, sem ligação inventada, quando há dois candidatos ou nenhum.

## Bordas
- entrada: corpo de chamada que não é JSON ou sem `command` não liga nem quebra o derive (tests/unit/ligar-por-comando.spec.ts)
- legado: executor sem comando segue pelas provas da F8a e da folha, como antes (tests/unit/ligar-executores.spec.ts)
- colisao: dois supervisores com chamada que cobre o executor não ligam (tests/unit/ligar-por-comando.spec.ts)
- tempo: chamada que começa depois do executor não liga (tests/unit/ligar-por-comando.spec.ts)
- falha: id da folha só em `echo`, sem `cvg loop`, não liga (tests/unit/ligar-por-comando.spec.ts)
- real: n/a — a contagem por projeto nos dados reais sai no relatório da F12b, medida na prévia

## Success Criteria

```bash
# eval_1: o teste novo da folha. Na base falha na asserção do caso "unico" (esperava aresta do supU, veio vazio).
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
    description: "comando do supervisor liga o executor da mesma folha; dois candidatos, fora da janela, outra folha ou ciclo, e comando sem cvg loop não ligam; o comando vence a F8a"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "guarda: testes da área seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4]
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
- ligar por nome solto de folha, por suposição ou com dois candidatos
- cor nova fixa ou texto de mensagem real em fixture

## Do-Not-Touch
- os testes existentes e o teste novo da folha, que já está escrito e não se altera

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
