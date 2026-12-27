---
id: T-20261222-medidor-lido-uma-vez-c2
title: "Medidor lido uma vez"
titulo: "cache de leitura do medidor"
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
  - src/server/etapas.ts
  - tests/unit/etapas-cache.spec.ts
creates_paths: []
source_note: "F18a medidor-lido-uma-vez"
created: 2026-12-27T20:52:08Z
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
accepted_at: 2026-12-27T21:23:55Z
evidence_refs: []

tests:
  paths:
    - tests/unit/etapas-cache.spec.ts
signed_off: true
signed_off_by: supervisor:Davi
signed_off_at: 2026-12-27T21:15:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:08d2686d873aa8b617d4afb6ae4aa037524372e8242ff7af2d9ce18239f745e3
accepted_tier: 1
accepted_attempt_id: ad0295db-f554-4f64-9e79-8ac22458866a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:08d2686d873aa8b617d4afb6ae4aa037524372e8242ff7af2d9ce18239f745e3
acceptance_record_digest: sha256:2f8fd9038db907df4925f3c92e16a099f3bf0c9250e2c57da91d0a3da581427b
---
Papel: worker ciclos | especialista-dados-ts.

## Pedido do dono
- R-4: "a memória usada não deve crescer com o número de cópias além das referências às linhas diferentes".
- "O item 429 pede leitura única dos registros do medidor com saída idêntica, ordem preservada, regra sem git e invalidação quando o arquivo muda ou some."
- **P1** · Leo, 23/12/2026, com foto da aba Factories vazia: "acontece bastante isso no site, já te pedi para resolver"
- **P2** · Leo, 27/12/2026, chat do Professor: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"

## Ciclo anterior

- causa: A prova não distinguia o cache canônico de um cache de texto cru.
- correcao: Cada arquivo só guarda referências ao mapa comum. Nunca reter o resultado do split nem chaves que são fatias da string do arquivo. Copiar a chave canônica para armazenamento próprio, por exemplo Buffer.from(linha).toString(). Remover linhas canônicas sem referência. Passar A-3/R-4.
- skill: especialista-dados-ts

## Goal
Reduzir o custo de leitura e interpretação dos registros do medidor em chamadas repetidas, mantendo a resposta do site e atualizando-a quando arquivos mudarem.

## Context
- Dentro: `ciclosDoMedidor` em `src/server/etapas.ts` e `tests/unit/etapas-cache.spec.ts`.
- Fora: modificar `desempenho.ts`, `tipos.ts`, `agile/arvore.ts` e `spec.ts`; inspecionar esses consumidores para verificar que recebem a mesma saída.

## Behavior
- **B-1** [pedido: "saída idêntica"] Given arquivos de medidor com ciclos válidos e duplicados, when `ciclosDoMedidor` retorna os ciclos, then valores e ordem seguem iguais ao comportamento atual, com desempate pela linha de fim mais recente e maior número de campos.
- **B-2** [pedido: "ordem preservada, regra sem git"] Given cópias dos registros em repositórios com git e sem git, when a lista é montada, then fontes com git têm precedência e a cópia sem git não duplica folha/hora que já veio de uma fonte com git.
- **B-3** [pedido: "leitura única"] Given arquivos inalterados e conteúdo de linha repetido entre cópias, when `ciclosDoMedidor` é chamado novamente, then cada arquivo inalterado não é relido e cada linha de conteúdo distinto é interpretada uma vez.
- **B-4** [pedido: "invalidação quando o arquivo muda ou some"] Given um arquivo de medidor que cresceu ou foi substituído, when `ciclosDoMedidor` é chamado em seguida, then ciclos novos ou alterados aparecem imediatamente sem reutilizar o conteúdo antigo.
- **B-5** [pedido: "a memória usada não deve crescer com o número de cópias além das referências às linhas diferentes"] Given arquivos atuais com linhas repetidas, alteradas ou removidas, when o cache de `ciclosDoMedidor` é inspecionado após atualizar a lista, then cada entrada por arquivo retém somente referências às linhas canônicas compartilhadas, sem strings cruas, buffers ou cópias da origem; a inspeção confirma que linhas canônicas sem referências de arquivos atuais também foram descartadas.
- **B-6** [pedido: "saída idêntica"] Given consumidores em `desempenho.ts`, `tipos.ts`, `agile/arvore.ts` e `spec.ts`, when usam os ciclos da função, then observam a saída atual sem que esses arquivos precisem ser modificados.

## Bordas
- entrada: arquivos vazios ou linha quebrada são ignorados como hoje (eval_1).
- legado: resposta de chamadas repetidas preserva saída e ordem anterior (eval_1).
- colisao: conteúdo igual em cópias é interpretado uma vez e mantém precedência sem git (eval_1).
- tempo: repetição com arquivos inalterados não relê os registros (eval_1).
- falha: leitura de arquivo ausente/ilegível não impede processar os outros (eval_1).
- real: validar saída em fixture integrada que inclui cópia com git e sem git (eval_1).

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
  npx vitest run tests/unit/etapas-cache.spec.ts --maxWorkers=2 2>&1 | tail -80
}
```

A prova compara saída e ordem, conta leituras e interpretações, exerce invalidação de conteúdo e remoção, e confirma compatibilidade com a cobertura focal existente.

## Success Criteria
```bash
eval_1() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/etapas-cache.spec.ts --maxWorkers=2 2>&1 | tail -80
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

## Rollback Plan
Reverter a invalidação e o reaproveitamento de leituras se alterarem a lista ou a ordem observada; manter as provas de saída anteriores.

## Observability Hooks
(none)

## Anti-Patterns
- Usar tamanho e mtime como única prova de identidade se conteúdo alterado puder escapar da invalidação.
- Usar duração de relógio como prova determinística de correção.
- Afrouxar asserts de valores ou ordem para verificar apenas existência.
- Reter cópias removidas ou estado global sem invalidação.

Do-Not-Touch
- `src/server/desempenho.ts`, `src/server/tipos.ts`, `src/server/agile/arvore.ts` e `src/server/spec.ts`: validar compatibilidade, sem mudança nesta folha.
- Nenhum arquivo de dados privados.

## Open Questions
(none)

## Papéis
- supervisor: Davi | agentspec:architect:genai-architect
- worker: ciclos | especialista-dados-ts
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
