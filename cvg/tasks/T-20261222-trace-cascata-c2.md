---
id: T-20261222-trace-cascata-c2
title: "Cascata dos spans do trace, em grupos e na escala"
titulo: "Cascata dos spans do trace"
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
  - src/components/TraceDetalhe.tsx
  - src/app/globals.css
creates_paths: []
source_note: "F15b trace-cascata"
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
accepted_at: 2026-12-22T10:39:14Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T10:15:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:138be18bd8b018e1d7f41b67cb04998c1a8acdf4f5988b3e96746dd36913f033
accepted_tier: 1
accepted_attempt_id: 0d767ddb-4cdb-46a1-951c-4398e684e8ee
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:138be18bd8b018e1d7f41b67cb04998c1a8acdf4f5988b3e96746dd36913f033
acceptance_record_digest: sha256:9d1eb5d173683a419ce9a45d37b431af266975788851b6f5b428b889332f6f4f
---
Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# A cascata dos spans do trace

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — Em `/traces/<id>`, abaixo das estatísticas, `<section aria-label="Cascata de spans">` (componente novo `src/components/TraceCascata.tsx`, usado por `TraceDetalhe.tsx`) lê `GET /api/runs/<id>/spans` e mostra **só os spans da própria sessão**: os de `depth === 1` que não são `agente`. O `agente` raiz (`depth 0`) e tudo o que está abaixo de um agente filho ficam fora; cada filho (`kind === "agente"`, `depth 1`) vira uma linha do grupo `Filhos` com o link `Abrir o trace` para `/traces/<run do filho>` [pedido: "de todas as atividades de todos os agentes"]
- **B-2** — Os spans ficam em grupos por tipo, nesta ordem: `Modelo`, `Ferramenta`, `Contexto`, `Julgamento e decisões` (julgamento, gate e decisão) e `Filhos`; grupo sem span não aparece. Cada grupo é um botão `data-testid="span-grupo"` com `aria-expanded` que **começa `true`**, com o resumo `N spans · <duração somada> · ≈ US$ <custo somado>` (o custo só quando algum span o tem) e recolhe e abre ao clique (as linhas saem do DOM quando recolhido) [pedido: "clara e estruturada"]
- **B-3** — Cada linha (`data-testid="span-linha"`, `role="treeitem"` dentro de `role="tree"`) tem o símbolo do tipo (✦ modelo, ⚙ ferramenta, ▢ contexto, ◆ filho) e o nome à esquerda (reticências, `title` com o nome inteiro), a duração em texto à direita, e um trilho `data-testid="span-trilho"` com a barra `data-testid="span-barra"` posicionada em `left`/`width` em porcentagem de `(startMs − início do trace) / duração do trace`, largura mínima de 2 px. Acima das linhas a régua `data-testid="span-regua"` mostra `0 s` e a duração do trace (`1 min 40 s`) e marcas intermediárias legíveis; régua e barras são `aria-hidden`, e a duração fica sempre em texto. Span com `status: "erro"` leva `✕ erro` em texto e cor de erro [pedido: "clara e estruturada"]
- **B-4** — Selecionar: clique ou `Enter` numa linha marca `aria-selected="true"` (borda esquerda de 3 px) e grava `?span=<id>` na URL (`replaceState`); `↑` e `↓` movem para a linha vizinha visível. Ao abrir, a seleção é o `?span=` da URL (id que existe), senão o 1º span com erro, senão o 1º de modelo, senão a 1ª linha. A seleção não abre painel nesta folha (o painel é da folha seguinte) [pedido: "a Entrada literal Clara"]
- **B-5** — Filtros acima da cascata: `<select>` `Tipo` (rótulo por `htmlFor`; `Todos os tipos`, `modelo`, `ferramenta`, `contexto`, `filho`, `julgamento`), a caixa `Só com erro` e `Buscar` (texto no nome, sem maiúsculas); o contador `data-testid="span-contador"` diz `N de M spans` (M = spans da sessão) [pedido: "filtrável"]
- **B-6** — Trace grande: cada grupo mostra até 100 linhas e o botão `Mostrar mais (R restantes)` soma mais 100; o contador conta tudo o que passa nos filtros, não só as visíveis. Uma sessão de 668 spans aparece em menos de 1 s depois da resposta. A 390 px a linha é de 2 linhas com 44 px de altura mínima, a régua some e a barra vira uma linha fina de largura total, sem rolagem horizontal; só tokens de cor; axe sem violação grave nos 2 temas [pedido: "clara e estruturada"]

