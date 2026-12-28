---
id: T-20261222-tokenomics-textos-c2
title: "Tokenomics: corrigir textos de sem dado, zero e factory"
titulo: "Tokenomics: textos do período"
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
  - src/components/tokenomics
  - src/app/tokenomics
  - src/i18n/tokenomics.json
  - tests/e2e/tokenomics-textos-c2.spec.ts
creates_paths:
  - tests/e2e/tokenomics-textos-c2.spec.ts
source_note: "F18a 384; quadro-textos.md"
created: 2026-12-28T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: 384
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
signed_off_sig: (none)
---
Papel: worker Contrato | task-architect.

## Pedido do dono
Corrigir os textos tokenomics para refletir fielmente os dados: identificar “Sem factory”, mostrar duração zero como “0 min” e explicar quando não há registro de tempo no período alternativo.

## Goal
Apresentar corretamente a categoria sem factory, distinguir duração igual a zero de dado ausente e explicar explicitamente a ausência de registro no período alternativo.

## Context
O quadro-textos.md registra os três casos A-1, A-2 e A-2b observados em #b3. A-1 atualmente mostra quatro tarefas e estimativa de 72 h sem indicar “sem factory”; A-2 converte zero medido em “nenhum”; A-2b mostra “sem dado” no período alternativo e omite “Não há registro de tempo desta tarefa.” O ciclo anterior classificou os três casos como Código, pois a apresentação omitia categoria, zero e motivo. A correção deve cobrir os três estados no texto exibido, respeitando idioma e filtros vigentes. Aplicar a skill task-spec ao contrato e usar `dev-env` para executar Python.

## Behavior
- **B-1** [pedido: "A-1 exige identificar a categoria no recorte global"] Quando o recorte global agrega tarefas sem factory, identificar literalmente “Sem factory” e reconciliar os totais entre as APIs envolvidas, preservando contagem e estimativa da categoria. A-1 não pode aparecer sem categoria nem divergir entre APIs.
- **B-2** [pedido: “a tela deve distinguir duração igual a zero de ausência”] Quando a duração medida for zero, exibir literalmente “0 min”; não trocar o valor por “nenhum” nem pelo estado de ausência.
- **B-3** [pedido: “omite o motivo ‘Não há registro de tempo desta tarefa.’”] No período alternativo sem registro para a tarefa, exibir “sem dado” junto do motivo literal “Não há registro de tempo desta tarefa.”; não inferir duração zero.
- **B-4** Os textos novos ou alterados aparecem corretamente nas localidades suportadas pela tela, preservando a distinção entre categoria, zero e ausência.
- **B-5** A prova desta folha cobre os textos A-1, A-2 e A-2b com fixture sintética. Os casos existentes `TH-12` e `TE-11` cobrem partes isoladas de A-3, mas nenhum prova a página filtrada a 390 e 1272 px em pt, es e en com texto sem corte e seções de hoje presentes. A-3 requer caso novo do worker de testes; não declarar coberto até haver essa evidência.

## Bordas
- entrada: [pedido: "A-1 exige identificar a categoria no recorte global"] (eval_1) o agregado global inclui tarefas sem factory e mostra a categoria “Sem factory”.
- legado: [pedido: "A seção #b3 mostra 4 tarefas e estimativa de 72 h"] (eval_1) preservar os valores 4 e 72 h ao expor a categoria.
- colisao: [pedido: "distinguir duração igual a zero de ausência"] (eval_1) zero medido aparece como “0 min”, não como “sem dado”.
- tempo: [pedido: "No período alternativo, #b3 mostra "sem dado""] (eval_1) a ausência permanece explícita no período alternativo.
- falha: [pedido: "Não há registro de tempo desta tarefa."] (eval_1) apresentar esse motivo literal quando não existe registro, sem inventar valor.
- real: [pedido: "A medição no error-context.md"] (eval_1) validar a tela e2e com fixture sintética, sem dados reais de pessoas ou projetos.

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
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-textos-c2.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-equipe.spec.ts -g "A-1:|A-2:|A-2b |TH-12 |TE-11 " 2>&1 | tail -40
}
```
A prova cobre as condições específicas A-1 (categoria “Sem factory” e totais reconciliados nas APIs), A-2 (zero como “0 min”) e A-2b (ausência com o motivo literal no período alternativo). O critério A-3, responsividade em três idiomas, é coberto pelas folhas já entregues e suas provas existentes; não se declara cobertura nova nesta folha. O arquivo e2e permanece coordenado por mediação.

## Success Criteria
```bash
eval_1
eval_2
```
A-1 exige categoria explícita e totais reconciliados nas APIs; A-2 exige “0 min” para zero medido; A-2b exige o motivo literal quando o período alternativo não tem registro. A-3 permanece pendente: `TH-12` e `TE-11` não cobrem juntos o cenário registrado. O worker de testes escreverá o caso correspondente e então a validação deve incluí-lo.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos passam em até 2 minutos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Build e textos A-1/A-2/A-2b; A-3 pendente de caso coordenado pelo worker de testes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
  output_artifacts: [src/components/tokenomics, src/app/tokenomics, src/i18n/tokenomics.json, tests/e2e/tokenomics-textos-c2.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Papéis
- supervisor: (none)
- worker: Contrato | task-architect
- juiz: (none)

## Rollback Plan
Reverter somente as alterações de texto e a prova nova se não for possível distinguir zero, ausência e categoria sem alterar os valores de origem.

## Observability Hooks
(none)

## Anti-Patterns
- Rotular duração zero como “nenhum” ou como ausência de dado.
- Omitir “Sem factory” do agregado global.
- Mostrar “sem dado” sem o motivo no período alternativo.
- Usar dados reais ou nomes de pessoas/projetos na fixture.

## Do-Not-Touch
- Não alterar a origem nem os cálculos dos tempos; esta tarefa corrige apresentação e prova.
- Não apagar arquivos.
- Não assinar, fazer bind nem publicar o contrato.

## Open Questions
(none)
