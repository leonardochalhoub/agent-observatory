---
id: T-20261217-vigia-barato-c2
title: "Vigia barato"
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
  - src/server/adapters/types.ts
  - src/server/adapters/claude-code.ts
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
signed_off_at: 2026-12-17T19:11:05Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0c927c66e0f2c5c75d19fb2530848f00998bbeb7b98b0884da3973d3cdc8e1e0
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T19:30:34Z
accepted_tier: 1
accepted_attempt_id: b1af3508-d379-4114-aec1-4acaac4522fb
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0c927c66e0f2c5c75d19fb2530848f00998bbeb7b98b0884da3973d3cdc8e1e0
acceptance_record_digest: sha256:6e6d1ba31bf70a2accb7107be016a573472c964f2a218a40c13a42ebc6e08977
---


# "Vigia barato"

> **Why:** A varredura do vigia na base real gasta de 40% a 130% de CPU (2.658 arquivos por ciclo de 1 s). Medido com 3.000 arquivos sintéticos parados: 13,4% de CPU, 130 a 160 ms por ciclo. Cada ciclo abre cada arquivo, lê o cursor com uma consulta nova, relê o `.meta.json` dos subagentes, faz `realpath` duplo por arquivo na listagem e dá um `UPDATE` por cursor.

---

## Ciclo anterior

- causa: o eval_2 rodava `tests/integration/ingestao-fora.spec.ts`, que sobe `next start` e exige `.next`; o checkout do loop não tem build ("servidor não subiu na porta ... rodou npm run build?"), então o Exit Check falhou nos 2 ciclos do Haiku por defeito do spec, não do código
- correcao: o eval_2 deixa de citar testes que sobem servidor; o `ingestao-fora` roda na conferência (com build) e na suíte completa
- skill: eval do loop não pode depender de `.next`; teste que sobe servidor só entra no eval se o próprio eval faz `npm run build` antes (lição F5f na `fabrica-licoes`)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Fazer o vigia parado gastar menos de 5% de CPU com 3.000 arquivos, sem perder nenhuma linha nova. Pronto quando eval_1 e eval_2 passam.

## Context

Mudanças só nos três arquivos de `touches_paths`; nenhum número muda.

1. **`src/server/ingest.ts`, `ingestAll`.** Guarde, por banco (`WeakMap<Db, ...>`), um mapa `caminho -> { stamp, shown }` dos arquivos já lidos. O `stamp` é `ino:size:mtimeMs` do arquivo (por `statSync`; `-` se falhar), e, quando o adapter tem `sidecarPath`, o mesmo do vizinho, separados por espaço. No laço de cada arquivo: calcule o `stamp` ANTES de qualquer leitura; se for igual ao do mapa, só some `shown` (o caminho já redigido) em `present` e siga ao próximo, sem abrir o arquivo; senão redija o caminho, some em `present`, chame `ingestFile` e, só se não lançar, grave o `stamp` (o de antes da leitura) no mapa; se lançar, apague a entrada do mapa. Ao fim do ciclo (antes do `last_ingest`), guarde junto do mapa a assinatura dos cursores `count(*)`, `sum(offset)`, `sum(size)` da tabela `cursor`, e no começo do ciclo seguinte só use o mapa se a assinatura de agora for igual (banco mexido por fora do ciclo, como cursor apagado, invalida tudo). O laço que marca `cursor.removed` passa a ler `path, removed` e só dá `UPDATE` quando o valor muda.
2. **`src/server/adapters/types.ts`.** Em `SourceAdapter`, `sidecarPath?(path: string, config: Config): string | null` (caminho do vizinho que `sidecar` lê). Em `filesIn`, o arquivo comum (`e.isFile()`) não passa por `inside`: `dirs` nunca segue symlink de pasta, então ele está dentro da raiz; só o symlink (`e.isSymbolicLink()`) continua conferido por `inside`. Em `inside`, use `realpathSync.native` nas duas chamadas.
3. **`src/server/adapters/claude-code.ts`.** `sidecarPath(path)` devolve o `.meta.json` ao lado quando o arquivo é de subagente (`where(path).parent`), senão `null`; entra no objeto `claudeCode`.
4. Não edite testes nem `watch.ts`; não mude o intervalo do ciclo (1 s). Não rode npm nem npx.

## Pedido do dono

