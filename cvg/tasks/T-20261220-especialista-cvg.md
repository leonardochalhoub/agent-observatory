---
id: T-20261220-especialista-cvg
title: "Especialista do executor, do supervisor e do juiz vem do registro da folha (F8a-2)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/lib/papel.ts
  - src/server/papel.ts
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
signed_off_at: 2026-12-20T19:01:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a874d6d0a25714a0b07e8c793589a1a607a054fe04272129661580772e81fded
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T19:10:30Z
accepted_tier: 1
accepted_attempt_id: 387d242b-2df5-446b-867b-956eaafa3ff3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a874d6d0a25714a0b07e8c793589a1a607a054fe04272129661580772e81fded
acceptance_record_digest: sha256:7b617dad011e8a9f04ef4c4879663723c01e2f8b8dc4786ea92d29eb00be61cb
---

# "Especialista do executor, do supervisor e do juiz vem do registro da folha (F8a-2)"

> **Why:** Na execução 3500 do mirante todos os agentes aparecem "não declarado": os executores do `cvg loop` ignoraram a linha `Papel:` e o transcript do `claude --agent` não registra o agente (medido: nenhum `agentSetting` nem nome do agente no JSONL). O `factory/runs.jsonl` do repositório já grava o campo `agentes` por folha (`worker`, `supervisor`, `juiz`), e a fonte 3 do painel já o lê, mas só para as linhas da própria Fábrica. A fonte mais direta e determinística é esse registro, casado pelo id da folha. Protótipo descartável, fora da árvore, provou os testes e deu o especialista certo aos 9 executores e ao supervisor na cópia dos dados reais.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A sessão do executor do `cvg loop` (ligada por aresta de origem `loop`), a do supervisor que a ligou e a do juiz do `cvg verify` ganham o especialista da fonte 3, tirado do campo `agentes` da linha de `factory/runs.jsonl` da folha. Sem linha, sem ligação provada ou sem escolha única, continuam "não declarado". Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos. `src/lib/papel.ts` (puro):
1. `Entrada` ganha o campo opcional `registro?: { papel: string; declarado: Declarado[] } | null`: o papel que a sessão tem no registro (`worker`, `supervisor` ou `juiz`) e as entradas `agentes` da folha dela.
2. `candidatos` põe em `especialista["3"]` o especialista quando as entradas desse papel têm um só valor distinto; dois valores diferentes não se escolhem (não há tipo para separá-los) e nada entra. O resto de `candidatos` não muda.
`src/server/papel.ts` (`deriveAgentes`):
3. Monte, a cada derivação, o registro por id de folha com as execuções `fabrica_role` que têm `declarado` (a última linha de cada id), guardando `src_path`, `src_line` e `read_at` dela.
4. Executor: a execução que é destino de uma aresta de origem `loop` usa a folha dela = `task_id` sem o sufixo numérico final (`-\d+$`) e o papel `worker`. Supervisor: a execução que é origem de arestas `loop` usa o papel `supervisor` sobre as folhas dos executores que ligou, e só vale se elas dizem um único especialista de supervisor. Juiz: a execução com role `judge` cujo pedido do verificador (`reviewing a change for task T-…`) cita uma folha do registro usa o papel `juiz`.
5. Para a fonte 3 dessas execuções, o local (`path`, `line`, `lido`) é o da linha do registro, não o do transcript da sessão. Execução sem registro não muda.
6. Nada vem de texto livre do transcript (a linha `Papel:` não conta). O registro vem dos repositórios em `factory_repos` da configuração; não leia nenhum outro arquivo. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

O especialista do executor vem de uma fonte determinística, não da linha `Papel:` que o modelo ignora.
O supervisor e o juiz também mostram o especialista registrado.
Sem registro, o agente continua "não declarado", sem invenção.

## Behavior

- **B-1** [pedido: "O especialista do executor vem de uma fonte determinística"] — THEN o executor ligado ao supervisor pela prova do loop mostra o especialista do papel `worker` da linha da folha dele no `runs.jsonl`, com o catálogo (AgentSpec ou Mirante), e a fonte aponta a linha do registro; o ciclo c2 usa a própria linha (unit: `especialista-cvg.spec.ts`, casos fol, fol_c2, out).
- **B-2** [pedido: "O supervisor e o juiz também mostram o especialista registrado"] — THEN o supervisor mostra o especialista quando as folhas que ligou concordam, e o juiz mostra o do registro da folha do pedido dele quando há um só juiz; com dois supervisores diferentes ou dois juízes sem tipo, nenhum é escolhido (unit: supA, supB, juiz_fol, juiz_dois).
- **B-3** [pedido: "sem invenção"] — THEN executor sem linha no registro, executor com linha mas sem prova de loop, supervisor sem folha e juiz de folha sem linha ficam sem especialista (unit: sem_registro, solto, supC, juiz_sem).
- **B-4** [pedido: "que o modelo ignora"] — THEN a primeira mensagem do executor que diz `Papel: outro · fonte: Mirante` não muda o especialista (unit: fol, fol_c2, mis).

## Testes por comportamento

B-1 a B-4: `tests/unit/especialista-cvg.spec.ts`, um único teste com os casos fol, fol_c2, out, mis, sem_registro, solto, supA, supB, supC, juiz_fol, juiz_dois, juiz_sem e a fonte (linha 1 de `factory/runs.jsonl`).

Base (mensagem medida no ponto de partida): o teste falha em `toEqual` no caso fol (esperado `agentspec:data-engineering:sql-optimizer` e `AgentSpec`, recebido `null` e `null`).

Testes antigos contraditos: nenhum. `papel.spec.ts`, `papel-ingestao.spec.ts`, `papel-estrutural-r.spec.ts`, `fabrica.spec.ts` e `executor-cvg.spec.ts` seguem verdes no protótipo (a regra nova só age sobre execuções ligadas por aresta `loop` ou com role `judge` e a mudança em `candidatos` é aditiva). Na 77 (sem registro) nada muda: os workers seguem "não declarado". Na cópia dos dados reais da 3500, com o repositório do exemplo em `factory_repos`, o protótipo deu a cada executor o especialista certo (sql-optimizer, data-quality-analyst, code-documenter) e ao supervisor o genai-architect; os 10 juízes ficaram sem especialista porque o registro tem 2 juízes por folha (a escolha por tipo é da folha seguinte).

## Bordas

- entrada: registro com dois supervisores diferentes e dois juízes sem tipo (tests/unit/especialista-cvg.spec.ts, casos supB e juiz_dois)
- legado: n/a — o especialista é regravado a cada derivação
- colisao: folha `fol` e `fol-c2` com especialistas diferentes (tests/unit/especialista-cvg.spec.ts, casos fol e fol_c2)
- tempo: n/a — sem relógio novo
- falha: n/a — sem I/O nem gravação novos além da coluna que já existe
- real: n/a — fixtures sintéticas; o supervisor mede a 3500 na cópia dos dados reais e na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/especialista-cvg.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/especialista-cvg.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/especialista-cvg.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/especialista-cvg.spec.ts tests/unit/executor-cvg.spec.ts tests/unit/papel.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/papel-estrutural-r.spec.ts tests/unit/fabrica.spec.ts tests/unit/juiz-faltando.spec.ts tests/unit/dispatch.spec.ts tests/unit/tree.spec.ts tests/unit/exec-lista.spec.ts tests/unit/total-handoff.spec.ts; }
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
