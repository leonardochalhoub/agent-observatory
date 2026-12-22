---
id: T-20261222-todos-com-especialista
title: "Todo agente com nome, papel e especialista"
titulo: "Todo agente com especialista"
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
  - src/server/adapters/types.ts
  - src/server/adapters/claude-code.ts
  - src/server/adapters/fabrica.ts
  - src/server/db.ts
  - src/server/ingest.ts
  - src/server/derive.ts
  - src/server/papel.ts
  - src/server/metrics.ts
  - src/server/traces.ts
  - src/lib/papel.ts
  - src/components/Graph.tsx
  - src/components/Balao.tsx
  - src/components/AgentCard.tsx
  - tests/unit/tabela-a.spec.ts
  - tests/unit/papel.spec.ts
  - tests/unit/especialista-cvg.spec.ts
  - tests/unit/papel-ingestao.spec.ts
  - tests/e2e/cartao-papel.spec.ts
  - tests/e2e/workers-um-a-um.spec.ts
creates_paths:
  - tests/unit/todos-com-especialista.spec.ts
source_note: "F18a todos-com-especialista"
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/todos-com-especialista.spec.ts
    - tests/unit/tabela-a.spec.ts
    - tests/unit/papel.spec.ts
    - tests/unit/especialista-cvg.spec.ts
    - tests/unit/papel-ingestao.spec.ts
    - tests/e2e/cartao-papel.spec.ts
    - tests/e2e/workers-um-a-um.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T18:54:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7d7c3c0fe820c0c1027781c4595b453d26e4e8952ca7fbbd52d7559f98773124
---
Papel: worker Fio | especialista-dados-ts; leia a definição dela e atue como tal.

# Todo agente com nome, papel e especialista

## Pedido do dono
"esse problema de novo. especialista não declarado. Não pode existir isso" (22/12, 14:47, print da execução 4349: caixa "agente", especialista "não declarado"; o transcript traz `agent-setting` = `jesus-cristo`).

## Behavior
- **B-1** — Fonte nova **"0"**, a primeira, só para sessão principal (`kind = 'main'`): o `agentSetting` do transcript. Vence o registro e o nascimento. Mais de um valor na sessão: vale o último. Texto da fonte: "agente com que a sessão foi aberta, gravado no transcript dela". Passa pela mesma limpeza e limite de tamanho (`clean(…, 200)`) dos outros textos [pedido: "especialista não declarado. Não pode existir isso"]
- **B-2** — **Supervisor**: basta uma linha do `factory/runs.jsonl` com `supervisor_sessao.claude` igual à sessão; o especialista é o de `agentes` com `papel: "supervisor"` (fonte 3); com linhas divergentes vale a mais recente (ordem `ts, id` do evento `registro`). Folha aberta (executor sem linha) não apaga as fechadas: a regra antiga `lidas.some((f) => !f)` vira "usa as que têm linha" [pedido: "especialista não declarado. Não pode existir isso"]
- **B-3** — **Nascimento do supervisor**: linha `{"papel":"supervisor","sessao":"<id>","especialista":"…"}` em `nascimentos.jsonl` vale como fonte 5 da sessão Claude `main`; linha com `pasta` começando em `/tmp/` é ignorada; `pasta` e `pai` passam a ser opcionais nessa linha [pedido: "especialista não declarado. Não pode existir isso"]
- **B-4** — **Papel supervisor** (também com 0 workers): sessão em `supervisor_sessao`, em nascimento de supervisor, que abriu executor (aresta `loop`) ou `main` que chamou a ferramenta `Skill` com `"skill":"fabrica"`. Gravado em `run.papel = 'supervisor'` (coluna que já existe) e lido por `runTree` e por `papeisDoGrafo` [pedido: "especialista não declarado. Não pode existir isso"]
- **B-5** — **"não declarado" sai das telas.** Sem especialista, `Node.semEspecialista` diz o que a sessão é: `supervisor da Fábrica`; executor `cvg-wt-*`: `aberto sem especialista`; com pai de delegação ou com `derived-from` no transcript: `chamada direta, aberta sem especialista`; senão `conversa direta, sem especialista`. `especialistaRotulo` usa esse texto (padrão: `conversa direta, sem especialista`). A caixa da raiz também mostra o especialista [pedido: "especialista não declarado. Não pode existir isso"]
- **B-6** — **Catálogo**: `claude-best-practices-specialist`, `especialista-telas` e `especialista-dados-ts` são `Fábrica`; "Mirante" deixa de existir no tipo `Catalogo` e nas telas [pedido: "especialista não declarado. Não pode existir isso"]
- **B-7** — **Nome da caixa**: onde o papel é "agente", a caixa mostra o nome curto do especialista (depois do último `:`); sem especialista, `chamada direta` se há `derived-from` ou pai, senão `conversa direta` (função pura `rotuloPapel` em `src/lib/papel.ts`, usada em `Graph.tsx`). O valor do papel no servidor e o filtro da aba Traces não mudam [pedido: "especialista não declarado. Não pode existir isso"]
- **B-8** — **Banco**: colunas `agente_aberto` e `aberto_por` (JSON `[{id, via}]` do `derived-from`, ainda sem uso e sem aresta). `VERSION` 6 e cursor zerado como o `FROM_V4_CURSOR` (releitura dos transcripts antigos) [pedido: "especialista não declarado. Não pode existir isso"]

