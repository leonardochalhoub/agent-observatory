---
id: T-20261222-finops-acaba-d
title: "FinOps: rótulo legível e total nos tokens"
titulo: "Rótulo legível e total nas pilhas de tokens"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/DiaADia.tsx
  - src/app/globals.css
creates_paths: []
source_note: "F18a finops-acaba"
created: 2026-12-26T08:40:12Z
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
accepted_at: 2026-12-26T10:03:27Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lia
signed_off_at: 2026-12-26T09:43:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a750034bd39faa1b53373abdd4ac1d8c9ca257fea45b31190a6d0f6700543057
accepted_tier: 1
accepted_attempt_id: fa8a00ff-35b0-4fdb-bf19-65394fdc721b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a750034bd39faa1b53373abdd4ac1d8c9ca257fea45b31190a6d0f6700543057
acceptance_record_digest: sha256:fc4aef4492d68691ff6ee4db749ee8c3e207cbb3bec484e947d25df819dae295
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# FinOps: rótulo legível e total nas pilhas de tokens

## Pedido do dono
"Os gráficos estão nota 7 e podem ficar melhores."

## Behavior
- **B-1** — em `src/app/globals.css`, a regra `.dias .rotulo-valor` ganha `paint-order: stroke; stroke: var(--color-subtle); stroke-width: 4px; stroke-linejoin: round;` e mantém 12 px e `fill: var(--color-body)`. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]
- **B-2** — em `src/components/DiaADia.tsx`, o painel de tokens escreve acima de cada pilha o total das séries ligadas, formatado com `curto` (o mesmo do eixo), só quando há até 12 baldes; dia sem execução ou total zero não tem rótulo. Um `LabelList` só, na última série ligada da pilha, com o `RotuloDaBarra` que já existe. A margem de cima do painel passa a 20 px quando há rótulo (a área de plotagem não muda). Nenhum texto novo, clique e balão não mudam. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]

## Context

Segunda armadilha medida: o `content` do `LabelList` recebe `y` = topo da barra, então o texto nasce com a base no topo e desce 4 px sobre ela. Em `RotuloDaBarra`, desenhe o `Text` com `dy={-6}` (vale para os três painéis); a margem de cima de 20 px já comporta.

Armadilha medida: a série de cima da pilha é a ÚLTIMA de `ligadas` (entrada), e num dia com essa série zero o Recharts não desenha o retângulo nem o rótulo dela (DS-10: 11 rótulos em vez de 12). O rótulo da pilha tem de sair da última série com valor maior que zero NAQUELE dia (um `LabelList` por série, cujo `texto` devolve `null` fora dessa série), nunca só da última série.
`Painel`, `paineis`, `Grafico`, `margem` e `RotuloDaBarra` em `src/components/DiaADia.tsx`.

## Ciclo anterior

- causa: rótulo colado no topo da barra
- correcao: o texto sobe 6 px
- skill: factory-licoes: medir a posição do texto

## Goal
Todo valor escrito se lê sem a grade por cima, e o total de tokens de cada dia se lê sem passar o mouse. Não edite `tests/`.

## Vermelho na base
`tests/e2e/finops-desenho.spec.ts` DS-9 e DS-10: não há contorno nem rótulo nos tokens.

## Bordas
- entrada: dia sem dado não ganha rótulo (tests/e2e/finops-desenho.spec.ts, DS-10)
- legado: os rótulos de US$ e chamadas seguem centrados (tests/e2e/finops-desenho.spec.ts, DS-8)
- colisao: n/a — nada escreve dado
- tempo: n/a — só desenho
- falha: n/a — sem I/O
- real: n/a — a SUPERVISORA olha a prévia com dado real

## Success Criteria

```bash
# eval_1: tipos e idioma
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts
}
# eval_2: os rótulos na tela
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-desenho.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "DS: rótulos na tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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
- supervisor: Lia | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
