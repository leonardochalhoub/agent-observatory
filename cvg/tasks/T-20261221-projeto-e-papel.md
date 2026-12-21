---
id: T-20261221-projeto-e-papel
title: "o subtítulo do cartão diz o projeto real, o papel e o modelo; os grupos de soltos dizem o projeto e o dia em dd/mm"
titulo: "O cartão diz em que projeto e com que papel a execução rodou"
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
  - src/components/format.ts
  - src/components/Runs.tsx
  - tests/unit/projeto-e-papel.spec.ts
  - tests/e2e/soltos-grupo.spec.ts
creates_paths: []
source_note: "F10: 930 execuções dizem cópia temporária no subtítulo e o subtítulo não diz o papel nem o modelo"
created: 2026-12-21T15:00:00Z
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
signed_off: false
evidence_refs: []

tests:
  paths:
    - tests/unit/projeto-e-papel.spec.ts
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T11:08:54Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7f11d2d5b7f1715cb832268e255cec119f0d1b49f45b4a329d40b8753558e7cd
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T11:15:05Z
accepted_tier: 1
accepted_attempt_id: 58de05a2-927e-4d61-882e-018e71040d31
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7f11d2d5b7f1715cb832268e255cec119f0d1b49f45b4a329d40b8753558e7cd
acceptance_record_digest: sha256:e991014c17b1c9e02c543ecb98d2bdd08d40e9c839573cee6a45e299b783011a
---

Papel: worker Eva | agentspec:python:python-developer; leia a definição dela e atue como tal.

# O cartão diz em que projeto e com que papel a execução rodou

## Pedido do dono
nenhum agente fica sem nome e sem papel; do jeito que está é linguagem de máquina, não dá pra entender o que é cada execução; cada cartão diz o que a execução fez, em que projeto e qual o papel do agente

## Behavior
- **B-1** — `modeloCurto(m)` (src/components/format.ts) devolve `Haiku 5.5` para `claude-haiku-5-5`, o mesmo para Sonnet e Opus, o texto como veio para o que não é `claude-<nome>-<n>-<n>`, e `null` para `null` [pedido: "nenhum agente fica sem nome e sem papel"]
- **B-2** — `subtitulo(run)` devolve `projeto · papel · modelo`, com o motivo do solto no fim; papel: `bot <role>` (kind bot), `juiz` (role judge), `executor da fábrica` (role executor ou solto), `supervisor` (role supervisor ou com workers), senão o nome da fonte (`Claude`, `Codex`); sem modelo, sem a 3ª parte; `Runs.tsx` usa `subtitulo` no `run-projeto` [pedido: "qual o papel do agente"]
- **B-3** — O repositório do cartão (`repo`) de uma execução em pasta temporária `cvg-wt-*` sem pai vira o repositório da folha quando o id de Task-Spec do nome, do título ou do pedido está nas linhas de papel da fábrica (id e id sem ciclo); sem folha conhecida segue `cópia temporária` [pedido: "em que projeto"]
- **B-4** — O título do grupo de soltos mostra o dia em dd/mm (`3 workers soltos · painel · 20/12`) [pedido: "linguagem de máquina"]

## Context
`nomeDaExecucao` (metrics.ts) calcula `{ label, repo }` da lista e do detalhe; `projetoCurto` (também usado pelo FinOps e pelo filtro por projeto) NÃO muda: o agrupamento do FinOps por projeto e os totais ficam como estão, só o rótulo do cartão passa a dizer o repositório real. O mapa `task_id → project` vem das linhas `fabrica_role` já ingeridas, na mesma leitura de `titulosDaFabrica`. Fica para depois: especialista e modelo do registro de nascimento (`nascimentos.jsonl`) quando o transcript não os traz.

## Goal
O subtítulo de cada cartão diz projeto real, papel e modelo; o grupo de soltos diz o dia como dd/mm.

## Mensagens esperadas na base (medidas antes do bind)
- `P-1`, `P-2`: `AssertionError: expected undefined to be …` (as funções não existem).
- `P-3`: `AssertionError: expected 'cópia temporária' to be 'fab-real'`.
- `soltos-grupo SG-1`: título `3 workers soltos · painel · 2026-12-20` em vez de `… · 20/12` (já migrado).

## Bordas
- entrada: modelo ausente ou que não é Claude; papel ausente (tests/unit/projeto-e-papel.spec.ts, eval_1)
- legado: banco sem linhas de papel da fábrica: o repositório segue `cópia temporária` (P-3, eval_1)
- colisao: dois ciclos da mesma folha (-c1, -c2) dão o mesmo repositório (P-3, eval_1)
- tempo: dia em dd/mm vem do dia ISO já calculado; sem mudar o fuso (tests/e2e/soltos-grupo.spec.ts, eval_1)
- falha: id sem folha conhecida não derruba nada (P-3, eval_1)
- real: n/a — conferido pelo supervisor na prévia, contando "cópia temporária" antes e depois

## Success Criteria

```bash
# eval_1: subtítulo, repositório e dia (build antes do e2e)
eval_1() {
  test -f tests/unit/projeto-e-papel.spec.ts && npx vitest run tests/unit/projeto-e-papel.spec.ts && npm run build >/dev/null && LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib npx playwright test "tests/e2e/soltos-grupo\.spec\.ts"
}
# eval_2: guarda da lista e dos nomes (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/exec-lista.spec.ts tests/unit/titulo-legivel.spec.ts tests/unit/soltos-explicados.spec.ts tests/unit/runs-id-rapido.spec.ts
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
    description: "o subtítulo diz projeto, papel e modelo; o repositório real aparece; o grupo diz dd/mm"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 150
  - id: eval_2
    description: "guarda: lista e nomes seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 60
  - id: eval_3
    description: "tipos fecham"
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

Reverter format.ts, Runs.tsx e metrics.ts; estacionar a folha com contexto.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Eva | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/projeto-e-papel.spec.ts` ou `tests/e2e/soltos-grupo.spec.ts`
- mudar `projetoCurto`, totais, custo ou ids
- mudar o fuso do dia do grupo
- cor nova fixa no código

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, `src/server/label.ts`, os testes e2e antigos

## Open Questions
(none)
