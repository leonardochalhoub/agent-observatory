---
id: T-20261222-tempo-real-detalhes-359-c2
title: "Detalhes tempo real 359"
titulo: "detalhes e comparacao"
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
  - src/components/RunTabs.tsx
  - src/app/tarefas/[numero]/page.tsx
  - src/components/Graph.tsx
  - src/components/foto.ts
  - src/server/desempenho.ts
  - src/app/globals.css
  - src/i18n/arquitetura.json
  - src/i18n/foto.json
  - src/i18n/desempenho.json
  - src/server/contas-tarefas.ts
  - src/server/metrics.ts
  - src/server/tarefas.ts
creates_paths: []
source_note: "F18a tempo-real-tela-359"
created: 2026-12-26T18:13:52Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: 359
tracker_ref: specs/359/v3.md
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T19:24:50Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-26T19:11:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3ba25a8b5d4879f8b240fdf0fd3b59635435e70ab016c1744ccf9b60b70a1d77
accepted_tier: 1
accepted_attempt_id: 1c91f7f7-7378-4357-9fdb-52c1adab8972
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3ba25a8b5d4879f8b240fdf0fd3b59635435e70ab016c1744ccf9b60b70a1d77
acceptance_record_digest: sha256:847bb11d95d2254cb7daabd4fbc327ac15799f3cf45031253bcb3ff223ce20a4
---
Papel: worker painel-detalhes | task-architect.

## Pedido do dono
Na spec 359 v3, o dono pediu "eu quero saber início real, quantidade de pausas, com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"; também pediu "tempo em espera, tempo de processamento/trabalho" e "data do último reinício, com outro i pequenininho ao lado, com as datas e horários utc-3 dos reinícios"; a spec também registra "interligando isso com a questão da Perfomance" e identifica o destino como "página da execução e imagem exportada".

## Ciclo anterior

- causa: A tentativa xhigh provou PNG e comparação simulada, mas o botão de reinícios intercepta o de pausas.
- correcao: Preservar o código do executor, corrigir a sobreposição e alimentar a comparação com o recorte do Desempenho.
- skill: especialista-telas

## Goal
O código preservado do executor já passa TR-4 e TR-5. TR-3 falha porque o alvo de reinícios cobre o alvo de pausas em 1272 × 649. Corrija o encaixe e preserve os alvos acessíveis. O comparativo deve vir de dados reais do recorte do Desempenho, sem chamada da rotina pesada da aba a cada execução: compartilhe o cálculo de medidas e o recorte por Factory e período. O link da aba aceita tarefa, conforme Desempenho.tsx. Valide tratamento de grupo sem cobertura. Localize o motivo sem registro em todos os idiomas.
Completar o resumo temporal de execução e despacho com trabalho unido, espera, pausas classificadas, agente-horas, reinícios e comparação de desempenho; a imagem deve refletir esses mesmos valores.

## Context
`runTree.tempo` e `DespachoArquitetura.tempo` já fornecem extremos, trabalho, espera, pausas e reinícios. O desenho de execução vive em Graph/RunTabs, o de tarefa usa `fotoDoDespacho` em `src/app/tarefas/[numero]/page.tsx`, e o PNG usa `src/components/foto.ts`. Desempenho tem de usar o grupo e as medidas existentes. F4 define o caso sintético: janela do despacho 17:18:47Z–17:18:58.941Z (11,941 s), enquanto as execuções associadas duram 13 h 54 min 57,448 s; o teste visual atual usa uma janela arredondada de 11 s e duração de 230 s para manter asserts claros.

## Behavior
- **B-1** [pedido: "tempo de processamento/trabalho"] Unir intervalos de trabalho concorrentes antes de somar, apresentar espera e uma linha distinta de agente-horas; agente-horas pode superar o decorrido. Fixture: trabalhos sobrepostos totalizam uma união menor que a soma por agente.
- **B-2** [pedido: "quantidade de pausas, com um i pequeniniho ao lado"] Mostrar contagem de pausas e detalhes com início/fim, duração e motivo; pergunta aberta classifica espera pelo dono e hiato desconhecido mostra “sem registro”.
- **B-3** [pedido: "interligando isso com a questão da Perfomance"] Linkar para `/desempenho` no recorte de mesmo grupo; para 7 casos omitir comparação, em 8 e 19 mostrar razão/mediana e contagem, em 20 mostrar mediana, p90, p99 e contagem usando as medidas existentes.
- **B-4** [pedido: "data do último reinício, com outro i pequenininho ao lado, com as datas e horários utc-3 dos reinícios"] Exibir reinícios em UTC−3 do mais recente para o mais antigo, incluindo mudança de dia, com instante mais recente destacado.
- **B-5** [pedido: "com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"] Controles de ajuda abrem em hover e foco, fixam no clique, fecham com Escape e devolvem foco; alvo e nome acessíveis.
- **B-6** [pedido: "página da execução e imagem exportada"] Tela e PNG exportam os mesmos valores e motivos, com notas legíveis; TR-5 lê os valores do grupo na renderização e nos metadados. Na cena 1272 × 649 não há corte nem sobreposição.

## Bordas
- entrada: paralelo, hiatos com pergunta aberta e causa desconhecida (eval_1)
- legado: custo, tokens, equipe e duração legada seguem intactos (eval_2)
- colisao: união paralela conta uma vez, agente-horas soma cada agente (eval_1)
- tempo: UTC−3 cruza meia-noite e reinícios descem por instante (eval_2)
- falha: cobertura ausente vira “sem registro”, nunca zero inferido (eval_1)
- real: n/a — fixture sintética; não usar dados reais ou do dono

## eval_1
```bash
eval_1() {
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```
O teste rápido inclui a expectativa vermelha `agenteHorasMs` no resumo real de `runTree`; TR-3 mantém pausas/reinícios dentro do intervalo 25/12 22:00Z–26/12 17:30:20.876Z, com 10 min de trabalho e 19 h 20 min de espera.

## eval_2
```bash
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts tests/e2e/tempo-real-png.spec.ts --grep "TR-3|TR-4|TR-5" --workers=1
}
```
Executar tela a 1272 × 649; TR-4 usa um fixture mutável sem `route.fetch` e testa 7/8/19/20 com mediana 5 min, p90 7 min e p99 9 min 30 s; TR-5 cobre valores visíveis e metadados do PNG. TR-3 cobre link, motivos, hover/foco/clique/Escape e reinícios em ordem UTC−3 através da virada de dia.

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: painel-detalhes | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts tests/e2e/tempo-real-png.spec.ts --grep "TR-3|TR-4|TR-5" --workers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "agente-horas separado no resumo temporal"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
  - id: eval_2
    description: "Detalhes e PNG de resumo temporal"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [tests/unit/tempo-real-dados359.spec.ts, tests/e2e/tempo-real-cabecalho.spec.ts, tests/e2e/tempo-real-png.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Rollback Plan
Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- Não duplicar cálculos de atividade, união ou medidas de Desempenho.
- O laço aplica o contrato em código de produto após os testes vermelhos.

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`.

## Open Questions
(none)
