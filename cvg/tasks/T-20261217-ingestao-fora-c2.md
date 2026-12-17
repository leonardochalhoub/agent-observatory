---
id: T-20261217-ingestao-fora-c2
title: "Ingestão do vigia fora do processo das requisições"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/server/runtime.ts
creates_paths:
  - src/server/ingest-worker.ts
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T15:47:16Z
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
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-17T15:51:45Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T16:12:27Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:4a73c4976ee24dd50b1a6a9bbac52d354dd53f203dba4d0cd2a2f4639012a6c6
accepted_tier: 1
accepted_attempt_id: 398967c1-cb65-45cc-be33-dd7509045917
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4a73c4976ee24dd50b1a6a9bbac52d354dd53f203dba4d0cd2a2f4639012a6c6
acceptance_record_digest: sha256:ea0e912ee00d66a0c58a9cfd959a63970cb549c1f8040f85457d18ca34079ecf
---

# "Ingestão do vigia fora do processo das requisições"

> **Why:** Medido na base real e numa fixture de 500 sessões: a ingestão (`ingestAll`) roda no mesmo processo das rotas e nunca cede ao laço de eventos (9 s parados com 500 arquivos novos; 5,8 s por varredura numa base real quieta). Por isso 2 de 5 chamadas de `GET /api/runs?limit=50` levam de 4 a 6 s.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o teste I-1 media uma janela fixa de 14 s e exigia as 500 execuções ao fim dela; o worker (que já estava certo) terminou depois da janela em máquina ocupada, e o Exit Check do loop falhou nos 2 ciclos do Haiku com o código verde
- correcao: I-1 espera a ingestão terminar (até 90 s) antes de conferir; o código do worker não muda de desenho
- skill: fabrica-licoes, "teste de desempenho espera o fim do trabalho, nunca uma janela fixa; e o branch do supervisor não se chama task/<slug>"

## Goal

Rodar o vigia (`watch`, que chama `ingestAll`) num worker thread com a própria conexão do SQLite, e deixar o processo das requisições só com leitura e com a repetição dos avisos ao vivo. Pronto quando eval_1 e eval_2 passam.

## Context

Hoje `src/server/runtime.ts` abre o banco e chama `watch(db, config, cb)` no próprio processo (`src/server/watch.ts`, que não muda). `runtime()` é chamado por `src/instrumentation.ts` na subida e por cada rota; guarda o estado em `globalThis.observatory = { db, listeners }`.

1. Crie o arquivo `src/server/ingest-worker.ts`: lê `workerData` (`{ dbPath: string, config: Config }`), abre o banco com `openDb(dbPath)` (própria conexão; WAL deixa o leitor ver só transação concluída), chama `watch(db, config, (ids) => parentPort!.postMessage(ids))` e termina com `setInterval(() => {}, 2 ** 30)`. Esse intervalo é obrigatório: o `watch` agenda o próximo ciclo com `setTimeout(...).unref()`, e uma thread só com timers `unref` sai depois do primeiro ciclo (o protótipo parou de ingerir por isso). Comente o porquê numa linha.
2. Em `src/server/runtime.ts`: tire o import de `watch`; guarde `dbPath = process.env.OBS_DB || "data/obs.db"`, abra o banco como hoje e crie o worker com `new Worker(new URL("./ingest-worker.ts", import.meta.url), { workerData: { dbPath, config } })` (import de `node:worker_threads`; esse formato o build do Next empacota). `worker.on("message", (ids: number[]) => listeners.forEach((l) => l(ids)))`. `worker.unref()` para o worker não segurar o fim do processo. Em `error` e em `exit`, registre só `console.error("ingestão parou; reiniciando")` (sem mensagem do erro, pode ter caminho) e recrie o worker depois de 1 s (`setTimeout(...).unref()`), a menos que o processo esteja encerrando.
3. Não mude `watch.ts`, `ingest.ts`, `db.ts`, as rotas nem `tests/`. Não rode npm nem npx; o eval roda no aceite.

## Pedido do dono

"p95 de 10 chamadas a `/api/runs?limit=50` < 1 s" "atraso máximo do laço de eventos < 200 ms" "sem leitura de dado pela metade" "continuam verdes"

## Behavior

- **B-1** [pedido: "p95 de 10 chamadas a `/api/runs?limit=50` < 1 s"] — THEN com 500 sessões novas sendo ingeridas, o p95 das chamadas a `/api/runs?limit=50` fica abaixo de 1 s.
- **B-2** [pedido: "atraso máximo do laço de eventos < 200 ms"] — THEN nessa mesma ingestão o tempo até o cabeçalho de `/api/stream` nunca passa de 200 ms.
- **B-3** [pedido: "sem leitura de dado pela metade"] — THEN a ingestão do worker termina (as 500 execuções aparecem em `all`) e a contagem lida nunca diminui entre duas leituras.
- **B-4** [pedido: "continuam verdes"] — THEN os avisos do worker chegam ao `/api/stream` e os e2e ao-vivo, ao-vivo-casos e ao-vivo-cresce seguem verdes.

## Testes por comportamento

B-1, B-2 e B-3: `tests/integration/ingestao-fora.spec.ts` (I-1). B-4: `tests/e2e/ao-vivo.spec.ts`, `ao-vivo-casos.spec.ts`, `ao-vivo-cresce.spec.ts`.

Base (mensagem medida): I-1 falha com `AssertionError: atraso máximo do laço em ms: expected 9258.7 to be less than 200`. Protótipo descartável (worker thread, fora do repositório): I-1 passa (p95 da lista 158 ms na fixture de 500 sessões; sem o worker, 4,8 s).

Migração dos e2e antigos: nenhuma. A rota e os campos não mudam; o worker só troca onde a ingestão roda.

Ciclo 2: I-1 agora espera as 500 execuções aparecerem (até 90 s) em vez de uma janela de 14 s; com o código do ciclo 1 ele passa. Base: I-1 continua falhando com `atraso máximo do laço em ms: expected ... to be less than 200`.

## Bordas

- entrada: n/a — nenhuma entrada nova de usuário; a configuração chega ao worker por `workerData` (clonável)
- legado: banco antigo abre e migra no processo principal antes do worker nascer (tests/e2e/ao-vivo.spec.ts)
- colisao: dois escritores (worker e rotas) no mesmo arquivo: WAL com busy_timeout 5 s, já ligado em `openDb` (tests/integration/ingestao-fora.spec.ts)
- tempo: tests/integration/ingestao-fora.spec.ts
- falha: worker que cai é recriado em 1 s, sem mensagem de erro no log (n/a — sem teste automático, gap declarado)
- real: tests/integration/ingestao-fora.spec.ts

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/integration/ingestao-fora.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/integration/ingestao-fora.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/ao-vivo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo.spec.ts tests/e2e/ao-vivo-casos.spec.ts tests/e2e/ao-vivo-cresce.spec.ts tests/e2e/execucoes-paginada.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida da lista: 10 chamadas a `/api/runs?limit=50` durante a ingestão (p95 em ms).

## Anti-Patterns

- Não troque a ingestão por cache nem por "dado velho": o banco é a fonte e a leitura sempre vê transação concluída.
- Não adicione dependência nem mude `watch.ts`.
- Não fatie `ingestAll` com cessões ao laço: o worker é o desenho.

## Do-Not-Touch

- tests/
- src/components
- src/app
- src/server/watch.ts
- src/server/ingest.ts
- src/server/db.ts
- .cvg/
- factory/

## Open Questions

(none)
