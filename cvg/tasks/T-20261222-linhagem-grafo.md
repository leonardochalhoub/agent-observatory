---
id: T-20261222-linhagem-grafo
title: "Grafo interativo de linhagem"
titulo: "Linhagem por tabela e coluna"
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
  - src/components/Linhagem.tsx
  - src/components/linhagem.css
  - src/i18n/linhagem.json
  - tests/unit/linhagem.spec.ts
  - tests/unit/grafo-raiz-juiz.spec.ts
  - tests/e2e/linhagem.spec.ts
creates_paths:
  - tests/e2e/linhagem-grafo.spec.ts
source_note: "F18a linhagem-grafo"
created: 2026-12-27T21:04:58Z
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
accepted_at: 2026-12-27T22:27:09Z
evidence_refs: []

tests:
  paths:
    - tests/unit/linhagem.spec.ts
    - tests/unit/grafo-raiz-juiz.spec.ts
    - tests/e2e/linhagem.spec.ts
    - tests/e2e/linhagem-grafo.spec.ts
signed_off: true
signed_off_by: supervisor:Heitor
signed_off_at: 2026-12-27T21:59:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:64c5f2227b220352d0b923ec203f09386ccea57f0c2593534585b7658a6b4a25
accepted_tier: 1
accepted_attempt_id: f6706f29-5d38-45fb-922e-d5b2e99fd763
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:64c5f2227b220352d0b923ec203f09386ccea57f0c2593534585b7658a6b4a25
acceptance_record_digest: sha256:56195de831524fd5eacf067071cfd76668b573b4645d128bc080cd67776f2acd
---
Papel: worker Bia | especialista-telas.

## Pedido do dono
- **P1** · Leo, 27/12/2026, chat do Professor: "a linhagem não está legal, está feia. [Bot: Designer](bot:6f180c3d-3039-4558-932a-0007678f1829) ajude a melhorar, chame outros bots se precisar. Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"
- **P2** · Leo, 27/12/2026, chat do Professor: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"

## Goal
Na rota atual de Linhagem, permitir que a pessoa escolha uma tabela e coluna e veja o fluxo comprovado de valores num grafo com origens à esquerda, tabela focada no centro e destinos à direita; oferecer a lista equivalente e navegação para outros focos e retorno ao início.

## Context
A página atual usa `src/components/Linhagem.tsx`, `src/components/linhagem.css`, `src/server/linhagem.ts` e `src/i18n/linhagem.json`. O servidor já lê esquema, catálogo e mapa. Preservar o caminho de rota e os dados atuais. A amostra `/home/leochalhoub/.local/share/agent-observatory-specs/amostras/revisao-2-linhagem.html` orienta o CSS e a composição: cartão de grafo, três faixas, nós de tabela e campos, caminhos visuais por coluna, controles de foco, alternância grafo/lista, resumo de formação e responsividade. Usar o desenho como referência visual, sem copiar marca ou logo do Databricks e sem inventar dados.

## Behavior
- **B-1** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] Mostrar o foco no centro, origens à esquerda e destinos à direita, com ligações entre as colunas comprovadas pelo mapa.
- **B-2** [pedido: "a linhagem não está legal, está feia. [Bot: Designer](bot:6f180c3d-3039-4558-932a-0007678f1829) ajude a melhorar, chame outros bots se precisar. Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] Selecionar uma coluna destaca somente seu caminho comprovado nos dois sentidos e apresenta uma frase inteligível sobre como o valor é formado; seleção sem prova informa essa condição sem desenhar ligação presumida.
- **B-3** [pedido: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"] Permitir trocar tabela em foco e voltar ao foco inicial usando ponteiro, toque e teclado, com foco visível e controles acessíveis.
- **B-4** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] Manter alternância para lista equivalente; grafo e lista exibem os mesmos nomes e a mesma contagem de ligações atuais.
- **B-5** [pedido: "implantar com qualidade 100% da revisão 2"] A tabela com mais colunas e a tabela mais ligada permanecem legíveis a 390 px e 1272 px, sem cortes de texto ou linhas sobre texto, em pt, es e en, em tema claro e escuro.

## Bordas
- entrada: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_1) Os testes unitários conferem a integridade do catálogo e do mapa usados para compor o grafo (A-1).
- legado: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_2) Catálogo, mapa e lista preservam nomes e contagem de relações existentes (A-3).
- colisao: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_2) Ao selecionar coluna, só seu caminho comprovado fica destacado; trocar foco e reiniciar atualiza o caminho (A-2).
- tempo: [pedido: "implantar com qualidade 100% da revisão 2"] (eval_2) As tabelas maiores cabem em 390 e 1272 px nos idiomas cobertos sem corte ou sobreposição (A-4).
- falha: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_2) Coluna sem prova não produz ligação presumida; a navegação por mouse e teclado cobre a mudança de foco (A-2).
- real: [pedido: "implantar com qualidade 100% da revisão 2"] n/a — capturas claro/escuro no computador e celular e nota 9+ do Designer são revisão visual após a entrega (A-5).

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  timeout 120s npx vitest run tests/unit/linhagem.spec.ts tests/unit/grafo-raiz-juiz.spec.ts --maxWorkers=1 && timeout 120s npx tsc --noEmit
}
```
A execução usa testes unitários já existentes pertinentes e `tsc`, com limite total de dois minutos. Deve confirmar integridade do mapa, comportamento/estrutura de linhagem e tipos sem editar ou criar testes.

## eval_2
```bash
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/linhagem-grafo.spec.ts tests/e2e/linhagem.spec.ts --grep "A-1|A-2|A-3|A-4|LN-1|LN-2|LN-3|LN-4|LN-6" --workers=1
}
```
Compilar antes de iniciar Playwright, fora de flock. Usar o novo `tests/e2e/linhagem-grafo.spec.ts` e somente os casos pertinentes explicitamente filtrados de `tests/e2e/linhagem.spec.ts`; excluir o caso de parecer/modelo LN-5. Os testes devem verificar catálogo e ligações, interação por mouse/teclado, paridade, dimensões/idiomas e evidência visual requerida.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  timeout 120s npx vitest run tests/unit/linhagem.spec.ts tests/unit/grafo-raiz-juiz.spec.ts --maxWorkers=1 && timeout 120s npx tsc --noEmit
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/linhagem-grafo.spec.ts tests/e2e/linhagem.spec.ts --grep "A-1|A-2|A-3|A-4|LN-1|LN-2|LN-3|LN-4|LN-6" --workers=1
}
```

- A-1: para cada tabela do catálogo, as ligações do grafo são iguais às do mapa, nos dois sentidos.
- A-2: escolher coluna, trocar o foco e reiniciar, por clique e só por teclado.
- A-3: grafo e lista mostram os mesmos nomes e a mesma contagem.
- A-4: a maior tabela e a mais ligada, a 390 e 1272 px, em pt, es e en, sem corte ou sobreposição.
- A-5: com o catálogo real, fotos claro e escuro no computador e no celular; Designer dá nota 9 ou mais.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Testes unitários existentes pertinentes e tsc, cada comando com timeout de 120s e limite combinado de dois minutos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
    timeout_sec: 120
    combined_timeout_sec: 120
  - id: eval_2
    description: "Build antes de Playwright; casos e2e de grafo e linhagem filtrados explicitamente passam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 130
  sandbox_type: host
  output_artifacts: [src/components/Linhagem.tsx, src/components/linhagem.css, src/i18n/linhagem.json, tests/e2e/linhagem-grafo.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
eval_2
```

## Open Questions
(none)

## Papéis
- supervisor: Heitor | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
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
