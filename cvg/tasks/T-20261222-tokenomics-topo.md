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
created: 2026-12-27T20:55:21Z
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
    - tests/e2e/tokenomics-topo.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Clara | especialista-telas.

## Pedido do dono
Melhorar a abertura de Tokenomics para que números, gráficos e frases sejam legíveis e coerentes com período e filtro de factory, conforme amostra aprovada. Este contrato cobre só a primeira folha (`tokenomics-topo`); textos e seções existentes ficam na tarefa 385.

## Goal
Exibir quatro métricas, custo por dia (US$ ou horas), série de tempo e custo/tempo por origem, todos do mesmo recorte escolhido, sem atribuir valores gerais ou de outras factories à factory selecionada.

## Context
Partir de `origin/painel-v1`. Seguir CSS da amostra aprovada: Geist/Inter/system, tokens claros e escuros, fundo e cartões neutros, borda discreta, números tabulares, cartões arredondados, hierarquia compacta e layout responsivo. A amostra é referência visual; seus números são fictícios. A imagem `10.png` mostra frases que podem sugerir pertencimento ao filtro sem haver vínculo. Importar a conta `tempos-cartao-c2` de `src/server/dashboard.ts`, entregue na tarefa 380, sem editar `Dashboard.tsx`, `dashboard.css` ou `Lista.tsx`. Não alterar `GiroCompleto`, `giro.css`, `giro.json` ou `giro.ts`.

## Behavior
- **B-1** [R-1] Mostrar quatro números, custo por dia em US$ ou horas e séries temporais e custo/tempo por origem usando período e factory escolhidos.
- **B-2** [R-2] Com factory filtrada, cada número e frase pertence ao recorte; conteúdo fora do filtro e itens sem vínculo aparecem identificados como “sem factory”, sem contaminação.
- **B-3** [R-3] Usar a conta existente `tempos-cartao-c2` para horas e custos por origem, preservando argumentos e filtros.
- **B-4** [R-4] Ausências mostram o motivo; estimativas aparecem marcadas como estimativa.
- **B-5** [R-5] Preservar as seções atuais abaixo da abertura. A abertura segue a amostra e permanece legível em telas estreitas e largas, nos três idiomas e temas claro/escuro.
- **B-6** Limitar a folha à abertura; usar fixtures sintéticas, sem publicar dados reais.

## Bordas
- filtro: factory selecionada não pode mostrar métricas/frases do recorte geral como se fossem dela (B-1, B-2).
- sem_factory: conteúdo sem vínculo recebe rótulo explícito e não entra silenciosamente no recorte (B-2).
- sem_dado: recorte vazio ou esparso explica ausências; estimativas são rotuladas (B-4).
- origem: conta e totais por origem correspondem ao cartão Dashboard para os mesmos filtros (B-3).
- responsivo: conteúdo legível em 390 px e 1272 px, pt/es/en, tema claro/escuro (B-5).
- legado: seções atuais seguem presentes abaixo do topo (B-5).
- privacidade: dados usados na validação são sintéticos (B-6).

## A-n
- **A-1.** No mesmo período, sem filtro e com factory, os quatro números e totais do topo batem com `/api/dashboard` e `/api/tokenomics`; somas por dia e origem fecham o total. Prova: `npx playwright test tests/e2e/tokenomics-topo.spec.ts`.
- **A-2.** Fixture sintética de factory com pouco dado explica ausências, marca estimativas e não confunde valores do geral com os da factory.
- **A-3.** A abertura é legível em 390 e 1272 px, pt/es/en e temas claro/escuro, sem rótulos cortados.
- **A-4.** A origem usa a conta `tempos-cartao-c2` importada de `src/server/dashboard.ts`, preservando valores e filtros; sem mudança nos arquivos da tarefa 380.

## B-n
- **B-1.** Métricas e gráficos compartilham período e factory selecionados.
- **B-2.** Conteúdo geral ou sem factory fica identificado e não é atribuído ao filtro.
- **B-3.** Tempo/custo por origem usa a conta existente do Dashboard.
- **B-4.** Ausências têm motivo e estimativas são identificadas.
- **B-5.** CSS da amostra, responsividade, traduções e seções existentes preservados.
- **B-6.** Escopo limitado à abertura; sem dados reais e sem arquivos vedados.

## Success Criteria
```bash
npx playwright test tests/e2e/tokenomics-topo.spec.ts
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Abertura consistente com endpoints e filtro; conta por origem e layout previstos"
    runnable: bash
    check_type: deterministic
    verifies: [A-1, A-2, A-3, A-4, B-1, B-2, B-3, B-4, B-5, B-6]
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
  output_artifacts: [src/app/tokenomics/page.tsx, src/components/tokenomics/, src/i18n/tokenomics.json, tests/e2e/tokenomics-topo.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
npx playwright test tests/e2e/tokenomics-topo.spec.ts
```

## Rollback Plan
Reverter somente alterações da abertura desta folha se os valores divergirem do endpoint ou a conta por origem não corresponder ao Dashboard; preservar seções existentes e trabalho da tarefa 380.

## Observability Hooks
(none)

## Anti-Patterns
- Copiar ou recalcular conta por origem.
- Exibir valor geral como se fosse da factory filtrada.
- Omitir motivo de ausência ou rótulo de estimativa.
- Tratar números fictícios da amostra como dados de produto.
- Alterar arquivos da tarefa 380 ou arquivos `GiroCompleto`, `giro.css`, `giro.json`, `giro.ts`.
- Reescrever seções abaixo da abertura.

## Do-Not-Touch
- `Dashboard.tsx`, `dashboard.css`, `Lista.tsx`.
- `GiroCompleto`, `giro.css`, `giro.json`, `giro.ts`.
- Dados privados/reais.

## Open Questions
(none)

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Clara | especialista-telas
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
