---
id: T-20261222-agentes-dados-d
title: "Identidade das sessões na lista de agentes"
titulo: "Nomes comprovados e consulta de agentes em lote"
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
  - src/server/lista.ts
  - src/server/agentes.ts
  - src/server/metrics.ts
  - src/server/factories.ts
  - src/components/Lista.tsx
  - src/i18n/lista.json
  - tests/unit/lista-agentes388.spec.ts
  - tests/e2e/lista-agentes388.spec.ts
creates_paths: []
source_note: "F18a agentes-dados-d"
created: 2026-12-27T10:59:17Z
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
accepted_at: 2026-12-27T11:35:25Z
evidence_refs: []

tests:
  paths:
    - tests/unit/lista-agentes388.spec.ts
    - tests/e2e/lista-agentes388.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-27T11:32:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a97cafff47898c6930d1731866106113b9da05c8f381e26d2f5add1d3f7003b7
accepted_tier: 1
accepted_attempt_id: e8b713b7-06d7-484b-819f-99e3ba7110f0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a97cafff47898c6930d1731866106113b9da05c8f381e26d2f5add1d3f7003b7
acceptance_record_digest: sha256:247f2779fffc341dd786946ef41b33048d54c272e4e59f05255e7ef6faaf26b8
---
Papel: worker Iara | especialista-dados-ts.

## Pedido do dono
A tarefa 388 pede que a lista mostre o nome correto do agente, papel, especialidade, modelo e esforço, com título da tarefa em campo próprio. Frases literais da spec/pedido: "nem aparece o nome correto do agente, nem modelo nem tempratura"; "melhore bastante isso". A função `horas` e os parâmetros ficam fora do escopo desta folha. A meta A-5 continua sendo 1 s, medida em três respostas HTTP prontas da prévia :4400 depois da entrega; se não for atingida no escopo autorizado, pedir autorização do coordenador para entregar os nomes e a melhora medida, declarando o déficit observado.

## Goal
Entregar os dados corretos por linha da lista de agentes a partir dos registros de sessão, mantendo contagem e exibindo ausências sem inferência.

## Context
A spec 388 v1 aponta `sessoes`, em `src/server/lista.ts`, como fonte a corrigir: hoje usa nome de execução como título, devolve identificador externo como agente e não devolve modelo nem esforço. `src/server/agentes.ts` e `src/server/metrics.ts` são fontes existentes a reaproveitar. A amostra deve usar sessões reais reduzidas e sem dado pessoal. Para o worker de laço, o nome deve vir do registro da Factory por vínculo verificável da sessão na fonte 1. O nome de agente deve vir do banco somente para sessões presentes na lista, resolvido em lote. Resolver repositórios só uma vez por pedido e passar o resultado adiante, sem cache novo entre pedidos. Preservar assinaturas e resultados dos demais chamadores de `metrics.ts`, dados de custo, Factory e títulos, casos sem abertura e o conteúdo inteiro da primeira mensagem longa quando necessário. Prova de equivalência da resposta na mesma fixture será feita por Bia. Não criar schema nem fazer ingestão nesta folha; não alterar telas vizinhas; o laço não altera testes. A folha autoriza somente estes seis arquivos: `src/server/lista.ts`, `src/server/agentes.ts`, `src/server/metrics.ts`, `src/server/factories.ts`, `src/components/Lista.tsx` e `src/i18n/lista.json`. Os testes ficam sob responsabilidade da supervisão.

