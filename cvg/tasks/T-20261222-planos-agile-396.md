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

touches_paths: []
creates_paths:
  - src/server/agile/planos.ts
  - src/app/api/agile/planos/route.ts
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T12:06:04Z
evidence_refs: []

tests:
  na: "teste tests/unit/planos-agile.spec.ts preparado e commitado antes do bind, somente leitura para o executor"
signed_off: true
signed_off_by: supervisor:Lívia
signed_off_at: 2026-12-27T11:59:57Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c2ede1bdd4870a86d24e7f5d0a8db8f43dfc786c70e95110f2ea8067056b12ca
accepted_tier: 1
accepted_attempt_id: 2442a801-8426-48b3-815c-fc0cd6b1b964
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c2ede1bdd4870a86d24e7f5d0a8db8f43dfc786c70e95110f2ea8067056b12ca
acceptance_record_digest: sha256:8fdd4df5b80ecc07114e5d7a8c049b79cd5a0a75674ace4465a69bc5eff186da
---
Papel: worker Caio | especialista-dados-ts.

## Pedido do dono
- R-1: "O plano só DEVE ser gravado depois de um pedido explícito de aceite, separado do pedido que gera a proposta."
- R-2: "O servidor DEVE conferir de novo a proposta aceita com as mesmas regras e com o catálogo atual, e NÃO DEVE confiar no que veio da página."
- R-3: "O plano DEVE entrar inteiro ou não entrar: falha no meio da gravação não deixa plano parcial nem estraga os anteriores."
- R-4: "Aceitar a mesma proposta duas vezes, em seguida ou ao mesmo tempo, DEVE devolver o mesmo plano, sem duplicar."
- R-5: "O plano guardado DEVE manter tipo, título, resumo, pontos, pronto quando, pai, dependências, ordem, motivo e trechos citados, mais a data e a origem."
- R-6: "O serviço NÃO DEVE alterar o registro da Factory nem a ordem e os pontos já guardados pelo painel."
- R-7: "A rota da proposta NÃO DEVE parar o site mais do que a leitura simples da mesma rodada, com folga de 200 ms."

## Goal
Guardar e devolver cada plano aceito inteiro, uma vez só, preservando hierarquia, dependências e origem; recusa não deixa rastro.

## Context
Referência: spec 396 v1.

`src/server/agile/proposta.ts` já faz proposta pura com `proporDecomposicao`, validando itens e catálogo; não grava. A geração existente em `src/app/api/agile/proposta/route.ts` fica intacta. Criar somente `src/server/agile/planos.ts` e `src/app/api/agile/planos/route.ts`: POST recebe `{spec, proposta}` e GET lista planos. A nova rota obtém a mesma resposta guardada de `http://painel/api/agile` por `runtime().naHora.guardadas()`, aplicando a mesma projeção de épicos e histórias usada pelo serviço, sem recalcular a árvore; então reutiliza o mesmo validador de `proposta.ts`. Resposta: POST 201 `{ok:true, plano}` ou 200 no aceite idempotente; erro de validação 422 `{ok:false, erro:{codigo,motivo}}`; conflito concorrente resolvido no mesmo plano. GET 200 `{ok:true, planos:[...]}`. Persistir exatamente `id`, `itens` (cada item com `tipo`, `id`, `titulo`, `resumo`, `pontos`, `prontoQuando`, `pai`, `dependeDe`, `ordem`, `motivo`, `referencias`), `em` e `origem: {impressaoSpec}`. A spec recebida serve para validar referências e calcular identidade; não guardar o texto bruto, somente a impressão identificável da spec. Cada arquivo fica em `OBS_AGILE/planos/<impressao>.jsonl`, uma linha JSON com impressão do conteúdo. Usar `lePedido` de `painel-arquivo.ts` para autorização, respeitando o teto existente. Criar pasta 0700 e temporário exclusivo 0600 na mesma pasta; publicar com operação atômica sem substituição (`link`/equivalente no mesmo filesystem, ou recurso com semântica no-replace), nunca rename que sobrescreva. Se outro processo vencer, ler e devolver exatamente a linha vencedora, inclusive o `em`; remover temporário próprio em sucesso/falha. Escritor privado do painel só grava `painel.jsonl`, não o reutilizar. Respeitar o trabalho 375 em `painel-arquivo.ts`, `catalogo.ts` e `arvore.ts`: painel e registro Factory não são destino do aceite, e leitura de catálogo deve usar o caminho pronto/cacheado, sem calcular árvore na rota. Os relatos 395/REPARO mostram que a geração pode levar dezenas de segundos e que a rota precisa evitar trabalho síncrono adicional que paralise o site.

