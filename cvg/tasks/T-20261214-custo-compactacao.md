---
id: T-20261214-custo-compactacao
title: "Chamadas de compactação, recap e side_question do registro model-calls entram no painel"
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
  - src/server/ingest.ts
  - src/server/db.ts
  - src/server/metrics.ts
  - src/server/spans.ts
  - tests/unit/custo-compactacao.spec.ts
creates_paths: []
source_note: "handoff do diagnóstico de custo (reconciliar-custo): o cost-state conta chamadas que o adaptador ignora"
created: "2026-12-14T00:00:00Z"
tags: [v1]
owner: leochalhoub
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
tests:
  paths:
    - tests/unit/custo-compactacao.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T16:12:17Z
signed_off_sig: hmac-sha256-v3:705d1b9b:245d5c496e0868b113a5dd64b9583da1734fe13a08c3a841d23b0597e9ab4380
---

Papel: worker | agentspec:python:python-developer (TypeScript neste repositório); leia a definição dele e atue como tal.

# Chamadas de compactação, recap e side_question do registro model-calls entram no painel

> **Why:** o cost-state do Claude Code conta chamadas que o painel não vê. O adaptador lê só `agent-*.jsonl` e ignora `subagents/model-calls/calls.jsonl.record`. Na sessão 55330b52, a compactação de cache_read 214.209 explica a diferença entre as linhas 1129 e 1166 do cost-state.

## Goal

O adaptador lê o registro de cada sessão. Cada chamada vira uma linha de `usage` da sessão pai, com a finalidade e a origem. Os testes em `tests/unit/custo-compactacao.spec.ts` passam, e o resto da suíte continua verde.

## Context

- Formato real (só chaves, sem conteúdo): cada chamada são dois registros `type:"attachment"` com `attachment.type:"model_call"`. O primeiro tem `attachment.sent.model` (modelo) e uuid U. Uma linha `user` com `isMeta:true` tem `parentUuid` = U. O segundo tem `attachment.came` (`requestId`, `isAnswered`, e `usage` só em compactação) e `parentUuid` = uuid dessa linha `user`. `came.usage.iterations[].model` é null: o modelo vem do `sent`.
- `attachment.source` é `compact`, `recap` ou `side_question` (de 2026-12-12 a 2026-12-14, 60 chamadas em 23 sessões). `recap` e `side_question` não trazem usage.
- `sessionId` de cada registro é a sessão pai.
- Transcript: `assistant` traz `requestId` no topo do registro. Uma mesma chamada pode aparecer no transcript e no registro.
- `src/server/adapters/claude-code.ts`: `files()` lista `agent-*.jsonl`; `where(path)` deriva o id pelo nome do arquivo, então não serve ao registro. Tratar o registro em um ramo próprio.
- `src/server/ingest.ts`, caso `usage`: chave `(source, message_id)`, upsert por campo, origem `[arquivo, linha, lido em]`.
- `src/server/metrics.ts` (`callSpans`, `calls`) e `src/server/spans.ts` (Passos): o nome do passo de modelo é `c.model`, e `src/components/Spans.tsx` escreve `modelo: <nome> · …`.
- `src/server/db.ts`: `user_version` = 2; o `SCHEMA` usa `CREATE TABLE IF NOT EXISTS`, então colunas novas precisam de migração.

## Pedido do dono

"O painel precisa contar a compactação e as outras chamadas do registro. Cada chamada vira uma linha de usage da sessão pai, o tipo da chamada fica registrado e a origem (arquivo e linha) fica gravada. O modelo e o preço seguem a tabela atual. Nos Passos da execução, cada chamada aparece como 'modelo: <id> · compactação' (ou recap, ou side_question). Linha inválida: vira ingest_issue, sem parar a ingestão. Tipos desconhecidos aparecem com o nome cru e a marca 'tipo não reconhecido'. Também: chamada repetida em duas ingestões: não conta duas vezes; a mesma chamada já presente no transcript: não conta duas vezes; sessão viva com o arquivo crescendo. Testes de cada caso antes do código, com fixture sintética. Não mexa na aba FinOps nem no cartão."

## Design (não negociável)

- **D-1** — coluna nova `usage.request_id` (requestId da API) e `usage.purpose` (`attachment.source` cru para registro; NULL para transcript). Migração para `user_version` 3 com `ALTER TABLE ... ADD COLUMN` só se a coluna faltar; `CREATE TABLE` do schema também ganha as duas colunas.
- **D-2** — transcript (`assistant`) grava `request_id` = `requestId` do registro; `purpose` NULL. Registro grava `message_id` = `requestId`, `purpose` = `source` cru, `provider` anthropic, `source` claude-code, `run` = `sessionId` do registro.
- **D-3** — modelo do registro: o `sent` da cadeia de `parentUuid` (até 4 saltos), guardado em `ctx.state` por arquivo (persiste entre ingestões). Sem `sent` achado, `model` é null.
- **D-4** — tokens do `came.usage` (input, output, cache, reasoning, speed, inference_geo). Sem `usage`, todos os campos de tokens são null; a linha existe mesmo assim.
- **D-5** — só `came` vira linha. `sent` sozinho não é chamada (a resposta ainda não chegou).
- **D-6** — dedupe nos dois sentidos, dentro do mesmo run: (a) registro chega e já há usage com o mesmo `request_id` no run: não insere; (b) transcript insere e há linha do registro com o mesmo `request_id` no run: apaga a do registro antes de inserir.
- **D-7** — Passos: `callSpans` devolve `purpose`; o nome do passo de modelo fica `<model> · <rótulo>`, em que rótulo é `compactação` (compact), `recap`, `side_question`, ou, para o resto, `<cru> · tipo não reconhecido`. Sem `purpose`, o nome segue `<model>` como hoje.
- **D-8** — o preço e o modelo seguem `config/prices.json` e a função de preço atual; nada novo de preço.

