---
id: T-20261215-total-handoff-c2
title: "Total dos Passos soma as chamadas de handoff, marcadas, com subtotal"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []

touches_paths:
  - src/server/spans.ts
  - src/server/metrics.ts
  - src/app/api/runs/[id]/spans/route.ts
  - src/components/Spans.tsx
  - tests/e2e/passos-fonte.spec.ts
  - tests/e2e/procedencia.spec.ts
  - tests/unit/total-handoff.spec.ts
  - tests/e2e/total-handoff.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/procedencia.spec.ts
    - tests/unit/total-handoff.spec.ts
    - tests/e2e/total-handoff.spec.ts
source_note: "(none)"
created: 2026-12-15T11:10:00Z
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
signed_off_at: 2026-12-15T11:35:46Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T12:14:08Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:ca5737a95f0bfd087fc2d386bf408ba277a1a5002607fb2bea9c0b2e8b98be54
accepted_tier: 1
accepted_attempt_id: f1cf5485-85d5-48cb-8a2a-1ef1a1a40925
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ca5737a95f0bfd087fc2d386bf408ba277a1a5002607fb2bea9c0b2e8b98be54
acceptance_record_digest: sha256:f195337b26b5384f6963ef4a324f1ce03987c4589b722b3cef170db0ceca08ce
---

# "Total dos Passos soma as chamadas de handoff, marcadas, com subtotal"

> **Why:** a lista de Passos mostra as chamadas das execuções recebidas por handoff, mas o "Total das chamadas" não as soma; isso quebra a regra global "nenhum número difere da soma das suas linhas".

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o código do c1 passou nos testes unitários, mas três testes escritos por mim estavam errados: E2 e E4 usaram os tokens errados da fixture tree-bot-a (o worker por spawn soma 60: total 120, subtotal 40), e o E-PROV de procedencia.spec.ts ainda fixava o escopo antigo do total dos Passos (sem handoff), fora do escopo do spec
- correcao: testes corrigidos e procedencia.spec.ts entra no escopo do spec; o patch do código do c1 fica de referência em /tmp/claude-1000/scratch-t5/f3/c1.patch
- skill: lição em factory/LESSONS.md (grep nos testes que fixam a regra que o spec muda; conferir os valores da fixture antes de escrever o esperado)

## Goal

O "Total das chamadas" dos Passos soma todas as linhas de modelo que a lista mostra, também as de execuções recebidas por handoff. As linhas de handoff aparecem marcadas e há um subtotal próprio só delas. A fonte do total aponta o mesmo conjunto de execuções que o total soma, e a do subtotal, as de handoff. Pronto quando `eval_1` passa.

## Context

- `src/server/spans.ts`: nova função `passos(db, root)` (a rota passa a chamá-la) devolve `{ spans, total, runs, handoff }`. `spans = runSpans(db, root, tree)` com `handoff: true` nos passos `agente` e `modelo` cuja execução está entre as visíveis mas fora de `tree.totalRuns` (a soma antiga). `runs` = as execuções dos passos `agente` (as que a lista mostra). `total` = métrica dessas execuções. `handoff` = `null` se não há execução assim; senão `{ runs, total }` com a métrica só delas. Nunca somar a mesma execução duas vezes (alcançada por spawn e handoff conta uma vez e não é handoff).
- `src/server/metrics.ts`: exporte um helper `metricOfRuns(db, ids)` (métrica da soma das chamadas das execuções, com a mesma regra de null: tudo sem dado = null, nunca zero), reaproveitando `calls`, `metric` e `spansOf`; `runTree` não muda.
- `src/app/api/runs/[id]/spans/route.ts`: responde `passos(db, id)`. O campo `Span` ganha `handoff?: true`.
- `src/components/Spans.tsx`: o `spans-total` usa `data.runs` (agora as visíveis) como já faz; cada linha de agente e de modelo com `handoff` leva `data-handoff="true"` e o texto `· handoff`; com `data.handoff` presente, mostra `<p data-testid="spans-handoff">Subtotal das chamadas recebidas por handoff: N tokens</p>` com o número como botão de fonte (`field="total"`, `runs` = `data.handoff.runs`), no mesmo formato do total.
- A rota de fonte `?field=total&runs=` já soma as execuções pedidas; não muda.
- `tests/e2e/passos-fonte.spec.ts` P9 já confere que a fonte do total soma o total da API: continua valendo e entra no eval; o título dele diz "só as execuções somadas nele", que segue verdadeiro com o novo conjunto (se a asserção do título falhar, ajuste só o texto do teste).

