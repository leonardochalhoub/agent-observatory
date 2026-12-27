---
id: T-20261222-planos-agile-396
title: "Planos Agile aceitos"
titulo: "validar e persistir plano aceito"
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
  - src/server/agile/planos.ts
  - src/app/api/agile/proposta/aceite/route.ts
creates_paths:
  - tests/unit/planos-agile.spec.ts
source_note: "F18a planos-agile-396"
created: 2026-12-27T11:44:38Z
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
    - tests/unit/planos-agile.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Caio | task-architect.

## Pedido do dono
A spec 396 pede: "vai trazer Specs, e se uma spec tiver tarefas grande demais para serem apenas Histórias ou Sub-Histórias, a AI ajuda a decidir Quais Épicos podem ser criados, em que ordem, para executar as tarefas de forma ótima."

## Goal
Guardar e devolver cada plano aceito inteiro, uma vez só, preservando hierarquia, dependências e origem; recusa não deixa rastro.

## Context
`src/server/agile/proposta.ts` já faz proposta pura com `proporDecomposicao`, validando itens e catálogo; não grava. A rota `src/app/api/agile/proposta/route.ts` é só POST para gerar proposta, usa catálogo pronto/cacheado e não calcula árvore. O aceite precisa de rota POST separada. Criar `src/server/agile/planos.ts` para conferir, gravar e ler planos. Cada plano fica em arquivo próprio sob `OBS_AGILE`, numa linha JSON única com impressão de conteúdo. `painel-arquivo.ts` grava append-only em `painel.jsonl`; não reutilizar nem alterar seu formato ou escritor. Respeitar o trabalho 375 em `painel-arquivo.ts`, `catalogo.ts` e `arvore.ts`: painel e registro Factory não são destino do aceite, e leitura de catálogo deve usar o caminho pronto/cacheado, sem calcular árvore na rota. Os relatos 395/REPARO mostram que a geração pode levar dezenas de segundos e que a rota precisa evitar trabalho síncrono adicional que paralise o site.

## Behavior
- **B-1** [pedido: "o plano só DEVE ser gravado depois de um pedido explícito de aceite, separado do pedido que gera a proposta"] A proposta e recusa não escrevem; aceite explícito grava em `OBS_AGILE`.
- **B-2** [pedido: "conferir de novo a proposta aceita com as mesmas regras e com o catálogo atual"] No aceite, reconstruir catálogo atual pelo caminho já pronto e reaplicar validação de `proposta.ts`; conteúdo adulterado ou conflito novo recusa com motivo, sem gravação.
- **B-3** [pedido: "o plano DEVE entrar inteiro ou não entrar"] Persistir um arquivo por plano, uma linha JSON com impressão do conteúdo; escrita interrompida não aparece como plano lido e arquivos anteriores ficam intactos.
- **B-4** [pedido: "Aceitar a mesma proposta duas vezes ... sem duplicar"] Repetição sequencial ou concorrente retorna o mesmo plano e não cria segundo arquivo.
- **B-5** [pedido: "manter tipo, título, resumo, pontos, pronto quando, pai, dependências, ordem, motivo e trechos citados, mais a data e a origem"] Leitura devolve o conteúdo integral aceito, data de aceite e origem da spec.
- **B-6** [pedido: "não alterar o registro da Factory nem a ordem e os pontos já guardados pelo painel"] Nenhuma escrita em `factory.jsonl` ou `painel.jsonl`; rota de aceite separada da rota de proposta e sem cálculo direto de árvore que bloqueie leituras.

## Bordas
- aceite: [pedido: "pedido explícito de aceite, separado do pedido que gera a proposta"] (A-1) gerar e recusar mantém registro byte a byte; aceite cria plano.
- catálogo: [pedido: "catálogo atual"] (A-2) adulteração, ciclo, épico inexistente ou história que passou a existir recusa com motivo e sem gravar.
- atomicidade: [pedido: "inteiro ou não entrar"] (A-3) falha no meio não é visível na leitura; aceite seguinte funciona.
- repetição: [pedido: "sem duplicar"] (A-4) dois aceites sequenciais e simultâneos iguais resultam em um plano.
- conteúdo: [pedido: "manter tipo, título, resumo, pontos, pronto quando, pai, dependências, ordem, motivo e trechos citados"] (A-5) leitura equivale à proposta aceita com hierarquia e dependências.
- cerca: [pedido: "não alterar o registro da Factory nem a ordem e os pontos já guardados pelo painel"] (A-6) `factory.jsonl` e `painel.jsonl` idênticos byte a byte; [pedido: "a rota da proposta NÃO DEVE parar o site mais do que a leitura simples da mesma rodada, com folga de 200 ms"] (A-7) medir cinco pedidos em cópia com modelo simulado, mediana e maior atraso vs leitura simples.

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/planos-agile.spec.ts tests/unit/proposta-chamada-395.spec.ts tests/unit/proposta-regra-395.spec.ts --maxWorkers=1
}
```
Teste curto e determinístico de serviço/rota, sem E2E: exercer A-1 a A-6 com diretório temporário em `OBS_AGILE`, injeção controlada de proposta/catálogo e falha de escrita; comparar arquivos do painel/Factory byte a byte. A-7 fica como medição focal da sonda já existente, não adicionar rodada longa de modelo ao eval.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/planos-agile.spec.ts tests/unit/proposta-chamada-395.spec.ts tests/unit/proposta-regra-395.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Aceite revalida catálogo, grava plano inteiro e idempotente, mantém dados e respeita a cerca"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 30
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: [src/server/agile/planos.ts, src/app/api/agile/proposta/aceite/route.ts, tests/unit/planos-agile.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Livia | agentspec: supervisor
- worker: Caio | task-architect
- juiz: revisor da especialidade | code-reviewer

## Rollback Plan
Reverter apenas o serviço, a rota de aceite e a prova da tarefa 396; preservar `proposta.ts`, rota geradora, arquivos do painel e registro Factory.

## Observability Hooks
(none)

## Anti-Patterns
- Escrever o plano no pedido que gera a proposta ou ao recusar.
- Confiar na proposta enviada pela página sem validação atual.
- Append de várias linhas ou escrita no painel como armazenamento de planos.
- Criar cache global ou recalcular árvore diretamente na rota.
- Tratar A-7 como E2E ou pôr chamada real demorada do modelo no eval curto.

## Do-Not-Touch
- `src/server/painel-arquivo.ts`, `src/server/catalogo.ts`, `src/server/agile/arvore.ts`: preservar trabalho 375 e formatos/fluxos existentes.
- `factory.jsonl` e `painel.jsonl`: leitura permitida, escrita proibida por este escopo.
- `src/server/agile/proposta.ts`: reutilizar validação; sem mudar contrato da proposta existente.

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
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
