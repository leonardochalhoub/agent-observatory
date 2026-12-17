---
id: T-20261217-reenquadrar-sem-atraso
title: "Reenquadramento sem atraso agendado"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Graph.tsx
creates_paths: []
tests:
  na: "testes do supervisor, entram junto do bind"
source_note: "(none)"
created: 2026-12-17T07:00:00Z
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
signed_off_at: 2026-12-17T13:49:54Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T14:22:08Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:c17d97bbc54ba5f0ae04f8b36116d50c650343bb0a29ecaa1b7edc03b2eff779
accepted_tier: 1
accepted_attempt_id: 0ae5e96d-f494-445b-8d66-a9c9402cdc94
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c17d97bbc54ba5f0ae04f8b36116d50c650343bb0a29ecaa1b7edc03b2eff779
acceptance_record_digest: sha256:00084010e08fa9799fa5dbd3f193e7b59f0e4fe73107dc519dc84bd8b215f23c
---

# "Reenquadramento sem atraso agendado"

> **Why:** A conferência da folha reenquadrar-grafo achou um vermelho: `grafo-abertura` (1600x900 e 1920x1080) pede que "Centralizar tudo" mostre os 137 nós logo depois de fechar o detalhe com Esc, e só 32 aparecem. O efeito de reenquadramento agenda um segundo reenquadramento 250 ms depois da mudança do agente (`window.setTimeout(refaz, 250)`) e ele desfaz o "Centralizar tudo" do usuário.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Tirar o segundo reenquadramento agendado (`window.setTimeout(refaz, 250)`) do efeito de reenquadramento em `src/components/Graph.tsx`, sem mexer no resto. Pronto quando eval_1 e eval_2 passam.

## Context

O efeito `[instancia, escolhido]` de `src/components/Graph.tsx` tem `const frame = muda ? requestAnimationFrame(refaz) : 0;` e `const timeout = muda ? window.setTimeout(refaz, 250) : 0;`, com `window.clearTimeout(timeout)` no cleanup. O reenquadramento do frame, o `ResizeObserver` armado (que rearma a cada notificação) e o `resize` da janela bastam para o layout assentar; o `setTimeout` só atrapalha um clique do usuário logo depois de fechar o detalhe. Não mude `src/lib/graph-layout.ts` nem `RunTabs.tsx`. Não edite testes; não rode npm nem npx.

1. Apague a linha do `setTimeout(refaz, 250)` e o `window.clearTimeout(timeout)` do cleanup (a variável `timeout` deixa de existir).
2. O resto do efeito fica igual: o frame, o `arma()` só quando o agente muda depois da abertura enquadrada, o observador e o `resize`.

## Pedido do dono

"botões de zoom e de centralizar" "abrir o grupo não muda o zoom nem a posição de nenhum nó" "ao fechar o detalhe, o enquadramento volta ao da abertura (mesmo transform, ±1 px)"

## Behavior

- **B-1** [pedido: "botões de zoom e de centralizar"] — THEN depois de abrir um agente, fechar com Esc e clicar em "Centralizar tudo", os 137 nós aparecem (grafo-abertura, 1600x900 e 1920x1080) sem que um reenquadramento agendado desfaça o clique.
- **B-2** [pedido: "ao fechar o detalhe, o enquadramento volta ao da abertura (mesmo transform, ±1 px)"] — THEN R-1 a R-4 seguem verdes e R-2 passa 10 de 10 repetições.
- **B-3** [pedido: "abrir o grupo não muda o zoom nem a posição de nenhum nó"] — THEN grupo-lista G-2 segue verde (5 repetições).

## Testes por comportamento

Base (este branch, mensagem medida): `grafo-abertura` 1600x900 e 1920x1080 falham com `expect(received).toBe(expected)`, Expected 137, Received 32 (linha do `expect.poll` depois de "Centralizar tudo"). Verdes: grafo-reenquadra (4), grupo-lista, cabecalho-compacto. No protótipo, sem o `setTimeout`, grafo-abertura e grafo-reenquadra passam (R-2 15 de 15, G-2 5 de 5).

Migração dos e2e antigos: nenhuma.

## Bordas

- entrada: árvore com sub-workers mais larga que a caixa com o detalhe aberto (tests/e2e/grafo-reenquadra.spec.ts)
- legado: abrir a lista do grupo não muda o transform (tests/e2e/grupo-lista.spec.ts)
- colisao: n/a — só enquadramento
- tempo: n/a — sem E/S nova
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-abertura.spec.ts

## Rótulos

- graph

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/grafo-reenquadra.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-reenquadra.spec.ts tests/e2e/grupo-lista.spec.ts tests/e2e/cabecalho-compacto.spec.ts --max-failures=3; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/grafo-abertura.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-abertura.spec.ts -g "1600x900" --max-failures=1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grupo-lista.spec.ts -g "G-2" --repeat-each=5 --max-failures=1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-reenquadra.spec.ts -g "R-2" --repeat-each=10 --max-failures=1; }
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
    expected_duration_sec: 200
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 90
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

Reverter o commit da folha. Só apresentação.

## Observability Hooks

- Screenshot da execução 77 a 1440 com o detalhe aberto num worker.

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.
- Não reenquadre na montagem, nem ao abrir a lista de um grupo, nem depois de um atraso fixo.

## Do-Not-Touch

- tests/
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)

