---
id: T-20261222-tempo-real-coorte-359
title: "Coorte de tempo real 359 sem ciclo"
titulo: "compartilhar a seleção de Desempenho"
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
  - src/server/metrics.ts
  - src/server/desempenho.ts
  - tests/unit/factory-nas-contas-entrega.spec.ts
  - tests/unit/tempo-real-dados359.spec.ts
creates_paths:
  - src/server/tempo-coorte.ts
source_note: "spec v3 do item 359: /home/leochalhoub/.local/share/factory/specs/359/v3.md"
created: 2026-12-26T23:22:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: "candidato 8e3afb9a; comparação 359 implementada por 1099ddec"
blocked_reason: (none)
security_class: (none)
source_action_item: 359
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T02:40:52Z
evidence_refs:
  - cvg/contracts/359/dados-e-intervalo.md

tests:
  paths:
    - tests/unit/factory-nas-contas-entrega.spec.ts
    - tests/unit/tempo-real-dados359.spec.ts
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-27T02:27:25Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1886d7645c29f59cf7277e16a4826ef8e182c7ba8c083a328f69871658560e22
accepted_tier: 1
accepted_attempt_id: f28e2059-b9b1-4e52-b823-686cf4639b85
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1886d7645c29f59cf7277e16a4826ef8e182c7ba8c083a328f69871658560e22
acceptance_record_digest: sha256:7147511aec5395479c05c77a488c1f426d095f42805a40f214b179deeda61d74
---
Papel: worker coorte | task-architect.

## Pedido do dono
O usuário pediu "Confirme se importação de desempenho.ts por metrics.ts cria ciclo que altera o carregamento da factory" e "O contrato deve pedir seleção compartilhada sem ciclo, manter fonte/medidas de Desempenho e evitar cache global sem limite ou varredura SUM(id) em cada consulta." A implementação de 1099ddec importa `desempenho.ts` por `metrics.ts`; o caminho `metrics.ts -> desempenho.ts -> metrics.ts` é circular e no candidato altera a classificação de factory.

## Goal
Compartilhar a seleção de casos temporais de Desempenho entre `runTree` e `tarefaArquitetura` sem ciclo de módulos; manter o resultado público de Desempenho e a regressão NC-15/NC-17 coberta.

## Context
O snapshot-base `f62298dc` passa NC-15 e NC-17. O candidato `8e3afb9a` falha os dois isoladamente: NC-15 devolve aurora=0, horta=0 e sem-factory=3 (esperado 1, 1 e 1); NC-17 devolve `pedidoEntrega.atual=null` para horta (esperado 120). A diferença de `f62298dc..8e3afb9a` em código se limita a `metrics.ts` e `tarefas.ts`; `factories.ts` não mudou. O candidato adiciona import estático de `desempenho` em `metrics.ts`, enquanto `desempenho.ts` já importa `contaPorFactory` de `metrics.ts`, formando ciclo direto. A suíte `tests/unit/tempo-real-dados359.spec.ts` segue passando no candidato (9 pass, 1 skip), portanto o reparo deve preservar a comparação e eliminar o efeito colateral na carga da Factory.

`desempenho()` é a fonte do recorte por período e Factory; `medidas()` em `src/lib/medidas.ts` é a fonte de estatísticas. A seleção pode ser extraída para módulo compartilhado sem importar `metrics.ts` ou `desempenho.ts` de volta entre si. Não mude a lista pública, nem seus contadores ou filtros.

## Behavior
- **B-1** [pedido: "importação de desempenho.ts por metrics.ts cria ciclo que altera o carregamento da factory"] `metrics.ts` não importa `desempenho.ts`; `desempenho.ts` e os dois consumidores usam seleção compartilhada por módulo que não cria ciclo.
- **B-2** [pedido: "seleção compartilhada sem ciclo"] Preservar o recorte atual de `desempenho()` por período e Factory e os casos da resposta pública; não duplicar predicados.
- **B-3** [pedido: "manter fonte/medidas de Desempenho"] A seleção continua derivada da fonte de Desempenho e mediana, p90 e p99 usam `src/lib/medidas.ts`; a regressão 359 permanece verde.
- **B-4** [pedido: "seleção compartilhada sem ciclo"] NC-15 e NC-17 mantêm suas expectativas originais e passam; não mascarar `null` com fallback para `sem-factory`.
- **B-5** [pedido: "evitar cache global sem limite ou varredura SUM(id) em cada consulta"] Não usar cache global sem limite. Se houver cache, ele precisa ter lifetime por banco, limite ou expiração explícita e invalidação segura; não calcular `SUM(id)` nem varrer IDs em cada consulta para invalidar cache.

## Bordas
- entrada: `desempenho()` compartilha sua seleção com `runTree` e `tarefaArquitetura`. (eval_1)
- legado: `porFactory`, `pedidoEntrega` e as propriedades públicas preservam valores e shape. (eval_1)
- colisao: não formar ciclo direto nem indireto entre `metrics.ts`, `desempenho.ts` e `tarefas.ts`. (eval_1)
- tempo: período/Factory e pares trabalho/espera continuam iguais entre árvore e despacho; medidas vêm de `medidas`. (eval_1)
- falha: sem seleção válida, comparação continua nula; não usar fallback para inflar contagem de `sem-factory`. (eval_1)
- real: os testes rodam sobre as entradas reais do produto com fixtures sintéticas, sem dados privados no repositório. (eval_1)

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/factory-nas-contas-entrega.spec.ts tests/unit/tempo-real-dados359.spec.ts --maxWorkers=1
}
```
Os dois NC devem passar sem alterar suas expectativas, e o teste de comparação 359 deve continuar passando. No candidato `8e3afb9a`, NC-15 e NC-17 dão vermelho observado; a regressão do comparativo já está verde. Este eval não pode ser substituído por assert de import ou existência de campo.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/factory-nas-contas-entrega.spec.ts tests/unit/tempo-real-dados359.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "NC-15/NC-17 recuperam a Factory e a comparação 359 continua verde"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 20
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/metrics.ts, src/server/desempenho.ts, src/server/tempo-coorte.ts, tests/unit/factory-nas-contas-entrega.spec.ts, tests/unit/tempo-real-dados359.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: coorte | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter o módulo compartilhado e as integrações desta folha; manter `desempenho()` e os dois testes NC no estado funcional anterior.

## Observability Hooks
(none)

## Anti-Patterns
- Importar `desempenho.ts` estaticamente em `metrics.ts`.
- Duplicar a seleção de tarefas por período ou Factory.
- Mudar os testes NC para aceitar `sem-factory` ou `null` como resultado esperado.
- Criar memoização global sem limite ou invalidação por `SUM(id)` a cada chamada.
- Reimplementar percentis fora de `src/lib/medidas.ts`.

## Do-Not-Touch
- `src/server/factories.ts`: sua lógica/declaração não mudou entre o snapshot-base e o candidato.
- `src/lib/medidas.ts`: usar o cálculo existente.
- UI, catálogos, arquivos locais do dono e os registros privados de execução.

## Open Questions
(none)
