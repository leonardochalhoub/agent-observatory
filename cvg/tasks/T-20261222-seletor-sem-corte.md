---
id: T-20261222-seletor-sem-corte
title: "O seletor de SUPERVISOR não corta, e a página cabe a 984"
titulo: "Seletor sem corte"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-um-supervisor-por-vez-e]
supersedes: (none)

touches_paths:
  - src/app/tarefas/[numero]/tarefa.css
  - src/components/SeletorSupervisor.tsx
  - src/i18n/spec.json
creates_paths: []
source_note: "SPEC_F64 folha seletor-sem-corte (tarefa 264)"
created: 2026-12-24T12:00:00Z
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
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Teresa
signed_off_at: 2026-12-24T11:14:43Z
accepted_by: leochalhoub
accepted_at: 2026-12-24T11:35:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f1ad3670f90696fc2015aa5c3f8cea336ccf165744e42c820ba3784abeffdba2
accepted_tier: 1
accepted_attempt_id: 76dd0a4c-89b8-4f60-986a-145e204aba73
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f1ad3670f90696fc2015aa5c3f8cea336ccf165744e42c820ba3784abeffdba2
acceptance_record_digest: sha256:9f9bcb98faab1768423d3b92ebd3868a61685cc5ac7f62498b20289da8a9d4cf
---
Papel: worker Gil | especialista-telas; leia a definição dela e atue como tal.

# O seletor de SUPERVISOR não corta, e a página cabe a 984

## Pedido do dono
"essas páginas também podem caber numa tela, com o footer" (23/12, 23h48).

Contexto: o Designer deu 8,8 à página: o botão corta o nome com reticências, a lista passa do conteúdo e um título longo quebra a 984 × 662.

## Behavior
- **B-1** — O botão do seletor diz só "SUPERVISOR {n} de {total}" e a seta, em qualquer largura; o nome sai do botão e continua no `aria-label`. Altura de hoje (40; 28 abaixo de 1200). "Ver todos" fica como está [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-2** — Na lista, o nome aparece inteiro, em até três linhas, sem reticências; a lista rola por dentro, como hoje [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-3** — A borda direita da lista é a borda direita do `.shell`; largura `min(440px, 100vw - 48px)`; quem se ajusta é a borda esquerda [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-4** — O supervisor escolhido na lista tem barra de 3 px à esquerda (`--color-strong`) no lugar do contorno de 2 px; `aria-current` fica [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-5** — Abaixo de 1200 px de janela o título da tarefa tem 18 px, na mesma linha de 28 [pedido: "essas páginas também podem caber numa tela, com o footer"]

## Onde mexer (arquivo e função)
- `src/components/SeletorSupervisor.tsx`: o texto do botão e a função `posiciona` (`botao.current.closest(".shell")`).
- `src/app/tarefas/[numero]/tarefa.css`: `.supervisor-*` e o `h1` de `.tarefa-topo`; tirar a regra `.supervisor-nome`.
- `src/i18n/spec.json`: só a chave nova "SUPERVISOR {n} de {total}", como as outras (es, en).

## Bordas
- entrada: nome de 130 letras na lista e título de 65 letras (tests/e2e/um-supervisor.spec.ts, US-14, US-15)
- legado: título de 70 letras segue em duas linhas sem rolar (tests/e2e/tarefa-cabe.spec.ts, CB-5c)
- colisao: supervisor novo chega com a lista aberta (tests/e2e/um-supervisor.spec.ts, US-5)
- tempo: a janela muda de 899 para 900 px (tests/e2e/um-supervisor.spec.ts, US-10)
- falha: janela baixa rola e a caixa não encolhe (tests/e2e/um-supervisor.spec.ts, US-9)
- real: no servidor compilado, es e en saem na língua da tela (tests/e2e/um-supervisor.spec.ts, US-11)

## Context
- A tarefa 168 mexe em `Graph.tsx` ao mesmo tempo: não tocar. Celular (390) é da tarefa 232.
- Repositório público: só dados inventados.

## Ciclo anterior

(none)

## Goal
A página da tarefa com vários supervisores não corta nada e cabe a 984 × 662.

## Success Criteria

```bash
# eval_1: tipos e textos (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts
}
# eval_2: telas, compilando antes
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && { npm run build > /tmp/sel-build.txt 2>&1 || { tail -40 /tmp/sel-build.txt; git checkout -q -- next-env.d.ts; false; }; } && git checkout -q -- next-env.d.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/um-supervisor.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-cabe.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e tabelas de idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "botão, lista, barra do escolhido, título e as guardas de caber"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 360
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 90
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

## Papéis
- supervisor: Teresa | agentspec:architect:genai-architect
- worker: Gil | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- esconder o nome do botão por CSS em vez de tirá-lo

## Do-Not-Touch
- `src/components/Graph.tsx`, `src/app/globals.css`, `src/app/tarefas/[numero]/page.tsx`, `src/lib/tarefa.ts`
- `tests/e2e/app.ts`, `tests/e2e/imagem.ts`

## Open Questions
(none)
