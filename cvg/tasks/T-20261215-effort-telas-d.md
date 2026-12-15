---
id: T-20261215-effort-telas-d
title: "Mostrar o effort no nó, na Tabela e em cada chamada"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261215-effort-ingestao]

touches_paths:
  - src/server/metrics.ts
  - src/server/detail.ts
  - tests/unit/detalhe-chamadas.spec.ts
  - src/components/AgentCard.tsx
  - src/components/Tabela.tsx
  - src/components/Detail.tsx
  - tests/fixtures/make.ts
  - tests/unit/effort-telas.spec.ts
  - tests/e2e/effort-telas.spec.ts
creates_paths:
  - src/lib/esforco.ts
tests:
  paths:
    - tests/unit/detalhe-chamadas.spec.ts
    - tests/unit/effort-telas.spec.ts
    - tests/e2e/effort-telas.spec.ts
source_note: "(none)"
created: 2026-12-15T08:50:00Z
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
signed_off_at: 2026-12-15T10:18:29Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T10:59:57Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:c653af9f9ea0e2c9c92a0e4794f959a2581402757128288bbac6a855abc6302c
accepted_tier: 1
accepted_attempt_id: 37c6069b-a486-4b4b-8e35-01a91cf6603c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c653af9f9ea0e2c9c92a0e4794f959a2581402757128288bbac6a855abc6302c
acceptance_record_digest: sha256:db07d84e288da74d5ddd70f5530b6e355f416f77104729b1abc9b790780abf15
---

# "Mostrar o effort no nó, na Tabela e em cada chamada"

> **Why:** o effort já está no banco (`usage.effort`), mas o cartão, a Tabela e o detalhe seguem dizendo "esforço não registrado".

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o c2 ficou verde no loop (eval em 294 s), mas o relógio da folha já tinha passado de 2x por dois erros do supervisor (teste E2 lia o cabeçalho antes de a tabela renderizar; spec do c1 sem o teste existente de Chamada) e a liquidação parou no limite duro
- correcao: folha nova, relógio novo, teste E2 já corrigido no branch; o código verde do c2 fica como referência em /tmp/claude-1000/scratch-t5/f2/c2-verde.patch (leia, não aplique às cegas)
- skill: lições em factory/LESSONS.md (teste que lê o DOM espera o elemento; spec lista os testes existentes que comparam a forma exata; linha nova em nó não cabe no layout de altura fixa)

## Goal

O effort aparece no cartão do agente (`esforço: <valor>`, o cartão que abre no nó), na Tabela (coluna Esforço, logo depois de Temperatura), em cada chamada da aba Tokens do detalhe (`esforço: <valor>`) e na decisão "modelo e esforço" da aba Decisões. Sem dado: `não registrado`, nunca um padrão presumido. Se o effort mudou no meio, o nó e o cartão mostram o último registrado e a lista de chamadas mostra o de cada uma. Pronto quando `eval_1` passa.

## Context

- `usage.effort` (texto) já existe e é preenchido pela ingestão. Esta folha só lê.
- `src/lib/esforco.ts` (novo): `esforcoTexto(e: string | null | undefined): string` devolve `e` se não vazio, senão `"não registrado"`. É o único lugar com essa frase; Graph, AgentCard, Tabela e Detail a usam.
- `src/server/metrics.ts`: `Call` e a consulta `calls(...)` ganham `effort` (coluna `effort` do `usage`); cada nó de `runTree` ganha `effort: string | null`, o effort da última chamada que tem effort (ordem da hora; sem hora no fim; empate pela ordem da tabela). Sem nenhum, `null`. `RunSummary` não muda.
- `src/server/detail.ts`: `Chamada` ganha `esforco: string | null`; em `decisoesDoAgente` a linha de modelo passa a `modelo <m> · esforço <esforcoTexto>` e é emitida na primeira chamada com modelo e sempre que o par (modelo, esforço) muda em relação à chamada anterior com modelo (esforço que some depois de existir também é mudança).
- Telas: AgentCard.tsx, uma linha `esforço: <texto>` abaixo da temperatura (a face do nó em Graph.tsx NÃO muda: a altura dos nós é fixa no layout e uma linha a mais os sobrepõe); Tabela.tsx uma coluna `esforco` (rótulo `Esforço`) logo depois de `temperatura`, com `{ texto: esforcoTexto(no.effort), ordem: no.effort }` (sem dado: ordem null); Detail.tsx, em cada chamada, `esforço: <texto>` na linha da hora e do modelo.
- Fixture: `tests/fixtures/make.ts` ganha o campo `effort` nas chamadas `msg_solo_1` (low) e `msg_solo_2` (high) do registro assistant (já aplicado nos testes; não altere).
- `tests/unit/detalhe-chamadas.spec.ts` já compara a forma exata de `Chamada`; o campo novo `esforco` já está nele (null).
- Testes e fixture já escritos; o código é que muda para eles.

