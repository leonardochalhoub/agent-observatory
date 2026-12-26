---
id: T-20261222-periodo-data-cabe
title: "A data do período cabe inteira no Dashboard"
titulo: "A data do período cabe inteira ao lado do filtro"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/dashboard.css
creates_paths: []
source_note: "item 243 v10 (tarefa 243): folha pequena fora das cinco partes do período; o filtro já está no ar"
created: 2026-12-25T22:00:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: "periodo-base no ar: o grupo Período já está no Dashboard (src/components/Dashboard.tsx, Periodo.tsx)"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off: true
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind: tests/e2e/periodo-data-cabe.spec.ts"
signed_off_by: supervisor:Flora
signed_off_at: 2026-12-25T23:48:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8f9113d5261cb324a9a3df1b8ce99bb036bace0bedb07363ba667d4da9a27e32
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T23:54:04Z
accepted_tier: 1
accepted_attempt_id: 43447db4-28f3-46e0-81ba-20a401a42cd8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8f9113d5261cb324a9a3df1b8ce99bb036bace0bedb07363ba667d4da9a27e32
acceptance_record_digest: sha256:ba77ef032fa12743bb003b725b9770b79b5fbdfbeef527851364636c4624e376
---

Papel: worker Clara | especialista-telas; leia a definição dela e atue como tal.

# A data do período cabe inteira ao lado do filtro no Dashboard

## Pedido do dono
- "Sim, construa" (item 243, P2, sobre a amostra `periodo-em-todas.html`): o desenho é a amostra, e a linha do título leva o período à direita (`O filtro de período no lado direito da faixa`, item 243 v10, parte 1).
- Relato do supervisor, item 243: a 1272 × 649 a data "dados de …" ao lado do filtro aparece cortada. Deve caber inteira, em pt, es e en, no claro e no escuro, sem quebrar a 1248 × 790 nem a 390 × 844.

## Context
- O texto do período é `.dashboard-periodo-texto` (`src/components/Dashboard.tsx`, perto da linha 244). Ele fica numa linha só com `white-space: nowrap` e `text-overflow: ellipsis` a partir de 1100 px (`src/components/dashboard.css`, linhas 12 a 15). A linha do título tem 40 px na faixa (`src/components/factory-no-topo.css`, linha 54).
- Medido na base, a 1272 × 649, sem CSS novo: texto natural pt 297 px em caixa de 282 px (cortado); es 296 px em 222 px (cortado, porque o grupo de período é mais largo em es: o escopo "Semana, vale para todas las pestañas" tem 214 px); en 305 px em 325 px (cabe). A 1248 × 790 pt e es também cortam; a 390 × 844 o texto já quebra em linhas e cabe.
- Solução medida na página de teste (não está em `src`): a partir de 1100 px o texto ocupa até duas linhas de 16 px (`-webkit-line-clamp: 2`), e só corta depois da segunda. Com isso, a 1272 e a 1248 os três idiomas cabem (32 px dentro dos 40 px da faixa), e a 390 e a 1099 não mudam. O grupo e o escopo continuam numa linha (periodo.css), e nenhum botão muda de tamanho.
- Fora do alcance: o escopo não quebra (periodo.css, comentário de 1100 px), e a faixa não ganha altura. Abaixo de 1100 px o texto já quebra sozinho e segue assim.
- Dados: fixtures inventadas (`tests/e2e/dashboard-cena.ts`, `dashboardFalso`); a data do leitor é a da cena, 22/12 19:00.

## Goal
A data "dados de …" do Dashboard aparece inteira, em duas linhas no máximo, ao lado do grupo Período, a 1272 × 649, nos três idiomas e nos dois temas; a 1248 × 790 e a 390 × 844 a linha não quebra.

## Behavior
- **B-1** — A 1272 × 649, em pt, es e en, no claro e no escuro, o texto do período não corta na horizontal nem na vertical (`scrollWidth <= clientWidth`, `scrollHeight <= clientHeight`) e termina antes do grupo Período. [pedido: "Sim, construa"]
- **B-2** — A 1248 × 790 os cinco botões seguem numa linha e o texto não encosta neles; a 390 × 844 a página não rola para o lado e o texto cabe na largura da tela. [pedido: "O filtro de período no lado direito da faixa"]

## Bordas
- entrada: n/a — o texto vem pronto de `/api/dashboard`; não há entrada nova.
- legado: abaixo de 1100 px a regra não muda (o texto já quebra em linhas); a 390 × 844 é o caso medido (DC-2). Os testes de aviso do canto (`tests/e2e/aviso-no-canto.spec.ts`, AC-1 e AC-2) seguem verdes e entram no eval_2.
- colisao: n/a — sem escrita concorrente.
- tempo: n/a — a data já vem formatada da API; a folha não calcula data.
- falha: n/a — sem I/O novo; se `/api/dashboard` falhar, a linha segue como hoje.
- real: n/a — motivo: a prévia com dado real a 1272 × 649 é do supervisor, na entrega; esta folha prova com a cena inventada.

## Success Criteria

```bash
# eval_1: tipos e o CSS do projeto (sem cor fixa; static.spec.ts)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npx tsc --noEmit 2>&1 | tail -30 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -30
}

# eval_2: build e telas (Playwright só com -g, dentro da trava; LD_LIBRARY_PATH do dev-env para o navegador)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  timeout 180 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  timeout 240 flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/periodo-data-cabe.spec.ts tests/e2e/aviso-no-canto.spec.ts -g "DC-|AC-1|AC-2" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto e static.spec.ts (nenhuma cor fixa, nenhum innerHTML no src)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "texto do período inteiro a 1272 × 649 nos três idiomas e temas (DC-1); a 1248 e 390 sem quebra (DC-2); aviso do canto AC-1 e AC-2 seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 2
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
eval_2
```

## Papéis
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Clara | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
`git checkout -- src/components/dashboard.css`.

## Observability Hooks
(none)

## Anti-Patterns
- editar testes
- mexer no escopo do texto (`Semana, vale para …`) ou no tamanho dos botões para caber
- trocar o `-webkit-line-clamp` por uma largura fixa em pixels

## Do-Not-Touch
- `src/components/Dashboard.tsx`
- `src/components/Avisos.tsx`
- `src/components/periodo.css`
- `src/components/factory-no-topo.css`
- `src/components/Periodo.tsx`
- `src/i18n/periodo.json`
- `tests/e2e/periodo-data-cabe.spec.ts`
- `tests/e2e/aviso-no-canto.spec.ts`

## Open Questions
(none)
