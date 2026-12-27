---
id: T-20261222-tokenomics-topo
title: "Abertura da Tokenomics por factory"
titulo: "mesmo recorte em números e gráficos"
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
  - src/components/tokenomics/
  - src/i18n/tokenomics.json
creates_paths: []
source_note: "F18a tokenomics-topo"
created: 2026-12-27T20:53:18Z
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
    - tests/e2e/tokenomics-topo.ts
    - tests/e2e/tokenomics-filtros.spec.ts
    - tests/e2e/tokenomics-padrao.spec.ts
    - tests/unit/tokenomics-horas.spec.ts
    - tests/integration/tokenomics-horas-rota.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Clara | especialista-telas.

## Pedido do dono
Melhorar a Tokenomics para que números, gráficos e frases sejam legíveis e coerentes com o filtro de factory, usando a abertura da amostra aprovada. Esta folha cobre somente a abertura; as seções existentes e seus textos ficam para a folha `tokenomics-textos` (tarefa 385).

## Goal
Apresentar na abertura quatro números, custo por dia em US$ ou horas, série temporal e custo por origem, todos do mesmo período e recorte de factory selecionados, sem atribuir ao recorte valores de outras factories.

## Context
A base é `origin/painel-v1`. A amostra aprovada `~/.local/share/agent-observatory-specs/amostras/revisao-2-tokenomics.html` usa quatro métricas em grade, dois gráficos lado a lado, cartões com borda discreta e tokens claros/escuros. A imagem 10.png evidencia frases e métricas sem factory ou sem dado que hoje podem ser interpretadas como pertencentes à factory filtrada. Tarefa 380 é dona de `Dashboard.tsx`, `dashboard.css` e `Lista.tsx`; importar a conta existente de `src/server/dashboard.ts` (`tempos-cartao-c2`) sem editar esses arquivos. Não alterar `GiroCompleto`, `giro.css`, `giro.json` nem `giro.ts`.

## Behavior
- **B-1** [R-1] A abertura mostra quatro números, custo por dia (em US$ ou horas), tempo por origem e custo por origem, para período e factory selecionados.
- **B-2** [R-2] Com factory selecionada, todos os números e frases exibidos na abertura pertencem àquele recorte; dados excluídos do filtro são identificados como “sem factory” e métricas globais declaram claramente que não são filtradas por factory.
- **B-3** [R-3] Tempo e custo por origem usam a conta já implementada para o cartão do Dashboard, importada sem duplicar regra ou alterar a propriedade da tarefa 380.
- **B-4** [R-4] Métricas sem dados no recorte aparecem como ausentes com motivo explícito; valores estimados recebem marca visível de estimativa.
- **B-5** [R-5, escopo desta folha] A abertura segue o desenho aprovado e acomoda conteúdo responsivamente; não remove nem reescreve as seções existentes abaixo da abertura, que ficam para `tokenomics-textos`.
- **B-6** [D1] Números ilustrativos da amostra não são tratados como dados reais nem fixados como resultados de produto.

## Bordas
- filtro: uma factory e todas; conferir que cada número, frase e série corresponde ao recorte corrente (B-1, B-2).
- sem_factory: registros sem vínculo são identificados como “sem factory”, sem contaminação das métricas da factory selecionada (B-2).
- sem_dado: recorte vazio ou esparso explica a ausência sem inventar número; estimativas são rotuladas (B-4).
- origem: tempo e custo por origem coincidem com a conta do cartão Dashboard para os mesmos período e filtros (B-3).
- responsivo: abertura legível em 390 px e 1272 px, nos temas claro e escuro (B-5).
- legado: seções atuais permanecem presentes e intactas para a folha de textos (B-5).
- privacidade: validação usa fixtures/sintéticos; não registrar nem publicar dados reais (B-6).

