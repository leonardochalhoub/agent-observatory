---
id: T-20261212-nucleo-dados-v4
title: "Três provas restantes do núcleo de dados (substitui v3, esgotada)"
status: ready
format_version: 3
profile: standard
effort: S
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
source_note: "Ordem 18. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T21:04:54Z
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
signed_off_at: 2026-12-12T21:06:08Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:763fb561cfd98d2d11043ad6b0b57c480f4a885ff7b3695bce5d8ee3f84313ce
---

# "Três provas restantes do núcleo de dados (substitui v3, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Três provas restantes do núcleo de dados (substitui v3, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Lista fechada de propriedades, cada uma provada em tests/unit/dados.spec.ts (testes dos outros arquivos não mudam): G1 a detecção de `codex exec` falha fechada: só conta a invocação cuja execução é certa na leitura estática (sequência por ; nova linha, pipe ou &, subshell, substituição, bash -c, prefixos env/timeout/nohup/nice/npx, e depois de && somente se todos os anteriores da cadeia forem cd, export, mkdir, true ou atribuição). Depois de ||, dentro de if, while, until, for, case, função ou grupo { }, inclusive em substituição aninhada ali, não conta, mesmo que na prática rodasse. G2 se a saída da ferramenta traz mais ids de sessões Codex iniciadas na janela do que invocações contadas, nenhuma aresta nasce dela (ambíguo não atribui); painel e reconcile concordam em G1 e G2. G3 o readAt de um registro só é preservado numa releitura se o conteúdo citado é o mesmo: lição ou decisão editada na mesma linha ganha o horário da leitura nova, e a intacta mantém o antigo. F1, F3, F4 e os casos de F5 do spec v3, além das specs anteriores, já foram revisados; refute sobre eles só por regressão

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
    description: gate eval_1 de nucleo-dados-v4
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 300
  - id: eval_2
    description: gate eval_2 de nucleo-dados-v4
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
