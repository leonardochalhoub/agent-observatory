---
id: T-20261212-servidor
title: "Expor API, SSE, guarda de Host e Origin, CSP e observação de arquivos"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-nucleo-dados-v7]
supersedes: (none)
touches_paths:
  - next.config.ts
  - src/middleware.ts
  - src/app/api/
  - src/app/layout.tsx
  - src/app/finops/
  - src/app/ingestao/
  - src/server/watch.ts
  - src/server/runtime.ts
  - src/instrumentation.ts
  - tests/unit/watch.spec.ts
creates_paths: []
source_note: "Ordem 22. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T23:58:30Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-13T00:01:06Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:cb52d44572bb980e19be140e6655354ecff12b2329d2e83c081984c0b91623d8
---

# "Expor API, SSE, guarda de Host e Origin, CSP e observação de arquivos"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Expor API, SSE, guarda de Host e Origin, CSP e observação de arquivos. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — GIVEN o servidor de produção sobre as fixtures WHEN os evals de integração rodam THEN guarda, cabeçalhos, escuta, caminhos, vazamento e somente leitura passam. As páginas /finops e /ingestao são provisórias (a tela é de finops-docs). E-DOC é provado em finops-docs. Lacunas novas do juiz, provadas em tests/unit/watch.spec.ts: S1 mudança só do Orca que altera o grafo avisa as execuções ligadas; S2 a CLI do Orca lenta ou travada não atrasa o aviso de linha nova (até 3 s)

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npm run build && npx vitest run --exclude '**/docs.spec.ts' )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de servidor
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 300

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 60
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

Descartar as mudanças nos caminhos declarados (`git checkout`/remoção); não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude testes, gates, fixtures ou specs fora do seu escopo** — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
