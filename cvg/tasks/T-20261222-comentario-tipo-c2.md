---
id: T-20261222-comentario-tipo-c2
title: "Rascunho e decisão entram no tipo das linhas do painel"
titulo: "Rascunho e decisão entram no tipo das linhas do painel"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on:
  - T-20261222-comentario-esperando
supersedes: (none)

touches_paths:
  - src/server/painel-arquivo.ts
  - src/server/catalogo.ts
creates_paths: []
source_note: "spec 320 v1, parte 2 (rascunho, publicar e recusar; R-10 a R-13 e A-7, A-8)"
created: 2026-12-26T12:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "ok do dono na spec 320 v1 (dado novo no painel e aviso ao bot) e partes 1 aceitas (servidor e tela); a parte 2 só depois delas"
blocked_reason: (none)
security_class: (none)
source_action_item: "item 320"
tracker_ref: (none)
execution_backend: any
evidence_refs:
  - "~/.local/share/factory/specs/320/v1.md"
  - "parte 2 separada da parte 1 porque a lista de arquivos fora de tests passa de 12 se entrar junto"
tests:
  na: "testes do supervisor, commitados antes do bind: o executor não os muda"
signed_off: true
signed_off_by: dono:item-320:e4863
signed_off_at: 2026-12-26T16:16:13Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f626271c2995b2616a559ab7d09ad0fd9882ef89578d431b78fba4b17799a61e
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T16:40:10Z
accepted_tier: 1
accepted_attempt_id: 75b41558-0b45-41e5-9978-5684146d737a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f626271c2995b2616a559ab7d09ad0fd9882ef89578d431b78fba4b17799a61e
acceptance_record_digest: sha256:3890237c306e8a155602d28406b3fc0bad417e8d6ffe866847dd2179994b8a09
---

# Rascunho e decisão entram no tipo das linhas do painel

Papel: worker Bia | nextjs-developer.

## Pedido do dono
- P4 (dono, 25/12, Revisão 1, item 23): "Com ok, publica e a tarefa acaba; sem ok, fica em espera"

## Context
A junção com o painel-v1 trouxe o tipo fechado das linhas do painel (`Conteudo`, `LinhaDoPainel`), sem "rascunho" nem "decisao": os tipos não compilam.

## Ciclo anterior

- causa: o contrato não liberava o catálogo, que o painel-v1 exige para linha nova
- correcao: liberar src/server/catalogo.ts e estender o teste do catálogo
- skill: factory-licoes

## Goal
Os tipos compilam e as linhas gravadas continuam iguais.

## Behavior
- **B-1** — `Conteudo` e `LinhaDoPainel` de `src/server/painel-arquivo.ts` incluem a linha `rascunho` (quem "supervisor", tarefa, texto) e a linha `decisao` (quem "dono", tarefa, rascunho, decisao). O que se grava não muda. [pedido: "Com ok, publica e a tarefa acaba; sem ok, fica em espera"]

- **B-2** — `src/server/catalogo.ts` tem em `painel.jsonl` as entradas `rascunho` e `decisao`, com um texto para cada campo gravado. O `quem` do rascunho é "supervisor", não o `dono` das outras linhas. Os campos que `DERIVADOS` de `tests/unit/catalogo-arquivos.spec.ts` lista são `{porque, de, para}`, citando arquivo que usa o nome do campo. O `porque` do arquivo cita também o rascunho do supervisor. [pedido: "Com ok, publica e a tarefa acaba; sem ok, fica em espera"]

## Onde mexer
- Os tipos em `painel-arquivo.ts`.
- As duas entradas em `catalogo.ts`, ao lado de `comentario`.

## Bordas
- entrada: n/a — só tipos
- legado: linhas antigas leem como antes (eval_1)
- colisao: n/a — só tipos
- tempo: n/a — só tipos
- falha: n/a — só tipos
- real: a tela grava decisão pelo servidor compilado (eval_2)

## Vermelho na base
- tests/unit/comentario-rascunho.spec.ts (os tipos não compilam)

## Success Criteria

```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck || return 1
  npx vitest run tests/unit/comentario-rascunho.spec.ts tests/unit/comentario-decisao.spec.ts tests/unit/comentario-rotas.spec.ts tests/unit/catalogo-arquivos.spec.ts tests/unit/catalogo-escritores.spec.ts
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return 1
  git checkout -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/comentario-com-ok.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e linhas do painel"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 100
  - id: eval_2
    description: "tela publica e não publica"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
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
```

## Papéis
- supervisor: Teo | agentspec:architect:the-planner
- worker: Bia | nextjs-developer
- juiz: Vera | agentspec:python:code-reviewer

## Open Questions
(nenhuma)

## Rollback Plan
Reverter os dois arquivos.

## Observability Hooks
(none)

## Anti-Patterns
- mudar o teste para passar

## Do-Not-Touch
- `tests/**`, `src/components/**`, `cvg/**` (exceto esta folha)
