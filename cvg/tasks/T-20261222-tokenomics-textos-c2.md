---
id: T-20261222-tokenomics-textos-c2
title: "Tokenomics: corrigir textos de sem dado, zero e factory"
titulo: "Tokenomics: textos do período"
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
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics/saiu.tsx
  - src/i18n/tokenomics.json
creates_paths:
  - tests/e2e/tokenomics-textos-c2.spec.ts
source_note: "F18a tokenomics-textos-c2"
created: 2026-12-28T05:33:20Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-textos-c2.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Contrato | task-architect.

## Pedido do dono
A-1: o recorte global identifica “Sem factory” e os totais ficam reconciliados entre as APIs. A-2: a duração medida igual a zero aparece como “0 min”. A-2b: no mês/período alternativo, quando não há registro, a tela apresenta “sem dado” junto do motivo “Não há registro de tempo desta tarefa.”. A-3: a página filtrada a 390 e 1272 px, em pt, es e en, sem texto cortado; as seções de hoje seguem presentes.

## Goal
Corrigir a apresentação da categoria sem factory, do tempo medido igual a zero e da ausência de registro no bloco Tokenomics, mantendo os totais reconciliados entre APIs e a apresentação legível nos recortes e idiomas pedidos.

## Context
O quadro da tarefa 384 aponta três casos no bloco #b3. A-1: quatro tarefas e estimativa de 72 h aparecem sem identificar “Sem factory” no recorte global e precisam reconciliar com os totais nas APIs. A-2: uma medição zero aparece como “nenhum”, apagando a distinção entre zero e ausência. A-2b: no mês/período alternativo, a tela mostra “sem dado” sem o motivo literal. A prova visual A-3 exige recorte filtrado, larguras 390 e 1272 px, idiomas pt/es/en, ausência de texto cortado e seções de hoje presentes. O protótipo 94ba48283 limita as alterações de produto a src/app/tokenomics/page.tsx, src/components/tokenomics/saiu.tsx e src/i18n/tokenomics.json.

## Behavior
- **B-1** [pedido: "A-1: o recorte global identifica ‘Sem factory’ e os totais ficam reconciliados entre as APIs."] No recorte global, identificar “Sem factory” e manter os totais reconciliados entre APIs, preservando contagem e estimativa da categoria.
- **B-2** [pedido: "A-2: a duração medida igual a zero aparece como ‘0 min’."] Para duração medida igual a zero, exibir literalmente “0 min”, sem substituir por “nenhum” nem confundir com ausência.
- **B-3** [pedido: "A-2b: no mês/período alternativo, quando não há registro, a tela apresenta ‘sem dado’ junto do motivo ‘Não há registro de tempo desta tarefa.’."] No mês/período alternativo sem registro, exibir “sem dado” junto do motivo literal “Não há registro de tempo desta tarefa.”.
- **B-4** [pedido: "A-3: a página filtrada a 390 e 1272 px, em pt, es e en, sem texto cortado; as seções de hoje seguem presentes."] Na página filtrada, cobrir 390 e 1272 px nos idiomas pt, es e en, sem texto cortado, mantendo presentes as seções de hoje.

## Bordas
- entrada: [pedido: "A-1: o recorte global identifica ‘Sem factory’ e os totais ficam reconciliados entre as APIs."] (eval_2) a categoria Sem factory está identificada no recorte global.
- legado: [pedido: "A-1: o recorte global identifica ‘Sem factory’ e os totais ficam reconciliados entre as APIs."] (eval_2) contagem e estimativa permanecem associadas à categoria e os totais reconciliam entre APIs.
- colisao: [pedido: "A-2: a duração medida igual a zero aparece como ‘0 min’."] (eval_2) duração zero é mostrada como 0 min e permanece distinta de ausência.
- tempo: [pedido: "A-2b: no mês/período alternativo, quando não há registro, a tela apresenta ‘sem dado’ junto do motivo ‘Não há registro de tempo desta tarefa.’."] (eval_2) no mês/período alternativo, sem dado vem acompanhado do motivo literal.
- falha: [pedido: "A-2b: no mês/período alternativo, quando não há registro, a tela apresenta ‘sem dado’ junto do motivo ‘Não há registro de tempo desta tarefa.’."] (eval_2) falta de registro não é convertida em zero.
- real: [pedido: "A-3: a página filtrada a 390 e 1272 px, em pt, es e en, sem texto cortado; as seções de hoje seguem presentes."] (eval_2) prova visual em fixture sintética cobre ambas as larguras, os três idiomas, texto sem corte e presença das seções de hoje.

## Ciclo anterior
- causa: O ciclo anterior classificou os três casos como Código porque A-1 omitia “Sem factory”, A-2 mostrava “nenhum” para zero medido e A-2b omitia o motivo da ausência no mês.
- correcao: Identificar a categoria e reconciliar os totais entre APIs; exibir “0 min” para zero medido; exibir “sem dado” junto de “Não há registro de tempo desta tarefa.” no período alternativo.
- skill: task-spec.

## Vermelho na base
A prova registrada em tests/e2e/tokenomics-textos-c2.spec.ts confirmou A-1 com omissão de Sem factory, A-2 com “nenhum” em vez de “0 min”, e A-2b no mês sem o motivo “Não há registro de tempo desta tarefa.”.

## Success Criteria
```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  timeout 120 npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export PATH="/home/leochalhoub/.local/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return 1
  test -f tests/e2e/tokenomics-textos-c2.spec.ts || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-textos-c2.spec.ts -g "A-1:|A-2:|A-2b |A-3:" 2>&1 | tail -40
}
```
A-1 identifica Sem factory e mantém os totais reconciliados entre APIs; A-2 mostra “0 min” para zero medido; A-2b apresenta o motivo da ausência no mês; A-3 prova visualmente a página filtrada em 390 e 1272 px nos idiomas pt, es e en, sem texto cortado e com as seções de hoje presentes. Nenhum resultado novo é declarado antes de executar eval_1 e eval_2.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos passam em até 2 minutos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Build, A-1, A-2, A-2b e prova visual A-3"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/app/tokenomics/page.tsx, src/components/tokenomics/saiu.tsx, src/i18n/tokenomics.json, tests/e2e/tokenomics-textos-c2.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Contrato | task-architect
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