## Behavior

- **B-1** [pedido: "Cada chamada vira uma linha de usage"] — cada `came` do registro com `requestId` gera uma linha de usage da sessão pai (D-2, D-4, D-5).
- **B-2** [pedido: "o tipo da chamada fica registrado"] — `purpose` guarda `attachment.source` cru (D-1).
- **B-3** [pedido: "a origem (arquivo e linha)"] — `src_path` e `src_line` da linha são as do registro e a linha do `came`; mantém a regra atual de origem (`origins`).
- **B-4** [pedido: "o preço seguem a tabela atual"] — modelo vem do `sent` (D-3); preço da função atual (D-8).
- **B-5** [pedido: "'modelo: <id> · compactação'"] — Passos mostram `<model> · compactação`, `· recap`, `· side_question` (D-7). Recap e side_question sem usage aparecem com tokens e custo não registrados.
- **B-6** [pedido: "chamada repetida em duas ingestões: não conta duas vezes"] — dedupe por `(source, message_id)` e por `request_id` (D-6a).
- **B-7** [pedido: "a mesma chamada já presente no transcript: não conta duas vezes"] — D-6a e D-6b, nas duas ordens de leitura.
- **B-8** [pedido: "sessão viva com o arquivo crescendo"] — o registro é lido de novo a partir do cursor; linhas novas somam, as antigas não se repetem.
- **B-9** [pedido: "linha inválida: vira ingest_issue, sem parar a ingestão"] — JSON inválido vira `ingest_issue` (ignored), e o resto do arquivo entra.
- **B-10** [pedido: "tipo não reconhecido"] — B-5, no caso de rótulo desconhecido.
- **B-11** [pedido: "Não mexa na aba FinOps nem no cartão"] — nenhum arquivo em `src/components/` nem `src/app/` muda.

## Bordas

- entrada: arquivo ausente, arquivo vazio e linha inválida viram zero chamadas ou `ingest_issue`, sem parar a ingestão (tests/unit/custo-compactacao.spec.ts: T-ausente, T-vazio, T-linha-invalida)
- legado: banco da versão 2 ganha `request_id` e `purpose` sem perder linhas (tests/unit/custo-compactacao.spec.ts: T-migracao)
- colisao: o mesmo requestId no transcript e no registro, e repetido no mesmo arquivo, conta uma vez (tests/unit/custo-compactacao.spec.ts: T-transcript-antes, T-transcript-depois, T-repetida-no-arquivo)
- tempo: sessão viva com o arquivo crescendo soma só o novo e a origem aponta a linha certa (tests/unit/custo-compactacao.spec.ts: T-viva)
- falha: repetição entre ingestões não duplica, e linha inválida não para a ingestão (tests/unit/custo-compactacao.spec.ts: T-repetida-ingestoes, T-linha-invalida)
- real: n/a — a conferência com o dado real (prévia reingerida, cache_read de 55330b52, diferenças com o cost-state) é feita depois do merge, só leitura, e vai ao relatório fora da suíte

## Success Criteria

```bash
# eval_1: B-1 a B-10 (suite nova e suite inteira)
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/custo-compactacao.spec.ts && npx vitest run tests/unit )
}
# eval_2: B-11 — nenhum arquivo de tela ou da aba FinOps mudou em relação ao base
eval_2() {
  # base = merge-base com origin/painel-v1 (a base do branch), não a ponta atual do painel-v1, que anda com outras folhas
  ( cd "$(git rev-parse --show-toplevel)" && ! git diff --name-only "$(git merge-base HEAD origin/painel-v1)" -- src/components src/app | grep -q . )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: typecheck, suite nova e suite unitária inteira passam
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 240
  - id: eval_2
    description: nenhuma tela nem a aba FinOps mudou
    runnable: bash
    check_type: deterministic
    verifies: [B-11]
    terminal: true
    expected_duration_sec: 5

retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: haiku
    effort: high
```

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o merge do PR desta folha. Não há migração destrutiva: a coluna nova é só acrescentada.

## Observability Hooks

Uma linha em `factory/runs.jsonl` (por `folha.py fim`).

## Anti-Patterns

- **Só dado sintético em fixtures; não leia nem copie `~/.claude/projects`.**
- **Não altere `tests/unit/custo-compactacao.spec.ts` nem nenhum outro teste existente.**
- **Não toque em `src/components/`, `src/app/` nem na aba FinOps.**
- **Não faça commit, push nem remoto; o loop faz o commit que precisar.**
- **Não some a mesma chamada duas vezes para "fechar" a diferença com o cost-state.**

## Do-Not-Touch

- src/components/, src/app/, tests/ exceto tests/unit/custo-compactacao.spec.ts, factory/, cvg/tasks/, .claude/, ~/.claude, ~/fabrica, config/prices.json

## Open Questions

(none — a folha está especificada)

## Papéis

- supervisor: Ada | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Vera | agentspec:python:code-reviewer
