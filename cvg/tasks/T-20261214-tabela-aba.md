---
id: T-20261214-tabela-aba
title: "Aba Tabela ao lado de Arquitetura e Linha do tempo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-tabela-a]
supersedes: (none)

touches_paths:
  - src/components/RunTabs.tsx
creates_paths:
  - tests/unit/tabela-aba.spec.ts
tests:
  paths:
    - tests/unit/tabela-aba.spec.ts
source_note: "(none)"
created: 2026-12-14T18:00:00Z
tags: []
owner: (none)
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
signed_off_at: 2026-12-14T17:30:04Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:48e331de660a7d3f3120a524ed958a4da9f8f7cb5afdc18176f16eb876b9f93f
---

# "Aba Tabela ao lado de Arquitetura e Linha do tempo"

> **Why:** a tabela de agentes precisa de uma aba na mesma página da execução, ao lado das outras duas.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: tabela-a | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Ligar `Tabela` (folha `tabela-a`) como terceira aba de `RunTabs.tsx`, com o id `tabela` e o rótulo "Tabela", depois de "Arquitetura" e "Linha do tempo". Pronto quando `eval_1` e `eval_2` passam.

---

## Context

`src/components/RunTabs.tsx` tem a lista `TABS` (id, rótulo, painel). Hoje são duas abas: `arquitetura` (Graph) e `linha` (Timeline). Esta folha exporta `TABS` e adiciona `tabela`, cujo painel é `TabelaDaExecucao`: um componente local do mesmo arquivo que busca a árvore como o `Timeline` faz (lista de execuções, `openable`, `/api/runs/<id>/tree`) e renderiza `<Tabela nodes={tree.nodes} />`.

Não mude `Tabela.tsx` nem o cartão. Ordenação com cabeçalho `aria-sort`, números com `Num` (proveniência) e linhas focáveis não entram aqui: ficam numa folha seguinte, porque tocam `Tabela.tsx`.

---

## Pedido do dono

"A aba `tab-tabela` fica ao lado de Arquitetura e Linha do tempo, na página `/?run=`."
"Cada agente da execução ocupa uma linha, sem agrupar."

---

## Behavior

- **B-1** [pedido: "A aba `tab-tabela` fica ao lado de Arquitetura e Linha do tempo"] — GIVEN a lista `TABS` exportada de `RunTabs.tsx` WHEN lida THEN a ordem é arquitetura, linha, tabela e os rótulos são "Arquitetura", "Linha do tempo", "Tabela". Caso em `tests/unit/tabela-aba.spec.ts`.
- **B-2** [pedido: "Cada agente da execução ocupa uma linha, sem agrupar."] — GIVEN a aba `tabela` WHEN o painel é montado THEN ele renderiza `Tabela` com os nós da árvore da execução, sem agrupar. Verificado por `eval_1` (tipo e ligação) e pelo build (`eval_2`).

---

## Bordas

- entrada: n/a — a aba não recebe entrada nova; a execução inexistente cai no aviso já existente
- legado: n/a — sem dado gravado; lê a mesma árvore
- colisao: n/a — sem nomes
- tempo: n/a — sem horário na aba
- falha: n/a — sem I/O novo
- real: n/a — a tela e as e2e de `tab-tabela` ficam para a folha seguinte

---

## Success Criteria

```bash
# eval_1: ordem e rótulos das abas (B-1) e a tabela por unidade (B-2)
eval_1() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run typecheck && npx vitest run tests/unit/tabela-aba.spec.ts tests/unit/tabela-a.spec.ts)
}

# eval_2: a página compila com a aba nova (B-1 e B-2)
eval_2() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run build)
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: ordem e rótulos das abas (unit) e a tabela por unidade
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 180
  - id: eval_2
    description: build da aplicação com a aba nova
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 300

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
# Final proof-of-done. Returns 0 only when ALL evals pass.
eval_1 && eval_2
```

---

## Rollback Plan

1. `git revert --no-commit HEAD` se houve commit da folha
2. `git checkout -- src/components/RunTabs.tsx` para o que não foi commitado
3. marcar a folha como `parked` com `blocked_reason`

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't mudar `Tabela.tsx`** — a folha só liga a aba; a tabela é da folha `tabela-a`.
- **Don't mudar a ordem das abas existentes** — "Arquitetura" e "Linha do tempo" ficam como estão.
- **Don't mudar o teste para passar** — `tests/unit/tabela-aba.spec.ts` é o contrato.

---

## Do-Not-Touch

- src/components/Tabela.tsx
- src/components/Timeline.tsx
- src/components/AgentCard.tsx
- src/components/Finops.tsx
- tests/unit/tabela-a.spec.ts
- cvg/
- .cvg/

---

## Open Questions

(none — this task is fully specified)
