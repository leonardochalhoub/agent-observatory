---
id: T-20261222-quadro-com-cartoes-c2
title: "Quadro mostra tudo quando a sprint não tem histórias"
titulo: "Quadro mostra tudo quando a sprint não tem histórias"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: especialista-telas
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/QuadroAgile.tsx
  - src/components/sprint-quadro.tsx
  - src/i18n/sprint-quadro.json
creates_paths: []
source_note: "Aba Agile, parte 2 (quadro-com-cartoes) da spec da tarefa 249; a spec fica fora do repositório"
created: 2026-12-26T01:50:36Z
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
signed_off: true
signed_off_by: supervisor:Heloísa
signed_off_at: 2026-12-26T02:34:35Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T02:49:28Z
evidence_refs: []

tests:
  na: "testes do supervisor (tests/unit/quadro-com-cartoes.spec.ts e os casos QU-2, QS-1, QS-3 e QS-4 em tests/e2e/agile-quadro-sprint.spec.ts), commitados antes do bind"
signed_off_sig: hmac-sha256-v3:705d1b9b:d1d3ddbe7f1514975a028e7c9f5141d084f4e724bbc488c7f7dc074084ffcbf8
accepted_tier: 1
accepted_attempt_id: 70d8cc09-2c11-4e7e-a049-ffa383ef148e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d1d3ddbe7f1514975a028e7c9f5141d084f4e724bbc488c7f7dc074084ffcbf8
acceptance_record_digest: sha256:c541ba4898e3335b63a9eb66bff746e569fca3170132ca0c9fd0e06ca2dc5d8e
---

Papel: worker Rui | especialista-telas.

# Quadro mostra tudo quando a sprint não tem histórias

## Pedido do dono

Sem sprint aberta, ou com a sprint sem histórias, o quadro abre com as histórias de todas as situações e diz isso em uma linha. Com histórias na sprint aberta, o quadro continua só com as dela. Fonte: spec da tarefa 249, parte 2 (fora do repositório).

Trechos da spec:

> "abrir com as histórias de todas as situações, e dizer isso em uma linha"
> "continuar abrindo só com as dela"
> "a sprint só filtra o Quadro quando tem histórias"
> "Sem sprint aberta, ou com a sprint sem histórias, o Quadro"
> "dizer isso em uma linha"

## Behavior

- **B-1** — GIVEN nenhuma sprint aberta nesta factory WHEN o quadro abre THEN mostra as histórias de todas as situações, sem chip "Fora da sprint", e uma linha "Nenhuma sprint aberta. Aqui estão todas as tarefas.". A sprint planejada não entra no filtro. [pedido: "abrir com as histórias de todas as situações, e dizer isso em uma linha"]
- **B-2** — GIVEN sprint aberta sem histórias desta factory WHEN o quadro abre THEN mostra todas, com a linha "Nada na Sprint {n} ainda. Aqui estão todas as tarefas.", sem chip e sem botão "Ver as tarefas". [pedido: "com a sprint sem histórias"]
- **B-3** — GIVEN sprint aberta com histórias desta factory WHEN o quadro abre THEN mostra só as dela; o chip "Fora da sprint: {n}" conta as de fora e alterna como hoje. [pedido: "continuar abrindo só com as dela"]
- **B-4** — GIVEN só a sprint planejada tem histórias (nenhuma aberta) WHEN o quadro abre THEN não filtra. A sprint só filtra o quadro quando há sprint aberta com histórias. [pedido: "a sprint só filtra o Quadro quando tem histórias"]
- **B-5** — Os sinais do papel e "Dias úteis restantes" seguem o conjunto que o quadro mostra: sem filtro, não há dias úteis da sprint. [pedido: "Sem sprint aberta, ou com a sprint sem histórias, o Quadro"]
- **B-6** — Os textos novos existem em pt, es e en em `src/i18n/sprint-quadro.json`. As frases que contavam as tarefas de fora ("… tarefas fora dela") e o botão "Ver as tarefas" saem da tabela. [pedido: "dizer isso em uma linha"]

## Context

- Base: `origin/painel-v1` em `9801dbe0`. Folha independente da folha `agenda-na-hora` (arquivos disjuntos; podem andar juntas).
- Hoje, em `QuadroAgile.tsx` (~191-203), `alvo` é a sprint aberta ou, sem ela, a planejada. Sem histórias, o quadro esconde tudo e mostra a linha "Nada na Sprint {n} ainda. {m} tarefas fora dela." com o botão "Ver as tarefas" (`SprintVazia` em `sprint-quadro.tsx`).
- A regra nova: o filtro vale só com sprint aberta que tem histórias desta factory (`naSprintDaFactory > 0`). Sem isso, o quadro mostra tudo e diz em uma linha. O endereço `sprint=tudo` continua valendo (QS-3).
- Interpretação: R-8 fala só de sprint aberta; a planejada com histórias não filtra (B-4). Se o dono quiser que ela filtre, B-4 muda (ver Open Questions).

## Onde mexer

