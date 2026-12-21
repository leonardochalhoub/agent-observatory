---
id: T-20261221-rotulos-residuais
title: "Os rótulos de máquina que sobraram viram títulos claros; o bot não se repete e o projeto vem resolvido"
titulo: "Títulos claros, bot sem repetição e projeto resolvido no filtro"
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
  - src/server/label.ts
  - src/components/format.ts
  - src/server/metrics.ts
  - tests/unit/rotulos-residuais.spec.ts
creates_paths: []
source_note: "F10b: 3 títulos de máquina, o bot repetido no subtítulo e o projeto da pasta no filtro e no FinOps"
created: 2026-12-21T12:41:09Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T12:41:39Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T12:49:16Z
evidence_refs: []


tests:
  paths:
    - tests/unit/rotulos-residuais.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:eda924da1dfa313a7963bd51be6141be9b77333cb02bf68155de3f69a90d8a67
accepted_tier: 1
accepted_attempt_id: d664e5c9-a1e0-472c-b7d8-bffdbf2826ff
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:eda924da1dfa313a7963bd51be6141be9b77333cb02bf68155de3f69a90d8a67
acceptance_record_digest: sha256:c8775b7fabfa474e7573a9f26e527ef380d7ccb6f89e63642f607be377ff5cf4
---

Papel: worker Eva | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Títulos claros, bot sem repetição e projeto resolvido no filtro

## Pedido do dono
do jeito que está é linguagem de máquina, não dá pra entender o que é cada execução; se for preciso que outras fontes ajustem seus textos, use a /fabrica, monte spec e faça atualização global; se eu peço algo, você já cria um título que resuma o que eu pedi

## Behavior
- **B-1** — `labelOf` tira do título o id de Task-Spec com data sem hífen (`T-AAAAMMDD` sem slug colado), os sufixos `Converge task` e `[Cn ]Exit Check [palavra ]failure`, e o `Exit Check` final; troca os hífens por espaço e põe a 1ª letra em maiúscula; `Exit Check` no meio vira `Conferência final`; título que fica vazio cai no fallback de origem [pedido: "linguagem de máquina"]
- **B-2** — Pedido que começa por `You are a guideline judge` vira `Juiz: confere as diretrizes`; outro `You are …` que não é verificador nem juiz de diretrizes não deixa nome (cai no fallback de origem); o verificador segue `Juiz: confere a entrega` [pedido: "não dá pra entender o que é cada execução"]
- **B-3** — `subtitulo` do bot não repete "bot": o repositório que começa por `bot ` sai, o papel vem sem prefixo e, sem modelo, a fonte (`Claude`) fecha o subtítulo [pedido: "linguagem de máquina"]
- **B-4** — O filtro por projeto (`listRuns` com `project`) e o FinOps (`projects`, `byProject`, `finops` com `project`) usam o repositório resolvido (o da folha conhecida, como na lista), não o da pasta; a soma de `byProject` e os totais não mudam [pedido: "faça atualização global"]

## Context
`regra`/`doNome` (label.ts) já limpam o id com hífen; `subtitulo`/`papel` (format.ts) montam o subtítulo; `projetoCurto` (metrics.ts) é a regra da pasta, e `nomeDaExecucao` já resolve o repositório pela folha: o FinOps e o filtro passam a usar a mesma resolução (`dadosDaFabrica` e `primeiroPedido` já existem na mesma chamada). Os totais do FinOps e das execuções não mudam; no FinOps por projeto muda só o nome do grupo, com a mesma soma.

## Goal
Nenhum título de máquina na lista inteira; o bot não repete "bot"; o filtro e o FinOps dizem o repositório real.

## Mensagens esperadas na base (medidas antes do bind)
- `rotulos-residuais` R-1: `expected 'T-20261219 nav-pendencias Converge ta…' to be 'Nav pendencias'`; R-2: `expected 'Exit Check do Playwright' to be 'Conferência final do Playwright'`; R-3: `expected 'You are a guideline judge. For each c…' to be 'Juiz: confere as diretrizes'`; R-4: `expected 'bot software-engineer · bot Tech Lead…' to be 'Tech Lead Software Engineer · Claude'`; R-5: `expected 0 to be greater than 0`.
- Migrado antes do bind: `projeto-e-papel` P-2 (bot) passa a esperar `vagas · Tech Lead · Claude` e falha na base com `expected 'vagas · bot Tech Lead' to be 'vagas · Tech Lead · Claude'`; nenhuma asserção de dado saiu.

## Bordas
- entrada: título só de processo, pedido sem nome, bot sem papel (tests/unit/rotulos-residuais.spec.ts, eval_1)
- legado: título humano e o id com hífen seguem como eram (rotulos-residuais.spec.ts R-2; titulo-legivel.spec.ts, eval_2)
- colisao: dois repositórios para a mesma folha seguem a regra da lista (projeto-e-papel.spec.ts, eval_2)
- tempo: n/a — texto puro
- falha: folha desconhecida segue "cópia temporária" (rotulos-residuais.spec.ts R-5; finops-nomes.spec.ts, eval_2)
- real: n/a — conferido pelo supervisor na prévia, contando rótulos de máquina antes e depois

## Success Criteria

```bash
# eval_1: rótulos, subtítulo e projeto resolvido
eval_1() {
  test -f tests/unit/rotulos-residuais.spec.ts && npx vitest run tests/unit/rotulos-residuais.spec.ts tests/unit/projeto-e-papel.spec.ts
}
# eval_2: guarda de nomes, lista e FinOps por projeto (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/exec-lista.spec.ts tests/unit/titulo-legivel.spec.ts tests/unit/soltos-explicados.spec.ts tests/unit/finops-projetos.spec.ts tests/unit/ligar-executores.spec.ts tests/integration/finops-nomes.spec.ts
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
    description: "rótulos limpos, subtítulo do bot sem repetição, projeto resolvido"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "guarda: nomes, lista e FinOps por projeto seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 60
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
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

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Eva | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter label.ts, format.ts e metrics.ts; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/rotulos-residuais.spec.ts` ou `tests/unit/projeto-e-papel.spec.ts`
- mudar totais, custo, ids ou o texto da lista fora das regras acima
- reescrever título humano

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, os testes e2e antigos

## Open Questions
(none)
