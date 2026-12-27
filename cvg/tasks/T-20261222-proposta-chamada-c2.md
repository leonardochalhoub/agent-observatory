---
id: T-20261222-proposta-chamada-c2
title: "Chamada isolada da proposta 395"
titulo: "proposta Agile"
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
  - src/server/agile/proposta.ts
  - tests/unit/proposta-chamada-395.spec.ts
creates_paths:
  - src/app/api/agile/proposta/route.ts
source_note: "F18a proposta-chamada-c2"
created: 2026-12-27T09:53:26Z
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
    - tests/unit/proposta-chamada-395.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker chamada | especialista-dados-ts.

## Pedido do dono
P1 · Leo, 27/12/2026, chat do Professor: "vai trazer Specs, e se uma spec tiver tarefas grande demais para serem apenas Histórias ou Sub-Histórias, a AI ajuda a decidir Quais Épicos podem ser criados, em que ordem, para executar as tarefas de forma ótima." R-6, literalmente: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado; **NÃO DEVE** abrir agente do Orca nem pedir chave paga nova." D-4: "texto pedindo para o modelo ignorar ordens não é proteção; a proteção é ele não ter ferramenta."

## Goal
Ligar a rota POST à execução sem ferramentas da proposta, com limites explícitos de origem, JSON e tamanho, sem alterar tela nem persistir proposta. Entrada aceita somente `{ spec }`; catálogo vem da árvore no servidor, projetado para `CatalogoAgile` (`id`, `titulo`, `resumo`), e a função `proporDecomposicao` valida a saída antes de responder.

## Context
P1 assentou `proporDecomposicao(input, executar)` em `src/server/agile/proposta.ts`: recebe `PedidoSimulado` com spec e catálogo e um `Executar`, confere `RespostaSimulada`, e produz `ResultadoProposta`, inclusive erros tipados sem expor mensagem da execução. O executor concreto precisa adaptar a resposta estruturada da CLI à forma `{ itens }` e encaminhá-la a essa validação. Catálogo é exclusivamente servidor; não enviar conteúdo do catálogo em logs, erros ou diagnóstico.

A chamada permitida é `execFile` (sem shell e sem Orca), Claude Code 2.1.358, cwd temporário vazio, ambiente explícito mínimo de login (HOME, PATH, USER, LOGNAME, LANG), spec apenas em stdin, configuração de projeto e despachos desabilitados. Corrigir TS2769 na chamada `execFile` em `src/server/agile/proposta.ts`: Next/Node exige o tipo `NodeJS.ProcessEnv` para a opção `env`; fazer `ambiente(): NodeJS.ProcessEnv` e montar `const env: NodeJS.ProcessEnv = {}` somente copiando os cinco nomes permitidos, sem espalhar `process.env` nem adicionar chaves. O ambiente transmitido continua contendo somente HOME, PATH, USER, LOGNAME e LANG quando definidos. Argumentos: `-p`, `--safe-mode`, `--tools` vazio, `--strict-mcp-config` sem servidores, `--setting-sources` vazio, `--system-prompt` de gestão de projetos, `--json-schema` explícito da proposta, `--model haiku`, `--effort high`, `--output-format json`, `--no-session-persistence`. Versão ensaiada retornou `claude-haiku-5-5`. Não tentar modo menos isolado quando falhar.

