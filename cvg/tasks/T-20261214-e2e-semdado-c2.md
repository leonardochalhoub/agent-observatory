---
id: T-20261214-e2e-semdado-c2
title: "Rótulo de estimativa na arquitetura e no cartão, e um data-field só por número da Tabela"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: T-20261214-e2e-semdado

touches_paths:
  - src/components/Graph.tsx
  - src/components/AgentCard.tsx
  - src/components/Tabela.tsx
  - src/components/Provenance.tsx
  - src/app/globals.css
  - tests/e2e/sem-dado.spec.ts
  - tests/e2e/totais.spec.ts
  - tests/e2e/tabela-b.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/sem-dado.spec.ts
    - tests/e2e/totais.spec.ts
    - tests/e2e/tabela-b.spec.ts
source_note: "T3 e2e verde, SPEC_RESTANTE_PAINEL_V1.md"
created: 2026-12-14T23:00:00Z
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
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T03:33:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2088ea283150df19fb755b27ae65bbfa80f7dcbb17d1d257a20cc0afba0c3fdb
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T03:52:31Z
accepted_tier: 1
accepted_attempt_id: ae15f940-01b3-473a-82f3-d2c5e1308f54
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2088ea283150df19fb755b27ae65bbfa80f7dcbb17d1d257a20cc0afba0c3fdb
acceptance_record_digest: sha256:6ecac8515ebf89ada6bcdd8604a669706aa95d108315bd9ca8e1b82c68a9d0fd
---

# "Rótulo de estimativa na arquitetura e no cartão, e um data-field só por número da Tabela"

> **Why:** E-LABEL e E-NODATA vermelhos. A Arquitetura e o cartão mostram US$ sem dizer que é estimativa, e a Tabela repete data-field dentro do mesmo número.

---

## Goal

Arquitetura e cartão dizem "Equivalente em API (estimativa)" e "não é cobrança"; cada número da Tabela tem um data-field só. sem-dado.spec.ts e totais.spec.ts verdes. Pronto quando o Exit Check passa.

---

## Context

- `src/components/Graph.tsx` desenha a aba Arquitetura; `AgentCard.tsx` o cartão. A frase pronta está em `Finops.tsx` (`<p className="muted">Equivalente em API (estimativa): ...`).
- `src/components/Tabela.tsx` linha ~157: o `<td data-field={campo}>` envolve um `<Num field={campo}>`, que também põe `data-field` (ver `Provenance.tsx`). Deixe um só, o de fora ou o de dentro, sem quebrar `tabela-b.spec.ts`.

---

- O que falta: a coluna da aba Tabela se chama "Custo" (`src/components/Tabela.tsx` ou onde o rótulo é definido). Rótulos não podem usar custo, gasto nem mensalidade: renomeie para "Equivalente". O resto da folha já está no branch.

---

## Pedido do dono

- "**defeito real:** corrige o produto."
- "nenhum dado duplicado na mesma tela"

---

## Ciclo anterior

- causa: aceite EVAL_FAILED: a Tabela tem coluna 'Custo' (rotulo proibido) e o E-LABEL lia a aba antes de desenhar
- correcao: o rotulo da coluna vira 'Equivalente'; o teste espera a aba desenhar
- skill: registrado no RELATORIO_T3

---

## Behavior

- **B-1** [pedido: "**defeito real:** corrige o produto."] — a aba Arquitetura mostra uma linha com "Equivalente em API (estimativa): tokens × preço de tabela. É ≈, não é cobrança." (a mesma frase do FinOps, `src/components/Finops.tsx`), uma vez, sem número.
- **B-2** [pedido: "**defeito real:** corrige o produto."] — o cartão do agente mostra o mesmo aviso, com "Equivalente em API", "≈" e "não é cobrança". Nenhum rótulo novo com "custo", "gasto" ou "mensalidade".
- **B-3** [pedido: "**defeito real:** corrige o produto."] — na aba Tabela, o elemento com `data-field` de um número não contém outro elemento com `data-field`; os testes da Tabela continuam verdes.
- **B-4** [pedido: "nenhum dado duplicado na mesma tela"] — `sem-dado.spec.ts` não espera total no cabeçalho igual ao do cartão.

---

## Bordas

- entrada: `tests/e2e/sem-dado.spec.ts` (sessão suja e isoladas)
- legado: n/a — sem migração
- colisao: `tests/e2e/sem-dado.spec.ts` (ausente e zero na mesma linha)
- tempo: n/a — não depende de data
- falha: `tests/e2e/totais.spec.ts` (E-LABEL em todas as telas)
- real: n/a — conferência na prévia depois do merge

---

## Papéis

- supervisor: Lia | agentspec:test:test-generator
- worker: Nuno | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Success Criteria

Checkout limpo precisa de `npm ci` antes. Os evals rodam `npm run build` antes dos testes.

```bash
# eval_1
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  npm run typecheck && npm run build && npx playwright test tests/e2e/sem-dado.spec.ts tests/e2e/totais.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/tabela-nome.spec.ts tests/e2e/cartao.spec.ts --max-failures=2
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: e2e e typecheck da folha, parte 1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 600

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
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: claude-sonnet-5-5
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` pelo `folha.py fim`.

- **Key metric:** evals verdes na conferência limpa; vermelhos não passam da base.
- **Alert condition:** mesmo achado depois de corrigido, 10 min sem commit ou veredito, ou o teto do `folha.py progresso`.
- **Log tail:** saída de `npx playwright test` no worktree do loop.

---

## Anti-Patterns

- **Não edite os testes.** Eles já dizem o comportamento pedido.
- **Não crie agrupamento de nós.** Um nó por agente.

---

## Do-Not-Touch

- `tests/fixtures/`, `factory/`, `cvg/`, `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`.

---

## Open Questions

(none — this task is fully specified)