## Behavior
- **B-1** Cada linha devolve nome, papel, especialidade, modelo e esforço conforme registros de sessão. A sessão real está em `executores[].sessao` e o nome está em `agentes[]` com `papel=worker`, em campos separados. Recuperar o nome somente se houver exatamente um WORKER e um executor no mesmo registro, ou outro campo que vincule explicitamente esses dois; nunca parear pela ordem. [pedido: "nem aparece o nome correto do agente, nem modelo nem tempratura"] Prova: A-1.
- **B-2** O título da tarefa fica em campo próprio e nunca substitui o nome do agente. Sem vínculo comprovado, inclusive em caso ambíguo, a célula Agente mostra exatamente `Sem nome registrado` / `Sin nombre registrado` / `No name recorded`; não usar título nem palpite. [pedido: "nem aparece o nome correto do agente"] Prova: A-2.
- **B-3** Campo ausente de modelo/esforço permanece não registrado, com motivo e tipo de sessão; classificar somente por vínculo factual: `subagente` quando o registro comprova o vínculo de spawn/edge; `executor-laco` quando a sessão está ligada verificavelmente ao executor do laço; `conversa-bot` quando há sessão de conversa de bot sem vínculo de spawn ou executor; `conversa-solta` quando não há vínculo de sessão com spawn, executor ou conversa de bot. Não inferir tipo pelo título nem pelo modelo padrão. Usar os IDs concretos subagente, executor-laco, conversa-bot e conversa-solta; exibir rótulos naturais em pt/es/en. Para conversa-solta, usar exatamente Conversa solta, Conversación independiente e Standalone conversation, conforme o teste. [pedido: "melhore bastante isso"] Prova: A-2, A-3, A-4.
- **B-4** Se a sessão registra mudanças de modelo ou esforço, devolver todos os valores na ordem de uso sem duplicar a linha. [pedido: "nem modelo nem tempratura"] Prova: A-3.
- **B-5** Manter contagem igual à do cartão com e sem Factory selecionada; esforço mantém nome original: low, medium, high, xhigh ou max. [pedido: "melhore bastante isso"] Prova: A-3, A-4.
- **B-6** Nome em lote vem do banco somente para sessões da lista. Decisão: em `src/server/factories.ts`, `donasDe` calcula `repositorios(db)` uma vez, passa o mapa a `donasPeloProjeto` e o devolve em `ContasDeDonas.projetos`, preservando a guarda existente de 10 s sem alteração; Agentes na lista usa esse mapa e dispensa a chamada extra. Rotas vizinhas Agentes e bots ficam fora. Bia prova em teste uma chamada num pedido frio e igualdade do mapa com `repositorios(db)`. Preservar a assinatura exportada e os casos longo e sem abertura. Em `metrics.ts`, manter a busca seletiva e concentrar a leitura das aberturas de repo no fallback em que o projeto realmente depende dela, preservando integralmente a mensagem longa. Na lista Agentes, ler a abertura necessária para resolver nomes somente das sessões da lista. Manter custo e `horas` intactos. [pedido: "nem aparece o nome correto do agente"] Prova: A-1.

## Bordas
- entrada: vinte sessões reais, reduzidas e sem dado pessoal, cobrindo Claude e Codex (A-1, unidade eval_1; caso navegador lista Agentes em eval_2).
- legado: sessão sem nome mostra `Sem nome registrado` / `Sin nombre registrado` / `No name recorded` na célula Agente e motivo/tipo separados; modelo e esforço ausentes mantêm o rótulo existente `não registrado`; título fica separado; histórico de modelo/esforço e contagem permanecem (A-2/A-3 na unidade eval_1 e no caso navegador lista Agentes; A-4 nos casos LT-2 e LT-5, eval_2).
- colisao: sessões repetidas ou com mudanças de modelo/esforço resultam em uma linha, com valores na ordem de uso (A-3, unidade eval_1 e caso lista Agentes, eval_2).
- tempo: unidade verifica ordem/janela na fixture reduzida (eval_1); separadamente, a prévia real externa ao checkout deve atingir a A-5 de 1 s, medida em três respostas HTTP prontas, e eval local não mede esse aceite. Se não atingir no escopo autorizado, pedir autorização do coordenador para entregar os nomes e a melhora medida com déficit declarado.
- falha: campos não registrados permanecem ausentes com motivo e tipo de sessão (A-2, eval_1).
- real: a prova real conta os nomes por origem: recuperado, ambíguo, sem registro Factory e conversa sem nome; compara também a latência na mesma cópia. Nome de WORKER só vem de vínculo verificável com a sessão conforme B-1; a fixture reduzida e a ordem dos valores são verificadas em eval_1; separadamente, A-5 exige medição real externa da prévia, meta de 1 s, não afirmada pelos testes de navegador.

