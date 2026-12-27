---
id: T-20261222-planos-catalogo-396
title: "Catálogo de planos"
titulo: "planos catálogo"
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
  - src/server/catalogo.ts
creates_paths: []
source_note: "F18a planos-catalogo-396"
created: 2026-12-27T12:16:36Z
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
accepted_at: 2026-12-27T13:10:33Z
evidence_refs: []

tests:
  na: "testes preparados e somente leitura para executor; a validação eval_1 executa catálogo e planos"
signed_off: true
signed_off_by: supervisor:Lívia
signed_off_at: 2026-12-27T13:03:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:bad499b44dc28331bb5d4e94cb5db35aa4618bb0388e3edfc0742ac68a2edd0e
accepted_tier: 1
accepted_attempt_id: 4d41b7dc-6b75-4f7a-9658-56eb159c717f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bad499b44dc28331bb5d4e94cb5db35aa4618bb0388e3edfc0742ac68a2edd0e
acceptance_record_digest: sha256:408c199862937eef3f25192fbfaadbefe0d61815fb1452e0f0f6969644cf1af1
---
Papel: worker Lia | especialista-dados-ts.

## Pedido do dono
- B-1: "src/server/agile/planos.ts só para imports nomeados de node:fs sem alterar a gravação"
- B-2: "src/server/catalogo.ts só para catalogar planos/<impressao>.jsonl e seus campos com texto simples dizendo o que guarda, quem grava e que só cresce."
- B-3: "O teste fechado catalogo-escritores.spec.ts incluirá exatamente um escritor e será preparado por outro WORKER, antes do bind; o A-3 da folha anterior precisa mock compatível com import nomeado, igualmente pré-comitado."
- B-4: "Os testes são somente leitura para executor (tests.na, caminhos no Do-Not-Touch, eval_1 executa catalogo-escritores, catalogo-arquivos e planos-agile com maxWorkers=1)."
- B-5: "Nada de mudar painel-arquivo, arvore ou a rota."

## Goal
Declarar o contrato da segunda folha S do item 396: ajustar somente imports nomeados de `node:fs` em `src/server/agile/planos.ts` e catalogar `planos/<impressao>.jsonl` e seus campos em `src/server/catalogo.ts`, sem tocar a gravação nem os fluxos protegidos.

## Context
Referência: spec 396 v1.

Esta é a segunda folha S de 396, slug `planos-catalogo-396`. O serviço de planos já grava atomicamente arquivos JSONL por impressão, com um único escritor de planos; esta folha só declara os imports nomeados de `node:fs` necessários e documenta o arquivo no catálogo, com texto simples sobre conteúdo, responsável pela gravação e caráter somente crescente. Não alterar a operação de gravação.

O registro de catálogo deve descrever `planos/<impressao>.jsonl` e os campos do plano: `id`, `itens` (com `tipo`, `id`, `titulo`, `resumo`, `pontos`, `prontoQuando`, `pai`, `dependeDe`, `ordem`, `motivo`, `referencias`), `em` e `origem` (com `impressaoSpec`). O texto explica o que cada campo guarda, que o serviço de planos grava e que os registros só crescem. O teste fechado `catalogo-escritores.spec.ts` inclui exatamente um escritor. O teste de catálogo verifica a entrada e os campos da linha; a prova A-3 da folha anterior usa mock compatível com import nomeado.

O contrato é folha S com `touches` exatamente `src/server/agile/planos.ts` e `src/server/catalogo.ts`, e `creates` vazio. Os testes são somente leitura para o executor e estão declarados por `tests.na`. Lívia vai repor o patch xhigh guardado por `repor-patch.sh` assim que a tentativa abrir. O executor deve aguardar a entrada do catálogo e o import nomeado; então só confere e roda a prova, sem `git apply` nem reescrever o produto.

## Behavior
- **B-1** [pedido: "src/server/agile/planos.ts só para imports nomeados de node:fs sem alterar a gravação"] `src/server/agile/planos.ts` usa imports nomeados de `node:fs`; a semântica e o fluxo da gravação permanecem inalterados.
- **B-2** [pedido: "src/server/catalogo.ts só para catalogar planos/<impressao>.jsonl e seus campos com texto simples dizendo o que guarda, quem grava e que só cresce."] O catálogo descreve `planos/<impressao>.jsonl`, cada campo persistido e seu significado em texto simples, identifica o serviço de planos como escritor e declara que o arquivo só cresce.
- **B-3** [pedido: "O teste fechado catalogo-escritores.spec.ts incluirá exatamente um escritor e será preparado por outro WORKER, antes do bind; o A-3 da folha anterior precisa mock compatível com import nomeado, igualmente pré-comitado."] O teste de catálogo confirma a entrada de planos e os campos da linha; o teste fechado verifica exatamente um escritor. O teste da folha anterior cobre falha de gravação com mock compatível com import nomeado.
- **B-4** [pedido: "Os testes são somente leitura para executor (tests.na, caminhos no Do-Not-Touch, eval_1 executa catalogo-escritores, catalogo-arquivos e planos-agile com maxWorkers=1)."] A validação declarada executa os três testes pedidos com `--maxWorkers=1`; os arquivos de teste são somente leitura.
- **B-5** [pedido: "Nada de mudar painel-arquivo, arvore ou a rota."] Preservar sem alterações `painel-arquivo.ts`, `arvore.ts` e a rota de planos.

## Bordas
- entrada: [pedido: "src/server/catalogo.ts só para catalogar planos/<impressao>.jsonl e seus campos com texto simples dizendo o que guarda, quem grava e que só cresce."] (eval_1) a entrada do catálogo identifica arquivo, campos, significados, escritor e crescimento somente aditivo.
- legado: [pedido: "src/server/agile/planos.ts só para imports nomeados de node:fs sem alterar a gravação"] (eval_1) gravação e conteúdo persistido existente continuam iguais.
- colisao: [pedido: "O teste fechado catalogo-escritores.spec.ts incluirá exatamente um escritor"] (eval_1) catálogo reconhece exatamente um escritor para o arquivo de planos.
- tempo: [pedido: "eval_1 executa catalogo-escritores, catalogo-arquivos e planos-agile com maxWorkers=1"] (eval_1) executar apenas essa sequência focal, com um worker.
- falha: [pedido: "A-3 da folha anterior precisa mock compatível com import nomeado, igualmente pré-comitado."] (eval_1) import nomeado funciona com o mock de falha de gravação já pré-comitado e a prova A-3 segue protegendo atomicidade.
- real: [pedido: "Nada de mudar painel-arquivo, arvore ou a rota."] (eval_1) confirmar escopo por validação e diff limitado aos dois caminhos autorizados, sem alterações aos fluxos protegidos.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/catalogo-escritores.spec.ts tests/unit/catalogo-arquivos.spec.ts tests/unit/planos-agile.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Imports nomeados preservam gravação e catálogo descreve plano e escritor único"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 30
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/agile/planos.ts, src/server/catalogo.ts]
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
- worker: Lia | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `tests/unit/catalogo-escritores.spec.ts`, `tests/unit/catalogo-arquivos.spec.ts`, `tests/unit/planos-agile.spec.ts` e o teste da prova A-3: somente leitura para executor.
- `src/server/painel-arquivo.ts`, `src/server/agile/arvore.ts` e `src/app/api/agile/planos/route.ts`: fora do escopo.

## Open Questions
(none)
