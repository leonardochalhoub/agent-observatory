---
id: T-20261215-proved-rotulos
title: "Rotulos sem a palavra proibida no grafo e nos Passos, e campo do horario na Linha do tempo"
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
  - src/components/Graph.tsx
  - src/components/Spans.tsx
  - src/components/Timeline.tsx
  - tests/e2e/juiz-tela.spec.ts
  - tests/e2e/grafo-um-no.spec.ts
creates_paths:
  - tests/e2e/rotulos-grafo.spec.ts
tests:
  paths:
    - tests/e2e/rotulos-grafo.spec.ts
    - tests/e2e/juiz-tela.spec.ts
    - tests/e2e/grafo-um-no.spec.ts
source_note: "T3b, SPEC_RESTANTE_PAINEL_V1.md"
created: 2026-12-15T04:29:34Z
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
signed_off_at: 2026-12-15T04:29:35Z
signed_off_sig: hmac-sha256-v3:705d1b9b:95de7f317bbc3200e932faafe8e58f453440625380752f52a905d05369c566e6
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T04:57:16Z
accepted_tier: 1
accepted_attempt_id: 7fc0e8b7-8762-47dc-bfed-b5e3ec440f9f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:95de7f317bbc3200e932faafe8e58f453440625380752f52a905d05369c566e6
acceptance_record_digest: sha256:9a1c93ef19d90e16291daccc792b7519d2935554d688a8f99afbb0acd6245430
---

# "Rotulos sem a palavra proibida no grafo e nos Passos, e campo do horario na Linha do tempo"

> **Why:** 'custo não registrado' e 'Custo dos juízes' usam palavra que o contrato de rótulos proíbe; os horários do eixo não dizem qual campo são.

---

## Goal

O grafo e os Passos dizem 'equivalente' em vez de 'custo', e os dois horários do eixo da Linha do tempo têm data-field. Pronto quando o Exit Check passa.

---

## Context

- `src/components/Graph.tsx`: `const cost` (linha ~22) devolve `custo ${NONE}`; a linha `graph-judges` diz 'Custo dos juízes:'.
- `src/components/Spans.tsx`: `const cost` devolve 'custo não registrado'.
- `src/components/Timeline.tsx`: os dois `<Num>` do eixo não passam `field`; o campo é o mesmo do `source(...)`.
- Ajuste junto os dois testes antigos que esperam o texto velho (`juiz-tela.spec.ts` e `grafo-um-no.spec.ts`), sem afrouxar.

---

## Pedido do dono

- "usam palavra que o contrato de rótulos proíbe. Faça um teste novo, falhando antes, e corrija."
- "Arquivo e linha de cada número"

---

## Behavior

- **B-1** [pedido: "usam palavra que o contrato de rótulos proíbe. Faça um teste novo, falhando antes, e corrija."] — a linha dos juízes no grafo diz 'Equivalente em API dos juízes: <valor>'.
- **B-2** [pedido: "usam palavra que o contrato de rótulos proíbe. Faça um teste novo, falhando antes, e corrija."] — nó, total e passo sem preço dizem 'equivalente não registrado'; nenhum texto da tela usa 'custo não registrado' nem 'Custo dos'.
- **B-3** [pedido: "Arquivo e linha de cada número"] — o horário inicial do eixo da Linha do tempo tem `data-field="inicio"` e o final `data-field="fim"` (ou o campo que o `source` já usa).

---

## Casos (um teste por linha, escritos antes do bind)

| Caso | Teste |
|---|---|
| juízes com valor próprio | rotulos-grafo R1 |
| nó e total sem preço | rotulos-grafo R2 |
| passo sem preço | rotulos-grafo R3 |
| eixo com início e fim | rotulos-grafo R4 |

---

## Bordas

- entrada: `tests/e2e/rotulos-grafo.spec.ts`
- legado: n/a — sem migração
- colisao: `tests/e2e/juiz-tela.spec.ts` (valor do juiz igual ao de um cartão não repete)
- tempo: n/a — não depende de data
- falha: `tests/e2e/rotulos-grafo.spec.ts` (preço ausente)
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
  test -f tests/e2e/rotulos-grafo.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/rotulos-grafo.spec.ts tests/e2e/juiz-tela.spec.ts tests/e2e/grafo-um-no.spec.ts tests/e2e/totais.spec.ts tests/e2e/linha-r2.spec.ts --max-failures=2
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: typecheck, build e e2e da folha
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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
    model: claude-haiku-5-5
    effort: high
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

- **Não edite** `rotulos-grafo.spec.ts`: ele diz o comportamento pedido.
- **Não use** 'custo', 'gasto' nem 'mensalidade' em rótulo novo.

---

## Do-Not-Touch

- `tests/fixtures/`, `factory/`, `cvg/`, `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`.

---

## Open Questions

(none — this task is fully specified)
