---
id: T-20261214-juiz-faltando-r
title: "Juiz do cvg loop ligado a quem o chamou, pelo registro"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/server/derive.ts
  - src/lib/graph-layout.ts
  - tests/unit/juiz-faltando.spec.ts
creates_paths: []
source_note: "Pedido do dono em 2026-12-14: na execução vista faltou o juiz."
created: 2026-12-14T11:22:21Z
signed_off: true
accepted: true
evidence_refs: []
tags: [v1]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T12:31:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e2c1e451933c00cbe1d0272c0cbd2fb958ffe8532587a4f526c93160ace687b3
accepted_by: leochalhoub
accepted_at: 2026-12-14T13:06:43Z
accepted_tier: 1
accepted_attempt_id: 9b1bd2b1-2226-4ff6-add3-4d2d036ea288
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e2c1e451933c00cbe1d0272c0cbd2fb958ffe8532587a4f526c93160ace687b3
acceptance_record_digest: sha256:510406b5d89f4f37e06e028390d00ecd1c3d465c12937bc9a77e7f16ff96f74f
---

# "Juiz do cvg loop ligado a quem o chamou, pelo registro"

> **Why:** o juiz do `cvg loop` roda na pasta `cvg-wt-*` do executor e ficava sem marca e sem ligação.

---

## Goal

Os comportamentos abaixo passam no Exit Check e o juiz não refuta. O teste `tests/unit/juiz-faltando.spec.ts` já existe e define o contrato.

---

## Context

`src/server/derive.ts` (`isJudge`, `deriveJudges`) marca juízes e liga pelo parecer impresso num resultado. `src/lib/graph-layout.ts` desenha a seta de avaliação. Referência (implementação anterior, julgada UPHELD): `git show ea58c97:src/server/derive.ts` e `git show ea58c97:src/lib/graph-layout.ts`.

---

## Pedido do dono

"neste exemplo faltou o juiz. Confirme pelo registro quais são juízes e ligue cada uma a quem a chamou (juiz acima do chamador, nunca filho, nunca sozinho), com evidência; o que não der para provar fica sem ligar. Prefira dado registrado (pasta do worktree, id da folha, horário) a interpretar comando de shell."

---

## Behavior

"Resultado" = corpo de `tool_result` de sessão que não é juiz. "Cobre" = a chamada começou até o início do juiz e o resultado voltou depois do fim dele. Nenhum comando é lido.

- **B-1** [pedido: "Confirme pelo registro quais são juízes"] — além da pasta `cvg-judge-*` (regra atual), é juiz a sessão Codex cujo primeiro pedido do usuário começa com `You are an adversarial verifier.` e contém `You are reviewing a change for task `, em qualquer pasta. Sessão Codex em `cvg-wt-*` sem esse pedido não é juiz. Juiz sai da lista e das outras ligações inferidas, como hoje.
- **B-2** [pedido: "ligue cada uma a quem a chamou"] — primeiro vale o parecer impresso (regra atual, intacta). Sem chamador único por ele, e tendo o juiz veredito e pasta `cvg-wt-*`, tentam-se em ordem as provas abaixo, só com resultados de sessões cuja pasta não está dentro dessa `cvg-wt-*`. Cada prova: nenhuma sessão = tenta a próxima; uma = liga (`spawn`) e para; duas ou mais = sem ligação e para. Se o parecer apontou várias candidatas, o ligado tem de ser uma delas.
  1. resultado que cobre o juiz e nomeia a pasta `cvg-wt-<nome>` inteira (seguida de fim ou de caractere que não é letra, número, `_` nem `-`): provada.
  2. resultado, devolvido depois do início do juiz, com linha do próprio loop sobre essa pasta, no começo da linha (`isolation: worktree <dir>`, `worktree KEPT for inspection: <dir>`, `  git -C <repo> worktree remove --force <dir>`): inferida.
  3. resultado que cobre o juiz, nomeia o id da folha (o `T-...` do nome da pasta, sem sufixo colado) e traz `CHECK_VERIFY=<veredito do juiz>` ou `TASK_LOOP=`: inferida.
- **B-3** [pedido: "com evidência"] — a aresta grava em `evidence` qual prova valeu, em português; inferida fica marcada `inferred`.
- **B-4** [pedido: "juiz acima do chamador, nunca filho, nunca sozinho"] — no grafo o juiz continua na camada de cima e a seta de avaliação vai para quem o chamou (origem da aresta `spawn` até o juiz); sem essa aresta, segue como hoje (supervisor).

---

## Bordas

- entrada: juiz sem veredito legível não liga (tests/unit/juiz-sessao.spec.ts)
- legado: reler refaz as arestas sem duplicar (tests/unit/juiz-faltando.spec.ts)
- colisao: duas sessões na mesma prova; pasta e id de folha parecidos (tests/unit/juiz-faltando.spec.ts)
- tempo: virada de ano; resultado anterior ao juiz não conta (tests/unit/juiz-faltando.spec.ts)
- falha: sem prova, ou veredito diferente no resultado = sem ligação (tests/unit/juiz-faltando.spec.ts)
- real: banco local conferido antes do merge, só contagens (eval_1)

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npm run build && npx vitest run )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: typecheck, build e vitest inteiro
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Reverter o merge do PR desta folha.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl`.

---

## Anti-Patterns

- **Só dado sintético em fixtures; não altere os testes.**
- **Não leia comando shell para decidir ligação.**
- **Não faça commit, push nem remoto.**

---

## Do-Not-Touch

- tests/, factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
