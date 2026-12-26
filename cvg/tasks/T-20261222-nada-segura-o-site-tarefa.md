---
id: T-20261222-nada-segura-o-site-tarefa
title: "Página de uma tarefa fora da linha principal"
titulo: "Página de tarefa fora da linha principal"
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
  - src/app/api/tarefas/[n]/route.ts
creates_paths: []
source_note: "F18a nada-segura-o-site-tarefa"
created: 2026-12-26T14:52:44Z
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
accepted_at: 2026-12-26T16:19:56Z
evidence_refs: []

tests:
  na: "teste comitado antes da assinatura"
signed_off: true
signed_off_by: supervisor:Nilo
signed_off_at: 2026-12-26T15:46:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3bc8dc3538d771af8f36ea72335cf3b12c52cc5bf61bd513a2c8b74212f10386
accepted_tier: 1
accepted_attempt_id: bd182600-974c-44a8-9382-b3b666647a3c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3bc8dc3538d771af8f36ea72335cf3b12c52cc5bf61bd513a2c8b74212f10386
acceptance_record_digest: sha256:5cd2fc9f6993f998c6ccadef2a7d61789d17cac3ac4139f84c242834f37b7f65
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.

# Página de uma tarefa sai da linha principal

## Pedido do dono
P1 (chat do Professor, 23/12/2026): "acontece bastante isso no site, já te pedi para resolver". Medido no site em 26/12, 11h37 a 11h41: o site parou inteiro 4 a 6 vezes por janela de 38 a 64 s, até 6,6 s; nas paradas a linha principal estava calculando. Esta é uma das partes da folha `nada-segura-o-site`: a rota passa para a linha à parte, sem mexer nas outras.

## Behavior
- **B-1** — `GET /api/tarefas/[n]` entrega a Request a `reply`, então a conta roda na linha à parte; a resposta sai pela fila de respostas prontas e o corpo não muda [pedido: "acontece bastante isso no site"]
- **B-2** — número que não são dígitos (ou com mais de 15) dá 400 na linha principal, sem conta [pedido: "acontece bastante isso no site"]
- **B-3** — a rota não lê o banco fora de `reply`: a leitura só acontece dentro da função que a linha executa [pedido: "acontece bastante isso no site"]

## Context
A página de uma tarefa (`/api/tarefas/<n>`) calcula na linha principal. A entrada `/api/tarefas/[n]` e a normalização do número já estão em `respostas-worker.ts` desde a parte `nada-segura-o-site-mapa`. O 404 não entra na fila pronta (`prontas.ts` guarda só 200), e isso segue como está. Sem tela: `E2E=nenhuma`.

## Onde mexer (arquivo e função)
1. `src/app/api/tarefas/[n]/route.ts`: `GET(request: Request, { params })`; `reply((db) => paginaDaTarefa(db, numero) ?? undefined, request)`. O `_` vira `request`. O 400 de `^\d{1,15}$` continua antes do `reply`.

## Armadilhas
A `GET` recebe `params` como Promise (Next 16); a linha monta `Promise.resolve({ n })`, e a rota não muda esse contrato.
O número 012 e o 12 caem na mesma tarefa, mas são chaves de fila diferentes: não há resposta trocada.
Não mexa em `runtime.ts`, `prontas.ts`, `quem-esta.ts` nem em `respostas-worker.ts`.

## Goal
A página de uma tarefa sai da linha principal, com o mesmo corpo, o mesmo 400 e o mesmo 404.

## Bordas
- entrada: n com letras ou com mais de 15 dígitos dá 400 na linha principal, sem conta (eval_1: NT-4)
- legado: `tarefa-arquitetura.spec.ts` confere os dados da página e roda no eval_1
- colisao: n/a — a chave da fila é o endereço inteiro; números com zeros à esquerda têm chaves próprias e dão a mesma tarefa, sem troca de resposta (`prontas.ts` sem mudança)
- tempo: n/a — a página usa o banco como hoje; o 404 não fica guardado (prontas.ts guarda só 200), então uma tarefa criada depois aparece na próxima conta
- falha: n/a — a linha que cai faz `reply` cair na conta da linha principal (código existente)
- real: n/a — na unidade, a parada do site é medida depois de no ar, com `python3 ~/.local/state/professor/bin/site-para.py 60` (A-5)

## Success Criteria

```bash
# eval_1: tipos; a página de tarefa passa a Request a reply; 400 segue na linha principal
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && ( set -o pipefail; npm run typecheck 2>&1 | tail -40 ) && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/nada-segura-o-site-tarefa-lista.spec.ts -t "NT-2|NT-4|NT-6 src/app/api/tarefas" --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 ) && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/tarefa-arquitetura.spec.ts tests/unit/respostas-rotas.spec.ts --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; a página de tarefa passa a Request a reply; 400 segue na linha principal; tarefa-arquitetura e RW-1/RW-2 seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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
