---
id: T-20261222-nada-segura-o-site-mapa
title: "Mapa da linha à parte e ingest fora da linha principal"
titulo: "Mapa da linha à parte e ingest"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/respostas-worker.ts
  - src/app/api/ingest/route.ts
creates_paths: []
source_note: "F18a nada-segura-o-site-mapa"
created: 2026-12-26T14:51:16Z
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
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T15:33:32Z
evidence_refs: []

tests:
  na: "teste comitado antes da assinatura"
signed_off: true
signed_off_by: supervisor:Nilo
signed_off_at: 2026-12-26T15:04:06Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ce2af34e4a6942b2f3efc9a5dd1a66d0c5fd481d010849e0a97173d6beda6caf
accepted_tier: 1
accepted_attempt_id: bf988f22-28c4-40ad-b8f1-b750808e9b0c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ce2af34e4a6942b2f3efc9a5dd1a66d0c5fd481d010849e0a97173d6beda6caf
acceptance_record_digest: sha256:b3786265ea3229a59e50158ccde880e6c65903b5e04c16ffb254164d1bcb726b
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.

# Mapa da linha à parte e entrega da Request em ingest

## Pedido do dono
P1 (chat do Professor, 23/12/2026): "acontece bastante isso no site, já te pedi para resolver". Medido no site em 26/12, 11h37 a 11h41: o site parou inteiro 4 a 6 vezes por janela de 38 a 64 s, até 6,6 s; nas paradas a linha principal estava calculando. Esta é a parte 1 de 4 da folha `nada-segura-o-site`: as rotas que calculam na linha principal passam para a linha à parte, uma por contrato.

## Behavior
- **B-1** — `GET /api/ingest` entrega a Request a `reply`, então a conta roda na linha à parte e a resposta sai pela fila de respostas prontas; o corpo não muda [pedido: "acontece bastante isso no site"]
- **B-2** — A linha à parte conhece `/api/ingest`, `/api/siglas`, `/api/lista` e `/api/tarefas/[n]` no mapa `ROTAS`; o `[n]` de `/api/tarefas/<n>` é normalizado para a chave `/api/tarefas/[n]` e a rota recebe `params` com o número. Sem a entrada, a linha responde "rota desconhecida" e o site recebe 500 [pedido: "acontece bastante isso no site"]

## Context
Hoje `src/app/api/ingest/route.ts` chama `reply(...)` sem a Request, e a conta roda na linha principal. Com a Request, `reply` usa a fila de `src/server/prontas.ts` (sem mudança) e a linha `src/server/respostas-worker.ts`, que já atende outras rotas com a mesma forma. As entradas das outras três rotas entram agora, porque elas só mudam o próprio arquivo nas partes seguintes. Sem tela: `E2E=nenhuma`.

## Onde mexer (arquivo e função)
1. `src/server/respostas-worker.ts`: `ROTAS` ganha `["/api/ingest", ingest]`, `["/api/siglas", siglas]`, `["/api/lista", lista]` e `["/api/tarefas/[n]", tarefa]`, com o `import` de cada `GET`. A busca normaliza `/api/tarefas/<n>` (só dígitos, até 15) para `/api/tarefas/[n]`, e a entrada da tarefa chama o `GET` com `params` `Promise.resolve({ n })`.
2. `src/app/api/ingest/route.ts`: `GET(request?: Request)` e `reply(…, request)`. O `?` existe porque `tests/unit/leitura-resposta.spec.ts` chama `GET()` sem argumento, e esse teste não muda.

## Armadilhas
- `/api/ingest` é o endereço que `previa.sh` consulta para saber se o site está no ar. Com a Request ela passa pela fila: a resposta pode ser a última conta pronta, e isso é esperado.
- A entrada no mapa vem antes de qualquer rota passar a Request, senão a linha responde 500 ("rota desconhecida").
- Não mexa em `src/server/runtime.ts`, `prontas.ts`, `metrics.ts`, `factories.ts`, `tarefas.ts` nem nas rotas de siglas, lista e tarefa (são as partes seguintes).

## Goal
Ingest sai da linha principal, e a linha à parte conhece as quatro rotas das partes 1 a 4.

## Bordas
- entrada: n/a — ingest não tem parâmetro de caminho; a query é ignorada, como hoje (eval_1: NS-1)
- legado: `GET()` sem argumento segue igual para `leitura-resposta.spec.ts`, que roda no eval_1
- colisao: n/a — a fila junta pedidos iguais e a chave é o endereço inteiro (`prontas.ts` sem mudança)
- tempo: n/a — ingest usa `now()` como hoje; a validade de 10 s vale como para as outras abas
- falha: n/a — a linha que cai faz `reply` cair na conta da linha principal (código existente, sem mudança)
- real: n/a — na unidade — a parada do site é medida depois de no ar, com `python3 ~/.local/state/professor/bin/site-para.py 60` (A-5)

## Success Criteria

```bash
# eval_1: tipos; ingest passa a Request; a linha à parte conhece as quatro rotas; o legado segue igual
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && ( set -o pipefail; npm run typecheck 2>&1 | tail -40 ) && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/nada-segura-o-site-linha.spec.ts tests/unit/nada-segura-o-site-tarefa-lista.spec.ts -t "NS-1|NS-3|NT-3" --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 ) && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/leitura-resposta.spec.ts tests/unit/respostas-rotas.spec.ts --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; ingest passa a Request a reply; a linha à parte conhece as quatro rotas; legado de ingest sem Request segue igual; RW-1 e RW-2 seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Papéis
- supervisor: Professor | agentspec:architect:genai-architect
- worker: Nina | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