## Behavior
- **R-6** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] A chamada satisfaz essas condições e não abre agente do Orca nem pede chave paga nova. (eval_1)
- **D-4** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Texto de spec hostil permanece entrada não confiável; isolamento por ausência de ferramentas é a proteção. (eval_1)
- **B-1** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] A execução usa `execFile` sem shell, com os argumentos de isolamento acima, cwd temporário vazio, config sources vazios e spec somente no stdin; falha de opção/isolamento resulta em erro, nunca fallback. (eval_1)
- **B-2** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Executor exporta `executarProposta(pedido, signal?)`, com `signal: AbortSignal` opcional e timeout fixo de 120000 ms. Se outra execução estiver ativa, responde imediatamente HTTP 409/código `ocupado`, sem fila e sem iniciar child process concorrente. Cancelamento aborta o child process. Preservar o código do laço atual em `executarProposta` (`ativa`, marcação antes do try e liberação no finally), corrigindo-o para a adaptação de tipos de `execFile`; limpeza da pasta temporária deve estar protegida por `try/finally` aninhado para que erro em `rmSync` nunca impeça `ativa = false`. Medir duração desde o início para todos os resultados, inclusive erro de spawn, timeout e cancelamento, e disponibilizá-la em sucesso e falha usando um erro tipado com `duracaoMs`, sem vazar mensagem do processo. A escrita de JSON em stdin trata erro do stream e converte em erro seguro, sem eco de spec, erro ou stderr. (eval_1)
- **B-3** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Ler `structured_output` JSON da CLI e passar `{ itens }` ao validador P1. Tipo exato: `ExecucaoProposta = { resposta: RespostaSimulada; duracaoMs: number; custoUsd?: number }`; rota retorna `{ ok: true, proposta, duracaoMs, custoUsd? }` ou `{ ok: false, erro: { codigo, motivo }, duracaoMs, custoUsd? }`. `custoUsd` deriva somente de `total_cost_usd` numérico; se ausente, a chave é omitida. (eval_1)
- **B-4** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Rota aceita POST apenas da origem local configurada e content-type JSON, rejeita corpo acima do limite definido e qualquer chave além de `spec`, valida texto não vazio e responde com status/JSON previsíveis. (eval_1)
- **B-5** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Rota lê catálogo do servidor, projeta somente ids/títulos/resumos de épicos e histórias no formato P1 e nunca registra spec, catálogo nem stdout/stderr potencialmente sensível. (eval_1)
- **B-6** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Exportar POST em `src/app/api/agile/proposta/route.ts`; implementar executor server-only dentro de `src/server/agile/proposta.ts`, injetável na rota. Interface `executarProposta(pedido: PedidoSimulado, signal?: AbortSignal): Promise<ExecucaoProposta>` com o tipo exato definido em B-3. (eval_1)
- **B-7** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Provas automatizadas usam mock do executor/child process e spec inventada; não invocam modelo real nem ferramentas, e preservam cobertura existente de catálogo/escritores e endereço, incluindo cinco arquivos de teste unitário. A-5/A-6 reais ficam para execução externa pela supervisora. (eval_1)
- **B-8** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] A prova de isolamento inspeciona opções/argv/cwd/env/stdin via mock e confirma que a spec hostil não causa leitura, escrita ou comando; nenhum arquivo de prova real é tocado. (eval_1)

## Bordas
- entrada: JSON inválido, chave extra ou corpo acima do limite é recusado antes da execução (eval_1).
- legado: catálogo vem da árvore do servidor, não do cliente (eval_1).
- colisao: uma execução ativa; concorrente recebe imediatamente 409/`ocupado`, sem fila (eval_1).
- tempo: timeout de 120000 ms e AbortSignal cancelam a execução e limpam a pasta (eval_1).
- falha: CLI ausente, opção não reconhecida ou saída inválida retorna erro seguro, sem fallback nem eco de stdout/stderr/spec (eval_1).
- real: A-5/A-6 reais ficam para execução externa pela supervisora — motivo: eval não chama modelo real (eval_1).

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck && npx vitest run tests/unit/proposta-chamada-395.spec.ts tests/unit/proposta-regra-395.spec.ts tests/unit/catalogo-escritores.spec.ts tests/unit/endereco.spec.ts tests/unit/periodo-endereco.spec.ts --maxWorkers=1
}
```
O teste de chamada usa mocks para provar argumentos isolados, stdin exclusivo, cwd vazio, ambiente mínimo, serialização, timeout/cancelamento, limpeza, limites da rota e adaptação ao validador P1; não chama modelo real. Inclui testes aplicáveis de catálogo/escritores e endereço. A-5 e A-6 reais ficam para execução externa pela supervisora.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck && npx vitest run tests/unit/proposta-chamada-395.spec.ts tests/unit/proposta-regra-395.spec.ts tests/unit/catalogo-escritores.spec.ts tests/unit/endereco.spec.ts tests/unit/periodo-endereco.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "R-6: rota restrita e execução direta isolada, serializada, cancelável, limpa e validada pelo módulo P1; custo/duração sem fabricação"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 25
  sandbox_type: host
  output_artifacts: [src/server/agile/proposta.ts, src/app/api/agile/proposta/route.ts, tests/unit/proposta-chamada-395.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Beatriz | agentspec:architect:genai-architect
- worker: chamada | especialista-dados-ts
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
