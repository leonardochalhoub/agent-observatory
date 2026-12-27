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
creates_paths:
  - tests/e2e/tokenomics-topo.spec.ts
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
- **B-1** [pedido: "os gráficos estão bem feios também"] Mostrar quatro números, custo por dia em US$ ou horas, séries temporais e custo/tempo por origem usando o mesmo período e factory escolhidos. Os rótulos da amostra são `Equivalente em API`, `Tokens processados`, `Tempo de atividade` e `Custo por tarefa`.
- **B-2** [pedido: "o tokenomics está filtrado por factory e o texto não fica perfeito"] Com factory filtrada, cada número e frase pertence ao recorte; conteúdo geral ou sem vínculo é identificado e não atribuído à factory. No agregado global, o custo por tarefa inclui factory; `sem factory` é uma categoria identificada, sem exclusão silenciosa do numerador global.
- **B-3** [pedido: "tudo bem controlado, a qualidade do que estamos passando"] Usar a conta existente `tempos-cartao-c2` de `src/server/dashboard.ts` para horas e custos por origem, preservando argumentos e filtros.
- **B-4** [pedido: "o texto não fica perfeito"] Ausências mostram o motivo; estimativas aparecem marcadas como estimativa.
- **B-5** [pedido: "melhore"] Preservar as seções atuais abaixo da abertura. A abertura segue a amostra e permanece legível em 390 px e 1272 px, pt/es/en e temas claro/escuro.
- **B-6** [pedido: "tudo bem controlado"] Limitar esta folha à abertura; usar fixtures sintéticas nos testes e não publicar dados privados.

## Bordas
- **E-1 filtro.** [pedido: "o tokenomics está filtrado por factory"] A factory selecionada não mostra métricas/frases do recorte geral como se fossem dela (B-1, B-2).
- **E-2 sem_factory.** [pedido: "tudo bem controlado"] Conteúdo sem vínculo recebe rótulo explícito e não entra silenciosamente no recorte filtrado; o global mantém esse custo no numerador (B-2).
- **E-3 sem_dado.** [pedido: "o texto não fica perfeito"] Recorte vazio ou esparso explica ausências; estimativas são rotuladas (B-4).
- **E-4 origem.** [pedido: "tudo bem controlado, a qualidade do que estamos passando"] Conta e totais por origem correspondem ao cartão Dashboard para os mesmos filtros (B-3).
- **E-5 responsivo.** [pedido: "melhore"] Conteúdo legível em 390 px e 1272 px, pt/es/en, tema claro/escuro (B-5).
- **E-6 legado.** [pedido: "pode continuar tudo automaticamente sem mim"] Seções atuais seguem presentes abaixo do topo (B-5).
- **E-7 privacidade.** [pedido: "tudo bem controlado"] Fixtures de teste sintéticas; fotos de aceite A-4 usam dados reais (B-6).

## A-n
- **A-1.** No mesmo período, sem filtro e com factory, os quatro números e totais do topo batem com `/api/dashboard` e `/api/tokenomics`; somas por dia e origem fecham o total. Prova: `npx playwright test tests/e2e/tokenomics-topo.spec.ts`.
- **A-2.** Fixture sintética de factory com pouco dado explica ausências, marca estimativas e não confunde valores do geral com os da factory. Prova: `npx playwright test tests/e2e/tokenomics-topo.spec.ts`.
- **A-3.** A abertura é legível em 390 e 1272 px, pt/es/en e temas claro/escuro, sem rótulos cortados.
- **A-4.** Com dados reais, registrar fotos com e sem filtro, claro e escuro, no computador e no celular; Designer dá nota 9 ou mais. A origem usa `tempos-cartao-c2` importada de `src/server/dashboard.ts`, preservando valores e filtros; sem mudança nos arquivos da tarefa 380.

## B-n
- **B-1.** Métricas e gráficos compartilham período e factory selecionados.
- **B-2.** Conteúdo geral ou sem factory fica identificado e não é atribuído ao filtro.
- **B-3.** Tempo/custo por origem usa a conta existente do Dashboard.
- **B-4.** Ausências têm motivo e estimativas são identificadas.
- **B-5.** CSS da amostra, responsividade, traduções e seções existentes preservados.
- **B-6.** Escopo limitado à abertura; sem dados reais e sem arquivos vedados.

## Success Criteria
```bash
set -o pipefail
export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
npx next build 2>&1 | tee /tmp/tokenomics-topo-build.log
npx playwright test tests/e2e/tokenomics-topo.spec.ts 2>&1 | tee /tmp/tokenomics-topo-eval.log
```

Implement and assert stable selectors `tokenomics-topo`, `tokenomics-topo-equivalente`, `tokenomics-topo-tokens`, `tokenomics-topo-atividade`, `tokenomics-topo-custo-tarefa`, `tokenomics-topo-dia`, `tokenomics-topo-origem` and `tokenomics-topo-sem-factory` in the new `tests/e2e/tokenomics-topo.spec.ts`; A-1 and A-2 are covered by that test file.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "A-1: valores e somas batem com endpoints nos filtros; A-2: ausência, estimativa e isolamento de factory corretos"
    runnable: bash
    check_type: deterministic
    verifies: [A-1, A-2, B-1, B-2, B-3, B-4, B-6]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "Build de produção termina antes da prova Playwright de A-1 e A-2"
    runnable: bash
    check_type: deterministic
    verifies: [A-1, A-2, A-3, A-4, B-5]
    terminal: true
    expected_duration_sec: 180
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