## Pedido do dono

"mostrar o effort no cartão do nó, na Tabela (coluna Esforço), em cada chamada do painel de detalhe e na decisão modelo e esforço"
"sem dado mostra não registrado, nunca um padrão presumido"
"se mudou no meio, o cartão mostra o último e a lista de chamadas mostra cada um"

## Behavior

- **B-1** [pedido: "mostrar o effort no cartão do nó"] — o cartão do nó mostra `esforço: <valor>`; com effort que mudou no meio, o do último registrado.
- **B-2** [pedido: "na Tabela (coluna Esforço)"] — a Tabela tem a coluna Esforço logo depois de Temperatura, com o valor do nó; sem dado, `não registrado`.
- **B-3** [pedido: "em cada chamada do painel de detalhe"] — cada chamada da aba Tokens mostra o seu `esforço`; a sem dado mostra `não registrado`.
- **B-4** [pedido: "na decisão modelo e esforço"] — a decisão de modelo cita o esforço da fonte, na primeira chamada e a cada mudança de modelo ou esforço.
- **B-5** [pedido: "nunca um padrão presumido"] — nenhuma tela mostra um effort que a fonte não trouxe; o texto sem dado é sempre `não registrado`.

## Testes por comportamento

B-1: D1, D2, E1, E5; B-2: D6, E2; B-3: D3, E3; B-4: D4, D5, E4; B-5: D2, D5, D7, E5 (tests/unit/effort-telas.spec.ts e tests/e2e/effort-telas.spec.ts).

## Bordas

- entrada: `tests/unit/effort-telas.spec.ts` (D2 e D7: sem effort, vazio, nulo, indefinido)
- legado: `tests/unit/effort-telas.spec.ts` (D2: banco antigo, usage.effort nulo)
- colisao: n/a — não há nomes nem chaves novas
- tempo: `tests/unit/effort-telas.spec.ts` (D1, D3, D4: effort que muda no meio)
- falha: n/a — só leitura
- real: `tests/e2e/effort-telas.spec.ts` (E1 a E5 sobre a ingestão real da fixture)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/effort-telas.spec.ts && test -f tests/e2e/effort-telas.spec.ts && npx vitest run tests/unit/effort-telas.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npm test && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/effort-telas.spec.ts tests/e2e/cartao-a.spec.ts tests/e2e/cartao-temperatura.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/tabela-nome.spec.ts tests/e2e/detalhe-chamadas.spec.ts tests/e2e/detalhe-decisoes.spec.ts tests/e2e/sem-dado.spec.ts tests/e2e/procedencia.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: D1 a D7 e E1 a E5, mais a regressão das telas que mostram nó, Tabela, chamadas e decisões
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

- Screenshot da prévia com o effort no nó, na Tabela e nas chamadas.

## Anti-Patterns

- Não editar os testes nem a fixture.
- Não mexer em `src/components/Graph.tsx` nem em `src/lib/graph-layout.ts`.
- Não presumir um effort quando a fonte não traz.

## Do-Not-Touch

- Os testes e a fixture já escritos: o código é que muda para eles.
- src/components/Graph.tsx
- src/lib/graph-layout.ts
- src/server/ingest.ts
- src/server/adapters/
- src/server/db.ts
- .cvg/
- factory/

## Open Questions

(none)