## Onde mexer (arquivo e função)
- `src/server/adapters/types.ts`: Row `run` ganha `agentSetting?: string` e `derivedFrom?: string`
- `src/server/adapters/claude-code.ts` `parseLine`: `case "agent-setting"` (`text(r.agentSetting)`) e `case "derived-from"` (JSON de `[{id, via}]` de `r.sessions`); os dois tipos já estão em `KNOWN`
- `src/server/db.ts`: `PAPEL_COLUMNS` += `"agente_aberto TEXT"`, `"aberto_por TEXT"`; `VERSION = 6`; `if (user_version < 6) raw.exec(FROM_V4_CURSOR)`
- `src/server/ingest.ts` `writer`: statement `opened` (`UPDATE run SET agente_aberto = coalesce(?, agente_aberto), aberto_por = coalesce(?, aberto_por) WHERE id = ?`) chamado no `case "run"`
- `src/server/adapters/fabrica.ts`: o evento `registro` sai quando há `supervisor_sessao` com `executores` ou `agentes`; corpo `{supervisor_sessao, executores (ou []), agentes}`
- `src/server/derive.ts`: `Nascimento.sessao`; `lerNascimentos` (linha de supervisor); no fim de `derive`, os supervisores nascidos (sessão, especialista, `pasta` fora de `/tmp/`) entram em `registrados` pela execução Claude `main` e em `deriveAgentes(db, registrados, supervisoresNascidos)`
- `src/server/papel.ts` `deriveAgentes`: seleciona `external_id` e `agente_aberto`; lê os eventos `registro` (B-2); `registroDe` usa a linha antes da regra do loop; grava `run.papel` (B-4); `Entrada.agentSetting`
- `src/lib/papel.ts`: `Fonte` ganha `"0"` (primeira em `FONTES`, só `kind === "main"` em `candidatos`), `TEXTO_FONTE["0"]`, `Catalogo` e `catalogOf` (B-6), `semEspecialistaTexto`, `rotuloPapel`, `especialistaRotulo`
- `src/server/metrics.ts` `runTree`: `papel` antes; `comFilhos: children.has(r.id) || r.papel === "supervisor"`; `Node.semEspecialista` (`temPai: parents.has(r.id) || !!r.aberto_por`). `src/server/traces.ts` `papeisDoGrafo`: `comFilhos` começa com os `run.papel = 'supervisor'`
- `src/components/Graph.tsx` (raiz mostra o especialista; sem ele, `especialistaRotulo(n)`; papel por `rotuloPapel(n)`), `Balao.tsx` e `AgentCard.tsx` (`EspecialistaLinha`, `Pick` com `semEspecialista`): nenhum "não declarado"

## Context
Os testes já estão no repositório (`tests/unit/todos-com-especialista.spec.ts` e os migrados: `tabela-a`, `papel`, `especialista-cvg`, `papel-ingestao`, `tests/e2e/cartao-papel` e `workers-um-a-um`). Rode o unitário primeiro. Nenhum total muda (FinOps, execuções, tarefas).

## Goal
Nenhuma tela diz "não declarado" nem "Mirante"; a 4349 mostra `jesus-cristo`; supervisor com folha aberta ou sem workers mostra o especialista e o papel certos; nenhuma caixa diz só "agente".

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/todos-com-especialista.spec.ts`: 8 falham por `AssertionError` (`expected 'Mirante' to be 'Fábrica'`, `expected 'agente' to be 'supervisor'`, `expected 'não declarado' to be 'supervisor da Fábrica'`, `expected undefined to be 'python-developer'`, `expected undefined to be truthy`).
- `tests/e2e/cartao-papel.spec.ts` (`Expected substring: "especialista: supervisor da Fábrica"`) e `tests/e2e/workers-um-a-um.spec.ts` WU-2 (`expected value must be a string or regular expression`) falham por asserção.

## Rótulos
- texto novo: `supervisor da Fábrica`, `aberto sem especialista`, `chamada direta, aberta sem especialista`, `conversa direta, sem especialista`, `chamada direta`, `conversa direta`; `Fábrica` no catálogo

## Bordas
- entrada: `agent-setting` com mais de um valor, linha de nascimento quebrada ou em `/tmp`, `derived-from` (todos-com-especialista.spec.ts, eval_1)
- legado: execução sem nenhuma fonte segue sem especialista e leva o texto de B-5 (tests/unit/todos-com-especialista.spec.ts, eval_1); os testes antigos migrados guardam os dados
- colisao: n/a — a fonte 0 é uma por sessão e o último valor vale
- tempo: n/a — o desempate das linhas do supervisor é a ordem `ts, id` (tests/unit/todos-com-especialista.spec.ts, eval_1)
- falha: n/a — linha ou campo que não lê como JSON não declara nada, como já era
- real: contagens na prévia com dado real depois do merge (medir-declarado-F21.py); e2e cartao-papel e workers-um-a-um (eval_2)

## Success Criteria

```bash
# eval_1: typecheck e unidade (testes da folha e os migrados)
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/todos-com-especialista.spec.ts && npm run typecheck && npx vitest run tests/unit/todos-com-especialista.spec.ts tests/unit/tabela-a.spec.ts tests/unit/papel.spec.ts tests/unit/especialista-cvg.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/papel-estrutural-r.spec.ts tests/unit/especialista-do-registro.spec.ts tests/unit/ligar-por-nascimento.spec.ts; }
# eval_2: só os e2e de tela que a folha muda
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao-papel.spec.ts tests/e2e/workers-um-a-um.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "especialista, papel, textos sem 'não declarado' e catálogo Fábrica (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "cartão e caixas do grafo mostram o especialista (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-7]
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
  timeout_minutes: 25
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
- worker: Fio | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
