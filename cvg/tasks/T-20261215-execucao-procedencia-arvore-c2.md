---
id: T-20261215-execucao-procedencia-arvore-c2
title: "Lista e cabeçalho: todo número aponta a fonte"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Runs.tsx
  - src/components/RunTabs.tsx
  - src/server/metrics.ts
  - src/app/globals.css
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/procedencia.spec.ts
    - tests/e2e/execucao-cabecalho.spec.ts
    - tests/e2e/execucoes-lista.spec.ts
source_note: "(none)"
created: 2026-12-16T02:50:31Z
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
signed_off_at: 2026-12-16T02:51:53Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T03:23:02Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:b46f4afe9967f27ac754a742d82d8cab888b184ca357599dde2206c86fcff82b
accepted_tier: 1
accepted_attempt_id: 5753e324-6480-4c7d-8651-85be80c0dcad
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b46f4afe9967f27ac754a742d82d8cab888b184ca357599dde2206c86fcff82b
acceptance_record_digest: sha256:a3f5f8ef7e6a55e5e6a8af38882e2415387d110846b9e0aa53056f2db385b930
---

# "Lista e cabeçalho: todo número aponta a fonte"

> **Why:** O e2e completo do fim da F3 ficou com 3 vermelhos novos em E-PROV: o equivalente dos cartões e o total do cabeçalho saíram como texto sem fonte.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O equivalente de cada cartão da lista e o total de tokens e o equivalente do cabeçalho são `Num` (procedência: o clique mostra arquivo e linha), e numa execução de um nó só o cabeçalho não repete o total. Pronto quando eval_1 passa.

## Context

- Use `Num` de `src/components/Provenance.tsx` (props `text`, `src`, `field`); a fonte é `{ field: "usd", runs: [ids] }` e `{ field: "total", runs: [ids] }`, como o grafo faz (veja `Graph.tsx`, sem editá-lo).
- Lista (`Runs.tsx`): a fonte precisa dos ids da execução e de tudo que ela chamou. Acrescente `runIds: number[]` a `ListedRun` em `listRuns` (`src/server/metrics.ts`, é o `nodes` que já existe). `run-custo` mostra `Num` quando há valor; `sem dado` continua texto.
- Cabeçalho (`RunTabs.tsx` ou onde está o cartão): `cab-total` usa `Num` para os tokens e para o equivalente, com `tree.totalRuns`; quando a árvore tem um nó só, `cab-total` não é desenhado (nenhum dado duplicado na mesma tela).
- `button.num` tem `overflow-wrap: normal` global: dentro de `run-custo` e `cab-total` ele precisa quebrar sem estourar (L-1, H-4), em `globals.css`.
- Os testes (`procedencia.spec.ts`, `execucao-cabecalho.spec.ts`, `execucoes-lista.spec.ts`) já existem; não os edite. Não toque em `Graph.tsx`.
- Regra obrigatória do E-PROV para o cabeçalho (`cab-tempo` e `cab-total`): todo número dele cobre a árvore inteira da execução, `tree.totalRuns`, e é essa a `runs` da fonte (`inicio`, `duracao`, `total`, `usd`). Portanto o valor mostrado em `cab-tempo` é o da árvore: início = o menor `startedAt` e fim = o maior `endedAt` dos nós de `tree.nodes` cujo id está em `tree.totalRuns` (compare instantes com `Date.parse`, não texto); duração = fim − início. NÃO use o tempo só da raiz (o e2e espera 50 s na árvore de tree-bot-a, não os 10 s da raiz). Sem início ou sem fim: texto `sem dado`. A contagem `cab-contagem` não é métrica (texto puro).

## Pedido do dono

"total e custo;"
"Data e custo ficam à direita."

## Behavior

- **B-1** [pedido: "Data e custo ficam à direita."] — GIVEN um cartão da lista com valor WHEN o número é clicado THEN a fonte mostra arquivo e linha (E-PROV solo-main, codex-main).
- **B-2** [pedido: "total e custo;"] — GIVEN o cabeçalho de uma execução com vários nós WHEN tokens ou equivalente são clicados THEN a fonte mostra arquivo e linha, e numa execução de um nó só o total não se repete (H-7, E-PROV cartões, faces e topo).

## Testes por comportamento

B-1 e B-2: procedencia.spec.ts, execucao-cabecalho.spec.ts H-7 e execucoes-lista.spec.ts; a regressão da lista e do cabeçalho roda na conferência.

## Bordas

- entrada: execução sem custo mostra sem dado, sem botão (tests/e2e/execucoes-lista.spec.ts L-2)
- legado: execução de um nó só não repete o total (tests/e2e/execucao-cabecalho.spec.ts H-7)
- colisao: n/a — um número por cartão
- tempo: n/a — total sem recorte
- falha: fonte indisponível segue o balão de erro já existente (tests/e2e/procedencia.spec.ts)
- real: tests/e2e/procedencia.spec.ts (servidor de produção com a fixture)

## Rótulos

- Equivalente em API

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/procedencia.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/procedencia.spec.ts tests/e2e/execucao-cabecalho.spec.ts tests/e2e/execucoes-lista.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: E-PROV, H-7 e regressão da lista e do cabeçalho
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 25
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
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Ciclo anterior
- causa: o eval com 7 arquivos e2e rodado em cada tentativa levou a folha ao limite duro de 40 min antes do aceite
- correcao: eval reduzido aos 3 arquivos do alvo; o resto roda na conferência da folha e no e2e completo do fim
- skill: eval de folha com tela leva só os arquivos do alvo (lição do painel F3)

## Observability Hooks

- Screenshots da prévia (1440 e 390, claro e escuro).

## Anti-Patterns

- Não toque no grafo.
- Não esconda dado nem mude número.
- Não use a palavra custo, gasto ou mensalidade em texto de tela.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components/Graph.tsx
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
