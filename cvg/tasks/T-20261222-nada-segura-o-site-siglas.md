---
id: T-20261222-nada-segura-o-site-siglas
title: "Siglas fora da linha principal"
titulo: "Siglas fora da linha principal"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: [T-20261222-nada-segura-o-site-mapa]
supersedes: (none)

touches_paths:
  - src/app/api/siglas/route.ts
creates_paths: []
source_note: "F18a nada-segura-o-site-siglas"
created: 2026-12-26T14:51:41Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  na: "teste comitado antes da assinatura"
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.

# Siglas saem da linha principal

## Pedido do dono
P1 (chat do Professor, 23/12/2026): "acontece bastante isso no site, já te pedi para resolver". Medido no site em 26/12, 11h37 a 11h41: o site parou inteiro 4 a 6 vezes por janela de 38 a 64 s, até 6,6 s; nas paradas a linha principal estava calculando. Esta é uma das partes da folha `nada-segura-o-site`: a rota passa para a linha à parte, sem mexer nas outras.

## Behavior
- **B-1** — `GET /api/siglas` entrega a Request a `reply`, então a conta roda na linha à parte e a resposta sai pela fila de respostas prontas; o corpo não muda [pedido: "acontece bastante isso no site"]

## Context
Hoje `src/app/api/siglas/route.ts` chama `reply((db) => siglas(db))` sem a Request. A entrada de `/api/siglas` no mapa da linha à parte já está em `respostas-worker.ts` (parte `nada-segura-o-site-mapa`, que roda antes desta). Sem tela: `E2E=nenhuma`.

## Onde mexer (arquivo e função)
1. `src/app/api/siglas/route.ts`: `GET(request: Request)` e `reply((db) => siglas(db), request)`. O comentário "Sem a `Request`… a conta roda aqui" sai.

## Armadilhas
Depende da parte `nada-segura-o-site-mapa`: sem a entrada no mapa, a linha responde 500 ("rota desconhecida").
Não mexa em `respostas-worker.ts`, `runtime.ts`, `prontas.ts` nem em outras rotas.

## Goal
`/api/siglas` sai da linha principal e a resposta segue igual.

## Bordas
- entrada: n/a — siglas não tem parâmetro; a query é ignorada, como hoje (eval_1: NS-2)
- legado: n/a — não há teste antigo de siglas; `respostas-rotas.spec.ts` roda no eval_1 e confere que a rota está no mapa
- colisao: n/a — a chave da fila é o endereço inteiro (`prontas.ts` sem mudança)
- tempo: n/a — siglas usa o banco como hoje; a validade de 10 s vale como para as outras abas
- falha: n/a — a linha que cai faz `reply` cair na conta da linha principal (código existente)
- real: n/a — na unidade — a parada do site é medida depois de no ar, com `python3 ~/.local/state/professor/bin/site-para.py 60` (A-5)

## Success Criteria

```bash
# eval_1: tipos; siglas passa a Request a reply; o mapa segue completo
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && ( set -o pipefail; npm run typecheck 2>&1 | tail -40 ) && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/nada-segura-o-site-linha.spec.ts -t "NS-2|NS-4 src/app/api/siglas" --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 ) && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/respostas-rotas.spec.ts --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; siglas passa a Request a reply; o mapa segue completo (RW-1 e RW-2 verdes)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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
