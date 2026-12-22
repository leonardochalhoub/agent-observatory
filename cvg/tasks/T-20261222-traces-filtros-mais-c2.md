---
id: T-20261222-traces-filtros-mais-c2
title: "Filtrar traces por tarefa, projeto, modelo e período"
titulo: "Filtros de tarefa, projeto, modelo e período"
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
  - src/server/traces.ts
  - src/app/api/traces/route.ts
  - src/components/Traces.tsx
  - src/app/globals.css
creates_paths: []
source_note: "F15b traces-filtros-mais"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-22T08:32:15Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T08:06:50Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0adf8321cef1b095943c8f9758a2ca86cc9ce32f38b5cd7f51adcf4db86bce16
accepted_tier: 1
accepted_attempt_id: cee0519c-d050-4e59-a7b3-48dbc8c617ec
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0adf8321cef1b095943c8f9758a2ca86cc9ce32f38b5cd7f51adcf4db86bce16
acceptance_record_digest: sha256:dab33e42a5c90f37f77000428b453ed5c57e260b91662a4dc4f3f98140094127
---
Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Filtros de tarefa, projeto, modelo e período, e a linha de 40 px

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — `listTraces` (`src/server/traces.ts`) aceita `tarefa` (título exato, o `tarefa` da linha) e devolve na resposta `opcoes: { tarefas, projetos, modelos }`, listas sem repetição em ordem alfabética (`localeCompare` pt-BR), calculadas sobre **todas** as sessões (não mudam com o filtro): tarefas = os `tarefa` não nulos; projetos = os `project` resolvidos, sem o texto `tarefa não identificada`; modelos = todos os modelos usados. `src/app/api/traces/route.ts` passa `tarefa` (até 200 caracteres) para `listTraces` [pedido: "filtrável"]
- **B-2** — Tarefa, projeto, modelo e período se combinam (E) com papel, erro e busca, e os totais do recorte (`stats`) acompanham [pedido: "filtrável, útil"]
- **B-3** — `src/components/Traces.tsx`: na barra de filtros entram quatro `<select>` com rótulo visível ligado por `htmlFor` (o rótulo não envolve o select): `Tarefa` (`Todas as tarefas`), `Projeto` (`Todos os projetos`), `Modelo` (`Todos os modelos`) e `Período` (`Todo o período`, `Dia`, `Semana`, `Mês`, `6 meses`; valores `dia`, `semana`, `mes`, `6meses`). As opções de Tarefa, Projeto e Modelo vêm de `opcoes` da API; um valor vindo da URL que não está na lista entra como opção extra, para o controle refletir a URL [pedido: "filtrável"]
- **B-4** — Escolher refaz o pedido com `tarefa`, `projeto`, `modelo` e `periodo` (só os ativos), volta ao offset 0 e mantém a ordem. A URL guarda tudo, na ordem `papel, tarefa, projeto, modelo, periodo, erro, q, sort, dir` (só o que sai do padrão); `periodo` fora de `dia|semana|mes|6meses` é ignorado sem erro; `tarefa`, `projeto` e `modelo` são cortados em 200 caracteres [pedido: "filtrável"]
- **B-5** — Cada filtro ativo vira pílula na ordem `Papel`, `Tarefa`, `Projeto`, `Modelo`, `Período`, `Só com erro`, `Busca` (`Tarefa: Folha A`, `Projeto: repo-a`, `Modelo: claude-haiku-5-5`, `Período: Mês`), com o botão `Remover filtro <nome>` e o `Limpar filtros` que já existem [pedido: "clara e estruturada"]
- **B-6** — A linha da tabela a 1440 px tem de 36 a 48 px de altura (Designer: cerca de 40): nome e selo de papel na mesma linha, o especialista em 12 px na de baixo, tarefa e projeto em uma linha cada com reticências (o texto inteiro no `title`), sem mudar colunas nem textos. A 390 px (até 600) os quatro selects têm 44 px de altura mínima; só tokens de cor existentes; axe sem violação grave nos 2 temas [pedido: "clara e estruturada"]