## Behavior
- **B-1** [pedido: "O plano só DEVE ser gravado depois de um pedido explícito de aceite, separado do pedido que gera a proposta."] A proposta e recusa não escrevem; aceite explícito grava em `OBS_AGILE`.
- **B-2** [pedido: "O servidor DEVE conferir de novo a proposta aceita com as mesmas regras e com o catálogo atual, e NÃO DEVE confiar no que veio da página."] No aceite, reconstruir catálogo atual pelo caminho já pronto e reaplicar validação de `proposta.ts`; conteúdo adulterado ou conflito novo recusa com motivo, sem gravação.
- **B-3** [pedido: "O plano DEVE entrar inteiro ou não entrar: falha no meio da gravação não deixa plano parcial nem estraga os anteriores."] Publicar `planos/<impressao>.jsonl` por temporário exclusivo na mesma pasta e operação atômica sem substituição; uma linha JSON inteira ou nada, sem truncar plano anterior.
- **B-4** [pedido: "Aceitar a mesma proposta duas vezes, em seguida ou ao mesmo tempo, DEVE devolver o mesmo plano, sem duplicar."] Repetição inclusive entre processos retorna exatamente a linha vencedora, inclusive a data `em`, sem sobrescrever.
- **B-5** [pedido: "O plano guardado DEVE manter tipo, título, resumo, pontos, pronto quando, pai, dependências, ordem, motivo e trechos citados, mais a data e a origem."] Leitura devolve o conteúdo integral aceito, data de aceite e origem da spec.
- **B-6** [pedido: "O serviço NÃO DEVE alterar o registro da Factory nem a ordem e os pontos já guardados pelo painel."] Nenhuma escrita em `factory.jsonl` ou `painel.jsonl`; leitura autorizada por `lePedido` com teto existente.
- **B-7** [pedido: "A rota da proposta NÃO DEVE parar o site mais do que a leitura simples da mesma rodada, com folga de 200 ms."] A rota usa o catálogo guardado/cacheado e não aciona cálculo síncrono da árvore; a regressão existente em `proposta-chamada-395.spec.ts` verifica o caminho de catálogo sem chamar `arvore`. O limite de atraso de até 200 ms é prova operacional externa, com cinco pares de GET simples sozinho e durante proposta simulada e registro da carga da máquina.

## Bordas
- entrada: [pedido: "O plano só DEVE ser gravado depois de um pedido explícito de aceite, separado do pedido que gera a proposta."] (eval_1; A-1) proposta/recusa não grava; aceite explícito cria plano. A-2: proposta adulterada ou catálogo alterado recusa sem gravar.
- legado: [pedido: "O plano guardado DEVE manter tipo, título, resumo, pontos, pronto quando, pai, dependências, ordem, motivo e trechos citados, mais a data e a origem."] (eval_1; A-5) leitura preserva todos os campos, hierarquia, dependências, data e impressão da spec. A-6: arquivos Factory e painel permanecem byte a byte iguais.
- colisao: [pedido: "Aceitar a mesma proposta duas vezes, em seguida ou ao mesmo tempo, DEVE devolver o mesmo plano, sem duplicar."] (eval_1; A-4) aceites sequenciais e simultâneos, inclusive entre processos, retornam exatamente a linha vencedora.
- tempo: [pedido: "A rota da proposta NÃO DEVE parar o site mais do que a leitura simples da mesma rodada, com folga de 200 ms."] (eval_1; B-7) rota reutiliza catálogo guardado/cacheado sem cálculo síncrono da árvore; teste de regressão confere ausência de chamada à árvore.
- falha: [pedido: "O plano DEVE entrar inteiro ou não entrar: falha no meio da gravação não deixa plano parcial nem estraga os anteriores."] (eval_1; A-3) erro de escrita não publica plano parcial nem danifica plano anterior.
- real: [pedido: "A rota da proposta NÃO DEVE parar o site mais do que a leitura simples da mesma rodada, com folga de 200 ms."] (tests/unit/proposta-chamada-395.spec.ts; A-7) prova operacional externa, não coberta pela unidade: cinco pares de GET simples sozinho/durante proposta simulada, carga registrada, mediana e máximo do atraso adicional até 200 ms.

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
  output_artifacts: [src/server/agile/planos.ts, src/app/api/agile/planos/route.ts]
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
- `tests/unit/planos-agile.spec.ts`, `tests/unit/proposta-chamada-395.spec.ts`, `tests/unit/proposta-regra-395.spec.ts`: já comitados; o executor não os altera.
- `src/app/api/agile/proposta/route.ts`: geração existente intacta.
- `src/server/painel-arquivo.ts`, `src/server/catalogo.ts`, `src/server/agile/arvore.ts`: preservar trabalho 375 e formatos/fluxos existentes.
- `factory.jsonl` e `painel.jsonl`: leitura permitida, escrita proibida por este escopo.
- `src/server/agile/proposta.ts`: reutilizar validação; sem mudar contrato da proposta existente.

## Open Questions
(none)


DOD=COMPLETE
