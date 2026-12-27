---
id: T-20261222-concluidas
title: "Ordem cronológica das tarefas concluídas"
titulo: "Concluída por data de conclusão"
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
  - src/server/quadro.ts
  - src/components/Quadro.tsx
  - src/components/QuadroAgile.tsx
creates_paths:
  - tests/unit/quadro-concluidas.spec.ts
  - tests/e2e/quadro-concluidas.spec.ts
source_note: "F18a concluidas"
created: 2026-12-27T12:57:19Z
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
accepted_at: 2026-12-27T13:25:40Z
evidence_refs: []

tests:
  paths:
    - tests/unit/quadro-concluidas.spec.ts
    - tests/e2e/quadro-concluidas.spec.ts
signed_off: true
signed_off_by: supervisor:Celso
signed_off_at: 2026-12-27T13:02:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8813aa99794a5bb8a3e5c87be1c6d74627729bf9dccbb7774ddcaf505580e965
accepted_tier: 1
accepted_attempt_id: e06531fa-2680-4453-8336-3e527e003be2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8813aa99794a5bb8a3e5c87be1c6d74627729bf9dccbb7774ddcaf505580e965
acceptance_record_digest: sha256:bd15018260aec7c9cbc4fb6119e69fbf40700858230447ca7d7445bf0ddf31a6
---
Papel: worker Arquiteto | especialista-dados-ts.

## Pedido do dono
Leo: "Sessão de Concluídas precisa estar como padrão sempre da mais recente concluída até a última".

Requisitos pedidos literalmente:
- R-1: "A coluna Concluída DEVE vir, por padrão, da conclusão mais recente à mais antiga, no Dashboard, no quadro da aba Agile e na lista completa da coluna."
- R-2: "Conclusões no mesmo instante DEVEM ter desempate fixo, igual a cada recarga; tarefa sem data de conclusão DEVE ficar no fim, sem data inventada."
- R-3: "A ordem pessoal só vale na coluna Concluída quando a pessoa moveu um cartão nela; mover em outra coluna NÃO DEVE mudar esse padrão."
- R-4: "Quando a pessoa volta à ordem dos bots nessa coluna, ela DEVE voltar à ordem cronológica."

## Goal
Concluídas mantém ordem por `terminadaEm` decrescente, com `null` no fim e desempate fixo, no Dashboard, no quadro da aba Agile e na lista completa. A autoria pessoal só prevalece em Concluída após ação nessa coluna; voltar à ordem automática restaura a cronologia.

## Context
`src/server/quadro.ts` já fornece ordem natural cronológica para datas presentes; QD-2 passa na base. Hoje o comparador usa `terminadaEm ?? atualizadaEm`, o que viola R-2: tarefa sem data de conclusão deve ficar no fim, sem usar atualização como conclusão. Separar a chave de ordenação (`terminadaEm`, `null` por último) do `desde` exibido (`terminadaEm ?? atualizadaEm`), sem mudar o filtro de período nem QD-6. O ranking natural é compartilhado com a árvore Agile, fora da cerca: não tocar `src/server/agile/arvore.ts`. `src/server/painel-arquivo.ts` também fica fora do escopo; usar a autoria por coluna que já existe. A lista pessoal legada pode conter IDs sem autoria por coluna; R-3 exige que esse fallback legado não imponha ordem pessoal a Concluída sem ação explícita nela. Dashboard usa `/api/quadro`; Agile usa `/api/agile` e deve continuar recebendo a mesma ordem natural do servidor. Testes devem manter dados e registros sintéticos em pasta temporária.

## Behavior
- **B-1** [pedido: "A coluna Concluída DEVE vir, por padrão, da conclusão mais recente à mais antiga, no Dashboard, no quadro da aba Agile e na lista completa da coluna."] Ordenar Concluída por `terminadaEm` decrescente; `null` depois de todas as datas; não usar `atualizadaEm` como chave de conclusão; manter desempate determinístico existente.
- **B-2** [pedido: "A ordem pessoal só vale na coluna Concluída quando a pessoa moveu um cartão nela; mover em outra coluna NÃO DEVE mudar esse padrão."] Sem ação pessoal em Concluída, IDs de lista legada não mudam a ordem natural dessa coluna; fallback legado continua valendo nas outras colunas.
- **B-3** [pedido: "A ordem pessoal só vale na coluna Concluída quando a pessoa moveu um cartão nela; mover em outra coluna NÃO DEVE mudar esse padrão."] Ação pessoal em Concluída ordena apenas essa coluna; ação em outra coluna não altera Concluída.
- **B-4** [pedido: "Quando a pessoa volta à ordem dos bots nessa coluna, ela DEVE voltar à ordem cronológica."] Ação automática em Concluída restaura B-1.
- **B-5** [pedido: "A coluna Concluída DEVE vir, por padrão, da conclusão mais recente à mais antiga, no Dashboard, no quadro da aba Agile e na lista completa da coluna."] Dashboard, quadro Agile e lista completa refletem a ordem da resposta do servidor, sem duplicar ranking cronológico no cliente.
- **B-6** [pedido: "tarefa sem data de conclusão DEVE ficar no fim, sem data inventada."] Preservar `desde` para apresentação e filtro temporal de Concluída, sem inventar um marco de conclusão, incluindo QD-6.

