---
id: T-20261214-detalhe-layout
title: "Detalhe: foco, rolagem, Esc e limites de 30"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-pensamento-vazio-r]

touches_paths:
  - src/components/Detail.tsx
  - src/components/Graph.tsx
  - src/components/RunTabs.tsx
  - tests/e2e/detalhe-layout.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/detalhe-layout.spec.ts
source_note: "(none)"
created: 2026-12-14T23:00:00Z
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
signed_off_at: 2026-12-15T00:32:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:cc4786c9e595a9172445f5e9828d815eb441c941c6ccf2e8d67284cc9896a546
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T00:51:03Z
accepted_tier: 1
accepted_attempt_id: 9ebcfc27-7700-4b67-ae66-3206cd750bda
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cc4786c9e595a9172445f5e9828d815eb441c941c6ccf2e8d67284cc9896a546
acceptance_record_digest: sha256:66d82a4138f9a62275fe6bc201fde039cfbda0670f080965e48d2f4335b74bec
---

# "Detalhe: foco, rolagem, Esc e limites de 30"

> **Why:** o painel abre no fim da página, sem foco, e mostra blocos e listas sem limite.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: detalhe | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Ao abrir o painel `detail`, a página rola até ele e o foco vai para a primeira aba; Esc fecha e devolve o foco ao nó; blocos longos mostram 30 linhas com "ver tudo"; listas mostram 30 itens com "mais N". Pronto quando `eval_1` passa.

## Context

- `src/components/Detail.tsx`: o painel; `Trecho` mostra um bloco; Contexto e Entrada e saída são listas sem limite; Esc já chama `onClose`.
- O painel carrega os dados depois de montar: a rolagem tem de valer também quando o conteúdo chega (o painel fica no fim da página).
- Testids: cada parte de contexto `detail-parte`, cada passo `detail-passo`, botões `detail-partes-mais` e `detail-passos-mais`; o botão do bloco tem o texto `ver tudo`.
- Decisões e chamadas já têm limite de 30; não mudam.

## Pedido do dono

"ao abrir, a página rola até o painel e põe o foco na primeira aba"
"Esc fecha e devolve o foco ao nó"
"blocos longos mostram as primeiras 30 linhas, com \"ver tudo\""
"listas mostram no máximo 30 itens, com \"mais N\""

## Behavior

- **B-1** [pedido: "a página rola até o painel e põe o foco na primeira aba"] — ao abrir (e ao trocar de agente) a página rola até o topo do painel e a primeira aba recebe o foco.
- **B-2** [pedido: "Esc fecha e devolve o foco ao nó"] — Esc fecha o painel e o nó que abriu recebe o foco.
- **B-3** [pedido: "blocos longos mostram as primeiras 30 linhas"] — bloco de contexto ou passo com mais de 30 linhas mostra as 30 primeiras e o botão `ver tudo`; com 30 ou menos, sem botão.
- **B-4** [pedido: "listas mostram no máximo 30 itens"] — as listas de contexto e de passos mostram 30 itens e `mais N`.

## Testes por comportamento

B-1: L-1; B-2: L-2; B-3: L-3, L-4, L-5; B-4: L-5 (tests/e2e/detalhe-layout.spec.ts).

## Bordas

- entrada: `tests/e2e/detalhe-layout.spec.ts` (L-4, exatamente 30 linhas)
- legado: n/a — só tela, nenhum dado gravado muda
- colisao: n/a — não há nomes nem chaves novas
- tempo: `tests/e2e/detalhe-layout.spec.ts` (L-1, dado que chega depois de o painel montar)
- falha: n/a — não grava nada nem faz pedido novo
- real: `tests/e2e/detalhe-layout.spec.ts` (L-2, rota real)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/detalhe-layout.spec.ts && npm run typecheck && npm run build && npx playwright test tests/e2e/detalhe-layout.spec.ts && npx playwright test tests/e2e/detalhe-c.spec.ts tests/e2e/detalhe-decisoes.spec.ts tests/e2e/detalhe-chamadas.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: L-1 a L-5 no navegador e regressão das abas do detalhe
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 480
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

Reverter o commit da folha. Só tela.

## Observability Hooks

- Foco e rolagem conferidos no screenshot da prévia.

## Anti-Patterns

- Não editar os testes.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server/detail.ts
- .cvg/
- factory/

## Open Questions

(none)
