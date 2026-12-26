---
id: T-20261222-subtarefa-na-hora
title: "Criar subtarefa responde na hora, sem travar o site"
titulo: "Criar subtarefa responde na hora, sem travar o site"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 15
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - tests/unit/pessoas-e-subtarefas.spec.ts
  - src/app/api/agile/subtarefas/route.ts
creates_paths: []
source_note: "(none)"
created: 2026-12-26T12:31:24Z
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
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T13:02:54Z
evidence_refs: []

tests:
  paths:
    - tests/unit/pessoas-e-subtarefas.spec.ts
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-26T12:56:35Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4a24bab4da5699e495a2f3a4ea22f9e895c532c541df5d6ff8ec1395b53d8793
accepted_tier: 1
accepted_attempt_id: 7d97c5aa-c83a-4b32-9ecc-1e0abe20f0eb
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4a24bab4da5699e495a2f3a4ea22f9e895c532c541df5d6ff8ec1395b53d8793
acceptance_record_digest: sha256:8dfc3a4aacdeaea638b65194d418e0e45f2607f84b0522b7acffaaa1968e4689
---

# Criar subtarefa responde na hora, sem travar o site

> **Why:** criar uma subtarefa na aba Agile leva de 8 a 16 s e trava o site, porque a rota refaz a árvore inteira na linha do servidor.

---

## Pedido do dono

Criar uma subtarefa leva de 8 a 16 s e trava o site. Salvar na aba Agile responde na hora, sem travar o site. História presente com coluna nula continua recusada.

---

## Goal

Criar subtarefa em `POST /api/agile/subtarefas` responde com a resposta guardada da árvore (`runtime().naHora`), sem esperar a conta nova e sem montar a árvore na linha desta resposta. A árvore só é refeita (`arvore`) se não houver resposta guardada ou se a história não estiver nela. Provado pelos testes SNH-1 e SNH-2 de `tests/unit/pessoas-e-subtarefas.spec.ts`.

---

## Context

Causa: `arvoreParaGravar()` em `src/app/api/agile/subtarefas/route.ts` pede a conta nova a `runtime().prontas`. A espera dela é `ESPERA_MS` (1 s, em `src/server/prontas.ts`). Como a conta nova não termina nesse tempo, a rota recebe a guardada, o teste `p.em >= chegou` falha e `arvore(runtime().db)` refaz tudo na linha do servidor, o que leva mais de 8 s.

Conserto: a criação lê a guardada com `runtime().naHora`, como `arvoreParaLer` em `src/app/api/agile/rituais/route.ts`. A conta só é refeita se não houver guardada (ou se ela falhar), ou se a história não estiver na guardada (acabou de nascer). Com a história presente e coluna nula, a resposta continua 404 `historia-desconhecida`.

Testes antigos de `tests/unit/pessoas-e-subtarefas.spec.ts`: nenhum precisou mudar de comportamento. Só o mock de `runtime` ganhou `naHora` e `prontas` (undefined por padrão) e `arvore` passou a contar chamadas; os testes B-1 a B-9 seguem com a árvore sendo montada aqui, como antes.

Tradeoff aceito: a guardada pode estar um pouco velha. Uma história cancelada há pouco ainda pode aparecer com coluna não nula até a próxima conta.

---

## Behavior

- **B-1** — GIVEN a resposta guardada de `/api/agile` traz a história e a conta nova demora mais que `ESPERA_MS` WHEN a aba Agile cria uma subtarefa THEN a subtarefa é criada com a resposta guardada, sem esperar a conta nova e sem montar a árvore nesta linha [pedido: "Salvar na aba Agile responde na hora, sem travar o site"]
- **B-2** — GIVEN a resposta guardada não traz a história, ou traz a história com coluna nula WHEN a aba Agile cria uma subtarefa THEN sem a história a árvore é refeita uma vez e a criação segue só se a história estiver no quadro; com coluna nula a resposta é 404 `historia-desconhecida` e nada é gravado nem avisado [pedido: "História presente com coluna nula continua recusada"]

---

## Bordas

- entrada: história na guardada, ausente dela ou com coluna nula (eval_1)
- legado: sem resposta guardada a árvore é montada uma vez, como antes (eval_1)
- colisao: n/a — a criação não muda como o número da subtarefa é dado
- tempo: conta nova mais lenta que ESPERA_MS (eval_1)
- falha: resposta guardada que não sai cai na árvore montada no pedido (eval_1)
- real: n/a — o coordenador mede com uma cópia do banco depois da entrega

---

## Success Criteria

Cada critério é uma função bash que devolve 0 (passa) ou diferente de 0 (falha). Determinística, idempotente, sem rede.

```bash
# eval-1: tipos e testes de unidade da folha passam; SNH-1 e SNH-2 provam B-1 e B-2
eval_1() {
  set -o pipefail
  npx tsc --noEmit && timeout 120 npx vitest run tests/unit/pessoas-e-subtarefas.spec.ts
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tsc sem erro e o arquivo de testes de subtarefas passa, com SNH-1 (criar sai na hora com a guardada) e SNH-2 (árvore refeita só se a história falta; coluna nula recusada)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120

retry_policy:
  max_iterations: 15
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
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
# Prova final: tipos e os testes de subtarefas passam
eval_1
```

---

## Rollback Plan

Reverter o commit da folha. A rota volta a `arvoreParaGravar()` com `runtime().prontas`, que é o defeito de hoje.

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't** voltar a pedir `runtime().prontas` em criar subtarefa — é a espera de 1 s que trava o site.
- **Don't** tirar a checagem `coluna !== null` — história cancelada ou sem coluna continua fora do quadro.
- **Don't** editar SNH-1 ou SNH-2 para passar — são a prova do contrato.

---

## Do-Not-Touch

Arquivos que o executor NÃO modifica:

- `src/server/prontas.ts` e `src/server/runtime.ts` (a espera e a guardada não mudam)
- `src/app/api/agile/rituais/route.ts` e `src/app/api/agile/sprints/route.ts`
- `src/server/agile/arvore.ts`
- `cvg/`, `tasks/`, `factory/`

---

## Open Questions

(none — this task is fully specified)

---

## Papéis
- supervisor: Helena | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
- juiz: Vera | agentspec:python:code-reviewer