- `src/components/QuadroAgile.tsx`: o filtro usa só a sprint aberta com histórias; o chip aparece só com filtro; a linha de "todas" aparece quando não há filtro e a resposta de sprints chegou (sem resposta, não se afirma nada); sinais e dias úteis usam o mesmo conjunto.
- `src/components/sprint-quadro.tsx`: `SprintVazia` perde a contagem e o botão; diz a linha de "todas" (com a sprint aberta ou sem ela).
- `src/i18n/sprint-quadro.json`: entram as frases novas (pt, es, en); saem as que não são mais usadas.

Textos (valor em pt; depois es e en, nessa ordem, na tabela):

- "Nada na Sprint {n} ainda. Aqui estão todas as tarefas." → "Nada en la Sprint {n} todavía. Aquí están todas las tareas.", "Nothing in Sprint {n} yet. All tasks are here."
- "Nenhuma sprint aberta. Aqui estão todas as tarefas." → "Ninguna sprint abierta. Aquí están todas las tareas.", "No open sprint. All tasks are here."

## Ciclo anterior

- causa: o filtro de casos do eval pegava outros casos de tela
- correcao: o eval passou a escolher so o caso pedido
- skill: factory-licoes

## Goal

O quadro abre com as histórias de todas as situações quando não há sprint aberta com histórias, e diz isso em uma linha; com histórias na sprint aberta, continua só com as dela.

## Bordas

- entrada: `sprint=tudo` no endereço mostra todas, com a sprint cheia e o chip "Voltar à sprint" ligado, sem linha de sprint vazia (QS-3) (eval_1)
- legado: n/a — o endereço antigo é o mesmo caso de entrada (QS-3).
- colisao: n/a — o quadro não grava nada novo aqui; arrastar segue como antes.
- tempo: n/a — sem relógio novo; os dias úteis só aparecem com filtro (B-5).
- falha: sem a resposta de `/api/agile/sprints` (erro), a linha não aparece e as tarefas seguem; falta de dado não vira "nenhuma sprint aberta" (QS-4) (eval_1)
- real: n/a — nomes, números e datas são inventados ("Loja Aurora", Sprint 26).


## Success Criteria

Cada critério é uma função bash que devolve 0 (passa) ou diferente de 0 (falha). O primeiro bloco de código é este: o navegador de tela roda só dentro da trava de fila.

```bash
# eval_2: telas no navegador (casos escolhidos com -g); build antes e fora da trava; a trava só em volta do playwright
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-quadro-sprint.spec.ts -g "QU-2|QS-|SQ-2" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-quadro.spec.ts -g "AQ-1 \(" 2>&1 | tail -40
}

# eval_1: tipos, textos nos três idiomas e varreduras do repositório
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/quadro-com-cartoes.spec.ts tests/unit/papel-quadro.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, textos pt, es e en da linha de todas e das frases que saem, varreduras e regras de sinais do papel"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "telas: sprint vazia com todas e a linha; sem sprint aberta com a planejada sem filtro e sem dias úteis; sprint=tudo; falha de sprints sem linha; filtro com histórias (SQ-2); 280 (AQ-1) sem mudança"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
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

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis

- supervisor: Heloísa | agentspec:architect:genai-architect
- worker: Rui | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os três arquivos (`git checkout -- <caminhos>`). O quadro volta a esconder tudo quando a sprint aberta está vazia, como hoje. Nenhum dado gravado muda.

## Observability Hooks

(none — tela sem métrica nova; a medida de uso fica para a prévia)

## Anti-Patterns

- **Don't tirar o filtro da sprint aberta com histórias** — R-9 pede que o quadro continue só com as dela.
- **Don't usar a planejada para filtrar** — B-4: só a sprint aberta com histórias filtra.
- **Don't dizer "nenhuma sprint aberta" enquanto a resposta de sprints não chegou** — dado que falta não é zero (QS-4).
- **Don't mexer nas cores ou no CSS sem necessidade** — o desenho é o da amostra aprovada; a linha nova usa o mesmo lugar da antiga.
- **Don't editar os testes do contrato** — `tests/unit/quadro-com-cartoes.spec.ts` e os casos QU-2, QS-1, QS-3, QS-4 são a prova.

## Do-Not-Touch

Arquivos que o executor não pode modificar:

- src/app/api/agile/sprints/route.ts
- src/app/api/agile/rituais/route.ts
- src/server/agile/sprints.ts
- src/lib/papel-quadro.ts
- src/lib/sprint.ts
- src/components/sprint-quadro.css
- tests/unit/papel-quadro.spec.ts
- tests/unit/pecas-do-quadro.spec.ts
- tests/e2e/agile-quadro.spec.ts

## Open Questions

1. **Planejada com histórias** — o contrato não filtra por ela (R-8 fala só de sprint aberta). Se o dono quiser que a planejada filtre, B-4 muda.
2. **Textos novos** — "Nenhuma sprint aberta. Aqui estão todas as tarefas." e "Nada na Sprint {n} ainda. Aqui estão todas as tarefas." são propostos aqui. O Designer pode trocar a redação sem mudar a regra; a chave da tabela muda junto.
