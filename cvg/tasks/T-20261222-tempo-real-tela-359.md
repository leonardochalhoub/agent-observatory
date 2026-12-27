---
id: T-20261222-tempo-real-tela-359
title: "Tempo real tela 359"
titulo: "cabecalho e exportacao"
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
  - src/components/BaixarImagem.tsx
  - src/app/globals.css
  - src/i18n/arquitetura.json
  - src/i18n/foto.json
  - src/i18n/detalhe.json
  - src/server/contas-tarefas.ts
  - src/server/metrics.ts
  - src/server/tarefas.ts
  - tests/e2e/tempo-real-cabecalho.spec.ts
  - tests/e2e/tempo-real-png.spec.ts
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/tempo-real-cabecalho.spec.ts
    - tests/e2e/tempo-real-png.spec.ts
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-26T18:27:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9b6325a3c46acc0d5961d29604a99c90078582c10537c23b1425a0ea5b64a961
---
Papel: worker painel-tempo | especialista-telas.

## Pedido do dono
Na spec 359 v3, o dono pediu "eu quero saber início real, quantidade de pausas, com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"; também pediu "tempo em espera, tempo de processamento/trabalho" e "data do último reinício, com outro i pequenininho ao lado, com as datas e horários utc-3 dos reinícios".

## Context
A spec 359 v3 registra o caso em que a imagem do despacho lê o início do Orca e a duração de outro intervalo. O resumo tempo está disponível na árvore e nos despachos.

## Goal
O comando rápido fornecido ao executor roda apenas eval_1 e deve passar na base. Implemente B-1 a B-7 mesmo se esse comando estiver verde. O laço executa eval_2 depois das alterações e verifica TR-1/TR-2. A ausência de permissão para o executor rodar Playwright diretamente não impede a implementação. Use a saída do teste rápido para a regressão unitária e deixe a prova de navegador para o laço.
Concluir a segunda folha da tarefa 359: apresentar o cabeçalho temporal coerente e a exportação legível na execução e na tarefa, reutilizando resumo comum e agrupamento existente.

## Behavior
- **B-1** [pedido: "eu quero saber início real"] A execução mostra pedido em separado, primeiro início do trabalho do grupo e fim/atualização do mesmo grupo; decorrido respeita esses extremos e preserva custo, tokens e equipe. Um teste sintético falha na base quando um turno recente é confundido com o início da sessão.
- **B-2** [pedido: "quantidade de pausas, com um i pequeniniho ao lado"] Cabeçalho e PNG exibem trabalho, espera, pausas e último reinício a partir de dados sintéticos com evidência; card lista hiato, duração e motivo, usa “sem registro” quando falta cobertura e liga à aba Desempenho pelo mesmo grupo.
- **B-3** [pedido: "tempo em espera, tempo de processamento/trabalho"] A tela e PNG compartilham resumo temporal, preservam medidas legadas, unem trabalho paralelo, contam comando longo ativo e mostram agente-horas em separado. Fixture não contém dados do dono.
- **B-4** [pedido: "com outro i pequenininho ao lado, com as datas e horários utc-3 dos reinícios"] Ajuda abre em ponteiro e foco, fixa em clique e fecha com Escape; lista reinícios do mais recente ao mais antigo com UTC−3 e mudança de dia.
- **B-5** [pedido: "eu quero saber início real, quantidade de pausas, com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"] No grupo de tarefa usa fotoDoDespacho e no run usa Graph; imagens e tela exibem os mesmos valores e notas legíveis lado a lado. Comparação segue os cortes de amostra 7/8/19/20 e medidas/grupo de Desempenho.
- **B-6** [pedido: "eu quero saber início real, quantidade de pausas, com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"] Conferir desenho da spec v3 em 1272 × 649 e os três idiomas, sem overflow; interações operáveis por teclado.
- **B-7** [pedido: "eu quero saber início real"] IA-4 cobre cabeçalho temporal do PNG e metadados, IA-6 cobre cabeçalho de execução e IA-11 cobre cabeçalho de despacho; corrigir o teste antigo contraditório que compara início de despacho com duração do grupo.

## Bordas
- entrada: run simples, grupo com turnos e despacho com tempo próprio (eval_2)
- legado: custo, tokens, equipe e duração legada continuam visíveis (eval_2)
- colisao: dois workers paralelos não aumentam pausas (eval_2)
- tempo: data UTC−3 atravessa meia-noite e reinícios em ordem decrescente (eval_2)
- falha: sem cobertura temporal mostra “sem registro” (eval_2)
- real: n/a — a fixture é sintética e não inclui dados reais ou do dono
- vazio: sem evidência temporal, mostra “sem registro” sem inventar zero ou pausa.
- limite: início/fim e duração não excedem a janela, ativo atualiza até agora.
- paralelo: intervalos sobrepostos unidos; agente-horas podem exceder janela.
- falha: hiato sem pergunta aberta é espera sem causa; sem cobertura é “sem registro”.
- idioma: português, inglês e espanhol, datas no fuso UTC−3.
- teclado: foco abre, clique fixa, Escape fecha e foco retorna.

## eval_1
```bash
eval_1() {
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```
Provar funções e unidades do resumo temporal com fixture sintética sem dados do dono.

## eval_2
```bash
eval_2() {
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts tests/e2e/tempo-real-png.spec.ts --grep "TR-1|TR-2" --workers=1
}
```
Provar cabeçalho, notas visíveis, metadados PNG e teclado em 1272 × 649.

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: painel-tempo | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-real-cabecalho.spec.ts tests/e2e/tempo-real-png.spec.ts --grep "TR-1|TR-2" --workers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Resumo temporal sintético"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
  - id: eval_2
    description: "Cabeçalho e PNG com dados de resumo temporal"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 60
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
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
