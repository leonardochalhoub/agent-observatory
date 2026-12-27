---
id: T-20261222-tempo-zero-conta
title: "Conta de execução registrada e pontos tardios"
titulo: "Conta da execução registrada"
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
  - src/server/contas-tarefas.ts
  - tests/unit/tempo-zero.spec.ts
  - tests/unit/agile-arvore.spec.ts
  - tests/unit/tempo-real-dados359.spec.ts
creates_paths: []
source_note: "F18a tempo-zero-conta"
created: 2026-12-27T12:45:37Z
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
accepted_at: 2026-12-27T14:04:39Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tempo-zero.spec.ts
    - tests/unit/agile-arvore.spec.ts
    - tests/unit/tempo-real-dados359.spec.ts
signed_off: true
signed_off_by: supervisor:Otávio
signed_off_at: 2026-12-27T12:50:08Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f7a10f4c3ecbb871518f1a810f4f24aec98d806c2b45f261707b7fba78324e10
accepted_tier: 1
accepted_attempt_id: 60e7e112-11b6-4a90-a79a-601e58d5b0c4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f7a10f4c3ecbb871518f1a810f4f24aec98d806c2b45f261707b7fba78324e10
acceptance_record_digest: sha256:1faba8a92572f0c50f2d693dbec1fae253c9af3a46fc9672681e71d11d362d08
---
Papel: worker Conta | especialista-dados-ts.

## Pedido do dono
> Corrigir 0 min somando tempo e custo das filhas sem duplicação, com indicação de soma. Sem filhas ou agentes, mostrar sem execução registrada em vez de zero ou comparação. Marcar ponto inserido após o fim como dado depois e excluir da comparação.

## Goal
Entregar à história pronta uma conta de execução comprovada, com tempo, custo quando houver fonte confiável e procedência que identifique soma de execuções relacionadas. Sem evidência de execução, preservar ausência como nulo. Excluir da comparação a estimativa do dono registrada estritamente após o fecho, mantendo seu valor e timestamp para consumo posterior.

## Context
A árvore Agile atual monta histórias a partir de tarefas, etapas, fatos, registros e eventos; a tarefa tem despachos e execuções no modelo de tarefas, e `src/server/contas-tarefas.ts` oferece `tempoDoGrupo`, `trechosDe`, `juntaTrechos` e `duracaoUnida`. A união dos intervalos conta sobreposição uma vez; agente-horas continua soma das durações por execução, podendo superar o decorrido; espera continua distinta de trabalho. A 359 estabeleceu essa conta e seus testes.

Vínculo elegível é o despacho/execução explicitamente associado à tarefa pelas fontes já consultadas no servidor. Não inferir parentesco por número próximo, título, épico compartilhado, pasta, conversa ou coincidência temporal. Execução comprovada vem dos registros de execução ligados ao despacho/tarefa. Mensagens/conversas do dono, do bot ou entre bots podem ser marcos ou atividade conversacional, mas não provam tempo de execução. Espera/inatividade deriva da janela e dos intervalos comprovados segundo a conta da 359; hiato sem prova não deve virar trabalho. Não incluir conversas como intervalo.

A agregação deve deduplicar por identidade estável da execução registrada (run/execução vinculada; nunca por timestamp, duração ou conteúdo da conversa), antes de somar custos ou formar trechos. Intervalos sobrepostos contam uma vez em trabalho/decorrido conforme a 359; agente-horas preserva a soma individual. Custo ausente, inválido ou sem fonte de preço conhecida permanece nulo/ausente, não zero; não estimar nem duplicar custo. A história conserva separadamente começo, fecho e estimativa. O ponto de estimativa exatamente no fecho é elegível; somente `Date.parse(ponto.em) > Date.parse(terminadaEm)` é posterior e excluído da comparação.

