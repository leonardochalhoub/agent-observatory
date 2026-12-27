---
id: T-20261222-tempos-cartao
title: "Contrato do cartão de tempos separados por origem"
titulo: "Contrato para separar e reconciliar horas e custos de agentes, conversas e listas"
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
  - src/components/Dashboard.tsx
  - src/components/TempoDosAgentes.tsx
  - principal.json
  - src/server/lista.ts
  - src/components/Lista.tsx
creates_paths: []
source_note: "F18a tempos-cartao"
created: 2026-12-27T08:33:27Z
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
    - tests/e2e/dashboard-tres-tempos.spec.ts
    - tests/e2e/listas.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Paula | task-architect.

# Contrato do cartão de tempos separados por origem

## Pedido do dono
A tela precisa mostrar quantidade de horas e custos dos agentes separados dos bots e conversas. Na imagem da Revisão 2, com factory selecionada, agentes trabalhando mostram 644 h e custo, enquanto “fora das factories” aparece como traço e “só no total”. Corrigir a separação para que as parcelas e suas listas correspondam.

## Behavior
- **B-1** — O cartão sempre apresenta agentes de factories, fora das factories e total, cada parte com horas e custo; tempo aberto/parado fica separado e fora da soma. Reutiliza a API estável de `dashboard.origens` do branch.
- **B-2** — Sem factory, agentes inclui todo trabalho de agentes; fora das factories inclui conversas com bots e entre bots. Com factory, agentes ficam nessa factory e conversas incluem somente vínculos comprovados a tarefas dela. Conversas sem vínculo aparecem em parcela global explicitamente nomeada e nunca entram no total da factory.
- **B-3** — Exibir os agentes sempre, mesmo sem conversas ligadas à factory. Distinguir zero real, período sem dados, conversa sem vínculo e custo sem preço, com texto próprio em PT/ES/EN no `principal.json`. Na semana real, maioria das conversas não tem tarefa e nenhuma tem tarefa de factory; o estado não pode ser apenas um traço.
- **B-4** — Mesma hora/custo não pode contar em duas partes. Parcelas por factory mais parcela sem vínculo fecham com o total, em horas inteiras e centavos, para Dia, Semana, Mês e intervalo. Reusar `custosEmCentavos` e API existente; alterar `src/server/dashboard.ts` ou `src/lib/tempos.ts` somente se necessário para reconciliação.
- **B-5** — Listas abertas de cada parte usam mesmo período, factory e conta das parcelas do cartão. A-5 migra a prova de `66aaa3a7`: links e lista de horas somam cada parte pela mesma conta, com quatro parâmetros novos e legado mantido. Em `src/server/lista.ts` e `src/components/Lista.tsx`, reservar somente caso horas e parâmetros de horas; não alterar sessões nem linhas Agentes.
- **B-6** — Traduzir rótulos e estados em PT/ES/EN seguindo formatação existente. Respeitar a API já estável de `dashboard.origens`; sem CSS fora do escopo.

## Escopo
Arquivos de cartão: `src/components/Dashboard.tsx`, `src/components/TempoDosAgentes.tsx`, `principal.json`; listas: `src/server/lista.ts`, `src/components/Lista.tsx`. `src/server/dashboard.ts` e `src/lib/tempos.ts` só se indispensável para reuso e fechamento aritmético.

## Bordas
- entrada: Dia/Semana/Mês/intervalo e filtro ausente ou factory escolhida usam as parcelas corretas; cobrir em `tests/e2e/dashboard-tres-tempos.spec.ts`.
- legado: parâmetros legados seguem válidos; quatro parâmetros novos representam listas/horas sem quebrar links existentes; cobrir `tests/e2e/listas.spec.ts`.
- colisao: conversas sem vínculo ficam na parcela global nomeada e fora de cada factory; conversa vinculada entra só na factory comprovada; cobrir TD e LT afetados.
- tempo: mudar faixa mantém horas/custo consistentes; tempo aberto/parado não altera parcelas. A-5 links e lista reproduzem a mesma soma e conta.
- falha: distinguir fábrica sem conversa, período sem dado, zero real, conversa sem vínculo e custo sem preço; falha de preço não vira custo zero.
- real: na semana real, a maioria das conversas não tem tarefa e nenhuma tem tarefa de factory; exibir a parcela sem vínculo explicitamente, nunca apenas “—” ou “só no total”.

## Success Criteria

```bash
# eval_1: teste do cartão cobre A-1 a A-4 e A-6, os estados vazios e tempo aberto
npx playwright test tests/e2e/dashboard-tres-tempos.spec.ts
# eval_2: lista reproduz cada parte e preserva os parâmetros legados (A-5)
npx playwright test tests/e2e/listas.spec.ts
# eval_3: tipos
npm run typecheck
```

TD afetados: todos os cenários de separação, filtro, estados e reconciliação em `dashboard-tres-tempos.spec.ts`. LT afetados: links/listas filtrados por origem, horas e parâmetros legados em `listas.spec.ts`. Incluir explicitamente um caso A-5 que compara soma da lista com a parte do cartão usando a mesma conta.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "cartão separa agentes, conversas e total com/sem factory; textos distinguem zero, sem dado, sem vínculo e sem preço; tempo aberto fica fora; parcelas fecham em horas e centavos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "listas reproduzem as parcelas por mesma conta, incluindo A-5, quatro parâmetros novos e legado"
    runnable: bash
    check_type: deterministic
    verifies: [B-5]
    terminal: true
    expected_duration_sec: 120
  - id: eval_3
    description: "guarda de tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-5, B-6]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Paula | agentspec:architect:genai-architect
- worker: Paula | task-architect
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
