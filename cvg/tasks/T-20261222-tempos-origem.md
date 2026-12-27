---
id: T-20261222-tempos-origem
title: "Separar horas e custos por origem"
titulo: "uma conta por origem"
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
  - src/server/dashboard.ts
  - src/server/lista.ts
  - src/lib/tempos.ts
  - src/components/Dashboard.tsx
  - src/components/TempoDosAgentes.tsx
creates_paths: []
source_note: "F18a tempos-origem"
created: 2026-12-27T07:56:22Z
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
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Helena | task-architect.

## Pedido
- **P1** · Leo, 27/12/2026: "[Image #5] eu pedi modificação aqui, precisa constar quantidade de horas e custos dos agentes separados dos bots e conversas."
- **P2** · Revisão 2, decisão D8: "Para horas e custos, uma conversa só ganha Factory com vínculo comprovado. Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."

## Goal
O cartão de tempo apresenta horas e custos de agentes de factories, conversas/bots fora delas e total, com cobertura e reconciliação por período/factory sem atribuir a uma factory conversas sem vínculo comprovado.

## Context
A spec 380 v1 define R-1 a R-6; D1 exige vínculo conversa/tarefa já registrado e D2 mantém tempo aberto/parado fora da soma. F1 aponta que `dadosDaFaixa` zera bots quando há factory selecionada; F2 informa rateio de centavos em `custosEmCentavos`. Revisão 2, D8, especifica cobertura e separação do sem vínculo. A-5 exige reconciliação das listas; conforme escopo autorizado por 388, a reserva em `src/server/lista.ts` limita-se à função `horas` e parâmetros de horas; `sessoes`, tipos de suas linhas e testes de agentes permanecem com 388.

Medição agregada read-only da semana 20–27/12/2026 UTC no `obs.db` da prévia: horas acumuladas dos runs main/subagent/bot Claude e main/bot Codex, respectivamente 1.710,23 h; custo agregado correspondente US$ 2.454,19. Dos 3.388 runs dessas origens, 1.428 não têm `task_id` registrado (42,2%); isso é um indicador conservador de ausência de vínculo direto, não prova de conversa elegível nem substitui a relação conversa/tarefa comprovada. Inclui sessões abertas até onde `ended_at` permite somar; sessões sem fim não entram na duração. Não emitir linhas, nomes, IDs ou outros dados pessoais.

## Behavior
- **B-1** [pedido: "quantidade de horas e custos dos agentes separados dos bots e conversas"] O resumo sem filtro mostra sempre horas e custo de agentes das factories, fora das factories (bots e conversas entre bots) e total dessas parcelas.
- **B-2** [pedido: "uma conversa só ganha Factory com vínculo comprovado"] Com factory selecionada, contar conversas somente quando há vínculo registrado com tarefa daquela factory; atividades sem vínculo aparecem em parcela nomeada separada e nunca são atribuídas a factory.
- **B-3** [pedido: "separados dos bots e conversas"] Mostrar cobertura/agregado sem vínculo explicitamente, diferenciando zero real, ausência de dados e falta de vínculo com textos próprios em PT-BR, EN-US e ES-ES.
- **B-4** [pedido: "o total está apenas nos agentes, e zerado nos outros. conserte."] Parcelas não se sobrepõem e fecham com total em horas e centavos para Dia, Semana, Mês e intervalo, com e sem factory. Tempo aberto/parado permanece visível fora da soma.
- **B-5** [pedido: "as listas que abrem de cada parte"] As listas das parcelas reconciliam com o cartão no mesmo período e factory. A reconciliação da lista usa o caminho normal, reservando em `src/server/lista.ts` somente a função `horas` e seus parâmetros de horas, conforme 388.
- **B-6** [pedido: "vínculo comprovado"] Títulos parecidos não estabelecem vínculo; usar somente associação registrada conversa/tarefa e factory da tarefa.

## Bordas
- cobertura: [pedido: "uma conversa só ganha Factory com vínculo comprovado"] (D8) expor quantidade/horas/custo agregados sem vínculo, sem vazar dados por linha.
- factory: [pedido: "Com factory escolhida"] (R-2) incluir só conversa comprovadamente ligada a tarefa da factory; deixar sem vínculo fora.
- total: [pedido: "as parcelas exibidas fecham com o total"] (R-4) ratear centavos e arredondamentos uma vez para impedir divergência.
- zero: [pedido: "distinguir zero real, sem dado e sem vínculo"] (R-3) textos distintos nos três idiomas.
- aberto: [pedido: "tempo aberto e parado"] (D2) fora da duração/custo computados.
- listas: [pedido: "A lista aberta por cada parte"] (A-5) parâmetros idênticos e soma reconciliada; não tomar posse de `sessoes`, tipos das linhas ou testes de agentes de 388.
- sem-vínculo: [pedido: "título parecido não prova vínculo"] (D1) não inferir da semelhança de título.

## Success Criteria
- Cartão e listas especificam três parcelas e reconciliação, com filtro de período/factory consistente e centavos fechados.
- Vínculo é comprovado somente por associação persistida conversa/tarefa e factory da tarefa; atividade sem vínculo fica identificada à parte.
- Estados zero, sem dado e sem vínculo têm traduções próprias em PT-BR, EN-US e ES-ES.
- Tempo aberto/parado está fora da soma.
- A implementação reserva em `src/server/lista.ts` apenas `horas` e parâmetros de horas; demais áreas citadas ficam com 388.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Reconciliar horas e custos das três parcelas e listas em todos os períodos, com e sem factory, vínculo comprovado, estados vazios e tempo aberto fora da soma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
  required_tools: [git, bash, python]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: [src/server/dashboard.ts, src/server/lista.ts, src/lib/tempos.ts, src/components/Dashboard.tsx, src/components/TempoDosAgentes.tsx]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: Helena | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
