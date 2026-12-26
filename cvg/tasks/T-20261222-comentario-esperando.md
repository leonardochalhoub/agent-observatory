---
id: T-20261222-comentario-esperando
title: "Rascunho diz Esperando seu ok, como o quadro"
titulo: "Rascunho diz Esperando seu ok, como o quadro"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on:
  - T-20261222-comentario-com-ok-c2
supersedes: (none)

touches_paths:
  - src/i18n/comentario.json
  - src/components/Conversa.tsx
  - README.pt-BR.md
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
signed_off_at: 2026-12-26T15:18:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5e196e0e20ade87653c24ffbf32d89e0d1584a665467416a7f493f87ba98e807
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T15:26:36Z
accepted_tier: 1
accepted_attempt_id: b29ea5b6-3fb8-4cdf-bb7e-40b748d18aa9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5e196e0e20ade87653c24ffbf32d89e0d1584a665467416a7f493f87ba98e807
acceptance_record_digest: sha256:58a362c9dee7a21b449231c0c7952df6a837ebd88b4fd38a80834c6fac2d64ef
---

# Rascunho diz "Esperando seu ok", como o quadro

Papel: worker Bia | nextjs-developer.

## Pedido do dono
- P4 (dono, 25/12, Revisão 1, item 23): "Com ok, publica e a tarefa acaba; sem ok, fica em espera"

## Context
Uma regra do painel-v1 (NU-2) chama o estado de "Esperando" e proíbe "Aguardando" nas tabelas de texto.

## Goal
O rascunho diz "Esperando seu ok".

## Behavior
- **B-1** — O rótulo do rascunho sem decisão é "Esperando seu ok" (espanhol "Esperando tu ok", inglês "Waiting for your OK", como hoje), em `src/i18n/comentario.json`, `Conversa.tsx` e README.pt-BR.md. Nenhuma tabela de `src/i18n` tem a palavra "Aguardando" (`tests/unit/numero-na-lista.spec.ts`, NU-2). [pedido: "sem ok, fica em espera"]

## Onde mexer
- Trocar a chave e os dois usos. Nada mais muda.

## Bordas
- entrada: n/a — texto fixo
- legado: rascunho já gravado mostra o rótulo novo (eval_2)
- colisao: a chave nova não existe em outra tabela (eval_1, idioma.spec.ts)
- tempo: n/a — sem tempo
- falha: n/a — sem chamada
- real: nenhum `orca` de verdade (eval_2)

## Vermelho na base
- tests/unit/numero-na-lista.spec.ts

## Success Criteria

```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck || return 1
  npx vitest run tests/unit/numero-na-lista.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/docs.spec.ts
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
    description: "tipos, NU-2 e textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 100
  - id: eval_2
    description: "tela do rascunho com o rótulo novo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 2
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
- A spec 320 (R-11) escreve "Aguardando seu ok"; o dono decide no pull request se quer manter a regra do quadro.

## Rollback Plan
Reverter os três arquivos.

## Observability Hooks
(none)

## Anti-Patterns
- mudar o teste para passar

## Do-Not-Touch
- `tests/**`, `src/server/**`, `cvg/**` (exceto esta folha)
