---
id: T-20261222-execucao-na-hora-c2
title: "A página de uma execução mostra os dados na hora, e o sinal ao vivo não pula"
titulo: "Execução na hora"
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
  - src/app/api/runs/route.ts
  - src/components/AoVivo.tsx
  - src/components/ao-vivo.css
creates_paths: []
source_note: "F18a execucao-na-hora"
created: 2026-12-24T15:17:40Z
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
accepted_at: 2026-12-24T15:38:39Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Renata
signed_off_at: 2026-12-24T15:27:52Z
signed_off_sig: hmac-sha256-v3:705d1b9b:83650a952a0f1ce53b72d1e0737acc2b56d54f20b9b45f4f0a953c033b191aa1
accepted_tier: 1
accepted_attempt_id: 04a794b2-6a6c-47df-bc4d-e55993c714d3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:83650a952a0f1ce53b72d1e0737acc2b56d54f20b9b45f4f0a953c033b191aa1
acceptance_record_digest: sha256:36a3320f93f455d17395885ea430992a75795bc7d108888a22e8a60932ba781a
---
Papel: worker Davi | especialista-telas.

# A página de uma execução mostra os dados na hora, e o sinal ao vivo não pula

## Pedido do dono
- "A página de uma execução mostra os dados na hora, e o sinal ao vivo não pula".
- Designer, 24/12 12:05: "enquanto busca, a pílula mantém a hora que já mostrava, e só o sinal gira".

## Ciclo anterior

- causa: o teste lia o antes da pílula antes de a hora aparecer
- correcao: o teste espera a hora; o código do 1º laço passa
- skill: task-spec

## Goal
`/api/runs?id=` responde sem a fila das contas pesadas. Na pílula "ao vivo", a busca não troca texto nem largura.

## Context
Medido na prévia às 12h: `/api/runs?id=N&limit=1` leva 2,5 s quando o banco muda, porque a resposta por `id` passa por `reply(…, request)` e espera na fila das contas pesadas; a conta leva de 20 a 70 ms. A pílula troca "dados de {hora}" por "atualizando…" a cada busca e muda de largura (`src/components/AoVivo.tsx`).

## Behavior
- **B-1** — `/api/runs?id=N&limit=1` responde sem passar pela fila; a lista sem `id` segue pela fila; `id` malformado ou inexistente responde como hoje [pedido: "A página de uma execução mostra os dados na hora"] (EH-1, EH-2, EH-3)
- **B-2** — Na busca com hora já mostrada, a pílula mantém o texto e a largura; o nome do botão acompanha o texto à vista [pedido: "enquanto busca, a pílula mantém a hora que já mostrava"] (AP-1)
- **B-3** — "atualizando…" só quando ainda não há hora [pedido: "o sinal ao vivo não pula"] (AP-2)
- **B-4** — Com menos movimento, a busca mostra o anel e o ponto, e não o arco [pedido: "só o sinal gira"] (AP-3)

## Onde mexer
- `src/app/api/runs/route.ts`: o fim do ramo com `limit` passa de `}, request);` a `}, raw === null ? request : undefined);`.
- `src/components/AoVivo.tsx`: a linha do "atualizando…" vira `if (estado === "buscando" && quando === null)`; a busca com hora cai no ramo de `quando`. Em `Sinal`, "buscando" leva também o anel e o ponto (classe própria), além do arco.
- `src/components/ao-vivo.css`: o anel e o ponto da busca ficam escondidos; dentro do bloco `prefers-reduced-motion` que já existe, o arco some e os dois aparecem.
- NÃO mude `estadoDaPilula` nem os tempos.

## Armadilhas
- `tests/unit/ao-vivo-base.spec.ts` confere trechos do CSS: preserve-os.

## Mensagens esperadas na base
- EH-1: `x-dados-de` presente. AP-1: texto "atualizando…" durante a busca. AP-3: não há `.ponto` na busca.

## Rótulos
Nenhum texto novo.

## Success Criteria

```bash
# eval_1: tipos e a unidade da pílula
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 240 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 200 npx vitest run tests/unit/ao-vivo-base.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: build, a integração da rota e as telas da pílula
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  timeout 300 npx vitest run tests/integration/execucao-na-hora.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo-pilula.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a unidade da pílula"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "integração da rota (EH-1 a EH-3) e telas (AP-1 a AP-3)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 400
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Bordas
- entrada: id malformado e inexistente (tests/integration/execucao-na-hora.spec.ts, EH-3, eval_2)
- legado: a lista sem `id` segue pela fila (EH-2, eval_2)
- colisao: contas pesadas na fila enquanto se pede a execução (tests/integration/execucao-na-hora.spec.ts, EH-1, eval_2)
- tempo: busca presa por 3 s com relógio falso (tests/e2e/ao-vivo-pilula.spec.ts, AP-1, eval_2)
- falha: primeira carga sem resposta não inventa hora (AP-2, eval_2)
- real: n/a — dado real não entra no repositório; o tempo por id se mede na prévia

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Renata | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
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
