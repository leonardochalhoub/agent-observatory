---
id: T-20261222-quadro-faixa-07
title: "Quadro móvel com a faixa em menos linhas"
titulo: "quadro móvel"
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
  - src/components/factory-no-topo.css
  - tests/e2e/agile-quadro.spec.ts
  - tests/e2e/filtro-barra.spec.ts
creates_paths: []
source_note: "F18a quadro-faixa-07"
created: 2026-12-27T07:52:48Z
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
accepted_at: 2026-12-27T11:28:59Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-quadro.spec.ts
    - tests/e2e/filtro-barra.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T11:01:02Z
signed_off_sig: hmac-sha256-v3:705d1b9b:09abf81ebfc674409b020d75d295875f37f9624d9778e7376dd24b057a912f65
accepted_tier: 1
accepted_attempt_id: 39f07624-557b-40b5-82f1-a4bf52638f62
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:09abf81ebfc674409b020d75d295875f37f9624d9778e7376dd24b057a912f65
acceptance_record_digest: sha256:83d36b0653a6f5bc103a168b2d6da73fbd6a7ab83a385c9e434c94019253b28a
---
Papel: worker Eva | especialista-telas.

## Pedido do dono
> Feche primeiro os vermelhos de layout em isolamento.
> a 390 px as cinco colunas passam com o dedo, sem cabeçalho de faixa, com o épico no cartão e sem rolar para o lado

## Context
Na cena fictícia de AQ-9 em 390 × 780, o primeiro cartão começa em y868 e o teto vigente é 830. Factory e Ao vivo ocupam duas linhas verticais antes do Período. A prova em navegador nos três idiomas passa com a pílula da factory de base flexível 96 px somente na visão Quadro até 600 px. Duas linhas de 44 px e um vão de 4 px tornam-se uma linha de 44 px, liberando 48 px; 868 − 48 = 820 px, com 10 px até o teto.

## Goal
Manter o primeiro cartão de AQ-9 dentro do limite aprovado em celular com os controles visíveis e utilizáveis.

## Behavior
- **B-1** [pedido: "Feche primeiro os vermelhos de layout em isolamento."] Em 390 × 780 o primeiro cartão da coluna selecionada começa até y830 em português, espanhol e inglês.
- **B-2** [pedido: "sem rolar para o lado"] No Quadro móvel, Factory e Ao vivo compartilham uma linha sem reduzir nenhum dos dois alvos a menos de 44 px. O documento não rola para o lado.
- **B-3** [pedido: "a 390 px as cinco colunas passam com o dedo, sem cabeçalho de faixa, com o épico no cartão"] Preservar as cinco colunas, o filtro Visão, o filtro Épico, o rótulo no cartão e a seleção da coluna.
- **B-4** [pedido: "sem rolar para o lado"] Restringir o ajuste a `src/components/factory-no-topo.css`, na regra móvel do Quadro até 600 px. As outras larguras e visões preservam a disposição de Factory, Ao vivo e Período.

## Bordas
- entrada: fixture carregada no Quadro e controle Ao vivo montado (eval_2).
- legado: nomes existentes das visões e épicos e a posição da seleção continuam observáveis nos três idiomas (eval_2).
- colisao: alvos de 44 px e zero rolagem lateral com Factory e Ao vivo na mesma linha (eval_2).
- tempo: acima de 600 px ficam os recortes vigentes, inclusive as larguras intermediárias de FB-3 (eval_2).
- falha: ausência de cartão ou controle falha a asserção; não diminua o piso nem aumente o teto (eval_2).
- real: preservar os tipos e o contrato compartilhado da faixa nas outras telas (eval_1, eval_2).

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-quadro.spec.ts tests/e2e/filtro-barra.spec.ts -g "AQ-9|FB-3 " --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Quadro móvel em três idiomas e guarda da faixa
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 400
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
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
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Eva | especialista-telas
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
