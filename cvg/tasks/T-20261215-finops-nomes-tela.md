---
id: T-20261215-finops-nomes-tela
title: "FinOps: tabela Por agente com nome legível e Por projeto com o grupo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Finops.tsx
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/finops-nomes.spec.ts
    - tests/e2e/finops-tabela.spec.ts
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-15T21:56:18Z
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
signed_off_at: 2026-12-15T21:59:25Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T22:21:50Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:bf17e7bc26c517f9cfc59f69c010e57b225d75319409a79f2ccb06ae473e2fbd
accepted_tier: 1
accepted_attempt_id: dd4f80b7-307b-4600-bfa0-9697d4899f06
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bf17e7bc26c517f9cfc59f69c010e57b225d75319409a79f2ccb06ae473e2fbd
acceptance_record_digest: sha256:75855a3d2f8cc8495039b33335722ae5dbefe1555b92086ef172ee11079018be
---

# "FinOps: tabela Por agente com nome legível e Por projeto com o grupo"

> **Why:** Na prévia com dados reais a tabela Por agente mostra UUID na coluna Agente; a API (PR 102) já devolve o nome.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A tabela Por agente do FinOps mostra o `name` que a API devolve em cada linha (nunca o UUID) e a Por projeto mostra a chave do grupo (nome curto, cópia temporária), sem estourar a largura com números enormes. Pronto quando eval_1 passa.

## Context

- `src/components/Finops.tsx`: `tables` (tupla título, cabeçalho, linhas, parâmetro, função de rótulo) e `Rows` chamam `label(r.key)`. Para a linha de agente o texto é `r.name` (campo novo de `byAgent` no tipo de `finops()`); as outras tabelas seguem a chave. Mantenha `key` como chave React e como parâmetro da fonte do número (`source`).
- Os testes `tests/e2e/finops-nomes.spec.ts` (T-1 e T-2) já existem; T-1 está vermelho na base e é o alvo; não os edite. Nenhum número, texto de cabeçalho ou outra tela muda.
- A quebra de linha de nomes longos no `th` é da folha seguinte (`globals.css`); aqui só o texto.

## Pedido do dono

"Use o mesmo nome legível da Tabela de agentes"
"Nunca UUID."
"mostre o nome curto do projeto"

## Behavior

- **B-1** [pedido: "Use o mesmo nome legível da Tabela de agentes"] — GIVEN a API com `name` em cada linha de byAgent (a chave é um UUID) WHEN o FinOps abre THEN a primeira coluna da tabela Por agente mostra o `name` e nenhum UUID aparece na tabela; a regra de 30 itens com o resto em details continua (T-1).
- **B-2** [pedido: "mostre o nome curto do projeto"] — GIVEN byProject com o grupo cópia temporária e nomes curtos, números enormes WHEN o FinOps abre a 390 e a 1440 px THEN a tabela Por projeto mostra esses nomes, nenhuma pasta temporária, e a página não rola na horizontal (T-2).

## Testes por comportamento

B-1: T-1; B-2: T-2 (`finops-nomes.spec.ts`). Regressão: `finops-tabela.spec.ts`, `finops-grafico.spec.ts`, `visual-geral.spec.ts`, `totais.spec.ts`.

## Bordas

- entrada: name longo ou igual a outro vem da API já com a hora (tests/integration/finops-nomes.spec.ts); a tela mostra o que vem (tests/e2e/finops-nomes.spec.ts T-1)
- legado: resposta sem `name` mostra a chave, nunca vazio (tests/e2e/finops-tabela.spec.ts, fixture da API)
- colisao: n/a — a unicidade do nome é da API
- tempo: n/a — sem dado de data nesta folha
- falha: n/a — erro da API segue o Estado já existente (tests/e2e/finops.spec.ts)
- real: tests/e2e/finops-nomes.spec.ts (servidor de produção com mock de números enormes)

## Rótulos

- Agente
- Projeto

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-nomes.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-nomes.spec.ts tests/e2e/finops-tabela.spec.ts tests/e2e/finops-grafico.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/totais.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: T-1, T-2 e regressão do FinOps
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 900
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
```

---

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Observability Hooks

- Screenshots da prévia (1440 e 390, claro e escuro).

## Anti-Patterns

- Não mude número, API ou texto de cabeçalho.
- Não crie cor fixa nem animação.
- Não esconda dado.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
