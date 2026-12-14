---
id: T-20261213-grafo-tela
title: "Tela do grafo da execução"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/app/page.tsx
  - src/components/Graph.tsx
  - src/components/Runs.tsx
  - tests/e2e/grafo-tela.spec.ts
creates_paths:
  - src/components/Graph.tsx
  - src/components/Runs.tsx
  - tests/e2e/grafo-tela.spec.ts
source_note: "Ordem 28. Aprovado pelo dono em 2026-12-12."
created: 2026-12-13T23:25:00Z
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
signed_off_at: 2026-12-14T00:04:33Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fbd0fd027507f76c33baa399b780891475fa4e83cdf39f0aeddb7ed4a1281b23
accepted_by: leochalhoub
accepted_at: 2026-12-14T00:05:17Z
accepted_tier: 1
accepted_attempt_id: f7d98e0e-b5c6-4d73-9d64-c00a7c1b9616
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fbd0fd027507f76c33baa399b780891475fa4e83cdf39f0aeddb7ed4a1281b23
acceptance_record_digest: sha256:1eab708ee6911801586eb8c6d320a6831edb69423a448064ff046a96cbc3a687
---

# "Tela do grafo da execução"

> **Why:** o dono quer ver o grafo da execução na tela.

---

## Goal

Abrir uma execução e ver o grafo dos agentes. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Usa `src/lib/graph-layout.ts` (já julgado) e a API existente. Busca, filtros e selos são da folha exec-lista; o componente único de 30 linhas é da lista-30; cabeçalho de juízes por ledger, zoom e cartão são folhas próprias. Julgue só este diff.

---

## Behavior

- **B-1** — A página inicial lista as execuções que podem ser abertas (principais e supervisores da Fábrica), no máximo 30 visíveis e o resto recolhido com a contagem; cada uma leva a `/?run=<id>`.
- **B-2** — `/?run=<id>` desenha um nó por agente da execução, nas posições de `layoutGraph` (juízes em cima, supervisor, workers, sub-workers), sem agrupar, com cabeçalho "1 supervisor, N workers, M juízes". Juiz só aparece ligado. Modelo ou custo ausente aparece como "não registrado".
- **B-3** — Delegação, passagem de tarefa e avaliação se distinguem por texto e traço, sem depender de cor. Só abre id que a lista mostra: `?run=` vazio, malformado, inexistente ou de execução não listada (juiz, executor, filho) mostra "Execução não encontrada", sem grafo.

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx playwright test tests/e2e/grafo-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de grafo-tela
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 90

retry_policy:
  max_iterations: 2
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

- **Não mude os testes já escritos; corrija o código**. Não mude testes, gates, fixtures ou specs fora do seu escopo — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
