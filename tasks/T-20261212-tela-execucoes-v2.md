---
id: T-20261212-tela-execucoes-v2
title: "Telas com as lacunas do juiz fechadas (substitui tela-execucoes, esgotada)"
status: ready
format_version: 3
profile: standard
effort: L
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-servidor-v2, T-20261212-evals-e2e-v12]
supersedes: (none)
touches_paths:
  - src/app/
  - src/components/
  - src/server/metrics.ts
  - src/server/adapters/claude-code.ts
  - tests/unit/tela.spec.ts
  - tests/e2e/tela.spec.ts
  - tests/e2e/procedencia.spec.ts
creates_paths: []
source_note: "Ordem 28. Aprovado pelo dono em 2026-12-12."
created: 2026-12-13T05:16:02Z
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
signed_off_at: 2026-12-13T05:27:51Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:c49485409b6fdd5c7081652a84a92b303af1f3469d2333556d706c0bb933088d
---

# "Telas com as lacunas do juiz fechadas (substitui tela-execucoes, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Telas com as lacunas do juiz fechadas (substitui tela-execucoes, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Lista fechada de propriedades. A tela inteira (execuções, grafo, cartões, painel, linha do tempo, tabela, ao vivo, FinOps, ingestão) passa os e2e menos o da documentação, e além disso: P1 só workers do mesmo papel viram grupo (tests/unit/tela.spec.ts). P2 a contagem do grupo é provada pelas linhas, também a do membro sem chamadas (tests/unit/tela.spec.ts). P3 o status e o fim 'em andamento' do cartão valem para o recorte: filho rodando mantém 'Com os filhos' em andamento (tests/e2e/tela.spec.ts). P4 o FinOps informa a qualidade do dado, inclusive chamadas sem instante fora dos totais (tests/e2e/tela.spec.ts). P5 as suposições do Codex (tarifa Standard, cache de escrita de trinta minutos) ficam visíveis no cartão, no detalhe e na fonte (tests/e2e/tela.spec.ts). P6 a aresta ativa continua distinguindo delegação (cheia) de retorno (tracejado) (tests/e2e/tela.spec.ts). P7 a escrita de cache do Codex não é rotulada como de 5 min, nem no rótulo nem na regra da fonte (tests/e2e/tela.spec.ts; tests/e2e/procedencia.spec.ts muda só para exigir, em número só do Codex, a mesma regra com 'trinta min (suposição)' no lugar de '5 min'; nada mais nele muda). P8 depois de o SSE reconectar, a tela busca o que perdeu (tests/e2e/tela.spec.ts). P9 o FinOps mostra o tempo de parede somado e a fonte dele aponta início e fim de cada execução somada (tests/unit/tela.spec.ts e tests/e2e/tela.spec.ts)

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npm run build && npx vitest run --exclude '**/docs.spec.ts' && npx playwright test --grep-invert 'E-DOC' )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de tela-execucoes-v2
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
