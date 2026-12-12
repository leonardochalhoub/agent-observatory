---
id: T-20261212-evals-servidor-v3
title: "Evals do servidor contra a lista fechada de propriedades (substitui v2, aceite revogado)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-fixtures-oraculo-v3]
supersedes: (none)
touches_paths:
  - tests/unit/
  - tests/integration/
creates_paths: []
source_note: "Ordem 7. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T18:05:29Z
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
signed_off_at: 2026-12-12T18:05:40Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:5cc8b7f060f42f7cc61caf1b0c2c28bb5edb05a51df21baec46fb8604165af90
---

# "Evals do servidor contra a lista fechada de propriedades (substitui v2, aceite revogado)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Evals do servidor contra a lista fechada de propriedades (substitui v2, aceite revogado). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Lista fechada de propriedades (cada uma precisa ser provada por um teste que falha com a implementação errada): P1 SSE: o evento `change` traz data {ts, runIds:number[]} (CONTRACT emendado); após o append, o teste exige um evento completo cujo runIds contém o id da execução alterada, e exige nenhum evento com runIds não vazio em 12 s de ociosidade antes do append (emissor periódico falha). P2 E-SEC-2 procura segredos no stream inteiro e o marcador da linha nova nas respostas servidas. P3 E-FIN-SUM confere chaves e parcelas de byAgent também em F-TIME, por período (dia, semana, mes, 6meses, intervalo), contra valores declarados à mão no teste a partir da fixture, além de F-TREE, F-BILL e f-codex; total sem filtro contra expected.json; quality.undatedCalls 2 no geral e 0 em f-tree; a consulta de 6 meses cronometrada exige a contagem exata. P4 E-ADAPT registra e ingere um adapter falso. P5 E-MUT roda `npm run reconcile` nas três mutações e exige acusação no relatório. P6 E-CX-ORACLE exige a divergência de codex_state no relatório. P7 E-DEC compara o conjunto completo de decisões. P8 E-CX-SEC observa tentativas de abrir auth.json. P9 E-REL compara arestas árvore por árvore, sem esconder duplicata, com evidência não vazia. P10 E-CX-BAD confere as três chamadas inválidas uma a uma. P11 E-ORCA exige bot chats de cada bot. P12 E-PRICE-2 e E-CX-PRICE testam as fronteiras com cache empurrando o prompt. P13 E-RO cobre também a reconciliação. P14 E-HOST recusa Host e Origin locais diferentes entre si. P15 todo ID de `factory/gates/coverage.mjs` cumpre o critério da sua linha no plano de evals

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && node factory/gates/coverage.mjs server && ! npx vitest run >/dev/null 2>&1 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de evals-servidor-v3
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