## Context
`listTraces` já filtra `projeto`, `modelo`, `estado` e `periodo` (a rota já lê `periodo`); falta `tarefa` e a lista de opções. `Traces.tsx` guarda os filtros em `Filtros` e escreve a URL com `paraUrl`; os filtros de papel, erro e busca e as pílulas já existem (folha traces-filtros): estenda sem mudar o que eles fazem. O projeto e a tarefa resolvidos vêm da folha traces-nomes.

## Ciclo anterior

- causa: o c1 (Haiku 5.5 high) esgotou o teto de 900 s com 2 iterações (cada eval leva 3,5 min); o vermelho que sobrou era o TFM-2, um teste do supervisor com corrida (o `expect.poll` aceitava o 1º pedido, só com `tarefa`, e lia `projeto` nulo)
- correcao: o TFM-2 agora espera os quatro parâmetros juntos (commit do teste antes do bind); `timeout_minutes` do contrato sobe de 15 para 30; c2 em Sonnet 5.5 low, mesmo escopo
- skill: fabrica-licoes, "Painel": `expect.poll` sobre o último pedido espera o valor completo; evals com build e playwright (~3,5 min) pedem `timeout_minutes: 30`, senão o loop só cabe 2 iterações

## Goal
O dono recorta os traces por tarefa, projeto, modelo e período, escolhendo de uma lista, e lê uma lista densa de uma linha de cerca de 40 px.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/traces-opcoes.spec.ts` TO-1..TO-4 falham na base com `AssertionError: expected undefined to deeply equal { …(3) }` (sem `opcoes`) e, TO-3 e TO-4, `expected [ 3, [ 1, 2, 3 ], 3 ] to deeply equal [ 1, [ 2 ], 1 ]` / `expected 1 to be +0` (a `tarefa` é ignorada).
- `tests/e2e/traces-filtros-mais.spec.ts` TFM-1..TFM-4 falham com `Error: expect(locator).toHaveText(expected) failed`, `TimeoutError: locator.selectOption: Timeout 10000ms exceeded` e `toHaveValue … Expected: "Folha A"` (os selects não existem); TFM-5 falha com `Expected: <= 48 / Received: 91.375` (linha alta).

## Rótulos
- `Papel`, `Só com erro`, `Buscar`, `N de M traces`, `Limpar filtros` e as colunas não mudam; os e2e `traces-tabela`, `traces-filtros`, `traces-nomes`, `traces-estatisticas` e `traces-temperatura` seguem valendo sem edição

## Bordas
- entrada: `periodo` desconhecido e `tarefa`, `projeto`, `modelo` longos na URL (TFM-4, eval_2; o corte em B-4)
- legado: filtros de papel, erro e busca, ordem, "Mostrar mais" e estatísticas do recorte iguais (os e2e antigos, eval_2)
- colisao: n/a — um filtro por vez; o pedido novo cancela o anterior, como já é
- tempo: n/a — a busca já espera 250 ms; os selects pedem na hora
- falha: n/a — se a API falhar a tabela fica vazia e o contador diz `0 de 0 traces`, como já é
- real: tests/e2e/traces-filtros-mais.spec.ts TFM-5 (altura da linha e axe) e as capturas do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: API (unidade), typecheck e a guarda da lista
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/traces-opcoes.spec.ts && npm run typecheck && npx vitest run tests/unit/traces-opcoes.spec.ts tests/unit/traces-api.spec.ts tests/unit/traces-nomes.spec.ts tests/unit/traces-rapida.spec.ts; }
# eval_2: filtros e linha (e2e) mais as telas antigas da aba
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-filtros-mais.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-filtros-mais.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/traces-nomes.spec.ts tests/e2e/traces-estatisticas.spec.ts tests/e2e/traces-temperatura.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "opcoes e filtro por tarefa na API (unidade) e guarda da lista"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "selects, URL, pílulas, linha de 40 px, 390 e axe (e2e) e as telas antigas da aba"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 220
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
