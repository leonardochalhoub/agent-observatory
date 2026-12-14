---
id: T-20261214-ao-vivo-a-r
title: "Ao vivo, parte a: vigia de 35 s no cliente e heartbeat visível do servidor"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-tabela-b]
supersedes: (none)

touches_paths:
  - src/components/data.ts
  - src/app/api/stream/route.ts
creates_paths: []
tests:
  na: "o executor não escreve teste: tests/unit/ao-vivo-watchdog.spec.ts foi escrito pelo supervisor antes do bind e está no Do-Not-Touch"
source_note: "(none)"
created: 2026-12-14T19:20:00Z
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
accepted: false
evidence_refs: []
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T19:16:59Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5405a6a6cc1cfbd560ef8776b06b1d49d966f429581d620111f1564a3ad9636f
---

# "Ao vivo, parte a: vigia de 35 s no cliente e heartbeat visível do servidor"

> **Why:** a conexão ao vivo pode morrer em silêncio. A camada de dados do ciclo -c2 já está no ponto de partida; falta só o vigia.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Lia | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Em `src/components/data.ts`, o cliente fecha e refaz a conexão quando passam 35 s sem nada. Em `src/app/api/stream/route.ts`, o heartbeat vira um evento que o navegador enxerga. Pronto quando `eval_1` e `eval_2` passam. Os testes já existem em `tests/unit/ao-vivo-watchdog.spec.ts`: leia o arquivo antes e não o altere.

---

## Context

- `data.ts` já tem a conexão SSE compartilhada (`assina`, `abre`, `desliga`, `avisa`, `esperaDe`, `LiveStatus`) com reconexão no erro. Falta o vigia.
- O servidor manda hoje `: vivo` (comentário SSE) a cada 15 s. O `EventSource` NÃO entrega comentários ao JavaScript, então o cliente não o enxerga. Troque por `event: vivo\ndata: 1\n\n` (evento sem `data` não é entregue).
- Exporte `assina` (já existe) e uma função nova `estadoAoVivo(): { conectado: boolean; ultimoMs: number | null }`.
- Vigia (`setTimeout` de 35000 ms): armado em `abre()`, rearmado em `open`, `change` e `vivo`. Ao estourar, faz o mesmo que o `error` faz hoje (uma função só para os dois casos): fecha, `caiu = true`, `conectado: false`, `setTimeout(abre, esperaDe(tentativa++))`. `desliga()` limpa o vigia.
- Os ouvintes de uma conexão velha (já fechada) não fazem nada: compare `fonte === s`.
- `vivo` só rearma o vigia: não sobe contador nem muda `ultimoMs`.
- Aviso repetido (o mesmo texto `data` do último `change`) rearma o vigia e é ignorado. `desliga()` esquece o último.
- O resto de `data.ts` não muda.

---

## Pedido do dono

"Watchdog no cliente: se passarem 35 s sem nenhum evento nem heartbeat, o cliente fecha a conexão, mostra reconectando… e reconecta com espera crescente, sem duplicar eventos. Qualquer evento zera o relógio."
"Se o servidor de /api/stream não manda heartbeat, mande um comentário SSE a cada 15 s, com um teste."
"A lista de execuções, o grafo, a Linha do tempo e a Tabela se atualizam quando chega um evento novo, sem recarregar."
"A aba FinOps continua sem atualização automática."

---

## Behavior

- **B-1** [pedido: "se passarem 35 s sem nenhum evento nem heartbeat, o cliente fecha a conexão"] — 34 s de silêncio não reconecta; 35 s fecha, mostra "reconectando…" (`conectado` falso) e reconecta após `esperaDe(n)`; qualquer evento zera o relógio; sem assinantes o relógio para.
- **B-2** [pedido: "Qualquer evento zera o relógio"] — o heartbeat `vivo` zera o relógio sem subir contador nem mudar a hora do dado.
- **B-3** [pedido: "sem duplicar eventos"] — conexão velha é ignorada; um aviso já visto não entra de novo.
- **B-4** [pedido: "mande um comentário SSE a cada 15 s"] — o servidor manda o heartbeat a cada 15 s como evento `vivo` (o navegador não entrega comentários ao código) e o relógio dele para no abort.
- **B-5** [pedido: "se atualizam quando chega um evento novo"] — a camada do ciclo -c2 (`atinge`, `esperaDe`, `rotuloAoVivo`, `useLive`) continua valendo e a FinOps segue sem SSE [pedido: "A aba FinOps continua sem atualização automática"].

### B-n → teste

| B | Teste (arquivo: nome) |
|---|---|
| B-1 | ao-vivo-watchdog: "34 s sem evento", "35 s sem evento", "evento aos 30 s", "sem abrir, a espera cresce", "sem assinantes" |
| B-2 | ao-vivo-watchdog: "heartbeat zera o relógio" |
| B-3 | ao-vivo-watchdog: "conexão velha não fala mais", "aviso já visto não entra de novo" |
| B-4 | ao-vivo-watchdog: "o servidor manda o heartbeat" |
| B-5 | ao-vivo-casos (atinge, esperaDe, rótulo, lanesOf) e reconexao.spec.ts "S1 S2" |

---

## Bordas

- entrada: aviso com o mesmo `data` repetido (tests/unit/ao-vivo-watchdog.spec.ts, eval_1)
- legado: conexão velha depois da reconexão é ignorada (tests/unit/ao-vivo-watchdog.spec.ts, eval_1)
- colisao: n/a — uma conexão só por página, já contada pelos assinantes
- tempo: 34 s, 35 s, evento aos 30 s (tests/unit/ao-vivo-watchdog.spec.ts, eval_1)
- falha: conexão que nunca abre, espera crescente (tests/unit/ao-vivo-watchdog.spec.ts, eval_1)
- real: n/a — folha sem tela; o dado real é conferido na folha ao-vivo-b

---

## Success Criteria

```bash
# eval_1: vigia e heartbeat (B-1 a B-4)
eval_1() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  (cd "$top" && test -f tests/unit/ao-vivo-watchdog.spec.ts && npx vitest run tests/unit/ao-vivo-watchdog.spec.ts)
}

# eval_2: tipos, camada do -c2, build e FinOps sem SSE (B-5)
eval_2() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run typecheck && test -f tests/unit/ao-vivo-casos.spec.ts && npx vitest run tests/unit/ao-vivo-casos.spec.ts && npm run build && npx playwright test reconexao.spec.ts -g "S1 S2" --max-failures=1)
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: vigia de 35 s e heartbeat do servidor
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: typecheck, camada do -c2, build e FinOps sem SSE
    runnable: bash
    check_type: deterministic
    verifies: [B-5]
    terminal: true
    expected_duration_sec: 400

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
  timeout_minutes: 25
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata: {}
```

---

## Exit Check

```bash
# Final proof-of-done. Returns 0 only when ALL evals pass.
eval_1 && eval_2
```

---

## Rollback Plan

1. `git revert --no-commit HEAD` se houve commit da folha
2. `git checkout -- src/components/data.ts src/app/api/stream/route.ts` para o que não foi commitado
3. marcar a folha como `parked` com `blocked_reason`

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't usar `setInterval` no cliente** — um `setTimeout` rearmado basta.
- **Don't abrir uma conexão por componente.**
- **Don't mudar o teste** — ele é o contrato.

---

## Do-Not-Touch

- tests/e2e/
- tests/unit/ao-vivo-watchdog.spec.ts
- tests/unit/ao-vivo-casos.spec.ts
- src/components/AgentCard.tsx
- cvg/
- .cvg/
- factory/

---

## Open Questions

(none — this task is fully specified)
