---
id: T-20261222-agile-lista-epicos
title: "A lista de épicos fica como no ensaio"
titulo: "Lista de épicos como no ensaio"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/MudaHistoria.tsx
  - src/components/muda.css
  - tests/e2e/agile-muda.spec.ts
creates_paths: []
source_note: "F18a agile-lista-epicos"
created: 2026-12-25T01:11:27Z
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
accepted_at: 2026-12-25T01:45:39Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-muda.spec.ts
signed_off: true
signed_off_by: supervisor:Glória
signed_off_at: 2026-12-25T01:15:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:05bca575d29ebe67a643fcb58b8f3c6e3de795b92c35b2c785a490d751ba9cc2
accepted_tier: 1
accepted_attempt_id: c65099d1-7eb9-44f4-8cfa-1d22d2077d3b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:05bca575d29ebe67a643fcb58b8f3c6e3de795b92c35b2c785a490d751ba9cc2
acceptance_record_digest: sha256:f6a551afde8a6ed6d01d762a997aa928ed31c70929ecb74660ae5f1f73f5164c
---
Papel: worker Rute | especialista-telas.

# A lista de épicos fica como no ensaio aprovado

## Pedido do dono
"Falta só a folha de 1 ponto da lista de épicos, para ela ficar como no ensaio aprovado: o ✓ no lugar da chave, e o título com Fechar parado no alto quando o atual está no fim." (24/12)

## Behavior
- **B-1** — Na lista do campo Épico, cada item mostra a marca de cor e o nome; a chave `EP-n` sai. Só o épico atual ganha o ✓ (`M3.5 8.5l3 3 6-7`, pelo `Desenho` que já existe) na terceira coluna. A lista de pontos não muda (lá a chave da tarefa de comparação fica). [pedido: "o ✓ no lugar da chave"] Prova: AM-3b (eval_2).
- **B-2** — O título da lista (`.cab`, com o Fechar até 899 px) fica preso no alto enquanto a lista rola, com fundo, como o `.fim` fica preso no pé. O item atual, levado à vista ao abrir, não fica por baixo do título nem do pé (`scroll-padding` na lista). [pedido: "o título com Fechar parado no alto quando o atual está no fim"] Prova: AM-3b (eval_2).

## Onde mexer (arquivo e função)
1. `src/components/MudaHistoria.tsx`: no `map` dos épicos, troque o `<span className="agile-chave">{e.chave}</span>` pelo ✓ só quando `e.chave === atual`.
2. `src/components/muda.css`: `.agile-lista .cab` com `position: sticky; top: -4px` (o `padding: 4px` da lista), `z-index`, fundo `var(--color-subtle)` e margem negativa para cobrir a borda; `scroll-padding` em `.agile-lista`, maior no alto até 899 px, onde o `.cab` tem o botão de 44 px.

## Armadilhas
1. O `.cab` muda de padding na media de 899 px: confira os dois tamanhos.
2. Cor só por token; nenhum texto novo.

## Context
`MudaHistoria.tsx` (`Campo` monta `.cab` e a lista; `onToggle` faz `scrollIntoView({ block: "nearest" })`), `muda.css` (`.agile-lista`, `.cab`, `.fim`).

## Sem prova
- Leitor de tela.

## Goal
A lista de épicos tem o ✓ no atual, sem chave, e o título com Fechar sempre à vista.

## Mensagens esperadas na base
- eval_2: AM-3b vermelho (há `.agile-chave` na lista e o título rola junto).

## Bordas
- entrada: 22 épicos e o atual no último (tests/e2e/agile-muda.spec.ts AM-3b, eval_2)
- legado: AM-3, com dois épicos e sem rolagem, segue verde (tests/e2e/agile-muda.spec.ts, eval_2)
- colisao: n/a — só desenho, nenhuma gravação muda
- tempo: a lista é levada ao atual na abertura (tests/e2e/agile-muda.spec.ts AM-3b, eval_2)
- falha: n/a — nada novo pode falhar; a falha de gravação é do AM-6, que não muda
- real: n/a — conferido pela SUPERVISORA na prévia, com foto a 1272

## Success Criteria

```bash
# eval_1: tipos e as proibições de src
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts 2>&1 | tail -40
}
# eval_2: a lista de épicos na tela, a 1272 e a 390
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run build 2>&1 | tail -40 && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && flock /tmp/agent-observatory-e2e.lock timeout 120 npx playwright test tests/e2e/agile-muda.spec.ts -g "AM-3" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "lista de épicos com o ✓ no atual e o título preso, a 1272 e 390"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 30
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
- supervisor: Glória | agentspec:architect:genai-architect
- worker: Rute | especialista-telas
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
