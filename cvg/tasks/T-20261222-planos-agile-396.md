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
  - src/app/api/agile/proposta/route.ts
creates_paths:
  - src/app/api/agile/planos/route.ts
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
Papel: worker Caio | especialista-dados-ts.

## Pedido do dono
Referência: spec 396 v1. Pedido do dono: "vai trazer Specs, e se uma spec tiver tarefas grande demais para serem apenas Histórias ou Sub-Histórias, a AI ajuda a decidir Quais Épicos podem ser criados, em que ordem, para executar as tarefas de forma ótima."

## Goal
Guardar e devolver cada plano aceito inteiro, uma vez só, preservando hierarquia, dependências e origem; recusa não deixa rastro.

## Context
`src/server/agile/proposta.ts` já faz proposta pura com `proporDecomposicao`, validando itens e catálogo; não grava. A rota `src/app/api/agile/proposta/route.ts` gera proposta. Permitir alteração nela somente para mover a leitura compartilhada do catálogo guardado para `src/server/agile/planos.ts` e chamar essa leitura dos dois pontos, sem export extra no arquivo de rota Next. Criar `src/server/agile/planos.ts` e `src/app/api/agile/planos/route.ts`: POST recebe `{spec, proposta}` e GET lista planos. Resposta: POST 201 `{ok:true, plano}` ou 200 no aceite idempotente; erro de validação 422 `{ok:false, erro:{codigo,motivo}}`; conflito concorrente resolvido no mesmo plano. GET 200 `{ok:true, planos:[...]}`. Persistir exatamente `id`, `itens` (cada item com `tipo`, `id`, `titulo`, `resumo`, `pontos`, `prontoQuando`, `pai`, `dependeDe`, `ordem`, `motivo`, `referencias`), `em` e `origem: {impressaoSpec}`. A spec recebida serve para validar referências e calcular identidade; não guardar o texto bruto, somente a impressão identificável da spec. Cada arquivo fica em `OBS_AGILE/planos/<impressao>.jsonl`, uma linha JSON com impressão do conteúdo. Usar `lePedido` de `painel-arquivo.ts` para autorização, respeitando o teto existente. Criar pasta 0700 e temporário exclusivo 0600 na mesma pasta; publicar com operação atômica sem substituição (`link`/equivalente no mesmo filesystem, ou recurso com semântica no-replace), nunca rename que sobrescreva. Se outro processo vencer, ler e devolver exatamente a linha vencedora, inclusive o `em`; remover temporário próprio em sucesso/falha. Escritor privado do painel só grava `painel.jsonl`, não o reutilizar. Respeitar o trabalho 375 em `painel-arquivo.ts`, `catalogo.ts` e `arvore.ts`: painel e registro Factory não são destino do aceite, e leitura de catálogo deve usar o caminho pronto/cacheado, sem calcular árvore na rota. Os relatos 395/REPARO mostram que a geração pode levar dezenas de segundos e que a rota precisa evitar trabalho síncrono adicional que paralise o site.

## Behavior
- **B-1** [pedido: "o plano só DEVE ser gravado depois de um pedido explícito de aceite, separado do pedido que gera a proposta"] A proposta e recusa não escrevem; aceite explícito grava em `OBS_AGILE`.
- **B-2** [pedido: "conferir de novo a proposta aceita com as mesmas regras e com o catálogo atual"] No aceite, reconstruir catálogo atual pelo caminho já pronto e reaplicar validação de `proposta.ts`; conteúdo adulterado ou conflito novo recusa com motivo, sem gravação.
- **B-3** [pedido: "o plano DEVE entrar inteiro ou não entrar"] Publicar `planos/<impressao>.jsonl` por temporário exclusivo na mesma pasta e operação atômica sem substituição; uma linha JSON inteira ou nada, sem truncar plano anterior.
- **B-4** [pedido: "Aceitar a mesma proposta duas vezes, em seguida ou ao mesmo tempo, DEVE devolver o mesmo plano, sem duplicar."] Repetição inclusive entre processos retorna exatamente a linha vencedora, inclusive a data `em`, sem sobrescrever.
- **B-5** [pedido: "manter tipo, título, resumo, pontos, pronto quando, pai, dependências, ordem, motivo e trechos citados, mais a data e a origem"] Leitura devolve o conteúdo integral aceito, data de aceite e origem da spec.
- **B-6** [pedido: "não alterar o registro da Factory nem a ordem e os pontos já guardados pelo painel"] Nenhuma escrita em `factory.jsonl` ou `painel.jsonl`; leitura autorizada por `lePedido` com teto existente.
- **B-7** [pedido: "A rota da proposta NÃO DEVE parar o site mais do que a leitura simples da mesma rodada, com folga de 200 ms."] A rota usa o catálogo guardado/cacheado e não aciona cálculo síncrono da árvore; a regressão existente em `proposta-chamada-395.spec.ts` verifica o caminho de catálogo sem chamar `arvore`. O limite de atraso de até 200 ms é prova operacional externa, com cinco pares de GET simples sozinho e durante proposta simulada e registro da carga da máquina.

## Bordas
- aceite: [pedido: "pedido explícito de aceite, separado do pedido que gera a proposta"] (A-1) gerar e recusar mantém registro byte a byte; aceite cria plano.
- catálogo: [pedido: "catálogo atual"] (A-2) adulteração, ciclo, épico inexistente ou história que passou a existir recusa com motivo e sem gravar.
- atomicidade: [pedido: "inteiro ou não entrar"] (A-3) falha no meio não é visível na leitura; aceite seguinte funciona.
- repetição: [pedido: "Aceitar a mesma proposta duas vezes, em seguida ou ao mesmo tempo, DEVE devolver o mesmo plano, sem duplicar."] (A-4) dois aceites sequenciais e simultâneos iguais resultam em um plano.
- conteúdo: [pedido: "O plano guardado DEVE manter tipo, título, resumo, pontos, pronto quando, pai, dependências, ordem, motivo e trechos citados, mais a data e a origem."] (A-5) leitura equivale à proposta aceita com hierarquia e dependências.
- cerca: [pedido: "não alterar o registro da Factory nem a ordem e os pontos já guardados pelo painel"] (A-6) `factory.jsonl` e `painel.jsonl` idênticos byte a byte; [pedido: "A rota da proposta NÃO DEVE parar o site mais do que a leitura simples da mesma rodada, com folga de 200 ms."] (A-7) sonda externa mede cinco pares de GET sozinho/durante proposta simulada, anota carga e aplica limiar de 200 ms.

## Success Criteria
Um teste curto e determinístico, sem E2E, cobre A-1 a A-6 com `OBS_AGILE` temporário, prova concorrência/falha de gravação e compara painel/Factory byte a byte. A-7 usa sonda externa: cinco pares de GET simples sozinho/durante proposta simulada, anotando carga da máquina e verificando mediana e máximo até 200 ms.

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
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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
  output_artifacts: [src/server/agile/planos.ts, src/app/api/agile/planos/route.ts, tests/unit/planos-agile.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Lívia | agentspec:architect:genai-architect
- worker: Caio | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer


## Rollback Plan
Reverter apenas o serviço, a rota de planos e a prova da tarefa 396; preservar `proposta.ts`, rota geradora, arquivos do painel e registro Factory.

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


DOD=COMPLETE