## Context
`TraceDetalhe.tsx` (folha anterior) tem o cabeçalho e as estatísticas; acrescente a cascata sem mudar o que já existe. O formato do span está em `src/server/spans.ts` (`Span`): `id` (`m12` modelo, `f34` ferramenta, `e5` contexto, `a7` agente), `depth`, `kind`, `name`, `startMs` (época em ms), `durationMs`, `status` (`"erro"` ou `"ok"`), `run` (no agente), `tokens` e `nanoUsd` (no modelo). O início do trace é o `startMs` do agente raiz (`depth 0`). A resposta de `/api/runs/<id>/spans` já existe e não muda. `duration` e `usd` estão em `format.ts`.

## Ciclo anterior

- causa: o c1 (Haiku 5.5 high) chegou a GREEN na 2ª iteração, mas o settlement falhou por EADDRINUSE no harness (freePort solta a porta antes do next start); não é defeito do executor
- correcao: tests/e2e/app.ts repete com outra porta até 3 vezes quando o servidor sai com EADDRINUSE (commit do supervisor antes do bind); c2 reabre o mesmo contrato num degrau acima (Sonnet 5.5 low)
- skill: fabrica-licoes, Painel: EADDRINUSE no settlement é flake de harness; o app.ts repete a porta; não conta como achado do executor

## Goal
Quem abre um trace vê a sequência do que o agente fez, em grupos legíveis, com o tempo de cada coisa na escala, acha o span com erro e escolhe um para ver (o painel vem na folha seguinte).

## Mensagens esperadas na base (medidas antes do bind)
- `tests/e2e/trace-cascata.spec.ts` TCA-1..TCA-7 falham na base com `Error: expect(locator).toHaveCount(expected) failed … Expected: 6`, `toHaveText … Expected - 6` (grupos) e `toContainText … Expected substring: "0 s"` (a página ainda não tem a cascata).

## Rótulos
- nenhum rótulo existente muda; `tests/e2e/trace-cabecalho.spec.ts` e `traces-tabela.spec.ts` seguem valendo (eles mockam `/api/runs/<id>/spans` vazio ou sem a rota)

## Bordas
- entrada: `?span=` que não existe é ignorado (cai no 1º erro; TCA-4, eval_1); sessão sem span nenhum mostra `Esta sessão não tem spans.` (TCA-8, eval_1)
- legado: o cabeçalho, as estatísticas e a lista não mudam (eval_1 guarda `trace-cabecalho`, `traces-tabela`)
- colisao: n/a — a seleção é uma só
- tempo: spans sem `startMs` ou `durationMs` (null) ficam com a barra de 2 px no início e `duração não registrada` (tests/e2e/trace-cascata.spec.ts TCA-3, a barra mínima, eval_1)
- falha: a resposta que falha mostra `Não foi possível ler os spans deste trace.` e `Tentar de novo` (TCA-8, eval_1)
- real: tests/e2e/trace-cascata.spec.ts TCA-6 (668 spans) e TCA-7 (axe, 390) e a medida do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: cascata (e2e), typecheck e as telas antigas da aba
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/trace-cascata.spec.ts && npm run typecheck && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-cascata.spec.ts tests/e2e/trace-cabecalho.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/abrir-trace.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "cascata: escopo da sessão, grupos, régua e barras, seleção e URL, filtros, 668 spans, 390 e axe (e2e) e as telas antigas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 240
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
- editar qualquer teste existente ou o teste da folha
- mudar `src/server/*`, a lista de Traces ou o cabeçalho e as estatísticas da página; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
