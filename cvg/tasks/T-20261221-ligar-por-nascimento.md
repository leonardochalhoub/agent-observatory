---
id: T-20261221-ligar-por-nascimento
title: "a ingestão liga o executor ao pai pelo registro de nascimento, antes de qualquer outra prova"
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
  - src/server/derive.ts
  - src/server/ingest.ts
  - src/server/config.ts
  - tests/unit/ligar-por-nascimento.spec.ts
  - tests/unit/soltos-explicados.spec.ts
creates_paths: []
source_note: "F12d: 263 de 300 execuções recentes são executores soltos; a fábrica agora grava o nascimento de cada executor em um registro global"
created: 2026-12-21T12:30:00Z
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
    - tests/unit/ligar-por-nascimento.spec.ts
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T09:12:11Z
signed_off_sig: hmac-sha256-v3:705d1b9b:12c4e764d9a2e204a5b66de508de7af7266878928ee3511697278a8794a3f7bc
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T09:18:30Z
accepted_tier: 1
accepted_attempt_id: 427aede2-95f6-4b3e-ac99-6c0e819817f5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:12c4e764d9a2e204a5b66de508de7af7266878928ee3511697278a8794a3f7bc
acceptance_record_digest: sha256:11e493417f5c871126f71b94263bfd522d7359043b1dca0e8043093c4a7daf83
---

Papel: worker Davi | agentspec:python:python-developer; leia a definição dele e atue como tal.

# a ingestão liga o executor ao pai pelo registro de nascimento, antes de qualquer outra prova

## Pedido do dono
nenhum agente fica sem nome e sem papel; nenhum nó fica sem dados; todo agente tem que estar ligado a quem o lançou, de cima para baixo: juiz, supervisor, workers, sub-workers

## Behavior
- **B-1** — A configuração ganha `nascimentos` (caminho do registro global; padrão `~/.local/state/fabrica/nascimentos.jsonl`, com `~` expandido como os demais caminhos). A ingestão lê esse arquivo (JSON Lines; linha quebrada é ignorada; arquivo ausente vale registro vazio) [pedido: "todo agente tem que estar ligado a quem o lançou"]
- **B-2** — O executor `cvg-wt-*` (pasta igual à `pasta` de uma linha de papel `executor`) liga ao supervisor cuja sessão é o `pai` da linha, com aresta `spawn` não inferida e evidência contendo "registro de nascimento". Essa prova vem antes de qualquer outra. Linhas repetidas do mesmo par pasta e pai valem uma só [pedido: "ligado a quem o lançou"]
- **B-3** — Executor que o registro não liga fica sem aresta e ganha o motivo em `meta` chave `soltos` (JSON `{<id da execução>: <motivo>}`): "dois candidatos" (pais diferentes para a mesma pasta), "pai desconhecido" (pai igual a "pai desconhecido" ou sessão que não existe), "lançado por script, antes do registro de nascimento" (nenhuma linha para a pasta). Executor ligado não aparece em `soltos` [pedido: "nenhum agente fica sem nome e sem papel"]
- **B-4** — O esforço da linha de nascimento preenche `usage.effort` das chamadas do executor quando o transcript não traz esforço [pedido: "nenhum nó fica sem dados"]
- **B-5** — A derivação refaz quando o registro muda: uma linha nova no registro liga um executor já ingerido, sem arquivo de sessão novo (rodar a ingestão de novo no mesmo banco) [pedido: "ligado a quem o lançou"]

## Context
`src/server/derive.ts` deriva as arestas `spawn` entre execuções (provas de comando, janela, F8a); `src/server/ingest.ts` decide quando a derivação refaz (ela hoje depende dos arquivos de sessão e das linhas do medidor da fábrica); `src/server/config.ts` lê o JSON de configuração. O registro é escrito pelo `cvg` ao iniciar cada executor, com as chaves `pasta`, `folha`, `ciclo`, `papel`, `pai`, `despacho`, `modelo`, `esforco`, `especialista`, `hora`. Os testes `tests/unit/ligar-por-nascimento.spec.ts` e o caso "religa" de `tests/unit/soltos-explicados.spec.ts` já existem na base e são o eval; o caso "soltos saem das linhas" do segundo arquivo é de outra folha e pode seguir vermelho. Os totais de custo não podem mudar: ligar executor só muda a árvore.

## Goal
Executor lançado por qualquer script aparece ligado ao supervisor que o lançou, e o que não liga mostra o motivo.

## Mensagens esperadas na base (medidas antes do bind)
- `ligar-por-nascimento.spec.ts`: `AssertionError: expected undefined to be '<caminho>/nascimentos.jsonl'` (config sem `nascimentos`).
- `soltos-explicados.spec.ts -t "religa"`: `AssertionError: expected { n: +0 } to deeply equal { n: 1 }`.

## Bordas
- entrada: linha quebrada no registro é ignorada; linhas duplicadas valem uma (tests/unit/ligar-por-nascimento.spec.ts)
- legado: sem registro configurado ou arquivo ausente, as provas antigas seguem iguais (guarda eval_2)
- colisao: dois pais diferentes para a mesma pasta não ligam e dizem "dois candidatos" (tests/unit/ligar-por-nascimento.spec.ts)
- tempo: n/a — a hora da linha não entra na decisão
- falha: pai "pai desconhecido" ou sessão inexistente fica solto com o motivo (tests/unit/ligar-por-nascimento.spec.ts)
- real: n/a — a contagem nos dados reais e a prova ponta a ponta saem no relatório da F12d

## Success Criteria

```bash
# eval_1: o registro liga (na base falha nas asserções acima)
eval_1() {
  npx vitest run tests/unit/ligar-por-nascimento.spec.ts && npx vitest run tests/unit/soltos-explicados.spec.ts -t "religa"
}
# eval_2: guarda da área (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/ligar-executores.spec.ts tests/unit/executor-cvg.spec.ts tests/unit/especialista-cvg.spec.ts tests/unit/fabrica.spec.ts tests/unit/exec-lista.spec.ts tests/unit/tipo-juiz.spec.ts tests/unit/dispatch.spec.ts tests/unit/tree.spec.ts tests/unit/fabrica-absorvido.spec.ts tests/unit/ligar-por-comando.spec.ts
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
    description: "o registro de nascimento liga o executor, explica o solto, preenche o esforço e religa quando muda"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "guarda: testes de derivação, papel, fábrica, execuções e totais seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 120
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

Reverter `derive.ts`, `ingest.ts` e `config.ts`; estacionar a folha com contexto.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Davi | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- ler texto de mensagem do registro ou das sessões além do que a derivação já lê
- mudar o custo de qualquer execução

## Do-Not-Touch
- `src/components/`, `src/app/`, `src/server/metrics.ts`, os testes e2e

## Open Questions
(none)
