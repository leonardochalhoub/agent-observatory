---
id: T-20261222-worker-que-entregou-c2
title: "Worker que entregou não aparece mais sem resultado"
titulo: "Worker que entregou: concluído, com erro ou em teste"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/estados.ts
  - src/server/estado.ts
  - src/components/quadro.css
creates_paths: []
source_note: "F18a worker-que-entregou"
created: 2026-12-24T01:43:11Z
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
accepted_at: 2026-12-24T02:26:32Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T02:09:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3385c748a7abe6a0c4da9d4c79ba78cfbc07a687a74c1099939dddc1118c5ff8
accepted_tier: 1
accepted_attempt_id: 2ed1ea19-35df-4e92-8183-f9db344e1192
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3385c748a7abe6a0c4da9d4c79ba78cfbc07a687a74c1099939dddc1118c5ff8
acceptance_record_digest: sha256:c16f193f67388fdc470857fa8f5c3567e391503eb2124b142f08323e4247c303
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.

# WORKER que entregou não aparece "Sem resultado"

## Pedido do dono
Na tarefa 258 havia sete WORKERS com "Sem resultado: terminou, resultado não registrado", e todos tinham entregado. Causas medidas: o agente chamado pela ferramenta Agent em segundo plano só tem a resposta "Async agent launched", e o aviso de fim não era lido; o executor do laço só vale pela linha do aceite, que chega depois do fim dele. No Quadro da folha anterior, na janela de 984, os cartões abertos saem cortados à direita.

## Behavior
- **B-1** — Agente em segundo plano com aviso de fim `completed` é "Concluído" [pedido: "todos tinham entregado"]
- **B-2** — Com aviso `failed`, `stopped` ou `killed` (interrompido) é "Com erro" [pedido: "o aviso de fim não era lido"]
- **B-3** — Chamado de novo pela mesma conversa, vale o último aviso. Enquanto está ativo (turno aberto e escrita nos últimos 30 min), nenhum aviso conta [pedido: "o aviso de fim não era lido"]
- **B-4** — Sem aviso, com `status` desconhecido, sem `tool-use-id` ou com aviso de outra conversa, continua como antes [pedido: "o aviso de fim não era lido"]
- **B-5** — Executor do laço que acabou, sem a linha do aceite e com o SUPERVISOR trabalhando (despacho `working`; sem despacho, turno aberto e recente) lê "Em teste", com o código `esperando` que já existe [pedido: "o executor do laço só vale pela linha do aceite, que chega depois do fim dele"]
- **B-6** — Com o SUPERVISOR encerrado e sem a linha, continua como antes; com a linha, ela decide [pedido: "o executor do laço só vale pela linha do aceite, que chega depois do fim dele"]
- **B-7** — Os avisos saem de uma consulta só para todos os pais, e nenhuma quando não há agente em segundo plano visível [pedido: "o aviso de fim não era lido"]
- **B-8** — No Quadro, com a coluna aberta, nenhum cartão passa da borda direita da lista, a 1248 e a 984 de largura [pedido: "os cartões abertos saem cortados à direita"]

## Onde mexer (arquivo e função)
1. `src/server/estados.ts`:
   - `fimPelosAvisos(db, filhos, pais)`: lê por `run_id` (índice `event_run`) os `event` `context`/`blob` e `message`/`user` dos pais com `<task-notification>`, em ordem de `id`. Cada bloco vale com `tool-use-id` e `status` conhecidos; é do filho pelo `tool_use_id` dele ou pelo `task-id` (fim do `external_id`, depois de `-`). O último vence.
   - `estadosDe`: a consulta das arestas `spawn` que chegam passa a trazer o pai; `resultadoPai` de quem tem "Async agent launched" vem dos avisos (`null` se `ativo(r)`); os pais dos executores do laço dizem se o SUPERVISOR trabalha; entrada `emTeste`.
2. `src/server/estado.ts`: `EntradaEstado.emTeste?`; regra nova logo antes de "Sem resultado": `monta("esperando", e.origem, null, "Em teste")`.
3. `src/components/quadro.css`, regra `.quadro-rola .quadro-cartao`: `contain-intrinsic-size: auto 150px` vira `contain-intrinsic-height: auto 150px`. O valor único valia também para a largura do cartão fora da vista. Nada mais muda no arquivo.

