---
id: T-20261217-derive-espacado
title: "Vigia sem refazer o derive a cada linha nova"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/server/ingest.ts
  - src/server/watch.ts
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T18:50:00Z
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
signed_off_at: 2026-12-17T20:16:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:223f6a769c5147edd5585c1f0f909d98b7d616bb3e1dd5017f6515a7d0d6cdab
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T20:22:42Z
accepted_tier: 1
accepted_attempt_id: d699a0aa-2e90-401f-9783-bec5f1c1244c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:223f6a769c5147edd5585c1f0f909d98b7d616bb3e1dd5017f6515a7d0d6cdab
acceptance_record_digest: sha256:2bfd3aa23e6fd8c10934e558ddeba31502760d15251f894136ec1fa852a469d0
---


# "Vigia sem refazer o derive a cada linha nova"

> **Why:** Depois do vigia-barato, a varredura parada custa 30 a 40 ms por ciclo na base real, mas a prévia ainda gasta de 70% a 77% de CPU num worker parado: medido com perfil (45 s numa cópia da base real, com sessões escrevendo), `derive` (que apaga e refaz todas as ligações, com `deriveJudges` lendo as respostas de todas as ferramentas) é 90% do tempo, cerca de 1,3 s por ciclo, e roda a cada ciclo em que qualquer linha nova chega a qualquer sessão viva.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Fazer o vigia derivar no máximo uma vez a cada 20 s quando só chegaram linhas novas em execuções do Claude Code que já existiam, sem atrasar o que importa ao vivo. Pronto quando eval_1 e eval_2 passam.

## Context

Só `src/server/ingest.ts` e `src/server/watch.ts`.

1. `ingestAll(db, config, adapters?, opts = {})`: `opts.deriveEvery?: number` (ms). Sem a opção nada muda: todo ciclo com mudança deriva como hoje.
2. Em `ingest.ts`, guarde por banco (`WeakMap<Db, ...>`) o último `derive`: `at` (`Date.now()`), `maxId` (o maior `run.id` na hora) e `pendente`. Perto do `if (changed.size || orcaChanged || ...)` que chama `derive`, calcule `novos`: não há `derive` anterior neste processo, ou o maior `run.id` agora difere do guardado, ou alguma execução de `changed` não é `source = 'claude-code'`. Com `opts.deriveEvery` definido, e `!orcaChanged`, e `!novos`, e o hash da configuração igual ao `derived_config`, e `Date.now() - at < deriveEvery`, o ciclo NÃO deriva: marque `pendente = true` se `changed.size` e siga (as execuções alteradas continuam em `report.runIds`). Fora desse caso o ciclo deriva como hoje, e também deriva quando `pendente` está ligado (mesmo sem `changed`). Depois de cada `derive`, guarde `at = Date.now()`, o `maxId` e `pendente = false`.
3. Em `watch.ts`, `watch(db, config, changed, every, deriveEvery = 20_000)`; o laço passa `{ deriveEvery }` a `ingestAll` (os dois laços, dos arquivos e do Orca).
4. Não edite testes nem `derive.ts`; não mude o intervalo do ciclo (1 s). Não rode npm nem npx.

## Pedido do dono

"o vigia com CPU baixa (meça com ps por 30 s)" "Nenhuma linha nova pode se perder" "uma linha nova num arquivo aparece no ao vivo em < 3 s"

## Behavior

- **B-1** [pedido: "o vigia com CPU baixa (meça com ps por 30 s)"] — THEN com `deriveEvery`, uma linha nova numa execução do Claude Code que já existia, dentro do intervalo, não chama `derive`; passado o intervalo, a mudança pendente deriva mesmo sem linha nova.
- **B-2** [pedido: "uma linha nova num arquivo aparece no ao vivo em < 3 s"] — THEN a linha nova entra no banco e avisa a execução no mesmo ciclo, com ou sem derive; execução nova (id maior), Codex, Fábrica, mudança do Orca ou da configuração derivam já.
- **B-3** [pedido: "Nenhuma linha nova pode se perder"] — THEN sem `deriveEvery` o comportamento é o de antes (todo ciclo com mudança deriva), e os testes de ingestão, do ao vivo e os e2e da área seguem verdes.

## Testes por comportamento

B-1: `tests/unit/derive-espacado.spec.ts` (DE-1, DE-2). B-2: DE-1 (a linha entra: 6 chamadas) e DE-3 (execução nova deriva já). B-3: DE-4 e os testes existentes (`ingest.spec`, `codex.spec`, `ao-vivo-*`) e os e2e `ao-vivo*`, `ingest*`, `estado*`, `grafo-status`, `reconexao`.

Base (mensagens medidas): DE-1 `derive depois de uma linha nova dentro do intervalo: expected 2 to be 1`; DE-2 `expected 2 to be 1`. DE-3 e DE-4 passam na base (guardas).

Migração dos e2e antigos: nenhuma contradição achada (`git grep -n "ingestAll\|watch(" src tests scripts`): quem chama `ingestAll` sem a opção deriva como antes; o `watch` passa a espaçar o derive de ligações só quando chegam linhas em sessões existentes do Claude Code (o Codex, a Fábrica, o Orca e as execuções novas derivam já). O protótipo rodou `ao-vivo*`, `ingest*`, `estado*`, `grafo-status`, `reconexao`, `cartao-a` e `detalhe-b`.

## Bordas

- entrada: `deriveEvery` ausente ou 0 deriva sempre (tests/unit/derive-espacado.spec.ts)
- legado: chamadas de `ingestAll` sem a opção (testes, `scripts/ingest.ts`) seguem iguais (tests/unit/derive-espacado.spec.ts)
- colisao: n/a — um estado por banco
- tempo: passado o intervalo a mudança pendente deriva (tests/unit/derive-espacado.spec.ts)
- falha: se `derive` lançar, o ciclo falha como hoje e `at` não é gravado (tests/unit/ingest.spec.ts)
- real: tests/unit/derive-espacado.spec.ts

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/derive-espacado.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/derive-espacado.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/derive-espacado.spec.ts tests/unit/ingest.spec.ts tests/unit/codex.spec.ts tests/unit/adapter.spec.ts tests/unit/fabrica.spec.ts tests/unit/ao-vivo-casos.spec.ts tests/unit/ao-vivo-watchdog.spec.ts tests/unit/ao-vivo-ancestral.spec.ts tests/unit/dispatch.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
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

- Medida: CPU do worker da prévia parado, por `ps` durante 30 s (hoje de 70% a 77%).

## Anti-Patterns

- Não mude `derive.ts` nem o que ele calcula; só quando ele roda.
- Não espace o `derive` quando há execução nova, Codex, Fábrica, Orca ou configuração mudada (as telas ao vivo dependem disso).

## Do-Not-Touch

- tests/
- src/server/derive.ts
- src/server/runtime.ts
- .cvg/
- factory/

## Open Questions

(none)