"com 3.000 arquivos sintéticos parados, o vigia fica abaixo de 5% de CPU em média, medido por 30 s" "uma linha nova num arquivo aparece no ao vivo em < 3 s" "Nenhuma linha nova pode se perder" "os testes de ingestão e do ao vivo continuam verdes"

## Behavior

- **B-1** [pedido: "com 3.000 arquivos sintéticos parados, o vigia fica abaixo de 5% de CPU em média, medido por 30 s"] — THEN com 3.000 arquivos parados o vigia gasta menos de 5% de CPU em média numa janela de 30 s.
- **B-2** [pedido: "uma linha nova num arquivo aparece no ao vivo em < 3 s"] — THEN uma linha nova num arquivo já lido aparece no banco e avisa a execução em menos de 3 s.
- **B-3** [pedido: "Nenhuma linha nova pode se perder"] — THEN linhas novas em ciclos seguidos, mesmo com `mtime` movido à mão, são todas lidas; o `.meta.json` mudado relê o subagente; arquivo apagado marca `removed` e, se volta, desmarca; symlink para fora da raiz segue ignorado; cursor apagado relê o arquivo.
- **B-4** [pedido: "os testes de ingestão e do ao vivo continuam verdes"] — THEN `ingest.spec`, `codex.spec` e os e2e `ao-vivo*`, `ingest*` e `estado*` seguem verdes.

## Testes por comportamento

B-1: `tests/unit/vigia-barato.spec.ts` (VB-1). B-2: VB-2. B-3: VB-3, VB-4, VB-5, VB-6 e, para "cursor apagado relê", `tests/unit/ingest.spec.ts` (E-ING-1) e `tests/unit/codex.spec.ts` (E-CX-CUM). B-4: esses mais os e2e da área.

Base (mensagem medida): VB-1 `CPU média do vigia parado em 30 s (%): expected 13.36782336545433 to be less than 5`. VB-2 a VB-6 passam na base (são guardas: o que o vigia não pode perder). Fixture: 3.000 arquivos `.jsonl` de uma linha em 30 projetos, nenhum dado real. Medida de apoio (ciclo parado, 3.000 arquivos): 130 a 160 ms na base e cerca de 20 ms no protótipo.

Migração dos e2e antigos: nenhuma contradição achada (`git grep -n "ingestAll\|sidecar\|filesIn" src tests`): os consumidores são `src/server/watch.ts`, `src/server/ingest-worker.ts`, `scripts/ingest.ts` e os testes de ingestão, que chamam `ingestAll` sem mudar a assinatura; o protótipo passou `ingest.spec`, `codex.spec`, `adapter.spec`, `fabrica.spec`, `effort-ingestao`, `papel-ingestao`, `ao-vivo-*` e `dispatch` (o E-ING-1 e o E-CX-CUM exigiram a assinatura dos cursores).

## Bordas

- entrada: arquivo ilegível ou que some entre a listagem e o `stat` não derruba o ciclo (tests/unit/vigia-barato.spec.ts)
- legado: adapter sem `sidecarPath` (codex, fabrica) usa só o `stat` do arquivo (tests/unit/codex.spec.ts)
- colisao: n/a — o mapa é por banco e por caminho
- tempo: arquivo regravado com o mesmo tamanho muda o `mtimeMs` e é relido (tests/unit/vigia-barato.spec.ts)
- falha: erro ao ler um arquivo apaga a entrada do mapa e o ciclo seguinte tenta de novo (tests/unit/ingest.spec.ts)
- real: tests/unit/vigia-barato.spec.ts

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/vigia-barato.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/vigia-barato.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/vigia-barato.spec.ts tests/unit/ingest.spec.ts tests/unit/codex.spec.ts tests/unit/adapter.spec.ts tests/unit/fabrica.spec.ts tests/unit/ao-vivo-casos.spec.ts tests/unit/ao-vivo-watchdog.spec.ts; }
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
    verifies: [B-3, B-4]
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

- Medida: CPU média do vigia parado em 30 s (`ps` na prévia) e tempo de uma linha nova até o "ao vivo".

## Anti-Patterns

- Não use `fs.watch` (segue symlink ao observar recursivo) nem aumente o intervalo do ciclo: a linha nova precisa aparecer em menos de 3 s.
- Não grave o `stamp` depois da leitura: uma linha escrita durante ela se perderia.

## Do-Not-Touch

- tests/
- src/server/watch.ts
- src/server/ingest-worker.ts
- src/server/runtime.ts
- .cvg/
- factory/

## Open Questions

(none)
