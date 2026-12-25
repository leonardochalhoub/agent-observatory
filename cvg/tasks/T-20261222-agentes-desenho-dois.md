---
id: T-20261222-agentes-desenho-dois
title: "Aba Agentes: sem posição quando falta o dado e custo rotulado no cartão"
titulo: "Agentes: não dar posição sem dado e rotular o custo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Agentes.tsx
  - src/components/Rankings.tsx
  - tests/e2e/agentes-desenho-dado.spec.ts
creates_paths: []
source_note: "F18a agentes-desenho"
created: 2026-12-25T09:20:43Z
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
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T16:14:52Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agentes-desenho-dado.spec.ts
signed_off: true
signed_off_by: supervisor:Yolanda
signed_off_at: 2026-12-25T16:03:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:dbdc313a34c880bc2c08ee3c8f11bceca7136d89d7d2b39aa6e186f06941409a
accepted_tier: 1
accepted_attempt_id: f72d39bb-4a5b-490f-b27e-35e9ae6e307c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:dbdc313a34c880bc2c08ee3c8f11bceca7136d89d7d2b39aa6e186f06941409a
acceptance_record_digest: sha256:f81feaed16cbe73a82912083ecdf4d2a32a6b305b34aee61e9cc375851bb2abd
---
Papel: worker Lina | especialista-telas; leia a definição dela e atue como tal.

# Aba Agentes: sem posição quando falta o dado e custo rotulado no cartão

## Pedido do dono
tudo sobre nossos agentes. Quero saber quais papéis são mais chamados, ranking de supervisor com especialista tal, ranking de worker especialista tal, tokens processados, modelos usados, temperaturas, custos.

(dono, 24/12, chat do Professor.)

## Goal
Quem lê os rankings não vê posição onde falta o dado, e o cartão diz que o dólar é equivalente em API.

## Context
- `Rankings.tsx` usa `-1` para dado nulo na ordem; a chave "equivalente em API" já está em `src/i18n/agentes-desenho.json`.

## Behavior
- **B-1** — Nos rankings, a linha sem o dado da medida escolhida (tokens nulo em "Tokens", custo nulo em "Custo") não recebe posição: mostra "sem posição", vai para o fim e não conta no topo nem em "Ver todos (N)" (DD-1). [pedido: "custos"]
- **B-2** — No cartão a 390, o rótulo "Custo" traz "equivalente em API" (chave que já existe), num `<span className="pequeno">` dentro do `dt` (DD-2). [pedido: "custos"]

## Onde mexer
1. `src/components/Rankings.tsx`, função `Tabela`: `posicionados` só com item de chave não nula e valor da medida não nulo; os demais vão para o bloco sem posição (`key={item.chave ?? "sem-especialidade"}`).
2. `src/components/Agentes.tsx`, função `Cartao`: o `dt` do Custo.
Não mude mais nada.

## Bordas
- entrada: custo nulo (eval_2: DD-1)
- legado: n/a — a conta não muda
- colisao: n/a — a chave da linha usa o nome, que é único no grupo
- tempo: n/a — sem tempo novo
- falha: n/a — a rota não muda
- real: n/a — dados inventados

## Ciclo anterior
- causa: os dois testes novos foram assinados sem rodar contra um código, e a folha não declarava o campo tests
- correcao: testes corrigidos e rodados contra o código guardado antes de assinar; tests preenchido
- skill: factory-licoes 094

## Success Criteria

```bash
# eval_1: tipos, idioma e estáticos
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 80 npm run typecheck 2>&1 | tail -40 && timeout 40 npx vitest run tests/unit/agentes-desenho.spec.ts tests/unit/agentes-rankings.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: telas dos agentes
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && timeout 600 npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agentes-desenho-dado.spec.ts tests/e2e/agentes-desenho.spec.ts tests/e2e/agentes-lista.spec.ts tests/e2e/agentes-rankings.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, idioma e estáticos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "posição só com dado, custo rotulado no cartão e as telas de agentes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 25
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Do-Not-Touch
- src/server/agentes.ts
- src/app/api/agentes/route.ts
- src/server/respostas-worker.ts
- src/lib/rankings.ts
- src/components/format.ts
- src/components/data.ts
- src/components/AoVivo.tsx
- src/components/FactoryNoTopo.tsx
- src/components/MaisPaginas.tsx
- src/components/ThemeButton.tsx
- src/app/agentes/page.tsx
- src/i18n/agentes.json
- src/i18n/agentes-rankings.json
- src/i18n/spec.json
- src/i18n/tokenomics.json
- src/i18n/principal.json
- src/i18n/finops.json
- config/prices.json
- config/observatory.json
- os testes entram no commit da supervisora, antes da assinatura

## Papéis
- supervisor: Yolanda | agentspec:architect:genai-architect
- worker: Lina | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Open Questions
(none)
