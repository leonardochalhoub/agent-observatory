---
id: T-20261221-traces-filtros
title: "A aba Traces filtra por papel, só com erro e busca, com pílulas, contador e URL"
titulo: "Filtros da aba Traces: papel, erro e busca"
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
  - src/components/Traces.tsx
  - src/app/globals.css
creates_paths:
  - tests/e2e/traces-filtros.spec.ts
source_note: "F15a folha 4: filtros Papel, Só com erro e Buscar, pílulas, contador, estado vazio e URL"
created: 2026-12-21T23:00:00Z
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
accepted_at: 2026-12-22T04:26:43Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/traces-filtros.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T03:38:56Z
signed_off_sig: hmac-sha256-v3:705d1b9b:293b2c046aa98ad3c227e07d825ca25c04cf8bdf66df01bdb692b9e53c464a9c
accepted_tier: 1
accepted_attempt_id: 6ad8c712-f36c-45aa-bb38-9d68816ff48e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:293b2c046aa98ad3c227e07d825ca25c04cf8bdf66df01bdb692b9e53c464a9c
acceptance_record_digest: sha256:cde95e1aac7a400eb2245607082fc789ea9a527c911d1fe6ea84e99efb7c55bb
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Filtros da aba Traces: papel, erro e busca

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — `src/components/Traces.tsx` ganha, acima do contador, a barra de filtros: `<select id="filtro-papel">` com `<label htmlFor="filtro-papel">Papel</label>` (opções `Todos os papéis`, supervisor, worker, sub-worker, juiz, agente; o rótulo NÃO envolve o select, senão o nome acessível inclui as opções), `<label><input type="checkbox"> Só com erro</label>` e `<label>Buscar <input type="search"></label>`. Cada um com rótulo visível [pedido: "filtrável"]
- **B-2** — Mudar um filtro refaz o pedido a `/api/traces` com `papel=<papel>`, `erro=1` e `q=<texto>` (só os ativos; a busca espera 250 ms depois da última tecla), volta ao primeiro bloco (offset 0) e mantém a ordem escolhida. O contador diz `N de M traces` com M = `count` do recorte [pedido: "filtrável, útil"]
- **B-3** — A URL guarda tudo e vale ao abrir direto e ao recarregar: `/traces?papel=juiz&erro=1&q=beta&sort=tokens&dir=desc`, nesta ordem de parâmetros, só os que não são o padrão (sem filtro nem ordem `inicio` decrescente a URL é `/traces`). Mudar usa `window.history.replaceState` (sem recarregar a página). Valor de `papel` que não é um dos cinco, `sort` desconhecido e `q` acima de 200 caracteres são ignorados ou cortados na leitura, sem erro; os controles refletem o que veio da URL [pedido: "filtrável"]
- **B-4** — Cada filtro ativo vira uma pílula (`data-testid="trace-pilula"`, texto `Papel: juiz`, `Só com erro`, `Busca: beta`, nesta ordem) com um botão `aria-label="Remover filtro Papel"` (ou `Só com erro`, `Busca`) que tira só aquele filtro; o botão `Limpar filtros` (visível só com filtro ativo) tira todos. O `×` da pílula sai por CSS (`::after`), não no texto [pedido: "filtrável"]
- **B-5** — Sem linha no recorte: `data-testid="traces-vazio"` com `Nenhum trace para estes filtros.` e um botão `Limpar filtros`; o contador diz `0 de 0 traces` [pedido: "útil"]
- **B-6** — A 390 (até 600 px): `select`, campo de busca, o rótulo `Só com erro`, `Limpar filtros` e o botão da pílula têm 44 px de altura mínima; só tokens de cor existentes; axe sem violação de contraste nos 2 temas [pedido: "clara e estruturada"]

## Context
`Traces.tsx` já tem o estado de ordem, a busca com `AbortController` (pedido novo cancela o anterior) e o `Mostrar mais`; a API aceita `papel` (lista separada por vírgula), `erro`, `q`, `sort`, `dir`, `limit`, `offset`. Ler a URL só no cliente (efeito na montagem), para não divergir da página gerada no servidor. Tarefa, projeto, modelo, estado e período são de outra folha: precisam de uma lista de opções que a API ainda não devolve.

## Goal
O dono recorta a lista de traces por papel, só os com erro e por texto, vê o que está ativo, compartilha a URL e limpa tudo de uma vez.

## Mensagens esperadas na base (medidas antes do bind)
- `traces-filtros` TF-1..TF-10 falham na base: `Error: expect(locator).toHaveText(expected) failed`, `toHaveValue` com `Expected: "juiz"` e `element(s) not found`, `toHaveURL` com `Expected pattern: /sort=tokens/` / `Received string: ".../traces?papel=worker"`; a maioria acaba em `TimeoutError: locator.selectOption/focus/fill/click/boundingBox` porque o controle ainda não existe.

## Rótulos
- nenhum rótulo existente muda (`tests/e2e/traces-tabela.spec.ts` segue valendo: o contador `N de M traces` e as colunas não mudam)

## Bordas
- entrada: `papel`, `sort` ou `dir` inválidos e `q` com mais de 200 caracteres na URL são ignorados ou cortados sem erro (conferido pelo supervisor na prévia; a URL boa em TF-3, eval_1)
- legado: a tabela, a ordem, `Mostrar mais` e a página simples seguem iguais (tests/e2e/traces-tabela.spec.ts, eval_2)
- colisao: n/a — um filtro por vez; o pedido novo cancela o anterior
- tempo: busca com 250 ms de espera (TF-5, eval_1)
- falha: n/a — se a API falhar a tabela fica vazia e o contador diz `0 de 0 traces`, como na tabela
- real: tests/e2e/traces-filtros.spec.ts TF-10 (axe com filtros ativos) e capturas do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: os filtros
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-filtros.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-filtros.spec.ts; }
# eval_2: guarda da tabela, do menu e do typecheck
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-filtros.spec.ts && npm run typecheck && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-tabela.spec.ts tests/e2e/menu-390.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "filtros Papel, Só com erro e Buscar, pílulas, contador, URL, vazio, 390 e axe"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 180
  - id: eval_2
    description: "guarda: tabela, ordem, Mostrar mais, menu a 390 e typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-6]
    terminal: true
    expected_duration_sec: 120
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
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/e2e/traces-filtros.spec.ts` ou qualquer outro teste
- mudar `src/server/*`, o texto das colunas ou do contador, ou cor fixa nova

## Do-Not-Touch
- `src/server/*`, `src/lib/*`, os testes

## Open Questions
(none)