## A-n
- **A-1.** Na mesma janela, sem filtro e com factory, os quatro números e totais do topo batem com `/api/dashboard` e `/api/tokenomics`; soma de dias e origens fecha o total. Prova: `npx playwright test tests/e2e/tokenomics-topo.ts`.
- **A-2.** Uma factory sintética com pouco dado mostra ausência com motivo, marca estimativas e não exibe texto nem números do recorte geral como se fossem daquela factory. Prova: `npx playwright test tests/e2e/tokenomics-filtros.spec.ts`.
- **A-3.** A abertura é legível em 390 e 1272 px, em pt, es e en, claro e escuro; textos e rótulos não são cortados. Prova: `npx playwright test tests/e2e/tokenomics-padrao.spec.ts tests/e2e/tokenomics-filtros.spec.ts`.
- **A-4.** A conta por origem usa `tempos-cartao-c2`, sem duplicação; manter cartão/conta sob propriedade da tarefa 380. Verificação focal: `npx vitest run tests/unit/tokenomics-horas.spec.ts tests/integration/tokenomics-horas-rota.spec.ts --maxWorkers=1`.

## B-n
- **B-1.** Os quatro números, custo por dia, série temporal e custo/tempo por origem compartilham período e factory escolhidos.
- **B-2.** Nenhum número ou frase da factory selecionada vem de outra; ausência de vínculo e conteúdo global têm rótulos explícitos.
- **B-3.** A origem usa a conta existente do Dashboard e preserva valores e filtros recebidos.
- **B-4.** Ausências têm motivo e estimativas são identificadas como estimativa.
- **B-5.** Layout segue o CSS da amostra, se adapta a desktop/celular e preserva as seções atuais abaixo da abertura.
- **B-6.** A folha limita-se à abertura e usa dados sintéticos, sem alterar arquivos sob domínio da tarefa 380 ou os arquivos `GiroCompleto`.

## Success Criteria
```bash
npx playwright test tests/e2e/tokenomics-topo.ts
npx playwright test tests/e2e/tokenomics-filtros.spec.ts
npx playwright test tests/e2e/tokenomics-padrao.spec.ts tests/e2e/tokenomics-filtros.spec.ts
npx vitest run tests/unit/tokenomics-horas.spec.ts tests/integration/tokenomics-horas-rota.spec.ts --maxWorkers=1
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Topo bate com endpoints e fecha totais no recorte selecionado"
    runnable: bash
    check_type: deterministic
    verifies: [A-1, B-1]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "Filtro, ausências, estimativas e rótulos de factory"
    runnable: bash
    check_type: deterministic
    verifies: [A-2, B-2, B-4]
    terminal: true
    expected_duration_sec: 60
  - id: eval_3
    description: "Abertura responsiva e traduções"
    runnable: bash
    check_type: deterministic
    verifies: [A-3, B-5]
    terminal: true
    expected_duration_sec: 90
  - id: eval_4
    description: "Tempo/custo por origem usam a conta existente do Dashboard"
    runnable: bash
    check_type: deterministic
    verifies: [A-4, B-3]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: [src/app/tokenomics/page.tsx, src/components/tokenomics/, src/i18n/tokenomics.json]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
npx playwright test tests/e2e/tokenomics-topo.ts
npx playwright test tests/e2e/tokenomics-filtros.spec.ts
npx playwright test tests/e2e/tokenomics-padrao.spec.ts tests/e2e/tokenomics-filtros.spec.ts
npx vitest run tests/unit/tokenomics-horas.spec.ts tests/integration/tokenomics-horas-rota.spec.ts --maxWorkers=1
```

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: Clara | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter apenas alterações da abertura desta folha se os valores divergem do endpoint ou a conta por origem não corresponde ao Dashboard; preservar as seções existentes e o trabalho da tarefa 380.

## Observability Hooks
(none)

## Anti-Patterns
- Copiar ou recalcular a conta de tempos/custos por origem.
- Apresentar número do total geral como se fosse da factory filtrada.
- Exibir ausência sem motivo ou estimativa sem marca.
- Usar os números fictícios da amostra como dados do produto.
- Alterar Dashboard.tsx, dashboard.css ou Lista.tsx, ou os arquivos `GiroCompleto`, giro.css, giro.json e giro.ts.
- Expandir esta folha para reescrever seções abaixo da abertura.

## Do-Not-Touch
- Arquivos pertencentes à tarefa 380: `Dashboard.tsx`, `dashboard.css`, `Lista.tsx`.
- `GiroCompleto`, `giro.css`, `giro.json`, `giro.ts`.
- Dados privados/reais.

## Open Questions
(none)

DOD=COMPLETE

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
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