## Pedido do dono

"o Total das chamadas dos Passos soma todas as linhas que a lista mostra, também as de execuções recebidas por handoff"
"as de handoff aparecem marcadas, com subtotal próprio"
"a fonte do total aponta o mesmo conjunto"
"um teste confere que total = soma das linhas visíveis"

## Behavior

- **B-1** [pedido: "soma todas as linhas que a lista mostra, também as de execuções recebidas por handoff"] — o total é a soma dos tokens de todas as linhas de modelo da lista, inclusive as de execuções recebidas por handoff; chamada sem dado não soma e não vira zero; execução alcançada por spawn e por handoff conta uma vez.
- **B-2** [pedido: "as de handoff aparecem marcadas"] — os passos de agente e de modelo das execuções só alcançadas por handoff trazem `handoff` e aparecem marcados na tela; sem handoff, nada é marcado.
- **B-3** [pedido: "com subtotal próprio"] — com handoff há um subtotal só das linhas marcadas, menor ou igual ao total; sem handoff não há subtotal.
- **B-4** [pedido: "a fonte do total aponta o mesmo conjunto"] — `runs` do total são exatamente as execuções cujas linhas aparecem, e as do subtotal só as de handoff; a janela da fonte soma o valor mostrado.
- **B-5** [pedido: "um teste confere que total = soma das linhas visíveis"] — há teste de servidor e de navegador que compara o total com a soma das linhas.

## Testes por comportamento

B-1: H1, H2, H4, H5, H6, E1; B-2: H2, H3, H4, E2, E5; B-3: H2, H3, E3, E5; B-4: H7, E4 e P9 (tests/e2e/passos-fonte.spec.ts); B-5: H6, E1 (tests/unit/total-handoff.spec.ts e tests/e2e/total-handoff.spec.ts).

## Bordas

- entrada: `tests/unit/total-handoff.spec.ts` (H5, chamada sem tokens)
- legado: n/a — só leitura, nenhum dado gravado muda
- colisao: `tests/unit/total-handoff.spec.ts` (H4, mesma execução por spawn e handoff)
- tempo: n/a — não há relógio nem estado assíncrono novo
- falha: n/a — só leitura
- real: `tests/e2e/total-handoff.spec.ts` (E1 a E5 sobre a ingestão real da fixture tree-bot-a)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/total-handoff.spec.ts && test -f tests/e2e/total-handoff.spec.ts && npx vitest run tests/unit/total-handoff.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npm test && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/total-handoff.spec.ts tests/e2e/passos-fonte.spec.ts tests/e2e/spans.spec.ts tests/e2e/grafo-um-no.spec.ts tests/e2e/sem-dado.spec.ts tests/e2e/procedencia.spec.ts tests/e2e/totais.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: H1 a H7 e E1 a E5, mais a regressão dos Passos e dos totais
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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

Reverter o commit da folha. Só leitura e tela.

## Observability Hooks

- Screenshot da prévia com a execução de handoff marcada e o subtotal.

## Anti-Patterns

- Não editar os testes.
- Não somar a mesma execução duas vezes.
- Não mudar `runTree` nem os totais do grafo e do cartão (regra 2.4: handoff fica fora deles).

## Do-Not-Touch

- Os testes já escritos (inclusive os ajustes em procedencia.spec.ts): o código é que muda para eles.
- src/components/Graph.tsx
- src/lib/graph-layout.ts
- src/server/ingest.ts
- .cvg/
- factory/

## Open Questions

(none)
