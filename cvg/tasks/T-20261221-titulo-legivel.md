---
id: T-20261221-titulo-legivel
title: "o nome da execução na lista é o título da folha em português simples, não id nem texto de máquina"
titulo: "A lista de Execuções diz o que cada execução fez"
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
  - src/server/metrics.ts
  - src/server/adapters/fabrica.ts
  - tests/unit/titulo-legivel.spec.ts
creates_paths: []
source_note: "F10: 224 execuções começam com T-20…, 677 com You are…, 15 com [Orca; o título legível nasce no medidor (fabrica PR 109)"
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
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/unit/titulo-legivel.spec.ts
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

# A lista de Execuções diz o que cada execução fez

## Pedido do dono
do jeito que está é linguagem de máquina, não dá pra entender o que é cada execução; se eu peço algo, você já cria um título que resuma o que eu pedi, para dizer no registro de execuções

## Behavior
- **B-1** — `labelOf` aceita um 4º argumento opcional `{ titulos?: ReadonlyMap<string,string>; role?: string|null }`. Nome ou título com id de Task-Spec (`T-AAAAMMDD-…`) vira o título do medidor da folha (o id com e sem o sufixo de ciclo `-c2`/`-d`); sem título conhecido, vira `Tarefa da fábrica: <palavras do nome da folha>` (sem data, sem ciclo, hífen vira espaço); os sufixos `task`, `Converge task`, `Cvg task`, `exit check`, `Exit Check failure`, `eval_N failure` saem [pedido: "linguagem de máquina"]
- **B-2** — Pedido que abre com `Tarefa: <titulo>` (brief do executor da fábrica) vira `<titulo>`; pedido `You are executing ONE…` leva o id de `tasks/T-….md` do próprio pedido pelo caminho do B-1 [pedido: "entender o que é cada execução"]
- **B-3** — `You are an adversarial verifier…` vira `Juiz: confere a entrega`; `[Orca: …` vira `Bot <role>` (ou `Sessão de bot` sem role) [pedido: "linguagem de máquina"]
- **B-4** — Texto sem id de Task-Spec e sem esses prefixos não muda (`Rodar a task`, `executor x · c2`, `You are working inside Orca.`) [pedido: "o que eu pedi"]
- **B-5** — A ingestão grava `titulo` do `factory/runs.jsonl` como `title` das linhas de papel da fábrica; a lista monta o mapa `task_id → title` a partir delas e passa a `labelOf`; a busca da lista continua achando o nome cru (id técnico) além do rótulo, e o cru não vai para a API [pedido: "para dizer no registro de execuções"]

## Context
`labelOf` (src/server/label.ts) já escolhe name ?? title ?? 1ª linha do pedido; só a saída passa pela limpeza nova. `nomeDaExecucao` (metrics.ts) chama `labelOf` na lista, no detalhe, no FinOps e em "Por agente"; o mapa é lido do banco uma vez por chamada da lista. O adaptador da fábrica (adapters/fabrica.ts) monta as linhas de papel. Totais e custos não mudam: só texto. Fonte do título da tarefa do Orca (`--task-title`) não existe no transcript nem no banco: fica como pendência, o título do medidor e o da 1ª linha cobrem a lista hoje.

## Goal
Nenhum cartão da lista começa com `T-20`, `You are`, `[Orca` nem termina em `task`/`exit check`/`Exit Check failure`.

## Mensagens esperadas na base (medidas antes do bind)
- `T-1`: `AssertionError: expected 'T-20261220-f1-04c-pdf-c2 Exit Check f…' to be 'Ler PDFs com bytes brutos'`.
- `T-2`: `expected 'Tarefa: Mostrar o custo de cada agente' to be 'Mostrar o custo de cada agente'`.
- `T-3`: `expected 'You are an adversarial verifier.' to be 'Juiz: confere a entrega'`.
- `T-4` (sem ctx, caso final): `expected 'T-20261220-gami-selo-c2 Exit Check fa…' to be 'Tarefa da fábrica: gami selo'`; os textos comuns já passam (guarda).
- `T-5`: `expected [ Array(1) ] to include 'Mostrar o selo de conquista na página'`.

## Bordas
- entrada: nome vazio, só id, id com ciclo, sem título conhecido (tests/unit/titulo-legivel.spec.ts, eval_1)
- legado: banco sem `title` nas linhas da fábrica: o rótulo cai nas palavras da folha (tests/unit/titulo-legivel.spec.ts, T-1)
- colisao: ids repetidos em ciclos -c1/-c2 dão o mesmo título (T-1, eval_1); rótulos iguais já ganham a hora em "Por agente" (guarda tests/unit/exec-lista.spec.ts, eval_2)
- tempo: n/a — sem datas
- falha: runs.jsonl sem `titulo` ou com valor não texto não derruba a ingestão (eval_2, tests/unit/fabrica.spec.ts)
- real: n/a — conferido pelo supervisor na prévia, nas 50 primeiras linhas, antes e depois

## Success Criteria

```bash
# eval_1: o nome legível (hermético)
eval_1() {
  test -f tests/unit/titulo-legivel.spec.ts && npx vitest run tests/unit/titulo-legivel.spec.ts
}
# eval_2: guarda da lista, da fábrica e dos nomes (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/exec-lista.spec.ts tests/unit/fabrica.spec.ts tests/unit/soltos-explicados.spec.ts tests/unit/runs-id-rapido.spec.ts tests/unit/nomes-repetidos.spec.ts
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
    description: "o nome da execução sai em português simples (id, sufixo, prefixo de sistema) e a busca pelo id cru continua achando"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "guarda: lista, fábrica e nomes seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 60
  - id: eval_3
    description: "tipos fecham com o 4º argumento de labelOf"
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

Reverter label.ts, metrics.ts e adapters/fabrica.ts; estacionar a folha com contexto.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Eva | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/titulo-legivel.spec.ts`
- mudar totais, custo ou ids; o id técnico segue no detalhe e na busca
- chamar modelo para resumir texto de transcript
- cor nova fixa no código

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, os testes e2e antigos

## Open Questions
(none)
