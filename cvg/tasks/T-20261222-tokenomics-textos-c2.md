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
created: 2026-12-28T05:29:08Z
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
Corrigir os textos da página Tokenomics: A-1 identifica tarefas sem factory e reconcilia totais; A-2 mostra “0 min” para duração medida igual a zero; A-2b explica a ausência de registro no período alternativo.

## Ciclo anterior
Causa: o ciclo anterior classificou A-1, A-2 e A-2b como Código porque a tela omitia a categoria “Sem factory”, transformava duração zero em “nenhum” e não informava o motivo no mês. Correção: expor a categoria e reconciliar totais nas APIs; distinguir zero de ausência; exibir “Não há registro de tempo desta tarefa.” no período alternativo. Skill aplicada ao contrato: task-spec.

## Vermelho na base
A prova registrada em `tests/e2e/tokenomics-textos-c2.spec.ts` confirmou os três comportamentos vermelhos: A-1 omite “sem factory”; A-2 mostra “nenhum” em vez de “0 min”; A-2b, no mês, omite o motivo “Não há registro de tempo desta tarefa.”. Esses resultados são os já confirmados pelo registro da prova, não um resultado desta montagem.

## Goal
Corrigir a apresentação dos três estados de tempo e categoria no bloco Tokenomics, mantendo valores coerentes entre APIs e explicando a ausência de registro.

## Context
O quadro da tarefa 384 aponta três casos no bloco #b3. A-1: quatro tarefas e estimativa de 72 h aparecem sem identificar “Sem factory” no recorte global. A-2: uma medição zero aparece como “nenhum”, apagando a distinção entre zero e ausência. A-2b: no período alternativo/mês, a tela mostra “sem dado” sem o motivo literal. O protótipo `94ba48283` alterou somente `src/app/tokenomics/page.tsx`, `src/components/tokenomics/saiu.tsx` e `src/i18n/tokenomics.json`; o escopo de produto desta folha usa exatamente esses caminhos.

## Behavior
- **B-1** [pedido: "A-1 exige identificar a categoria no recorte global"] No recorte global, identificar “Sem factory” e reconciliar os totais entre APIs, preservando contagem e estimativa da categoria.
- **B-2** [pedido: "a tela deve distinguir duração igual a zero de ausência"] Para duração medida igual a zero, exibir “0 min”; não apresentar “nenhum” nem confundir com ausência.
- **B-3** [pedido: "No período alternativo, #b3 mostra 'sem dado' e omite o motivo 'Não há registro de tempo desta tarefa.'"] No mês/período alternativo sem registro para a tarefa, exibir “sem dado” e o motivo literal “Não há registro de tempo desta tarefa.”.
- **B-4** [pedido: "A-3, Teste: a página filtrada a 390 e 1272 px, em pt, es e en, sem texto cortado; as seções de hoje seguem presentes."] O caso A-3 deve verificar a página filtrada a 390 e 1272 px nos idiomas pt, es e en, sem texto cortado, mantendo presentes as seções de hoje.

## Bordas
- entrada: [pedido: "A-1 exige identificar a categoria no recorte global"] (eval_2) o recorte global identifica a categoria “Sem factory”.
- legado: [pedido: "A seção #b3 mostra 4 tarefas e estimativa de 72 h"] (eval_2) a indicação de categoria preserva contagem 4 e estimativa 72 h e confere reconciliação entre APIs.
- colisao: [pedido: "a tela deve distinguir duração igual a zero de ausência"] (eval_2) zero medido aparece como “0 min”, separado da ausência.
- tempo: [pedido: "No período alternativo, #b3 mostra 'sem dado' e omite o motivo 'Não há registro de tempo desta tarefa.'"] (eval_2) no mês, preservar “sem dado” e apresentar o motivo literal.
- falha: [pedido: "Não há registro de tempo desta tarefa."] (eval_2) ausência não é convertida em duração zero.
- real: [pedido: "A-3, Teste: a página filtrada a 390 e 1272 px, em pt, es e en, sem texto cortado; as seções de hoje seguem presentes."] (eval_2) verificar no navegador com fixture sintética as dimensões, idiomas, recorte de texto e seções visíveis.

## eval_1
```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  timeout 120 npm run typecheck 2>&1 | tail -40
}
```

## eval_2
```bash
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
Não há resultado novo desta folha: o comando acima é o necessário para validar A-1, A-2, A-2b e A-3 depois de integrar o caso A-3 escrito pelo worker de testes.

## Success Criteria
A-1 identifica a categoria e mantém totais reconciliados; A-2 apresenta “0 min” para zero medido; A-2b informa o motivo da ausência no mês; A-3 prova a página filtrada em 390 e 1272 px nos três idiomas, sem texto cortado e com seções de hoje presentes.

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
    description: "Build e casos e2e A-1, A-2, A-2b e A-3"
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
- supervisor: Elisa | task-architect
- juiz: (none)

## Rollback Plan
Reverter apenas as alterações dos três caminhos de produto e o teste novo se não for possível preservar categoria, valores e explicação da ausência.

## Observability Hooks
(none)

## Anti-Patterns
- Mostrar zero medido como “nenhum” ou como ausência.
- Omitir “Sem factory” no recorte global ou deixar totais divergentes entre APIs.
- Omitir o motivo literal no período alternativo.
- Usar dados reais na prova.

## Do-Not-Touch
- Alterar somente `src/components/tokenomics/saiu.tsx` e `src/i18n/tokenomics.json` em produto.
- Não alterar o modelo, nem publicar.

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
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
