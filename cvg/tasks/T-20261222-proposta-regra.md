---
id: T-20261222-proposta-regra
title: "Contrato de proposta Agile"
titulo: "proposta Agile"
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
  - src/server/agile/arvore.ts
  - src/server/agile/proposta.ts
  - src/app/api/agile/proposta/route.ts
creates_paths: []
source_note: "F18a proposta-regra"
created: 2026-12-27T08:48:02Z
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
    - tests/unit/proposta-regra-395.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Contrato | especialista-dados-ts.

## Objetivo
Corrigir somente o contrato da parte 1 da tarefa 395: serviço de proposta de decomposição com resposta simulada e validação determinística. Não implementar código de produto nem escrever testes.

## Escopo da parte 1
Cobrir somente R-1 a R-5 e R-7, isto é, A-1 a A-4. A parte 2, A-5 e A-6 e qualquer chamada direta ao modelo ficam fora. Não usar Orca. Ler `src/server/agile/arvore.ts` para definir como o catálogo atual de épicos e histórias é obtido; não alterar esse arquivo.

## Contrato de entrada e execução simulada
Definir uma interface explícita para o serviço: spec textual e catálogo atual tipado, com uma função injetada de execução simulada que recebe somente a spec e o catálogo serializados e devolve um resultado tipado de modelo. A resposta simulada é dependência interna de teste/execução, nunca campo do request HTTP. A rota, se necessária à prova simulada, aceita somente a spec e obtém o catálogo no servidor; não aceita resposta do modelo, callback ou dados de catálogo enviados pelo cliente. A interface deve deixar claro que a função simulada não é a chamada real da parte 2.

## Validação e comportamento
A resposta contém épicos, histórias e sub-histórias com título, resumo, pontos, pronto-quando, dependências, ordem, motivo e referências textuais à spec. Validar formato, escala de pontos, existência das referências, cobertura bidirecional dos trechos, dependências existentes e sem ciclos, ordem topológica e vínculo/reuso de épicos existentes. Rejeitar proposta inválida com erro estruturado e motivo; nunca apresentá-la como válida. Não propor história que já consta no catálogo. Não gravar arquivos, painel ou registros.

## Prova simulada
Especificar os casos A-1 a A-4 em `tests/unit/proposta-regra-395.spec.ts`; o contrato descreve o comportamento esperado, sem criar ou editar esse teste. A prova de A-4 compara byte a byte os arquivos do painel e registro antes/depois. A prova de A-3 usa saída simulada inválida e inclui instrução adversarial no texto da spec, que é tratado como dado.

## Arquivos
Código previsto: `src/server/agile/proposta.ts`; rota `src/app/api/agile/proposta/route.ts` somente se necessária à prova simulada. Teste previsto: `tests/unit/proposta-regra-395.spec.ts`. Nesta etapa, editar apenas este contrato.

## Conclusão
DOD=COMPLETE

## Papéis
- supervisor: Beatriz | agentspec:architect:genai-architect
- worker: Contrato | especialista-dados-ts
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
