---
id: T-20261222-medidor-lido-uma-vez
title: "Medidor lido uma vez"
titulo: "cache de leitura do medidor"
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
  - src/server/etapas.ts
  - tests/unit/etapas-cache.spec.ts
creates_paths: []
source_note: "F18a medidor-lido-uma-vez"
created: 2026-12-27T20:41:05Z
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
    - tests/unit/etapas-cache.spec.ts
    - tests/unit/etapas.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker ciclos | especialista-dados-ts.

## Pedido
- **P1** · Leo, 23/12/2026, com foto da aba Factories vazia: "acontece bastante isso no site, já te pedi para resolver"
- **P2** · Leo, 27/12/2026, chat do Professor: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"

## Objetivo
Reduzir o custo de leitura e interpretação dos registros do medidor em chamadas repetidas, mantendo a resposta do site e atualizando-a quando arquivos mudarem.

## Escopo
- Dentro: `ciclosDoMedidor` em `src/server/etapas.ts` e `tests/unit/etapas-cache.spec.ts`.
- Fora: modificar `desempenho.ts`, `tipos.ts`, `agile/arvore.ts` e `spec.ts`; inspecionar esses consumidores para verificar que recebem a mesma saída.

## Requisitos
- **B-1** [pedido: "a lista de ciclos deve ser idêntica à de hoje"] A saída de `ciclosDoMedidor` mantém valores e ordem atuais, deduplicação por projeto, folha e hora e escolha por fim mais recente e, no empate, maior número de campos.
- **B-2** [pedido: "a mesma ordem e com a mesma regra de cópia sem git"] Arquivos de repositórios com git são considerados primeiro; cópias sem git não duplicam folha/hora já fornecida por git.
- **B-3** [pedido: "Um registro que não mudou desde a última leitura não deve ser lido de novo"] Arquivos inalterados não são relidos em chamadas seguintes, e linhas idênticas em cópias são interpretadas uma vez por conteúdo distinto.
- **B-4** [pedido: "Registro que cresceu, foi trocado ou sumiu deve valer já na chamada seguinte"] Crescimento, substituição e remoção refletem-se na próxima chamada, removendo também os ciclos do arquivo ausente.
- **B-5** [pedido: "a memória usada não deve crescer com o número de cópias além das referências às linhas diferentes"] Memória retida é proporcional a referências de arquivos atuais e linhas distintas; arquivos removidos e linhas sem uso são esquecidos.
- **B-6** [pedido: "A lista de ciclos deve ser idêntica à de hoje"] Consumidores em `desempenho.ts`, `tipos.ts`, `agile/arvore.ts` e `spec.ts` observam a mesma saída sem alteração própria.

## Bordas
- ordem: [pedido: "na mesma ordem"] chamadas repetidas preservam valores, ordem e precedência que o comportamento atual determina.
- sem_git: [pedido: "com a mesma regra de cópia sem git"] cópias sem git não duplicam registros já lidos de fontes com git.
- leitura: [pedido: "não deve ser lido de novo"] múltiplas cópias idênticas e repetição da chamada contam leituras e interpretações pelo conteúdo distinto.
- invalidação: [pedido: "cresceu, foi trocado"] apêndice, alteração ou substituição surge na chamada seguinte sem manter a leitura antiga.
- remoção: [pedido: "ou sumiu"] arquivo removido não contribui ciclos nem fica retido na memória.
- consumidores: [pedido: "lista de ciclos deve ser idêntica"] saídas percebidas pelos quatro consumidores citados permanecem iguais.

## Critérios de aceite
- **A-1.** Duas chamadas com os mesmos dados devolvem listas iguais, com os mesmos valores e ordem; a cópia sem git mantém a precedência atual.
- **A-2.** Três cópias com conteúdo igual e uma chamada contam uma leitura por cada arquivo físico; a interpretação ocorre uma vez por linha distinta entre todos os arquivos. A segunda chamada com arquivos inalterados não faz novas leituras nem interpretações.
- **A-3.** Acrescentar linha, alterar ou substituir arquivo atualiza a próxima chamada; remover arquivo elimina seus ciclos e o teste confirma que suas referências e conteúdo não permanecem retidos no cache.
- **A-4.** Casos atuais de etapas seguem verdes e consumidores preservam a saída. Medida de CPU em pares antes/depois é evidência auxiliar, não critério de correção.

## eval_1
```bash
eval_1() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/etapas-cache.spec.ts tests/unit/etapas.spec.ts --maxWorkers=2 2>&1 | tail -80
}
```

A prova compara saída e ordem, conta leituras e interpretações, exerce invalidação de conteúdo e remoção, e confirma compatibilidade com a cobertura focal existente.

## Success Criteria
```bash
eval_1() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/etapas-cache.spec.ts tests/unit/etapas.spec.ts --maxWorkers=2 2>&1 | tail -80
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Leitura e interpretação deduplicadas com saída, ordem, precedência e invalidação preservadas"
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
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: [src/server/etapas.ts, tests/unit/etapas-cache.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Davi | agentspec:task-architect
- worker: ciclos | especialista-dados-ts
- juiz: (a definir)

## Rollback Plan
Reverter a invalidação e o reaproveitamento de leituras se alterarem a lista ou a ordem observada; manter as provas de saída anteriores.

## Observability Hooks
(none)

## Anti-Patterns
- Usar tamanho e mtime como única prova de identidade se conteúdo alterado puder escapar da invalidação.
- Usar duração de relógio como prova determinística de correção.
- Afrouxar asserts de valores ou ordem para verificar apenas existência.
- Reter cópias removidas ou estado global sem invalidação.

## Do-Not-Touch
- `src/server/desempenho.ts`, `src/server/tipos.ts`, `src/server/agile/arvore.ts` e `src/server/spec.ts`: validar compatibilidade, sem mudança nesta folha.
- Nenhum arquivo de dados privados.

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
