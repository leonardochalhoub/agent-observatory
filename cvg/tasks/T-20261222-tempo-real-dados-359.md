---
id: T-20261222-tempo-real-dados-359
title: "Dados e intervalo da arquitetura"
titulo: "início, trabalho, espera, pausas e comparação"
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
  - src/components/RunTabs.tsx
creates_paths:
  - tests/unit/tempo-real-dados359.spec.ts
source_note: "F18a tempo-real-dados-359"
created: 2026-12-26T17:43:45Z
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
    - tests/unit/tempo-real-dados359.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker dados | task-architect.

# Dados e intervalo

## Bordas

- Entrada: grupo de execução e registros de eventos disponíveis.
- Saída: intervalo de execução, trabalho, espera, pausas, agente-horas e comparação com Desempenho.
- Paralelismo: unir intervalos de todos os agentes antes de calcular trabalho e hiatos.
- Dados incompletos: não inferir atividade a partir da vida de uma sessão; quando não houver cobertura temporal suficiente, pausas = “sem registro”.
- Falhas: fim ausente em execução ativa usa instante de atualização; nenhum valor pode exceder o intervalo exibido.
- Compatibilidade: sem mudança de esquema, ingestão, banco ou produção.

## Comportamentos

- **B-1** [pedido: “eu quero saber início real”] O intervalo começa no primeiro registro de trabalho do grupo e termina no fim do mesmo grupo; em execução ativa termina no instante de atualização. O horário do pedido é campo separado quando disponível. Decorrido é fim menos início, limitado ao intervalo.
- **B-2** [pedido: “tempo em espera, tempo de processamento/trabalho”] Trabalho reutiliza a definição de Desempenho e une atividade concorrente antes da soma. Comando longo em execução cobre chamada até resultado. Espera pelo dono exige pergunta aberta e nenhum agente ativo; demais hiatos observáveis são espera sem causa. Agente-horas soma por agente e pode ultrapassar o decorrido.
- **B-3** [pedido: “quantidade de pausas”] Inferir pausas pelos horários dos eventos como hiatos na união dos intervalos de atividade de todos os agentes, usando a mesma definição de trabalho. Detalhar início/fim, duração e motivo. Motivo ausente: “sem registro”. Cobertura temporal insuficiente: quantidade/detalhe de pausas “sem registro”. Retomada após pausa ou nova sessão no mesmo papel com evidência de continuidade conta como reinício; novo WORKER paralelo não conta.
- **B-4** [pedido: “comparação com a aba Desempenho”] Usar mesmo grupo e medidas existentes, separando trabalho e espera. Com n≥20 mostrar mediana, p90, p99 e n; n=8..19 mediana e n; n<8 omitir comparação. Usar as mesmas linhas elegíveis de Desempenho.

## Provas sintéticas

- **A-1** Falha na base: turno mais recente usa seu início com duração da sessão inteira; inclui execução ativa e intervalo coerente após correção.
- **A-2** Cobre intervalos paralelos, comando longo, pergunta aberta sem agentes, hiato sem causa, retomada, outro WORKER paralelo, evidência temporal ausente e motivo ausente. Trabalho e espera não excedem o intervalo; agente-horas pode exceder.
- **A-3** Confere igualdade das medidas da aba Desempenho e transições n=7, 8, 19 e 20.

## Papéis
- supervisor: Codex | agentspec:architect:genai-architect
- worker: dados | task-architect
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
