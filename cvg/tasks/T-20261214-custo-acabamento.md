---
id: T-20261214-custo-acabamento
title: "FinOps: US$ com 2 casas, chamada sem tokens à parte e dois casos do cost-state"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: (none)
touches_paths:
  - src/server/metrics.ts
  - src/components/Finops.tsx
  - src/components/format.ts
  - tests/e2e/app.ts
  - tests/e2e/cartao.spec.ts
  - tests/e2e/finops-tabela.spec.ts
creates_paths:
  - tests/unit/custo-acabamento.spec.ts
tests:
  paths:
    - tests/unit/custo-acabamento.spec.ts
    - tests/e2e/finops-tabela.spec.ts
source_note: "Folha custo-acabamento (S), conferência do coordenador na FinOps. Sem juiz, decisão do dono em 2026-12-14."
created: 2026-12-14T18:00:00Z
tags: [v1, finops]
owner: owner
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
signed_off_at: 2026-12-14T17:52:27Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c2f9841b39670351aae90ae6a5afd16eff62e05cd8818a16847c56e1d95ef394
---

# "FinOps: US$ com 2 casas, chamada sem tokens à parte e dois casos do cost-state"

> **Why:** na conferência pelo Windows a FinOps mostrou valores com 4 casas, o total do mês como parcial por 17 chamadas de `recap`/`side_question` sem `usage`, e dois casos do cost-state sem tratamento.

---

## Pedido do dono

- Valor em US$ sempre com 2 casas, com a mesma função de formatação do resto do painel.
- Se for chamada sem tokens (registro de compactação sem usage), ela não deve contar como "sem preço".
- execução que só aparece no cost-state, sem nenhuma chamada local, precisa entrar no recorte
- execução encerrada em que o painel está acima do cost-state ganha uma frase própria

---

## Goal

A FinOps mostra todo US$ com 2 casas, não marca parcial por chamada sem registro de tokens (diz essas à parte) e cobre os dois casos do cost-state. Pronto quando a eval_1 passa.

## Open Questions

Nenhuma. Decisões do worker: abaixo de 1 centavo o texto é `US$ <0,01` (2 casas, sem virar zero); "sem registro de tokens" é só chamada do registro model-calls (`purpose` não nulo) com as cinco categorias nulas; execução só no cost-state é datada por `ended_at`, senão `started_at`, senão o mtime do arquivo.

## Context

Os testes já estão escritos e commitados pelo supervisor: `tests/unit/custo-acabamento.spec.ts` e os casos `CA-1`/`CA-2` no fim de `tests/e2e/finops-tabela.spec.ts`. Não os edite. Os ajustes de contrato antigo em `tests/e2e/app.ts`, `tests/e2e/cartao.spec.ts` e no CR-1 também já estão feitos.

Faça só isto:

1. `src/components/format.ts`: exporte `dolar(v)` (v >= 0): `US$ <0,01` se `0 < v < 0.01`, senão `US$ ` + pt-BR com 2 casas. `usd()` passa a usar `` `≈ ${dolar(v)}` `` (mantém o sufixo parcial). Exporte `signed(v)`: `(v < 0 ? "−" : "+") + dolar(Math.abs(v))`.
2. `src/components/Finops.tsx`: remova o `signed` local e use o de `format.ts`; eixo Y do gráfico de US$ (série `usd`) com rótulos em 2 casas pt-BR e domínio `[0, max => Math.max(max, 0.04)]` (o de tokens não muda); célula de transcript nula mostra `sem chamada local`; frase nova para `above`: "Em N execuções encerradas o painel está acima do cost-state do Claude Code (−US$ Z)." (singular "execução encerrada"); remova a frase genérica "Há diferença entre o painel e o cost-state"; aviso novo quando `quality.callsWithoutTokens > 0`: "N chamadas sem registro de tokens nos arquivos locais: não entram no equivalente." (singular "1 chamada ... não entra").
3. `src/server/metrics.ts`:
   - `calls()` marca a chamada sem registro de tokens (`purpose` não nulo e input, output, cacheWriteShort, cacheWriteLong, cacheRead todos nulos); `metric()` não a conta em `missing`; `quality.unpricedCalls` não a conta; `quality.callsWithoutTokens` a conta.
   - `costStateDiff`: execução sem NENHUMA chamada (em qualquer data, com os subagentes) tem painel 0 e entra se `ended_at ?? started_at ?? mtime` cair no período e o projeto for o escolhido; `models` vêm do cost_state; `transcript` é `null`. Execução com chamadas mas todas sem preço continua fora (`app` null).
   - novo `above: { runs, usd }`: diferença negativa e não viva.

---

## Behavior

- **B-1** — Todo valor em US$ tem 2 casas pela mesma função (`dolar` em `format.ts`): positivo, negativo, menos de 1 centavo e zero, inclusive o eixo do gráfico [pedido: "Valor em US$ sempre com 2 casas, com a mesma função de formatação do resto do painel."].
- **B-2** — Chamada sem registro de tokens não conta como sem preço nem marca parcial, e é dita à parte; chamada com tokens e sem preço continua parcial [pedido: "Se for chamada sem tokens (registro de compactação sem usage), ela não deve contar como \"sem preço\"."].
- **B-3** — Execução só no cost-state entra no recorte [pedido: "execução que só aparece no cost-state, sem nenhuma chamada local, precisa entrar no recorte"].
- **B-4** — Execução encerrada com o painel acima do cost-state tem frase própria [pedido: "execução encerrada em que o painel está acima do cost-state ganha uma frase própria"].

---

## Bordas

- entrada: zero, negativo e menos de 1 centavo — tests/unit/custo-acabamento.spec.ts
- legado: mensagem do transcript sem usage continua "sem dado"/parcial (D4, inalterado) — tests/unit/dados.spec.ts
- colisao: recorte por id da execução, como antes — n/a — sem chave nova
- tempo: execução só no cost-state fora do período não entra — tests/unit/custo-acabamento.spec.ts
- falha: só leitura do banco — n/a — sem escrita
- real: conferência na prévia depois do merge, nada no git — n/a — dado real fora do git

---

## Papéis

- supervisor: Teo | agentspec:architect:genai-architect
- worker: Dara | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Success Criteria

```bash
# eval_1: B-1 a B-4
eval_1() {
  (
    set -e
    export PATH="$HOME/miniconda3/envs/dev-env/bin:$PATH"
    export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
    npm run typecheck
    npm run build
    npx vitest run tests/unit/custo-acabamento.spec.ts tests/unit/dados.spec.ts tests/unit/custo-compactacao.spec.ts
    npx playwright test tests/e2e/finops-tabela.spec.ts --max-failures=1
  )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: tipos, build, unidade dos casos, e2e do aviso e da tabela de tokens
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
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
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

`git checkout -- src/server/metrics.ts src/components/Finops.tsx src/components/format.ts`. Sem dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` (via `folha.py fim`, sem `--aceita`). Sem juiz: cota do Codex esgotada, decisão do dono em 2026-12-14.

---

## Anti-Patterns

- **Não edite nem afrouxe testes.** Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais.**
- **Não faça commit, push nem remoto.**

---

## Do-Not-Touch

- tests/, factory/, tasks/, .claude/, ~/fabrica, ~/fabrica-uso, ~/.claude, ~/.codex, config do Orca
