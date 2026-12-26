---
id: T-20261222-nada-segura-o-site-lista
title: "Lista do Dashboard fora da linha principal"
titulo: "Lista fora da linha principal"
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
  - src/app/api/lista/route.ts
  - src/app/api/siglas/route.ts
creates_paths: []
source_note: "F18a nada-segura-o-site-lista"
created: 2026-12-26T14:52:38Z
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
accepted_at: 2026-12-26T16:01:14Z
evidence_refs: []

tests:
  na: "teste comitado antes da assinatura"
signed_off: true
signed_off_by: supervisor:Nilo
signed_off_at: 2026-12-26T15:36:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:41fda7ffa9a08614f11edd78891873a0cafd1c9654bb4d601d8ea284cfaa7504
accepted_tier: 1
accepted_attempt_id: d50e3043-d006-4992-9943-c3df4a568b7b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:41fda7ffa9a08614f11edd78891873a0cafd1c9654bb4d601d8ea284cfaa7504
acceptance_record_digest: sha256:830a7247c21e376e530781085f9541c47d8cddc0becea598d4a1defd080dcb01
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.

# Lista do Dashboard e siglas saem da linha principal

## Pedido do dono
P1 (chat do Professor, 23/12/2026): "acontece bastante isso no site, já te pedi para resolver". Medido no site em 26/12, 11h37 a 11h41: o site parou inteiro 4 a 6 vezes por janela de 38 a 64 s, até 6,6 s; nas paradas a linha principal estava calculando. Esta é uma das partes da folha `nada-segura-o-site`: a rota passa para a linha à parte, sem mexer nas outras.

## Behavior
- **B-1** — `GET /api/lista` entrega a Request a `reply`, então a conta roda na linha à parte e a resposta sai pela fila de respostas prontas; o corpo não muda [pedido: "acontece bastante isso no site"]
- **B-2** — pedido de lista inválido (`tipo`, parte, período ou factory desconhecidos) segue com 400 na linha principal, sem conta [pedido: "acontece bastante isso no site"]
- **B-3** — a rota não lê o banco fora de `reply`: a leitura só acontece dentro da função que a linha executa [pedido: "acontece bastante isso no site"]

- **B-4** — `GET /api/siglas` entrega a Request a `reply` (`GET(request: Request)`), e o corpo não muda; sai o comentário "a conta roda aqui" [pedido: "acontece bastante isso no site"]

## Context
A lista que cada cartão do Dashboard abre (`/api/lista?tipo=…`) calcula na linha principal. A entrada `/api/lista` no mapa de `respostas-worker.ts` já existe desde a parte `nada-segura-o-site-mapa`. Sem tela: `E2E=nenhuma`.

## Onde mexer (arquivo e função)
1. `src/app/api/lista/route.ts`: `reply((db) => lista(db, pedido, now()), request)`. O 400 de `lePedido` continua antes do `reply`, como está.

## Armadilhas
A entrada no mapa vem da parte `nada-segura-o-site-mapa`; sem ela a linha responde 500.
Não mexa em `lePedido`, em `src/server/lista.ts`, em `respostas-worker.ts` nem em `runtime.ts`.

## Goal
A lista sai da linha principal, com o mesmo corpo e os mesmos 400.

## Bordas
- entrada: tipo inválido dá 400 na linha principal, sem conta (eval_1: NT-5)
- legado: `lista-dados.spec.ts` chama `GET` com Request e confere os dados da lista (roda no eval_1)
- colisao: n/a — a chave da fila é o endereço inteiro, com a query; duas listas diferentes têm filas diferentes (`prontas.ts` sem mudança)
- tempo: n/a — a lista usa `now()` como hoje; a validade de 10 s vale como para as outras abas
- falha: n/a — a linha que cai faz `reply` cair na conta da linha principal (código existente)
- real: n/a — na unidade, a parada do site é medida depois de no ar, com `python3 ~/.local/state/professor/bin/site-para.py 60` (A-5)

## Success Criteria

```bash
# eval_1: tipos; lista passa a Request a reply; 400 segue na linha principal
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && ( set -o pipefail; npm run typecheck 2>&1 | tail -40 ) && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/nada-segura-o-site-tarefa-lista.spec.ts tests/unit/nada-segura-o-site-linha.spec.ts -t "NT-1|NT-5|NT-6 src/app/api/lista|NS-2|NS-4 src/app/api/siglas" --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 ) && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/lista-dados.spec.ts tests/unit/respostas-rotas.spec.ts --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; lista passa a Request a reply; 400 de pedido inválido segue na linha principal; lista-dados e RW-1/RW-2 seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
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
