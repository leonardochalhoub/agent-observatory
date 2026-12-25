---
id: T-20261222-centavo-chegada-nome
title: "Tokenomics: name the arrival time and say when most calls lack it"
titulo: "A linha de tempo diz o que mede e quando falta dado"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 1
agent: any
parent: (none)
depends_on: [T-20261222-centavo-cliques-formato]
supersedes: (none)

touches_paths:
  - src/server/gastos.ts
  - src/lib/gastos.ts
  - src/components/tokenomics/centavo.tsx
  - src/i18n/tokenomics.json
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "spec F96 tokenomics-centavo, parte 2 (pedido do dono em 24/12/2026, spec v2): folha 2 de 2 (tela)"
created: 2026-12-25T04:30:00Z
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
evidence_refs: []
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T06:22:42Z
accepted_tier: 1
accepted_attempt_id: 2e411b3d-ae6c-4dc6-b2cb-02bada3a25e1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:89033d02a61e7368d1fc3c7bfc3ad9f0ae63c4100bcdc293a889f0a422502dc1
acceptance_record_digest: sha256:4964cba4e5002ca733783c98881952bd483c4be3b36e34ae6d4e27a7b00edd13
---

## Pedido do dono
- P1 (25/12/2026, coordenador, sobre a foto a 1272): "Diga o que ela mede (e por que só 1 chamada tem tempo), dê nome ao número na tela, acerte o singular nos três idiomas e, se o dado não existe na maioria, a linha diz isso em vez de mostrar um número de uma chamada só."

## Context
A linha `[data-chegada]` mostra `read_at − ts` (quanto a chamada demora para aparecer no painel) de todas as chamadas das últimas três horas, só as lidas depois de o servidor subir (`chegadaDe`, `src/server/gastos.ts`). Ela não é da fatia aberta. Logo depois de o servidor religar, quase nenhuma chamada tem tempo medido, e a tela mostrava "mediana 30,9 s, maior 30,9 s, em 1 chamadas".

## Goal
A linha tem nome, usa o singular certo e, quando a maioria das chamadas não tem tempo medido, diz isso no lugar do número.

## Behavior
- **B-1** total. `chegadaDe` devolve, além da medida, `total`: quantas chamadas há nas três horas, com ou sem tempo medido. Sem nenhuma medida continua `null`. Em `src/lib/gastos.ts` o tipo de `chegada` aceita `total` opcional. [pedido: "Diga o que ela mede"] Prova: eval_1.
- **B-2** nome. Com maioria medida (sem `total`, ou `casos * 2 > total`), a linha é "Tempo até aparecer no painel (todas as chamadas, últimas 3 h): " seguido da medida: "mediana {m} s; p90 de {p} s e p99 de {q} s, em {n} chamadas" (com p90 e p99), ou "mediana {m} s, maior {x} s, em {n} chamadas", ou, com um caso só, "{m} s, em 1 chamada". [pedido: "dê nome ao número na tela, acerte o singular"] Prova: eval_2.
- **B-3** falta. Com `casos * 2 <= total`, a linha não mostra número de tempo: "Tempo até aparecer no painel: sem esse dado na maioria das chamadas. Só {n} de {t} das últimas 3 h têm tempo medido." ("Só 1 de {t} das últimas 3 h tem tempo medido." com um caso). Com `chegada` `null`: "Tempo até aparecer no painel: ainda medindo". [pedido: "a linha diz isso em vez de mostrar um número de uma chamada só"] Prova: eval_2.
- **B-4** idiomas. As frases saem nos três idiomas, exatamente como o teste CL-7 as escreve; os números pelas funções que o bloco já usa (`segundos`, `int`). As chaves antigas que deixam de ser usadas saem de `tokenomics.json`. [pedido: "nos três idiomas"] Prova: eval_1, eval_2.

## Testes
Já escritos: `tests/unit/chamadas-servidor.spec.ts` (CH-5 com `total`) e CL-7 em `tests/e2e/cliques-primeiro-nivel.spec.ts` (frases exatas em pt, es e en).

## Bordas
- entrada: `chegada` null e `total` ausente: CL-7 em `tests/e2e/cliques-primeiro-nivel.spec.ts`.
- legado: resposta sem `total` segue mostrando o número, caso de 120 chamadas em `tests/e2e/cliques-primeiro-nivel.spec.ts`.
- colisao: n/a — campo novo na resposta, sem outro com o nome.
- tempo: metade exata não é maioria, 3 de 6 em `tests/e2e/cliques-primeiro-nivel.spec.ts`.
- falha: n/a — sem chamada nova, a conta é a mesma.
- real: n/a — dados inventados.

## Success Criteria

```bash
# eval_2: a tela
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  git checkout -q -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cliques-primeiro-nivel.spec.ts -g "CL-7|CL-12" --reporter=line 2>&1 | tail -40
}
# eval_1: tipos, servidor e textos
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/chamadas-servidor.spec.ts tests/unit/idioma.spec.ts tests/unit/tokenomics-equipe.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, total da chegada, textos e regra de números"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-4]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "frases da linha nos três idiomas, sem rolar para o lado"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 1
  circuit_breaker_no_progress: 1
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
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
- supervisor: Vera | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
`git revert` do commit: volta a linha antiga; nada é gravado no banco.

## Observability Hooks
(none)

## Anti-Patterns
- gravar qualquer coisa no banco ou mudar quando o tempo é medido;
- mostrar número de tempo quando a maioria não tem o dado.

## Do-Not-Touch
- src/components/data.ts
- src/components/format.ts
- src/components/tokenomics/chamadas.tsx
- src/server/db.ts
- src/server/ingest.ts

## Open Questions
(none)
