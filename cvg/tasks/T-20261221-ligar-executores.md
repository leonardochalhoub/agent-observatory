---
id: T-20261221-ligar-executores
title: "ligar o executor do cvg loop ao supervisor pelo registro, pela folha e pelas provas da F8a"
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
  - src/server/adapters/fabrica.ts
  - src/server/label.ts
  - tests/unit/ligar-executores.spec.ts
creates_paths: []
source_note: "F12: 216 de 300 execuções recentes são executores soltos"
created: 2026-12-21T04:56:02Z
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
signed_off_at: 2026-12-21T04:56:50Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T05:05:18Z
evidence_refs: []

tests:
  paths:
    - tests/unit/ligar-executores.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:80de28f823278218fc452f7bd9a740c8ced7c3e1ab3363dfc6db30524989dd68
accepted_tier: 1
accepted_attempt_id: 00b19e23-d60a-4c73-ab83-f5e7bcae0416
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:80de28f823278218fc452f7bd9a740c8ced7c3e1ab3363dfc6db30524989dd68
acceptance_record_digest: sha256:cdf484605942fa93ddf23b6e1ab28125ae97c208c3d0fb0b41f76ea4d591e908
---

Papel: worker Nina | agentspec:python:python-developer; leia a definição dele e atue como tal.

# ligar o executor do cvg loop ao supervisor pelo registro, pela folha e pelas provas da F8a

## Pedido do dono
temos muitos workers soltos, e modelo não declarado. está estranho isso. sua orientação é usar um supervisor que receba tarefas e envie para workers especialistas, que podem chamar outros workers especialistas

## Behavior
- **B-1** — o adapter da Fábrica grava, para cada linha de `factory/runs.jsonl` que tem `supervisor_sessao` ou `executores`, um evento `registro` (nome `registro`, corpo JSON `{supervisor_sessao, executores}`) no supervisor da folha; `derive` liga o supervisor `supervisor_sessao.claude` (sessão Claude de mesmo id externo) a cada executor de `executores`, achado pelo id em `sessao` e, sem ele, pela única sessão com `cwd` igual a `pasta`, com aresta `spawn` de origem `loop`, não inferida [pedido: "um supervisor que receba tarefas e envie para workers especialistas"]
- **B-2** — executor que o registro atribui a dois supervisores diferentes não liga; registro que nomeia supervisor sem sessão no banco é ignorado; executor com registro que o liga não passa pelas outras provas [pedido: "workers soltos"]
- **B-3** — sem registro, `derive` casa o `task_id` do executor (sem o sufixo numérico e sem `-cN`/`-d`) com a folha de uma linha da Fábrica e liga ao único supervisor Claude, fora de `cvg-wt-*`, com `cwd` no repositório dessa linha (o próprio, uma pasta dele ou `/orca/workspaces/<nome do repositório>/`) cuja janela cobre a do executor; aresta inferida; dois candidatos ou nenhum não ligam [pedido: "workers soltos"]
- **B-4** — a prova da F8a (resultado de ferramenta) e a da folha valem juntas: se apontam supervisores diferentes não liga; se coincidem liga uma vez com a evidência da F8a [pedido: "workers soltos"]
- **B-5** — executor ligado mostra o repositório do supervisor em vez de "cópia temporária": `derive` grava no `project` do executor o repositório do supervisor, e `repoOf` devolve esse projeto para `cwd` `cvg-wt-*` quando ele não é uma pasta `cvg-wt-*`; executor solto segue "cópia temporária" [pedido: "modelo não declarado"]

## Context
Medido na F12: 216 das 300 execuções recentes são executores soltos; 155 de 175 folhas foram lançadas por supervisores despachados pelo Orca, mas nada registra o pai no nascimento. A folha registro-liga (fábrica PR 100) grava `supervisor_sessao` e `executores` no medidor; os dados antigos não têm. Nos dados reais desta máquina só 60 dos executores soltos têm folha casável nos repositórios configurados; os outros dependem de repositório fora de `factory_repos` ou de executor Codex. Nenhum comando é lido: só resultados de ferramenta, o registro e as janelas. Protótipo descartável provou os testes. **Testes antigos que a folha contradiz, já migrados:** `tests/unit/exec-lista.spec.ts` "projeto curto" (a linha do executor solto passa a usar o projeto real da pasta `cvg-wt-*`; nenhuma asserção de dado removida). Os totais do FinOps não mudam (a soma não depende da árvore); só o agrupamento por projeto move custo de "cópia temporária" para o repositório do supervisor. `derive-espacado` DE-2 é instável na suíte completa e passa sozinho.

## Goal
O executor do loop aparece como worker do supervisor que o lançou sempre que o registro, a folha ou a prova provam isso, e fica solto, sem ligação inventada, quando não provam.

## Bordas
- entrada: `supervisor_sessao` ausente ou executores vazios não geram evento nem ligação (tests/unit/ligar-executores.spec.ts)
- legado: linha antiga do runs.jsonl sem os campos segue como antes; executor-cvg e especialista-cvg seguem verdes (tests/unit/executor-cvg.spec.ts)
- colisao: dois supervisores no registro ou dois candidatos na janela não ligam (tests/unit/ligar-executores.spec.ts)
- tempo: supervisor cuja janela não cobre o executor não liga pela folha; liga pelo registro (tests/unit/ligar-executores.spec.ts)
- falha: corpo do evento `registro` que não é JSON é ignorado sem quebrar o derive (eval_2)
- real: n/a — a contagem nos dados reais sai no relatório da F12, medida na prévia

## Success Criteria

```bash
# eval_1: o teste novo da folha
eval_1() {
  test -f tests/unit/ligar-executores.spec.ts && npx vitest run tests/unit/ligar-executores.spec.ts
}
# eval_2: guarda da área (a base já cumpre; contradiz só o "projeto curto" migrado)
eval_2() {
  npx vitest run tests/unit/executor-cvg.spec.ts tests/unit/especialista-cvg.spec.ts tests/unit/fabrica.spec.ts tests/unit/exec-lista.spec.ts tests/unit/tipo-juiz.spec.ts tests/unit/dispatch.spec.ts tests/unit/tree.spec.ts tests/unit/finops-projetos.spec.ts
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
    description: "registro, folha com janela, F8a e discordância ligam ou não ligam como esperado; repositório real no executor ligado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "guarda: testes da área seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5]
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

Reverter `derive.ts`, o adapter e `label.ts`; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- ligar por texto de comando ou por suposição de nome: só registro, folha com janela única ou resultado de ferramenta
- cor nova fixa ou texto de mensagem real em fixture

## Do-Not-Touch
- `tests/unit/executor-cvg.spec.ts`, `especialista-cvg.spec.ts`, `exec-lista.spec.ts` e demais testes existentes

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
