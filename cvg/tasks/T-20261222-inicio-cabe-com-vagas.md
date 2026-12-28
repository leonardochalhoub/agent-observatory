---
id: T-20261222-inicio-cabe-com-vagas
title: "Início cabe com resumo de vagas"
titulo: "Ajustar altura da página inicial com resumo de vagas"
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
  - src/components/Quadro.tsx
  - tests/e2e/inicio-cabe-com-vagas.spec.ts
creates_paths: []
source_note: "F18a inicio-cabe-com-vagas"
created: 2026-12-28T09:32:08Z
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
accepted_at: 2026-12-28T11:08:13Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/inicio-cabe-com-vagas.spec.ts
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-28T10:44:27Z
signed_off_sig: hmac-sha256-v3:705d1b9b:eafe819367190eb6be54856b16aa51d2698396b890d231e25faf01a2eb93a64b
accepted_tier: 1
accepted_attempt_id: 9ac6725a-fbba-44eb-af1a-14ecb9b87da3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:eafe819367190eb6be54856b16aa51d2698396b890d231e25faf01a2eb93a64b
acceptance_record_digest: sha256:cfd5e74bb63e9f4fa24365d606bddad4bf41cd168b88b8ac20edd00b7412726a
---
Papel: worker Lia | especialista-telas.

## Pedido do dono
"Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."

## Goal
Fazer a página inicial caber na viewport de 1272×649 com o resumo de vagas visível, posicionando `p[data-testid=vagas-resumo]` na mesma linha do título Quadro Kanban, mantendo o layout utilizável em viewport de 390 px.

## Context
A altura atual observada é 657 px, oito pixels acima da viewport de 649 px. A alteração deve tratar o layout responsivo existente, manter os temas e idiomas suportados e usar dados inventados nos cenários de tela. O teste novo deve provar o comportamento da página inicial e a base deve produzir falha antes da implementação.

## Behavior
- **B-1** [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] Em viewport 1272×649, o documento não excede 649 px de altura e não apresenta rolagem vertical.
- **B-2** [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] O teste mantém visível `p[data-testid=vagas-resumo]` durante a medição.
- **B-3** [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] Em 1272×649, o parágrafo de resumo e o título Quadro Kanban ficam na mesma linha visual; verificar em eval_2.
- **B-4** [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] Em viewport de 390 px, a página inicial não apresenta rolagem horizontal e o resumo continua legível; verificar em eval_2.
- **B-5** [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] O teste verifica as condições de altura em 1272×649 nos dois temas e nos três idiomas suportados, usando os controles públicos da interface; verificar em eval_2.

## Bordas
- entrada: [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] (eval_2) 1272×649 e resumo visível; altura <=649 px.
- legado: [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] (eval_2) manter o resumo visível e conteúdo da página.
- colisao: [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] (eval_2) resumo na linha visual do título do Quadro Kanban.
- tempo: [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] (eval_2) asserção de dimensão determinística, sem cronômetro.
- falha: [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] (eval_2) conferir base vermelha antes da implementação.
- real: [pedido: "Com o resumo de vagas visível, a página inicial mede 657 px em 1272×649 e tem de caber sem rolar; leve p[data-testid=vagas-resumo] à linha do título Quadro Kanban sem quebrar em 390."] (eval_2) prova e2e usa dados inventados e navegador contra a aplicação.

## Success Criteria
```bash
eval_1() {
  npm run typecheck
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/inicio-cabe-com-vagas.spec.ts -g IV-1
}
```
A prova de tipos usa `npm run typecheck`. A prova de navegador cobre a geometria: altura e alinhamento em 1272×649 nos dois temas e três idiomas, e largura sem rolagem em 390 px. Executar build antes da prova Playwright; usar `flock` somente ao redor do comando Playwright. Não alterar a versão.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Verificação de tipos com npm run typecheck"
    runnable: bash
    check_type: deterministic
    verifies: []
    terminal: false
    expected_duration_sec: 20
  - id: eval_2
    description: "Página inicial cabe e alinha em 1272×649 nos dois temas e três idiomas; em 390 px não há rolagem lateral"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash, playwright]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/Quadro.tsx, tests/e2e/inicio-cabe-com-vagas.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Rollback Plan
Reverter somente o ajuste de layout e o teste de tela se qualquer combinação de viewport, tema ou idioma quebrar o comportamento existente.

## Observability Hooks
(none)

## Anti-Patterns
- Reduzir conteúdo ou ocultar o resumo de vagas para satisfazer a altura.
- Fazer asserção baseada apenas em duração de relógio ou em screenshots sem medir dimensões.
- Usar dados reais ou caminhos pessoais nos cenários.
- Alterar versão do projeto.

## Open Questions
(none)

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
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
