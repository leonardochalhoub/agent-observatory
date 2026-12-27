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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T22:02:43Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-topo.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-27T21:12:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0373ff7ac14dd571f442d253a979997f8241601913670aa2ca02c1c224655892
accepted_tier: 1
accepted_attempt_id: 5ed47198-edcf-4e8f-9102-fa937f522fad
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0373ff7ac14dd571f442d253a979997f8241601913670aa2ca02c1c224655892
acceptance_record_digest: sha256:173d171243497eb73572a9a927ac7a4bff205633571f64820972dd29a80a1a78
---
Papel: worker Clara | especialista-telas.

## Pedido do dono
Melhorar a abertura de Tokenomics para que números, gráficos e frases sejam legíveis e coerentes com período e filtro de factory, conforme amostra aprovada. Este contrato cobre a primeira folha (`tokenomics-topo`); a segunda folha `tokenomics-textos` também pertence à tarefa 384. A tarefa 385 cobre apenas o cenário de equipe.

## Goal
Exibir quatro métricas, custo por dia (US$ ou horas), série de tempo e custo/tempo por origem, todos do mesmo recorte escolhido, sem atribuir valores gerais ou de outras factories à factory selecionada.

## Context
Partir de `origin/painel-v1`. Seguir CSS da amostra aprovada: Geist/Inter/system, tokens claros e escuros, fundo e cartões neutros, borda discreta, números tabulares, cartões arredondados, hierarquia compacta e layout responsivo. A amostra é referência visual; seus números são fictícios. A imagem `10.png` mostra frases que podem sugerir pertencimento ao filtro sem haver vínculo. Importar a conta `tempos-cartao-c2` de `src/server/dashboard.ts`, entregue na tarefa 380, sem editar `Dashboard.tsx`, `dashboard.css` ou `Lista.tsx`. Não alterar `GiroCompleto`, `giro.css`, `giro.json` ou `giro.ts`.

## Behavior
- **B-1** [pedido: "Melhorar a abertura de Tokenomics"] Mostrar quatro números, custo por dia em US$ ou horas, séries temporais e custo/tempo por origem usando período e factory escolhidos. Rótulos: `Equivalente em API`, `Tokens processados`, `Tempo de atividade` e `Custo por tarefa`.
- **B-2** [pedido: "números, gráficos e frases sejam legíveis e coerentes com período e filtro de factory"] Com factory filtrada, cada número e frase pertence ao recorte; conteúdo geral ou sem vínculo é identificado e não atribuído à factory. No agregado global, o custo por tarefa exclui do numerador o custo sem factory, como na amostra (`s.cost - unattached.cost`); o total agregado de equivalente em API permanece sem subtração. `sem factory` fica identificado.
- **B-3** [pedido: "conforme amostra aprovada"] Usar a conta existente `tempos-cartao-c2` de `src/server/dashboard.ts` para horas e custos por origem, preservando argumentos e filtros.
- **B-4** [pedido: "números, gráficos e frases sejam legíveis"] Ausências mostram o motivo; estimativas aparecem marcadas como estimativa.
- **B-5** [pedido: "a segunda folha `tokenomics-textos` também pertence à tarefa 384"] Preservar seções atuais abaixo da abertura; manter legibilidade em 390 px e 1272 px, pt/es/en e temas claro/escuro.
- **B-6** [pedido: "A tarefa 385 cobre apenas o cenário de equipe"] Limitar esta folha à abertura e manter `tokenomics-textos` na tarefa 384; usar fixtures sintéticas nos testes e não publicar dados privados.

## Bordas
- entrada: [pedido: "números, gráficos e frases"] pouco dado e ausência com motivo (eval_1).
- legado: [pedido: "seções existentes ficam na tarefa 385"] preservar soma diária e total por origem (eval_1).
- colisao: [pedido: "filtro de factory"] fábrica filtrada e global não misturam recortes (eval_1).
- tempo: [pedido: "coerentes com período"] janela selecionada é compartilhada por métricas e gráficos (eval_1).
- falha: [pedido: "frases sejam legíveis"] campo ausente e estimativa aparecem identificados (eval_1).
- real: [pedido: "conforme amostra aprovada"] fotos de A-4 com dados reais no desktop/celular e temas claro/escuro (eval_2).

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
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-topo.spec.ts --workers=2 2>&1 | tail -40
}
```

O supervisor é responsável por manter e alterar `tests/e2e/tokenomics-topo.spec.ts`; o executor não edita testes. A prova de navegador para A-1 e A-2 pertence a eval_2. A prova de estilo de A-3 e as fotos reais e nota Designer de A-4 são externas aos evals de tela.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Typecheck do projeto"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "Build seguido pela prova Playwright de A-1 e A-2"
    runnable: bash
    check_type: deterministic
    verifies: [A-1, A-2, B-1, B-2, B-5]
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
eval_1 && eval_2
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts` e os testes existentes.

## Open Questions
(none)

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Clara | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

