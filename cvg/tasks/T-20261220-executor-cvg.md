---
id: T-20261220-executor-cvg
title: "Executor do cvg loop liga ao supervisor (F8a-1)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/server/derive.ts
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-20T17:00:00Z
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
signed_off_at: 2026-12-20T18:18:18Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4470d27adedb9c1d55c8232063402aa395307da3db0f120758f11400eab02d1b
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T18:29:18Z
accepted_tier: 1
accepted_attempt_id: 69dd377c-021c-4bd3-8a7d-123a508c6d10
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4470d27adedb9c1d55c8232063402aa395307da3db0f120758f11400eab02d1b
acceptance_record_digest: sha256:f50c809f1fd051ca69ba04fca28a220bc60316e6eeace3a02f6f428809527fc6
---

# "Executor do cvg loop liga ao supervisor (F8a-1)"

> **Why:** Na execução 3500 do mirante, os 9 executores do `cvg loop` (sessões em `cvg-wt-*`) aparecem soltos na lista, sem ligação ao supervisor (lacuna 1 de `RELATORIO_MIRANTE_EXEMPLO.md`). Só o juiz tem prova por loop (`proveByLoop`). Protótipo descartável, fora da árvore, provou os testes antes do bind e ligou 9 de 9 na cópia dos dados reais.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Em `src/server/derive.ts`, uma nova etapa `deriveExecutors`, chamada em `derive` logo depois de `deriveJudges`, liga a sessão do executor do `cvg loop` (cwd dentro de `cvg-wt-*`, nem juiz nem subagente) ao supervisor que rodou o loop, com uma aresta `spawn` de origem `loop`. Sem prova, o executor continua solto. Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/server/derive.ts`. Reaproveite `START`, `END`, `literal`, `isJudge`, `Result`, `Link` e a forma de `proveByLoop`. Nenhum comando é lido: só resultados de ferramenta (`tool_result`).
1. Nova consulta `EXECUTOR_RESULTS` (como `CALLER_RESULTS`: `run_id`, instante da chamada `called`, instante do resultado `returned`, `body`) com os resultados cujo corpo tem `cvg-wt-`, `cvg/execution/T-`, `TASK_LOOP=`, `FUNDO=` ou `worktree removed`. Descarte os de sessões juiz.
2. Para cada execução com cwd casando `^(.*/(cvg-wt-[^/]+))` (a última `cvg-wt-*` do caminho), com `started_at`, que não é juiz nem subagente: `outside` = os resultados cuja sessão tem cwd FORA dessa pasta. O id da folha é `task_id` sem o sufixo numérico final (`-\d+$`).
3. Provas em ordem; a primeira que achar alguma sessão decide: exatamente uma sessão liga, duas ou mais não ligam (e as provas seguintes não são tentadas):
   a. (provada) o nome da pasta, com `START`/`END`, no resultado da ferramenta que estava em execução quando o executor começou (`called <= started_at <= returned`).
   b. (inferida) linha `isolation: worktree <path>`, `worktree KEPT for inspection: <path>` ou `  git -C … worktree remove --force <path>` (mesma regex de `proveByLoop`) num resultado com `returned > started_at`.
   c. (inferida) o id da folha, com `START`/`END` (o `-c2` não casa com `-c1`), num resultado em execução quando o executor começou.
   d. (inferida) um resultado cuja chamada cobriu a execução inteira do executor (`called <= started_at` e `returned >= ended_at`) e que mostra o fim do loop (`FUNDO=` ou `worktree removed`), mesmo sem citar pasta nem folha.
4. Ao ligar, grave o nome da execução (`UPDATE run SET name = ?`) como `executor <folha> · <ciclo>`: folha = o id sem `T-AAAAMMDD-`, sem o sufixo numérico e sem o ciclo; ciclo = `c2`, `c3`… ou `d` quando o id termina em `-cN`/`-d`, senão `c1`.
5. O papel não se grava: a posição na árvore já dá `worker` ao filho do supervisor. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Os executores do `cvg loop` deixam de aparecer soltos e viram workers do supervisor, pela mesma prova que o juiz já tem.
Os ciclos c1, c2 e d da mesma folha aparecem como workers distintos, com o ciclo no nome.
Uma sessão `cvg-wt-*` sem prova continua solta, sem ligação inventada, e os totais não duplicam.

## Behavior

- **B-1** [pedido: "viram workers do supervisor, pela mesma prova que o juiz já tem"] — THEN um executor cuja pasta `cvg-wt-*` aparece no resultado da ferramenta em execução quando ele começou ganha aresta `spawn` do supervisor, não inferida; com a linha `isolation: worktree`, o id da folha ou o fim do loop que cobriu a execução inteira, ganha a aresta inferida; fica fora da lista (`child`) e com papel worker na árvore (unit: `executor-cvg.spec.ts`, casos pasta_provada, linha_do_loop, folha_e_marca, fundo_cobre).
- **B-2** [pedido: "com o ciclo no nome"] — THEN as execuções de `…-fol-1234`, `…-fol-c2-1235` e `…-fol-d-1236` ligadas ao mesmo supervisor se chamam `executor fol · c1`, `executor fol · c2` e `executor fol · d` (unit: pasta_provada, ciclo_c2, ciclo_d).
- **B-3** [pedido: "continua solta, sem ligação inventada"] — THEN sem prova, só citada depois, com pasta parecida, com duas sessões provando, com a folha de outro ciclo (`-c2` contra `-c1`) ou com a chamada que não cobriu o fim, o executor não ganha aresta e continua na lista (unit: sem_prova, so_citada_depois, pasta_parecida, duas_provam, marca_de_outra_folha, folha_sem_cobrir, fundo_nao_cobre_o_fim, fundo_duas_cobrem).
- **B-4** [pedido: "os totais não duplicam"] — THEN os totais da execução e do FinOps não mudam: ligar o executor muda a árvore, não a soma (guarda: a base já cumpre; `tests/e2e/totais.spec.ts` e `tests/e2e/procedencia.spec.ts`, mais os unitários de juiz e despacho que seguem verdes).

## Testes por comportamento

B-1: `tests/unit/executor-cvg.spec.ts` (pasta_provada, linha_do_loop, folha_e_marca, fundo_cobre, mais a árvore com papel worker). B-2: o mesmo (pasta_provada, ciclo_c2, ciclo_d). B-3: o mesmo (os 8 casos sem prova). B-4: `totais.spec.ts` e `procedencia.spec.ts` (guardas).

Base (mensagem medida no ponto de partida): `executor-cvg.spec.ts` falha em `toEqual` no caso pasta_provada (esperado uma aresta spawn do supervisor, recebido nenhuma). Nenhum teste novo é só guarda: as guardas B-4 são e2e antigos que a base já cumpre.

Testes antigos contraditos: nenhum. A lista de `grafo*`, `arvore*`, `juiz*`, `papel*`, `procedencia*`, `execucoes*`, `lista*`, `total-handoff*`, `visual-geral` e dos unitários de `derive`, `papel` e adapters não tem fixture de executor em `cvg-wt-*` com resultado do supervisor citando a pasta; o único unitário com pasta `cvg-wt-*` (`juiz-faltando.spec.ts`) continua verde, o que prova que o juiz segue ligado só pela regra dele. Na cópia dos dados reais da 3500 (feita só na máquina), o protótipo ligou os 9 executores ao supervisor (1 provado, 8 inferidos).

## Bordas

- entrada: pasta parecida (`…9`), pasta com id de ciclo e chamada que não cobre (tests/unit/executor-cvg.spec.ts)
- legado: n/a — a aresta é refeita a cada derivação, sem dado persistido novo
- colisao: duas sessões provando o mesmo executor não ligam; `-c2` não casa com `-c1` (tests/unit/executor-cvg.spec.ts, casos duas_provam e marca_de_outra_folha)
- tempo: virada do ano nas fixtures e chamada que começa depois do executor (tests/unit/executor-cvg.spec.ts, caso folha_sem_cobrir)
- falha: n/a — sem I/O, gravação nem compensação novos: a derivação só lê o banco e refaz as arestas
- real: n/a — fixtures sintéticas; o supervisor mede a 3500 na cópia dos dados reais e na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/executor-cvg.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/executor-cvg.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/executor-cvg.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/executor-cvg.spec.ts tests/unit/juiz-faltando.spec.ts tests/unit/juiz-sessao.spec.ts tests/unit/juiz-ledger.spec.ts tests/unit/dispatch.spec.ts tests/unit/exec-lista.spec.ts tests/unit/total-handoff.spec.ts tests/unit/tree.spec.ts tests/unit/papel.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/papel-estrutural-r.spec.ts tests/unit/fabrica.spec.ts; }
eval_1 && eval_2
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
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 150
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

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
