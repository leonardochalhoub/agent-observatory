---
id: T-20261222-tempos-origem-c2
title: "Separar horas e custos por origem"
titulo: "uma conta por origem"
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
  - src/server/dashboard.ts
  - src/lib/tempos.ts
creates_paths: []
source_note: "F18a tempos-origem"
created: 2026-12-27T07:57:12Z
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
accepted_at: 2026-12-27T08:32:47Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-27T08:26:56Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8875eba553c745023edceb3325c64a7a1900cf1ab846b4105b6dfef54ad25781
accepted_tier: 1
accepted_attempt_id: 5ff2c3ab-e630-43e2-b7d0-c3daa55d892a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8875eba553c745023edceb3325c64a7a1900cf1ab846b4105b6dfef54ad25781
acceptance_record_digest: sha256:0cca38b437b03ad56030c286fa1b1b3aa8329e0cd664b2d05b266e9c05233764
---
Papel: worker Helena | task-architect.

## Pedido do dono
- **P1** · Leo, 27/12/2026: "[Image #5] eu pedi modificação aqui, precisa constar quantidade de horas e custos dos agentes separados dos bots e conversas. Antes estava só o total com as outras conversas, agora o total está apenas nos agentes, e zerado nos outros. conserte."
- **P3** · Revisão 2, decisão D8: "Para horas e custos, uma conversa só ganha Factory com vínculo comprovado. Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."

## Ciclo anterior

- causa: Factory da tarefa diferente da base classificava agente como conversa
- correcao: Origem agente vem da classificação base, factory do recorte segue o despacho e só base sem factory entra como conversa
- skill: especialista-dados-ts

## Goal
O servidor calcula corretamente horas e custos por origem, com cobertura e reconciliação por período/factory, sem atribuir a uma factory conversas sem vínculo comprovado. A tela e suas traduções pertencem à folha seguinte.

## Context
A spec 380 v1 define R-1 a R-6; D1 exige vínculo conversa/tarefa já registrado e D2 mantém tempo aberto/parado fora da soma. F1 aponta que `dadosDaFaixa` zera bots quando há factory selecionada; F2 informa rateio de centavos em `custosEmCentavos`. Revisão 2, D8, especifica cobertura e separação do sem vínculo. R-6/A-5, sobre as listas que abrem de cada parte, ficam para a folha seguinte junto do cartão.

Medição validada da prévia, 21–27/12 no fuso São Paulo, em modo somente leitura e usando os mesmos intervalos e preços do painel: a maior parte das horas e quase todo o custo de conversas está sem vínculo com tarefa; apenas três sessões de conversa têm vínculo com tarefa sem factory e nenhuma com tarefa de factory. Os valores exatos ficam no relatório local, fora deste contrato e do git.

## Behavior
- **B-1** [pedido: "quantidade de horas e custos dos agentes separados dos bots e conversas"] O resumo sem filtro mostra sempre horas e custo de agentes das factories, fora das factories (bots e conversas entre bots) e total dessas parcelas.
- **B-2** [pedido: "uma conversa só ganha Factory com vínculo comprovado"] Com factory selecionada, contar conversas somente quando há vínculo registrado com tarefa daquela factory; atividades sem vínculo aparecem em parcela nomeada separada e nunca são atribuídas a factory.
- **B-3** [pedido: "separados dos bots e conversas"] Mostrar cobertura/agregado sem vínculo explicitamente, diferenciando zero real, ausência de dados e falta de vínculo com textos próprios em PT-BR, EN-US e ES-ES.
- **B-4** [pedido: "o total está apenas nos agentes, e zerado nos outros. conserte."] Parcelas não se sobrepõem e fecham com total em horas e centavos para Dia, Semana, Mês e intervalo, com e sem factory. Tempo aberto/parado permanece visível fora da soma.
- **B-5** [pedido: "vínculo comprovado"] Títulos parecidos não estabelecem vínculo; usar somente associação registrada conversa/tarefa e factory da tarefa.

## Bordas
- entrada: [pedido: "precisa constar quantidade de horas e custos dos agentes separados dos bots e conversas"] (eval_1) conferir origens agregadas e seu custo; sem expor registros pessoais.
- legado: [pedido: "Antes estava só o total com as outras conversas"] (eval_1) preservar totais e filtros existentes, reconciliando os valores novos.
- colisao: [pedido: "o total está apenas nos agentes, e zerado nos outros"] (eval_1) parcelas não duplicam o mesmo tempo/custo e fecham o total.
- tempo: [pedido: "quantidade de horas"] (n/a — não usar duração de parede como critério; conferir valores de tempo computado pelo domínio).
- falha: [pedido: "uma conversa só ganha Factory com vínculo comprovado"] (eval_1) sem vínculo comprovado a conversa não entra em nenhuma factory.
- real: [pedido: "Atividade sem vínculo pode ser apresentada separadamente"] (eval_1) validar cenários reais do resumo agregado sem dados pessoais na saída.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/dashboard-tempos-origem.spec.ts --maxWorkers=1
}
```
- Servidor calcula parcelas sem sobreposição e reconcilia totais em horas e centavos para período e factory.
- Associação persistida é o único vínculo válido; sessões sem vínculo ficam separadas.
- Tempo aberto/parado fica fora da soma.
- R-6/A-5, reconciliação das listas abertas por cada parcela, pertencem à folha seguinte junto do cartão.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Reconciliar horas e custos das três parcelas em todos os períodos, com e sem factory, vínculo comprovado, estados vazios e tempo aberto fora da soma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
  output_artifacts: [src/server/dashboard.ts, src/lib/tempos.ts, tests/unit/dashboard-tempos-origem.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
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
