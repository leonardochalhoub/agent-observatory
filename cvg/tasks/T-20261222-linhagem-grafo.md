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
creates_paths: []
source_note: "F18a linhagem-grafo"
created: 2026-12-27T20:56:12Z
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
    - tests/unit/linhagem.spec.ts
    - tests/unit/grafo-raiz-juiz.spec.ts
    - tests/e2e/linhagem.spec.ts
    - tests/e2e/linhagem-grafo.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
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
- **B-1** [pedido literal: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] Mostrar o foco no centro, origens à esquerda e destinos à direita, com ligações entre as colunas comprovadas pelo mapa.
- **B-2** [pedido literal: "a linhagem não está legal, está feia"] Selecionar uma coluna destaca somente seu caminho comprovado nos dois sentidos e apresenta uma frase inteligível sobre como o valor é formado; seleção sem prova informa essa condição sem desenhar ligação presumida.
- **B-3** [pedido literal: "pode continuar tudo automaticamente sem mim"] Permitir trocar tabela em foco e voltar ao foco inicial usando ponteiro, toque e teclado, com foco visível e controles acessíveis.
- **B-4** [pedido literal: "Eu quero a linhagem gráfica"] Manter alternância para lista equivalente; grafo e lista exibem os mesmos nomes e a mesma contagem de ligações atuais.
- **B-5** [pedido literal: "implantar com qualidade 100% da revisão 2"] A tabela com mais colunas e a tabela mais ligada permanecem legíveis a 390 px e 1272 px, sem cortes de texto ou linhas sobre texto, em pt, es e en, em tema claro e escuro.

## Bordas
- **dados** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_2) Para cada tabela real do catálogo, comparar ligações do grafo com o mapa nos dois sentidos (A-1).
- **seleção** [pedido: "Eu quero a linhagem gráfica"] (eval_2) Selecionar coluna, trocar foco e reiniciar por clique e somente teclado; caminho selecionado e frase acompanham estado (A-2).
- **paridade** [pedido: "Eu quero a linhagem gráfica"] (eval_2) Lista e grafo correspondem em nomes e contagem, sem duplicar nem omitir relação (A-3).
- **volume** [pedido: "implantar com qualidade 100% da revisão 2"] (eval_2) Renderizar a maior tabela e a mais ligada em 390 e 1272 px, nos três idiomas; verificar texto integral e sobreposição (A-4).
- **fidelidade** [pedido: "implantar com qualidade 100% da revisão 2"] (eval_2) A tela usa catálogo real; as capturas claro/escuro em computador/celular e nota do Designer 9+ são verificação visual após entrega (A-5).
- **sem prova** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_2) Coluna sem origem comprovada não ganha aresta inferida; o teste de ligações compara com o mapa atual.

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
    verifies: []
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

## Papéis
- supervisor: Heitor | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter apenas os arquivos dentro do contrato deste corpo se o grafo divergir do mapa, quebrar a navegação/lista ou falhar critérios de responsividade; manter a rota e o catálogo que já funcionam.

## Observability Hooks
(none)

## Anti-Patterns
- Alterar a rota ou trocar o catálogo/mapa atual por dados escritos à mão.
- Desenhar ligação sem prova no mapa, ou mudar contagens para facilitar a apresentação.
- Desalinhar a lista equivalente do grafo.
- Copiar marca, logo ou interface proprietária do Databricks.
- Cortar rótulos, sobrepor arestas ao texto ou remover acessibilidade de teclado.

## Do-Not-Touch
- `src/app/linhagem/page.tsx`: preservar a rota e integração atual.
- `src/server/linhagem.ts`: preservar leitura do esquema, catálogo e mapa.
- `src/lib/idioma.ts`, fontes do banco, demais rotas e arquivos fora do contrato.
- Nenhum arquivo com dados privados.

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
