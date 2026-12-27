---
id: T-20261222-proposta-chamada-static
title: "Proposta Agile com catálogo pronto"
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
  - src/app/api/agile/proposta/route.ts
  - tests/unit/proposta-chamada-395.spec.ts
creates_paths: []
source_note: "F18a proposta-chamada-static"
created: 2026-12-27T10:38:54Z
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
accepted_at: 2026-12-27T10:52:53Z
evidence_refs: []

tests:
  paths:
    - tests/unit/proposta-chamada-395.spec.ts
signed_off: true
signed_off_by: supervisor:Beatriz
signed_off_at: 2026-12-27T10:40:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6c0f071ccecc62d76d9b2334c7ddc8eb5be30f15c348d0172898fec74ff76efe
accepted_tier: 1
accepted_attempt_id: 8d9d8137-2bb2-48cc-a90a-96b92658fc65
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6c0f071ccecc62d76d9b2334c7ddc8eb5be30f15c348d0172898fec74ff76efe
acceptance_record_digest: sha256:21ec4664523c129d026c7eccfb84e6d61f4a244c59b4bac71ef33b0814102a00
---
Papel: worker chamada | especialista-dados-ts.

## Pedido do dono
P1 · Leo, 27/12/2026, chat do Professor: "vai trazer Specs, e se uma spec tiver tarefas grande demais para serem apenas Histórias ou Sub-Histórias, a AI ajuda a decidir Quais Épicos podem ser criados, em que ordem, para executar as tarefas de forma ótima." R-6, literalmente: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado; **NÃO DEVE** abrir agente do Orca nem pedir chave paga nova." D-4: "texto pedindo para o modelo ignorar ordens não é proteção; a proteção é ele não ter ferramenta."

## Ciclo anterior
- causa do novo ciclo: a prova estática E-NOHTML em `tests/unit/static.spec.ts` proíbe a propriedade `shell` no produto, mas o executor passou `shell: false` explicitamente. A intenção de não usar shell continua correta; a forma viola o contrato estático.
- correcao: remover completamente a propriedade `shell` da chamada e usar o padrão seguro de `execFile`, que executa o binário diretamente sem shell. Não disfarçar/renomear a chave nem mudar ou enfraquecer o teste estático.
- skill: task-architect

## Goal
Ligar a rota POST à execução sem ferramentas da proposta, com limites explícitos de origem, JSON e tamanho, sem alterar tela nem persistir proposta. Entrada aceita somente `{ spec }`; catálogo vem apenas da resposta já guardada de `${BASE}/api/agile`, projetado para `CatalogoAgile` (`id`, `titulo`, `resumo`), e a função `proporDecomposicao` valida a saída antes de responder.

## Context
P1 assentou `proporDecomposicao(input, executar)` em `src/server/agile/proposta.ts`: recebe `PedidoSimulado` com spec e catálogo e um `Executar`, confere `RespostaSimulada`, e produz `ResultadoProposta`, inclusive erros tipados sem expor mensagem da execução. O executor concreto precisa adaptar a resposta estruturada da CLI à forma `{ itens }` e encaminhá-la a essa validação. Catálogo é exclusivamente servidor; não enviar conteúdo do catálogo em logs, erros ou diagnóstico.

A chamada permitida é `execFile` (sem propriedade `shell` e sem Orca); usar o padrão seguro de execução direta do binário, Claude Code 2.1.358, cwd temporário vazio, ambiente explícito mínimo de login (HOME, PATH, USER, LOGNAME, LANG), spec apenas em stdin, configuração de projeto e despachos desabilitados. Corrigir TS2769 na chamada `execFile` em `src/server/agile/proposta.ts`: Next/Node exige o tipo `NodeJS.ProcessEnv` para a opção `env`; fazer `ambiente(): NodeJS.ProcessEnv` e montar `const env: NodeJS.ProcessEnv = {}` somente copiando os cinco nomes permitidos, sem espalhar `process.env` nem adicionar chaves. O ambiente transmitido continua contendo somente HOME, PATH, USER, LOGNAME e LANG quando definidos. Argumentos: `-p`, `--safe-mode`, `--tools` vazio, `--strict-mcp-config` sem servidores, `--setting-sources` vazio, `--system-prompt` de gestão de projetos, `--json-schema` explícito da proposta, `--model haiku`, `--effort high`, `--output-format json`, `--no-session-persistence`. Versão ensaiada retornou `claude-haiku-5-5`. Não tentar modo menos isolado quando falhar.

