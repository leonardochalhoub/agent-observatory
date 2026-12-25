---
id: T-20261222-centavo-designer
title: "Tokenomics: slices readable and tappable"
titulo: "As fatias se leem e se tocam, a 390 e a 1272"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 1
agent: any
parent: (none)
depends_on: [T-20261222-centavo-chegada-nome]
supersedes: (none)

touches_paths:
  - src/components/tokenomics/centavo.tsx
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "spec F96 tokenomics-centavo, parte 2 (pedido do dono em 24/12/2026, spec v2): folha 2 de 2 (tela)"
created: 2026-12-25T04:30:00Z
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
evidence_refs: []
signed_off: true
signed_off_by: supervisor:Vera
signed_off_at: 2026-12-25T07:14:03Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T07:25:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:31d35d526f23b2dce277d65192017fc1fc77b28b4ca8a67bb5b5c5df7fcdb184
accepted_tier: 1
accepted_attempt_id: 2ff18bf7-55ab-4665-ab43-8fd1e086cfaa
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:31d35d526f23b2dce277d65192017fc1fc77b28b4ca8a67bb5b5c5df7fcdb184
acceptance_record_digest: sha256:5fff3b29a37859ad29e63310ab4cc861bd7b8e7f5d78f5eb6b7e885332caaac8
---

## Pedido do dono
- P1 (25/12/2026, coordenador): "percentual e separador nas fatias, contraste da fatia escura, ajuda citando os chips, alvos de 44 px, o "›" no 390 e texto de pelo menos 13 px."

## Context
O bloco "Cada centavo tem dono" (`centavo.tsx`, regras `.tk .centavo` em `tokenomics.css`) tem uma barra por nível (`[data-barra]`, decorativa, sem clique) e um botão por fatia. O Designer deu 9,0 a 1272 e 8,8 a 390: as fatias quase iguais só se ligam ao botão pela posição.

## Goal
Cada fatia se lê (percentual, ordem, separador, contraste) e os alvos e textos ficam grandes o bastante.

## Behavior
- **B-1** percentual e ordem. Cada segmento da barra com 6% ou mais do nível tem um rótulo `[data-seg-pct]` com o mesmo texto de percentual do botão (`porcento`), em `var(--tk-ink)` sobre uma etiqueta `var(--tk-paper)`, fonte 13 px. O rótulo some quando não cabe no segmento (container query no segmento; nunca vaza). Abaixo de 6% não há rótulo. No botão, o quadrado `[data-cor]` mantém a cor e vem seguido de `[data-ordem]` com 1, 2, 3 na ordem das fatias. [pedido: "percentual e separador nas fatias"] Prova: CD-1.
- **B-2** separador. Do segundo segmento em diante, `border-left: 2px solid var(--tk-ink)`. [pedido: "percentual e separador nas fatias"] Prova: CD-2.
- **B-3** contraste. Toda fatia tem 3:1 ou mais contra o fundo de `.tk`, claro e escuro, dentro e fora. A rampa continua em `data-ramp` (não muda); o CSS a aperta acima de um piso: mistura = piso + (ramp − 37) / 63 × (100 − piso), em %. Pisos mínimos medidos: escuro dentro 50, escuro fora 67, claro dentro 72, claro fora 86. A cor continua só por token; o piso escuro segue os mesmos seletores de tema das linhas 3 a 6 do CSS. [pedido: "contraste da fatia escura"] Prova: CD-2.
- **B-4** ajuda. A frase de ajuda passa a ser "Clique no botão de uma fatia, abaixo da barra, para seguir o dinheiro até uma chamada. Esc volta um nível." (es e en como no teste CD-4); a chave antiga sai do JSON. [pedido: "ajuda citando os chips"] Prova: CD-4.
- **B-5** 390. Até 760 px, botões do caminho, das fatias, "Ver 10" e a pausa com 44 px ou mais, e 8 px entre as fatias da legenda. O "›" passa para depois do item (`li:not(:last-child)::after`), sem `::before`. [pedido: "alvos de 44 px"] Prova: CD-3.
- **B-6** texto. Nenhum texto do bloco abaixo de 13 px. [pedido: "texto de pelo menos 13 px"] Prova: CD-3.
- Sem mudar: barra de 28 px e botão de 30 px em 1272 (CL-11), os números, a ordem das fatias e os ganchos `data-*`.

## Testes
Já escritos: CD-1 a CD-4 no fim de `tests/e2e/cliques-primeiro-nivel.spec.ts`.

## Bordas
- entrada: fatia abaixo de 6% sem rótulo, caso CD-1 em `tests/e2e/cliques-primeiro-nivel.spec.ts`.
- legado: medidas antigas seguem, CL-11 em `tests/e2e/cliques-primeiro-nivel.spec.ts`.
- colisao: n/a — só ganchos novos (`data-seg-pct`, `data-ordem`).
- tempo: n/a — sem estado novo.
- falha: n/a — sem dado, o bloco não muda.
- real: n/a — dados inventados.

## Success Criteria

```bash
# eval_2: a tela
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  git checkout -q -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cliques-primeiro-nivel.spec.ts -g "CD-|CL-10|CL-11|CL-12|CL-13|CL-4 " --reporter=line 2>&1 | tail -60
}
# eval_1: tipos, textos e regra de números
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/idioma.spec.ts tests/unit/tokenomics-equipe.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, textos e regras"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "CD-1 a CD-4 e as medidas que já valiam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 1
  circuit_breaker_no_progress: 1
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Vera | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
`git revert` do commit: volta o desenho anterior.

## Observability Hooks
(none)

## Anti-Patterns
- cor fixa em `.ts` ou `.tsx`;
- mudar `data-ramp` ou a altura de 28 px da barra.

## Do-Not-Touch
- src/components/data.ts
- src/components/format.ts
- src/components/tokenomics/chamadas.tsx
- src/lib/gastos.ts

## Open Questions
(none)
