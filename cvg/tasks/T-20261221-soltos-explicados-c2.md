---
id: T-20261221-soltos-explicados-c2
title: "a lista agrupa os executores soltos por projeto e dia, numa linha recolhida com o motivo"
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
  - src/server/metrics.ts
  - src/components/Runs.tsx
  - src/app/globals.css
  - tests/unit/soltos-explicados.spec.ts
  - tests/e2e/soltos-grupo.spec.ts
creates_paths: []
source_note: "F12d: nas 300 execuções mais recentes sobram executores soltos como linha própria; a ingestão já grava o motivo de cada um em meta soltos"
created: 2026-12-21T14:30:00Z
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
evidence_refs: []

tests:
  paths:
    - tests/unit/soltos-explicados.spec.ts
    - tests/e2e/soltos-grupo.spec.ts
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T09:46:51Z
signed_off_sig: hmac-sha256-v3:705d1b9b:37df4b186c5a4ae2a6ac573c105ea1ba6b02b5751130725e458484e4e974207c
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T09:54:29Z
accepted_tier: 1
accepted_attempt_id: 22b1a5a6-2b2d-4e58-9d2e-008c5dd5cc6b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:37df4b186c5a4ae2a6ac573c105ea1ba6b02b5751130725e458484e4e974207c
acceptance_record_digest: sha256:5f6170a441ff56ced6ca755c33fa2ac792478b7dbc09cf7c90136e715aa4df0e
---

Papel: worker Eva | agentspec:python:python-developer; leia a definição dele e atue como tal.

# a lista agrupa os executores soltos por projeto e dia, numa linha recolhida com o motivo

## Pedido do dono
nenhum agente fica sem nome e sem papel; nenhum nó fica sem dados; nenhum dado aparece duplicado; executor que segue solto tem que dizer por quê, sem encher a lista

## Behavior
- **B-1** — `listRuns` com página (`src/server/metrics.ts`) tira da lista de linhas os executores presentes em `meta` chave `soltos` (JSON `{<id da execução>: <motivo>}`, já gravado pela ingestão) e devolve, ao lado de `runs`, `grupos`: um por projeto (`repo`) e dia (`YYYY-MM-DD` de `startedAt`), com `key`, `repo`, `dia`, `startedAt` (o do mais recente), `motivos` (`[{motivo, n}]`) e `runs` (as execuções do grupo, cada uma com o campo `solto` = motivo, do mais recente ao mais antigo). Os grupos cobrem a mesma janela de tempo da página e obedecem à busca `q` e ao filtro de workers [pedido: "sem encher a lista"]
- **B-2** — O custo do grupo não se perde: cada execução do grupo traz o mesmo `nanoUsd` que traria como linha própria, e a soma das execuções da lista com a dos grupos é a de antes; `count` e `all` seguem contando só as linhas [pedido: "nenhum dado aparece duplicado"]
- **B-3** — A lista (`src/components/Runs.tsx`) mostra cada grupo como UMA linha recolhida (`data-testid="run-grupo"`, `<details>` fechado) cujo título (`run-grupo-titulo`) é `N worker solto · <projeto> · <dia>` (plural `N workers soltos`); aberto, mostra o parágrafo `run-grupo-motivo` com `<n>: <motivo>` por motivo, separados por ` · `, e as execuções como linhas normais (`run-item`), cada uma com o motivo no fim do texto do projeto (`run-projeto`). Grupos e linhas seguem a ordem do instante, o mais recente primeiro. Resposta sem `grupos` (campo ausente) funciona como sem grupos [pedido: "tem que dizer por quê"]
- **B-4** — A linha do grupo usa só os tokens de cor e espaço que a lista já usa (nenhuma cor nova no código) e a 390 o grupo aberto cabe sem rolagem horizontal [pedido: "sem encher a lista"]

## Context
`src/server/metrics.ts` monta a página da lista (`listRuns`, `PaginaDeExecucoes`); `src/components/Runs.tsx` a desenha; `src/app/globals.css` guarda os estilos. A chave `soltos` de `meta` e o campo opcional `solto` já têm a forma acima (a folha ligar-por-nascimento a grava: "dois candidatos", "pai desconhecido", "lançado por script, antes do registro de nascimento"). Os testes `tests/unit/soltos-explicados.spec.ts` (caso "soltos saem das linhas") e `tests/e2e/soltos-grupo.spec.ts` já existem na base e são o eval. Testes antigos de lista (`execucoes-*`, `lista-*`, `grupo-*`) interceptam `/api/runs` com JSON sem `grupos`: o componente tem que tolerar o campo ausente. O golden `runs-id-rapido` ignora o campo `grupos`.

## Goal
Na lista, nenhum executor solto aparece como linha própria; eles ficam numa linha recolhida por projeto e dia, e cada um diz o motivo.

## Mensagens esperadas na base (medidas antes do bind)
- `soltos-explicados.spec.ts -t "soltos saem"`: `AssertionError: expected [ 'c', 'b', 'a', 'sup' ] to deeply equal [ 'sup' ]`.
- `soltos-grupo.spec.ts` SG-1, SG-2, SG-3: `expect(locator).toHaveCount(expected) failed; Expected: 1; Received: 0` (sem `run-grupo`).

## Bordas
- entrada: resposta sem `grupos` segue desenhando só as linhas (tests/e2e/execucoes-paginada.spec.ts, guarda)
- legado: a busca `q` sem resultado devolve `grupos` vazio (tests/unit/soltos-explicados.spec.ts)
- colisao: motivos diferentes no mesmo grupo aparecem todos, com a contagem (tests/unit/soltos-explicados.spec.ts e tests/e2e/soltos-grupo.spec.ts)
- tempo: grupos de dias diferentes do mesmo projeto são linhas diferentes (tests/unit/soltos-explicados.spec.ts)
- falha: n/a — a lista não escreve nada
- real: n/a — a contagem nas 300 mais recentes e os screenshots saem no relatório da F12d

## Ciclo anterior
- causa: o loop do ciclo 1 rodou sem LD_LIBRARY_PATH do conda dev-env; o Chromium do Playwright não abre (libasound.so.2) e o eval_1 falhou em 8 s, sem relação com o código
- correcao: o eval_1 exporta LD_LIBRARY_PATH na própria linha do playwright
- skill: fabrica-licoes, Painel: eval com Playwright carrega o LD_LIBRARY_PATH dentro do eval

## Success Criteria

```bash
# eval_1: grupos na API e na lista (na base falha nas asserções acima)
eval_1() {
  npm run build >/dev/null && LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib npx vitest run tests/unit/soltos-explicados.spec.ts && test -f tests/e2e/soltos-grupo.spec.ts && LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib npx playwright test "tests/e2e/soltos-grupo\.spec\.ts"
}
# eval_2: guarda da lista e dos totais (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/runs-id-rapido.spec.ts tests/unit/exec-lista.spec.ts tests/unit/ligar-por-nascimento.spec.ts tests/unit/fabrica-absorvido.spec.ts
}
# eval_3: tipos
eval_3() {
  npm run typecheck
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "os soltos saem das linhas e entram numa linha recolhida por projeto e dia, com o motivo, sem perder o custo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 150
  - id: eval_2
    description: "guarda: lista, golden e ligação seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 90
  - id: eval_3
    description: "tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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
eval_3
```

## Rollback Plan

Reverter `metrics.ts`, `Runs.tsx` e `globals.css`; estacionar a folha com contexto.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Eva | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- cor fixa no CSS ou no componente: só tokens
- duplicar o custo ou a execução (na linha e no grupo)
- editar os testes de eval

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, os testes e2e antigos

## Open Questions
(none)