## Tipos e IDs de sessão
- subagente — Subagente / Subagente / Subagent. Evidência: vínculo de spawn/edge no registro da sessão.
- executor-laco — Executor do laço / Ejecutor del bucle / Loop executor. Evidência: vínculo verificável da sessão ao executor do laço.
- conversa-bot — Conversa com bot / Conversación con bot / Bot conversation. Evidência: registro de conversa de bot sem vínculo de spawn ou executor.
- conversa-solta — Conversa solta / Conversación independiente / Standalone conversation. Evidência: ausência de vínculo com spawn, executor e conversa de bot.

## eval_1
Prova local: `npx tsc --noEmit` e `npx vitest run tests/unit/lista-agentes388.spec.ts --maxWorkers=1` verificam tipos e unidade dos dados. A validação de navegador fica em eval_2; A-5 requer medição real externa e não é inferida desses evals. O registro inicial é n=1, em ms: `donasDe` 34077, `resumoPorFactory` 4182, `calls` 3287, `run/papéis` 91, `nomesDasExecucoes` 2561, `repositorios` 2737, `primeirosPedidos` 2223, `nascimentos` 29, `por sessão` 770. Medir novamente cada etapa na prévia real; se limitar texto, verificar zero projetos alterados no banco real.

## Success Criteria

```bash
# eval_1: tipos e unidade dos dados da lista; não mede A-5.
eval_1() {
  cd "$(git rev-parse --show-toplevel)" &&
  npx tsc --noEmit &&
  npx vitest run tests/unit/lista-agentes388.spec.ts --maxWorkers=1
}
# eval_2: build visível fora da trava; casos focais da lista sob flock.
eval_2() {
  cd "$(git rev-parse --show-toplevel)" &&
  npm run build
  rc=$?
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  if [ "$rc" -ne 0 ]; then return "$rc"; fi
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-agentes388.spec.ts tests/e2e/listas.spec.ts -g "lista Agentes|LT-2|LT-5" --workers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "tsc e unidade lista-agentes388; não mede A-5"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build visível e casos lista Agentes, LT-2 e LT-5 sob flock; A-5 fica para medição real externa"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/lista.ts, src/server/agentes.ts, src/server/metrics.ts, src/server/factories.ts, src/components/Lista.tsx, src/i18n/lista.json]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
eval_2
```


## Ciclo anterior

- causa: A-2 provou que o executor identificado pela Factory ainda recebia papel agente por ausência do papel nas tabelas do grafo.
- correcao: A lista Agentes classifica como worker quem está em executores[] do registro da Factory. O cartão e o grafo continuam fora desta alteração.
- skill: task-architect; preservar rastreabilidade comportamento-eval e validar o contrato.
- DOD: COMPLETE.

## Passos da implementação

1. Aplicar intacto o patch aprovado com `git apply cvg/tasks/agentes-dados-d.patch`. O patch já contém todo o produto desta folha.
2. Em `linhasAgentes`, em `src/server/lista.ts`, trocar apenas a expressão de papel para `executores.has(run.external_id) ? "worker" : (papeis.get(id) ?? null)`. A presença em executores[] é a prova do papel, mesmo quando run.role e run.papel estão vazios. Preservar papeisDoGrafo, testes e contrato.
3. Executar a prova liberada. O caso A-2 existente precisa passar sem alteração. Fora a linha acima, o resultado deve coincidir com o patch aprovado.

## Papéis
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Iara | especialista-dados-ts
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