## Armadilhas
- A hora (`ts`) do aviso costuma ser nula: a ordem é por `id`.
- Um corpo pode ter vários blocos, texto antes, e o último cortado. Texto que só cita o formato não pode valer.
- O aviso real traz as marcas nesta ordem: `task-id`, `tool-use-id`, `output-file`, `status`, `summary`. O `output-file` às vezes falta, e pode entrar outra marca. Procure cada marca dentro do seu bloco, sem exigir que uma venha colada na outra.
- `status` é texto de fora: confira com `Object.hasOwn`.
- `agora` é o do contexto; nada de `Date.now()`.
- Não mexa em `src/i18n/*`: os textos de estado não são traduzidos hoje (`Graph.tsx` e a página da tarefa escrevem `estado.texto` cru).
- Não mexa nos testes.

## Context
Os testes já estão no repositório: `tests/unit/worker-que-entregou.spec.ts` (WE-1 a WE-11). A QA-4 de `tests/e2e/quadro-aberto.spec.ts` mede a borda na tela e roda no fechamento, não no laço. Quem passa a ler `esperando`: o quadro conta o executor em teste em "N workers"; a aba Factories não muda por ele (só olha turno aberto); "esperando você" é da tarefa e não muda.

## Ciclo anterior

- causa: o teste inventou o aviso sem a linha output-file, que quase todo aviso real tem; o código exigia tool-use-id e status colados e, no banco real, não achou nenhum aviso
- correcao: o teste usa a forma real do aviso, e WE-11 cobre com, sem e com outra marca no meio
- skill: factory-licoes: medir a forma do dado real antes de inventar a fixture

## Goal
O dono olha a tarefa e vê quem entregou, quem falhou e quem ainda está sendo testado.

## Mensagens esperadas na base
- WE-1: `expected { codigo: 'sem-resultado', …(3) } to match object { codigo: 'concluido', …(1) }`; WE-2: `failed: expected { codigo: 'sem-resultado', …(3) } to match object { codigo: 'falhou', texto: 'Com erro' }`; WE-3: a mesma, sem o `failed:`.
- WE-6: `expected +0 to be 1`; WE-7: `expected { codigo: 'sem-resultado', …(3) } to match object { codigo: 'esperando', …(2) }`; WE-8: `null {"outcome":null,"mtime":10}: expected { codigo: 'sem-resultado', …(3) } to match object { codigo: 'esperando', …(2) }`.
- WE-10: `expected ' content-visibility: auto; contain-in…' to match /contain-intrinsic-height:\s*auto 150px/`.
- WE-11: `AssertionError: <task-notification>`, com `sem-resultado` no lugar de `concluido`.
- WE-4, WE-5 e WE-9 já passam na base: são guardas.

## Rótulos
- texto novo: "Em teste" (só em português, como os outros estados)

## Bordas
- entrada: bloco cortado, vários blocos, `status` desconhecido, citação do formato (tests/unit/worker-que-entregou.spec.ts, eval_1)
- legado: conversa sem aviso continua como antes (tests/unit/estados-ligacao.spec.ts, eval_1)
- colisao: aviso antigo com o agente ativo de novo; aviso de outra conversa (tests/unit/worker-que-entregou.spec.ts, eval_1)
- tempo: último aviso vence; escrita recente contra antiga (tests/unit/worker-que-entregou.spec.ts, eval_1)
- falha: n/a — só leitura do banco; não há erro novo a tratar
- real: n/a — medido à mão numa cópia do banco real (tarefa 258: 6 "Sem resultado" antes, 0 depois), sem teste automático

## Success Criteria

```bash
# eval_1: typecheck, o fim pelo aviso, o "Em teste" e o que lê os mesmos estados
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/worker-que-entregou.spec.ts && npm run typecheck && npx vitest run tests/unit/worker-que-entregou.spec.ts tests/unit/estado-verdadeiro.spec.ts tests/unit/estados-ligacao.spec.ts tests/unit/factories.spec.ts tests/unit/quadro.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o aviso de fim do agente em segundo plano, o executor em teste e o custo de uma consulta (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- supervisor: Elisa | agentspec:architect:genai-architect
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
