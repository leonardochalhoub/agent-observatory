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
creates_paths:
  - tests/unit/dashboard-tempos-origem.spec.ts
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/dashboard-tempos-origem.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Helena | task-architect.

## Pedido do dono
- **P1** · Leo, 27/12/2026: "[Image #5] eu pedi modificação aqui, precisa constar quantidade de horas e custos dos agentes separados dos bots e conversas. Antes estava só o total com as outras conversas, agora o total está apenas nos agentes, e zerado nos outros. conserte."
- **P2** · Spec 380 v1, Escopo Dentro: "As listas que abrem de cada parte."
- **P3** · Revisão 2, decisão D8: "Para horas e custos, uma conversa só ganha Factory com vínculo comprovado. Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."

## Goal
O servidor calcula corretamente horas e custos por origem, com cobertura e reconciliação por período/factory, sem atribuir a uma factory conversas sem vínculo comprovado. A tela e suas traduções pertencem à folha seguinte.

## Context
A spec 380 v1 define R-1 a R-6; D1 exige vínculo conversa/tarefa já registrado e D2 mantém tempo aberto/parado fora da soma. F1 aponta que `dadosDaFaixa` zera bots quando há factory selecionada; F2 informa rateio de centavos em `custosEmCentavos`. Revisão 2, D8, especifica cobertura e separação do sem vínculo. A-5 exige reconciliação das listas; conforme escopo autorizado por 388, a reserva em `src/server/lista.ts` limita-se à função `horas` e parâmetros de horas; `sessoes`, tipos de suas linhas e testes de agentes permanecem com 388.

Medição validada da prévia, 21–27/12 no fuso São Paulo, em modo somente leitura e usando os mesmos intervalos e preços do painel: a maior parte das horas e quase todo o custo de conversas está sem vínculo com tarefa; apenas três sessões de conversa têm vínculo com tarefa sem factory e nenhuma com tarefa de factory. Os valores exatos ficam no relatório local, fora deste contrato e do git.

## Behavior
- **B-1** [pedido: "quantidade de horas e custos dos agentes separados dos bots e conversas"] O resumo sem filtro mostra sempre horas e custo de agentes das factories, fora das factories (bots e conversas entre bots) e total dessas parcelas.
- **B-2** [pedido: "uma conversa só ganha Factory com vínculo comprovado"] Com factory selecionada, contar conversas somente quando há vínculo registrado com tarefa daquela factory; atividades sem vínculo aparecem em parcela nomeada separada e nunca são atribuídas a factory.
- **B-3** [pedido: "separados dos bots e conversas"] Mostrar cobertura/agregado sem vínculo explicitamente, diferenciando zero real, ausência de dados e falta de vínculo com textos próprios em PT-BR, EN-US e ES-ES.
- **B-4** [pedido: "o total está apenas nos agentes, e zerado nos outros. conserte."] Parcelas não se sobrepõem e fecham com total em horas e centavos para Dia, Semana, Mês e intervalo, com e sem factory. Tempo aberto/parado permanece visível fora da soma.
- **B-5** [pedido: "As listas que abrem de cada parte."] As listas das parcelas reconciliam com os agregados do servidor no mesmo período e factory. A reconciliação da lista usa o caminho normal, reservando em `src/server/lista.ts` somente a função `horas` e seus parâmetros de horas, conforme 388.
- **B-6** [pedido: "vínculo comprovado"] Títulos parecidos não estabelecem vínculo; usar somente associação registrada conversa/tarefa e factory da tarefa.

## Bordas
- entrada: [pedido: "precisa constar quantidade de horas e custos dos agentes separados dos bots e conversas"] (eval_1) conferir origens agregadas e seu custo; sem expor registros pessoais.
- legado: [pedido: "Antes estava só o total com as outras conversas"] (eval_1) preservar totais e filtros existentes, reconciliando os valores novos.
- colisao: [pedido: "o total está apenas nos agentes, e zerado nos outros"] (eval_1) parcelas não duplicam o mesmo tempo/custo e fecham o total.
- tempo: [pedido: "quantidade de horas"] (n/a — não usar duração de parede como critério; conferir valores de tempo computado pelo domínio).
- falha: [pedido: "uma conversa só ganha Factory com vínculo comprovado"] (eval_1) sem vínculo comprovado a conversa não entra em nenhuma factory.
- real: [pedido: "Atividade sem vínculo pode ser apresentada separadamente"] (eval_1) validar cenários reais de resumo e lista agregados sem dados pessoais na saída.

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
- `src/server/lista.ts` limita-se à função `horas` e seus parâmetros; `sessoes`, tipos de linha e testes de agentes permanecem com 388.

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
  output_artifacts: [src/server/dashboard.ts, src/server/lista.ts, src/lib/tempos.ts, tests/unit/dashboard-tempos-origem.spec.ts]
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
