---
id: T-20261212-nucleo-dados-v2
title: "Seis lacunas do núcleo de dados (substitui nucleo-dados, esgotada)"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-evals-servidor-v5, T-20261212-evals-e2e-v5]
supersedes: (none)
touches_paths:
  - src/server/
  - src/lib/
  - scripts/
  - tests/unit/
creates_paths: []
source_note: "Ordem 16. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T19:50:51Z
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
signed_off_at: 2026-12-12T19:52:01Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:f46e6ac76bb7e6a169c06a924f90509e3be70d2281177ac4db23c53bff055e12
---

# "Seis lacunas do núcleo de dados (substitui nucleo-dados, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Seis lacunas do núcleo de dados (substitui nucleo-dados, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Lista fechada de propriedades: D1 aresta de criação por pasta de bot só quando uma execução única estava ativa (início do pai <= início do filho <= fim do pai + 60 s de folga, pois o fim é o da última chamada registrada; vale para pasta de bot e worktree com várias execuções); ambíguo ou fora da janela não atribui; reconcile aplica a mesma regra. D2 quem tem criação comprovada (inclusive parentWorktreeId) não recebe participação; painel e reconcile concordam. D3 nós da Fábrica distintos por repositório, tarefa, papel e tentativa/agente. D4 chamada sem preço ou tokens ausentes nunca viram 0: ficam sem dado/parcial em métricas e reconcile. D5 ingestStatus.linesRead é do ciclo. D6 read_at da procedência é o da leitura da linha citada. Cada propriedade D1 a D6 é provada por um teste novo em tests/unit/dados.spec.ts que falha sem a correção (testes existentes não mudam). Os demais itens das specs anteriores já foram revisados; refute sobre eles só por regressão

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npx vitest run tests/unit tests/integration/finops.spec.ts tests/integration/oracle.spec.ts --exclude '**/docs.spec.ts' )
}

# eval_2: B-1
eval_2() {
  ( cd "$(git rev-parse --show-toplevel)" && npm run typecheck )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de nucleo-dados-v2
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 300
  - id: eval_2
    description: gate eval_2 de nucleo-dados-v2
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
eval_1 && eval_2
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
