---
id: T-20261222-traces-nomes
title: "Cada trace tem nome legível, tarefa e projeto de verdade"
titulo: "Traces com nome legível, tarefa e projeto"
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
  - src/server/traces.ts
  - src/server/metrics.ts
  - src/components/Traces.tsx
creates_paths:
  - tests/unit/traces-nomes.spec.ts
  - tests/e2e/traces-nomes.spec.ts
source_note: "F15b folha 1: nome legível (juiz pelo tipo e a folha, worker pelo especialista e a folha), tarefa e projeto resolvidos pela folha, sem pasta temporária"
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
accepted_at: 2026-12-22T07:31:46Z
evidence_refs: []

tests:
  paths:
    - tests/unit/traces-nomes.spec.ts
    - tests/e2e/traces-nomes.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T07:09:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9a2619cca59df0c37bf3f33c4afbe17dcfa0fa67d7a4b69f5e3bd0e33049366d
accepted_tier: 1
accepted_attempt_id: 0853f9cd-a3cf-4cfa-b46c-4193bca0cc69
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9a2619cca59df0c37bf3f33c4afbe17dcfa0fa67d7a4b69f5e3bd0e33049366d
acceptance_record_digest: sha256:785242a14ebce398801721280f9a27385557cb9d54de9874f4faf67f6b8d12c5
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Traces com nome legível, tarefa e projeto

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — `listTraces` (`src/server/traces.ts`, com funções puras novas no mesmo arquivo) passa a devolver, em cada linha, `name`, `project`, `tarefa: string | null` e `semProva: string | null`. A **tarefa** é o título da folha, pela ordem: o `task_id` da própria sessão (sem o número final e sem `-cN`/`-d`), depois o `task_id` do pai (a aresta `participated` ou `spawn` que chega nela); o título e o repositório da folha vêm das linhas `kind = 'fabrica_role'` (a mesma leitura de `dadosDaFabrica`, que ganha `export` em `src/server/metrics.ts`, sem outra mudança lá) [pedido: "de todas as atividades de todos os agentes"]
- **B-2** — **Projeto**: pasta temporária é o nome que começa com `tmp`, `cvg-judge-` ou `cvg-wt-`. Se o projeto não é temporário, fica como está. Se é, vale o repositório da folha achada em B-1; sem folha, `project` = `tarefa não identificada` e `semProva` = `pasta temporária sem folha registrada`. Em nenhuma linha `project` começa com um dos três prefixos [pedido: "clara e estruturada"]
- **B-3** — **Nome**: é genérico o nome vazio ou igual (sem caixa) a `judge`, `agente`, `agent`, `worker`, `executor`, `supervisor`, `sub-worker`, `subworker`. Nome que não é genérico não muda. Genérico vira: juiz → `Juiz <tipo> · <tarefa>`, com `<tipo>` o `judge_type` do julgamento, iniciado em maiúscula (`Juiz de código e SQL · …`; `judge_type` que não começa com "juiz" ganha `Juiz ` na frente; sem tipo, `Juiz (tipo não registrado) · …`); worker, sub-worker ou agente → `<último trecho do especialista depois do último ':'> · <tarefa>` (sem especialista, o próprio papel); supervisor → a tarefa. Sem tarefa, o texto `tarefa não identificada` ocupa o lugar dela [pedido: "de todas as atividades de todos os agentes"]
- **B-4** — `src/components/Traces.tsx`: a coluna `Tarefa / Projeto` da tabela mostra `<div data-testid="trace-tarefa">` e `<div class="muted" data-testid="trace-projeto">`. Tarefa = `t.tarefa`; sem tarefa e com `semProva`, o texto `tarefa não identificada` e, em `trace-projeto`, o motivo (o projeto não se repete); sem tarefa e sem `semProva`, `sem tarefa da fábrica` e o projeto. Linha da API sem os campos novos (`undefined`) conta como `tarefa: null, semProva: null`. O cartão a 390 mostra a mesma tarefa em `data-testid="trace-tarefa"`, uma linha, sem estourar a largura [pedido: "clara e estruturada"]
- **B-5** — A busca `q` e o filtro `projeto` da API passam a valer sobre o nome e o projeto **resolvidos**, e a busca também sobre a tarefa [pedido: "filtrável"]

## Context
`src/server/traces.ts` monta as linhas de `runSummaries(db)` (o `name` vem de `r.name ?? r.title ?? r.role`, por isso o juiz sai "judge"). `papeisDoGrafo` já sabe quem é juiz, worker e sub-worker. `dadosDaFabrica(db)` (privada em `metrics.ts`) devolve `titulos` e `projetos` por `task_id`; `repoOf` (`label.ts`) já diz "cópia temporária" para essas pastas. O pai de uma sessão: `SELECT from_id FROM edge WHERE to_id = ? AND kind IN ('participated','spawn')`, lido uma vez para todas (sem consulta por sessão). Não mexer em `runSummaries` nem na lista de Execuções.

## Goal
Na aba Traces nenhum trace se chama "judge" ou "agente" sozinho e nenhuma linha mostra pasta temporária: cada uma diz o tipo, o especialista e a tarefa, ou diz que não há prova e por quê.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/traces-nomes.spec.ts` TN-1..TN-5 falham na base com `AssertionError: expected [ 'judge', 'cvg-judge-ab12', …(2) ] to deeply equal [ …(4) ]` (nome `judge`, projeto temporário, campos `tarefa`/`semProva` ausentes) e, TN-5, `nome do trace 23: expected 'judge' not to match /^(judge|agente|…/`.
- `tests/e2e/traces-nomes.spec.ts` TNM-1..4 falham na base com `Error: expect(locator).toHaveText(expected) failed … Error: element(s) not found` (os `data-testid` `trace-tarefa` e `trace-projeto` não existem).

## Rótulos
- a coluna continua `Tarefa / Projeto`; `tests/e2e/traces-tabela.spec.ts`, `traces-filtros`, `traces-estatisticas` e `traces-temperatura` seguem valendo sem mudança (linhas deles não têm `tarefa`)

## Bordas
- entrada: `task_id` ausente, pai ausente, `judge_type` nulo (TN-3, eval_1) e linha da API sem `tarefa`/`semProva` (TNM-3 e os e2e antigos, eval_2)
- legado: nome próprio e projeto que não é temporário não mudam (TN-4, eval_1); as outras abas não são tocadas (guarda eval_2)
- colisao: n/a — a resolução é uma passada única sobre as sessões
- tempo: `/api/traces` continua em uma leitura de arestas e de linhas da fábrica, sem consulta por sessão (tests/unit/traces-rapida.spec.ts, eval_1)
- falha: n/a — sem prova a linha diz o motivo, não falha
- real: tests/e2e/traces-nomes.spec.ts TNM-4 (axe, 390) e a contagem do supervisor na prévia com dado real depois do merge

## Success Criteria

```bash
# eval_1: nomes e projetos (unidade) mais a guarda da lista e da velocidade
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/traces-nomes.spec.ts && npm run typecheck && npx vitest run tests/unit/traces-nomes.spec.ts tests/unit/traces-api.spec.ts tests/unit/traces-rapida.spec.ts; }
# eval_2: a coluna e o cartão (e2e) mais as telas antigas da aba
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-nomes.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-nomes.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/traces-estatisticas.spec.ts tests/e2e/traces-temperatura.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "nome legível, tarefa e projeto resolvidos pela folha, sem pasta temporária (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "coluna Tarefa / Projeto e cartão a 390 (e2e, axe nos 2 temas) e as telas antigas da aba"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 200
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
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