## Bordas
- entrada: [pedido: "A coluna Concluída DEVE vir, por padrão, da conclusão mais recente à mais antiga, no Dashboard, no quadro da aba Agile e na lista completa da coluna."] (eval_2) A-1 e A-3 demonstram cinco datas distintas na mesma ordem nas três superfícies.
- legado: [pedido: "A ordem pessoal só vale na coluna Concluída quando a pessoa moveu um cartão nela; mover em outra coluna NÃO DEVE mudar esse padrão."] (eval_1) A-3: IDs antigos sem autoria da coluna não reordenam Concluída; fallback legado continua nas outras.
- colisao: [pedido: "Conclusões no mesmo instante DEVEM ter desempate fixo, igual a cada recarga; tarefa sem data de conclusão DEVE ficar no fim, sem data inventada."] (eval_1) A-2: instantes iguais preservam desempate determinístico em recargas.
- tempo: [pedido: "Conclusões no mesmo instante DEVEM ter desempate fixo, igual a cada recarga; tarefa sem data de conclusão DEVE ficar no fim, sem data inventada."] (eval_1) A-2: `terminadaEm=null` fica depois das datadas mesmo se `atualizadaEm` for recente.
- falha: [pedido: "Quando a pessoa volta à ordem dos bots nessa coluna, ela DEVE voltar à ordem cronológica."] (eval_1) A-3: ações por coluna respeitam autoria e retorno automático restaura cronologia; QD-2 permanece verde, `desde`/filtro e QD-6 preservados, sem tocar `src/server/agile/arvore.ts`.
- real: [pedido: "A coluna Concluída DEVE vir, por padrão, da conclusão mais recente à mais antiga, no Dashboard, no quadro da aba Agile e na lista completa da coluna."] (eval_1, eval_2) fixture sintética e estado de painel em pasta temporária; sem dados privados.

## eval_1
```bash
export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
npx vitest run tests/unit/quadro-concluidas.spec.ts tests/unit/quadro.spec.ts --maxWorkers=2
```
O caso unitário novo A-2 cobre nulos, empates, legado e autoria; A-3 é compartilhado com e2e. QD-2 e QD-6 existentes são guardas.

## eval_2
```bash
export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
set -o pipefail
npm run build
flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-concluidas.spec.ts tests/e2e/agile-quadro.spec.ts tests/e2e/ordem-por-coluna.spec.ts -g '(T376-A-|A-2 \(R-2\)|T375-A-1:)'
```
O caso novo A-1 é e2e, A-2 é unitário e A-3 é unitário e e2e. O filtro também seleciona o A-2 (R-2) antigo de Agile e T375-A-1 de ordem por coluna, verdes na base em 28 s. QT-2 é falha conhecida e fica fora. Saídas ficam visíveis; build ocorre antes de adquirir flock. E2E usa dados sintéticos e pasta temporária.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/quadro-concluidas.spec.ts tests/unit/quadro.spec.ts --maxWorkers=2
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run build || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-concluidas.spec.ts tests/e2e/agile-quadro.spec.ts tests/e2e/ordem-por-coluna.spec.ts -g '(T376-A-|A-2 \(R-2\)|T375-A-1:)'
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Concluídas ordena pela conclusão, null no fim, autoria pessoal por coluna; QD-2/QD-6 preservados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "Três superfícies e guardas focais antigas continuam corretas"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 90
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
  output_artifacts: [src/server/quadro.ts, src/components/Quadro.tsx, src/components/QuadroAgile.tsx, tests/unit/quadro-concluidas.spec.ts, tests/e2e/quadro-concluidas.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Celso | agentspec:architect:genai-architect
- worker: Arquiteto | especialista-dados-ts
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