Esta folha limita-se aos dados da conta da história e às provas unitárias indicadas. A 375 alterou a árvore e a 380 o cartão: preservar seus contratos atuais. A folha 413 consumirá os estados de execução comprovada, conversação e espera/inatividade; forneça origem/estado no modelo sem criar tela ou função vizinha. Proibido alterar ou usar `src/server/quadro.ts`.

## Behavior
- **B-1** [pedido: "somando tempo e custo das filhas sem duplicação, com indicação de soma"] Agregar execuções somente quando houver vínculo explícito à história por despacho/tarefa e não houver execução própria suficiente; deduplicar pela identidade estável de cada execução antes de calcular tempo e custo. Marcar a procedência como agregada/soma no contrato de dados. Não inferir vínculos.
- **B-2** [pedido: "Sem filhas ou agentes, mostrar sem execução registrada em vez de zero ou comparação."] Sem execução comprovada vinculada, retornar medidas de execução e comparação nulas, nunca zero sintético. Preservar os marcos administrativos e representar explicitamente ausência de execução para a 413.
- **B-3** [pedido: "somando tempo e custo das filhas sem duplicação, com indicação de soma"] Calcular trabalho pela união dos trechos da conta da 359; preservar espera e agente-horas como medidas distintas. Calcular custo apenas a partir das execuções únicas com custo conhecido; custo desconhecido permanece nulo e o estado/procedência permite distinguir parcial/ausente de custo zero real.
- **B-4** [pedido: "Sem filhas ou agentes, mostrar sem execução registrada em vez de zero ou comparação."] Conversas de usuário/bot/entre bots não são execução; espera ou inatividade sem intervalo de trabalho comprovado não conta como execução. Disponibilizar no modelo distinção suficiente entre execução comprovada, conversa e espera/inatividade para a futura 413, sem implementar sua tela ou comportamento vizinho.
- **B-5** [pedido: "Marcar ponto inserido após o fim como dado depois e excluir da comparação."] Ponto estritamente posterior ao fecho é marcado como dado posterior e excluído da comparação; ponto anterior ou exatamente no fecho permanece elegível. Manter valor e timestamp do ponto posterior para exibição.
- **B-6** [pedido: "somando tempo e custo das filhas sem duplicação"] Preservar os resultados existentes da 359 para união, espera e agente-horas, sem alterar sua identidade ou janela de cálculo.

## Bordas
- entrada: história concluída sem despacho/execução comprovada permanece sem medição, não zero (eval_1).
- legado: vínculo explícito próprio ou por despacho usa a conta já estabelecida em `tempoDoGrupo`; marco administrativo continua disponível separadamente (eval_1).
- colisao: execução repetida com a mesma identidade entra uma vez; execuções distintas com intervalos sobrepostos têm trabalho unido uma vez e agente-horas individual preservada (eval_1).
- tempo: ponto antes e no fecho elegível; ponto estritamente depois marcado posterior e fora da comparação (eval_1).
- falha: conversa de bot, conversa entre bots, espera ou inatividade sem execução vinculada não cria execução; custo sem dado confiável é nulo, não zero (eval_1).
- real: n/a — a validação privada com dados reais ocorre após a folha.

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck && npx vitest run tests/unit/tempo-zero.spec.ts tests/unit/agile-arvore.spec.ts tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```
Provas unitárias determinísticas: A-1 cobre soma/deduplicação por identidade, união de intervalos, custo conhecido/ausente e estado sem execução; os testes de fronteira cobrem estimativa antes/no/depois do fecho. Preservar os testes e expectativas já existentes da 359. Não afirmar sucesso por duração de relógio.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck && npx vitest run tests/unit/tempo-zero.spec.ts tests/unit/agile-arvore.spec.ts tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos e unidade curta: A-1 verifica conta/deduplicação e ausência; testes verificam pontos antes, no e depois do fecho e regressão 359"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 110
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/agile/arvore.ts, src/server/contas-tarefas.ts, tests/unit/tempo-zero.spec.ts, tests/unit/agile-arvore.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Otávio | agentspec:architect:genai-architect
- worker: Conta | especialista-dados-ts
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