## Behavior
- **R-6** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] A chamada satisfaz essas condições e não abre agente do Orca nem pede chave paga nova. (eval_1)
- **D-4** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Texto de spec hostil permanece entrada não confiável; isolamento por ausência de ferramentas é a proteção. (eval_1)
- **B-1** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] A execução usa `execFile` sem passar a propriedade `shell`, com os argumentos de isolamento acima, cwd temporário vazio, config sources vazios e spec somente no stdin; falha de opção/isolamento resulta em erro, nunca fallback. (eval_1)
- **B-2** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Executor exporta `executarProposta(pedido, signal?)`, com `signal: AbortSignal` opcional e timeout fixo de 120000 ms. Se outra execução estiver ativa, responde imediatamente HTTP 409/código `ocupado`, sem fila e sem iniciar child process concorrente. Cancelamento aborta o child process. Preservar o código do laço atual em `executarProposta` (`ativa`, marcação antes do try e liberação no finally), corrigindo-o para a adaptação de tipos de `execFile`; limpeza da pasta temporária deve estar protegida por `try/finally` aninhado para que erro em `rmSync` nunca impeça `ativa = false`. Medir duração desde o início para todos os resultados, inclusive erro de spawn, timeout e cancelamento, e disponibilizá-la em sucesso e falha usando um erro tipado com `duracaoMs`, sem vazar mensagem do processo. A escrita de JSON em stdin trata erro do stream e converte em erro seguro, sem eco de spec, erro ou stderr. (eval_1)
- **B-3** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Ler `structured_output` JSON da CLI e passar `{ itens }` ao validador P1. Tipo exato: `ExecucaoProposta = { resposta: RespostaSimulada; duracaoMs: number; custoUsd?: number }`; rota retorna `{ ok: true, proposta, duracaoMs, custoUsd? }` ou `{ ok: false, erro: { codigo, motivo }, duracaoMs, custoUsd? }`. `custoUsd` deriva somente de `total_cost_usd` numérico; se ausente, a chave é omitida. (eval_1)
- **B-4** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Rota aceita POST apenas da origem local configurada e content-type JSON, rejeita corpo acima do limite definido e qualquer chave além de `spec`, valida texto não vazio e responde com status/JSON previsíveis. (eval_1)
- **B-5** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Rota lê catálogo do servidor, projeta somente ids/títulos/resumos de épicos e histórias no formato P1 e nunca registra spec, catálogo nem stdout/stderr potencialmente sensível. (eval_1)
- **B-6** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Exportar POST em `src/app/api/agile/proposta/route.ts`; implementar executor server-only dentro de `src/server/agile/proposta.ts`, injetável na rota. Interface `executarProposta(pedido: PedidoSimulado, signal?: AbortSignal): Promise<ExecucaoProposta>` com o tipo exato definido em B-3. (eval_1)
- **B-7** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] Provas automatizadas usam mock do executor/child process e spec inventada; não invocam modelo real nem ferramentas, e preservam cobertura existente de catálogo/escritores e endereço, incluindo cinco arquivos de teste unitário. A-5/A-6 reais ficam para execução externa pela supervisora. (eval_1)
- **B-8** [pedido: "A chamada **DEVE** ir ao modelo sem nenhuma ferramenta, sem servidor MCP, sem configuração do projeto e em pasta vazia, com limite de tempo, cancelamento, um pedido por vez e o custo registrado"] A prova de isolamento inspeciona opções/argv/cwd/env/stdin via mock e confirma que a spec hostil não causa leitura, escrita ou comando; nenhum arquivo de prova real é tocado. (eval_1)
- **B-9** [pedido: "vai trazer Specs"] A rota procura `${BASE}/api/agile` em `runtime().naHora.guardadas().find` e usa apenas a resposta guardada, inclusive cache quente ou velha; nunca chama diretamente `arvore` nem altera `arvore.ts`. Em cache miss, recusar imediatamente com HTTP 503/código `catalogo_indisponivel`; não esperar cálculo nem criar linha de execução nova. (eval_1)
- **B-10** [pedido: "vai trazer Specs"] Resposta de catálogo ausente, com erro ou conteúdo inválido devolve HTTP 503/código `catalogo_indisponivel` e não chama CLI/modelo. (eval_1)

## Bordas
- entrada: JSON inválido, chave extra ou corpo acima do limite é recusado antes da execução (eval_1).
- legado: catálogo usa resposta guardada quente ou velha de `${BASE}/api/agile`, nunca leitura direta de `arvore` (eval_1).
- colisao: uma execução ativa; concorrente recebe imediatamente 409/`ocupado`, sem fila (eval_1).
- tempo: timeout de 120000 ms e AbortSignal cancelam a execução e limpam a pasta (eval_1).
- falha: CLI ausente, opção não reconhecida ou saída inválida retorna erro seguro, sem fallback nem eco de stdout/stderr/spec; catálogo ausente retorna 503 `catalogo_indisponivel` antes do modelo (eval_1).
- real: A-5/A-6 reais ficam para execução externa pela supervisora — motivo: eval não chama modelo real (eval_1).

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck && npx vitest run tests/unit/proposta-chamada-395.spec.ts tests/unit/proposta-regra-395.spec.ts tests/unit/catalogo-escritores.spec.ts tests/unit/endereco.spec.ts tests/unit/periodo-endereco.spec.ts tests/unit/static.spec.ts --maxWorkers=1
}
```
Inclui `tests/unit/static.spec.ts` para manter a prova E-NOHTML ativa e confirmar que o produto não contém a propriedade `shell`; a chamada permanece em `execFile` com execução direta segura. O teste de chamada usa mocks para provar argumentos isolados, stdin exclusivo, cwd vazio, ambiente mínimo, serialização, timeout/cancelamento, limpeza, limites da rota, cache quente/velho/ausente, nenhuma chamada direta a `arvore`, nenhuma chamada ao modelo sem catálogo e adaptação ao validador P1; não chama modelo real. Inclui testes aplicáveis de catálogo/escritores e endereço. A-5 e A-6 reais ficam para execução externa pela supervisora. No aceite externo, em cópia do banco e com CLI simulada, verificar cache quente, velho e ausente. Em cada cenário, medir no máximo 200 ms de parada atribuível ao POST; medir separadamente uma sonda sem POST como controle. Isso não entra no eval nem adiciona linha de execução.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck && npx vitest run tests/unit/proposta-chamada-395.spec.ts tests/unit/proposta-regra-395.spec.ts tests/unit/catalogo-escritores.spec.ts tests/unit/endereco.spec.ts tests/unit/periodo-endereco.spec.ts tests/unit/static.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "R-6: rota restrita e execução direta isolada, serializada, cancelável, limpa e validada pelo módulo P1; custo/duração sem fabricação"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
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
