---
id: T-20261215-reconexao-p8-c2
title: "Reconexão P8: o teste espera a conexão nova antes do open"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - tests/e2e/reconexao.spec.ts
creates_paths: []
source_note: "(none)"
tests:
  paths:
    - tests/e2e/reconexao.spec.ts
created: 2026-12-15T08:06:59Z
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
execution_backend: claude
signed_off: true
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T08:22:29Z
evidence_refs: []
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T08:15:02Z
signed_off_sig: hmac-sha256-v3:705d1b9b:49797a20e0bba340af25494157f8116c0fece9333d4d417e119f17b93a5280b3
accepted_tier: 1
accepted_attempt_id: 9b8ad8b1-ed7a-4594-b8a1-2911ed34408c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:49797a20e0bba340af25494157f8116c0fece9333d4d417e119f17b93a5280b3
acceptance_record_digest: sha256:52d0b9f426ca3866e55e237c82b2a6d33fde785d6ef6739628f21c0f4953aeb4
---

# "Reconexão P8: o teste espera a conexão nova antes do open"

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Lia | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o aceite recusou o handoff: o spec c1 deixou o comentário do modelo na linha `execution_backend`, que o selo leu como parte do valor.
- correcao: spec c2 sem comentário em linha de frontmatter; teste commitado só depois do bind.
- skill: fabrica-licoes, proposta no relatório da T4 (o `preflight` recusa comentário inline em `execution_backend`; não editei a skill, por ordem da tarefa).

## Goal

O teste `P8` de `tests/e2e/reconexao.spec.ts` passa 20 de 20 com a CPU saturada, sem afrouxar nenhuma asserção. A entrega é o próprio teste (escrito pelo supervisor, sem executor).

---

## Context

- Causa: o cliente (`src/components/data.ts`, `cai`) fecha a conexão no `error` e só cria a nova depois de `esperaDe(0)` = 1 s. O teste dispara `open` em `window.__live`, que ainda é a conexão velha se a linha ruim foi ingerida em menos de 1 s: `fonte !== s` ignora o evento e o número não atualiza. Sob carga o e2e completo cai nesse caso; sozinho quase nunca.
- Correção: o `fakeLive` conta as conexões criadas e o P8 espera por uma conexão nova (evento, não tempo) antes de dispará-la.

---

## Pedido do dono

"E-LIVE e `reconexao` ficam verdes em 3 rodadas seguidas do e2e completo."
"Teste instável tem a causa achada e o isolamento corrigido. Nunca se afrouxa nem se pula uma asserção."

---

## Behavior

- **B-1** [pedido: "Nunca se afrouxa nem se pula uma asserção"] — P8 passa em 20 de 20 repetições com a CPU saturada, com as mesmas asserções.

### B-n → teste

| B | Teste |
|---|---|
| B-1 | `tests/e2e/reconexao.spec.ts` (P8), eval_1 |

### Tabela de casos

| Caso | Situação | Esperado |
|---|---|---|
| T1 | linha ruim ingerida antes de 1 s após o `error` | `open` só sai depois da conexão nova; a Ingestão mostra before+1 |
| T2 | linha ruim ingerida depois de 1 s | idem (já passava) |
| T3 | desconectado | o número NÃO muda antes do `open` (asserção mantida) |

---

## Bordas

- entrada: n/a — sem entrada nova
- legado: n/a — só um teste
- colisao: n/a — porta própria por teste (fixture `start`)
- tempo: o relógio de 1 s da reconexão (T1, T2, eval_1)
- falha: n/a — o teste de falha da Ingestão é D2 (inalterado)
- real: n/a — conferido com o e2e completo

---

## Success Criteria

```bash
eval_1() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && test -f tests/e2e/reconexao.spec.ts && npm run build >/dev/null 2>&1 \
    && { pids=""; for i in $(seq 1 16); do (timeout 200 sh -c 'while :; do :; done' >/dev/null 2>&1 &) ; done; \
         flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/reconexao.spec.ts -g "P8" --repeat-each=20 --workers=4 --max-failures=1; })
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: P8 20 de 20 sob carga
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
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 25
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata: {}
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

1. `git checkout -- tests/e2e/reconexao.spec.ts`
2. marcar a folha como `parked`

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't afrouxar nem pular asserção** — a causa é do isolamento.
- **Don't usar `waitForTimeout`** — espera por evento.

---

## Do-Not-Touch

- src/
- cvg/
- .cvg/
- factory/

---

## Open Questions

(none — this task is fully specified)
