---
id: T-20261222-quem-chamou-c2
title: "Todo agente diz quem o chamou e com que especialista"
titulo: "Quem chamou cada agente"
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
  - src/server/derive.ts
  - src/lib/papel.ts
  - src/server/papel.ts
  - src/server/metrics.ts
  - src/components/RunTabs.tsx
  - src/components/openable.ts
creates_paths: []
source_note: "F18a quem-chamou"
created: 2026-12-23T01:30:01Z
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
accepted_at: 2026-12-23T02:15:18Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-23T01:55:50Z
signed_off_sig: hmac-sha256-v3:705d1b9b:98982f930473af4a77774097cd6e64acecfc50dad8f9fe7e996ccf7dc928b2a3
accepted_tier: 1
accepted_attempt_id: e8a8a80b-4102-43f7-a176-471fab1fe35a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:98982f930473af4a77774097cd6e64acecfc50dad8f9fe7e996ccf7dc928b2a3
acceptance_record_digest: sha256:868d48cbcd175deb7951ae2f30e48d18501f5bec023f119f2fef7395dbf583cf
---
Papel: worker Rosa | especialista-dados-ts; leia a definição dele e atue como tal.

# Todo agente diz quem o chamou e com que especialista

## Pedido do dono
"ainda há muitas atividades assim, não chamou supervisor, não mostra qual especialista foi chamado. não quero que a arquitetura permita chamar um agente não considerado especialista formalmente dentro da factory" (22/12, 21h01, com o print de um worker solto que a tela chamava de "conversa direta, sem especialista").

## O que os dados mostram (coordenador, 22/12, só contagens)
Desde 20/12 a Orca entregou trabalho a 73 agentes; 30 aparecem no painel sem quem os chamou. Todos os 30 têm, no próprio pedido, a conversa da Orca que os chamou. Seis pedidos nomeiam o especialista, e a tela não mostra.

## Behavior
- **B-1** — **Anúncio em JSON.** Hoje o worker da Orca só se liga a quem o chamou pela linha `dispatchId=<id> … state=ready` no resultado de uma ferramenta. Passa a valer também o objeto JSON que tem `"dispatchId": "<id>"` e `"state": "ready"`, compacto ou em várias linhas, em qualquer ordem, **no mesmo objeto** (sem chave entre os dois). A janela de 60 s e a regra de um candidato só continuam [pedido: "não chamou supervisor"]
- **B-2** — **Conversa citada no pedido.** Sem anúncio nenhum, vale o `orca_session_id:<uuid>` do preâmbulo (só a parte antes de `=== TASK ===`): se `orca.chats` diz que ele é de um bot, e exatamente uma sessão da pasta desse bot tinha uma chamada `Bash` em curso quando o worker nasceu, ela é quem chamou, com `inferred = 1`. Em curso: começou até 60 s antes do nascimento e ainda não voltou, ou voltou no máximo 2 s antes dele. Zero ou mais de uma sessão: não liga [pedido: "não chamou supervisor"]
- **B-3** — **Sessão que diz quem a abriu.** `run.aberto_por` (JSON de `[{id, via}]`) com `via: "subprocess"` liga a sessão a essa origem, quando nenhuma outra prova já a ligou, a origem está no banco e a ligação não fecha um ciclo. `compact`, `resume` e `teleport` são a mesma conversa que continua e não ligam. Juiz e subagente ficam de fora [pedido: "não chamou supervisor"]
- **B-4** — **Especialista do pedido.** A primeira linha não vazia depois de `=== TASK ===`, no formato `Papel: <supervisor|worker|sub-worker|juiz> <nome> | <especialista>`, dá o especialista quando nenhuma das fontes de hoje dá: é a fonte `"6"`, com o texto "linha Papel no começo do pedido que a Orca entregou ao agente". A mesma linha no meio da tarefa não conta [pedido: "não mostra qual especialista foi chamado"]
- **B-5** — **Papel verdadeiro.** Quem a Orca entregou é `worker`; é `supervisor` quando a linha o nomeia assim ou quando uma regra de hoje já o diz. Aberto sozinho na tela, o worker aparece como "worker", não "agente", e sem especialista o texto é "aberto sem especialista", nunca "conversa direta" [pedido: "não mostra qual especialista foi chamado"]
- **B-6** — **O cabeçalho da execução** diz "Chamado por <quem>" no lugar de "Parte de <quem>" (mesmo link) e acrescenta ", sem supervisor" quando um worker que não chamou ninguém foi chamado direto por um bot ou por uma conversa comum [pedido: "não chamou supervisor"]
- **B-7** — **A contagem do cabeçalho** usa o papel da raiz: "1 worker" para um worker sozinho; "1 supervisor · 3 workers · 0 juízes" para um supervisor. Raiz que não é supervisor e não tem ninguém abaixo não conta zeros [pedido: "não chamou supervisor"]
- **B-8** — Nenhum total muda: custo, tokens e chamadas do painel inteiro são os mesmos. Quem ganha um filho cresce exatamente o que ele custa [pedido: "ainda há muitas atividades assim"]

## Onde mexer (arquivo e função)
- `src/server/derive.ts`:
  - `READY_RESULTS`: aceite também resultados com `"dispatchId"`
  - `deriveDispatch(db, byId, edge, orca)`: B-1 e B-2; devolve `Map<id, {papel, especialista}>` com o que cada pedido declara (tipo `PedidoDaOrca`, exportado). As pastas do bot vêm de `orca.worktrees` com `bot`; o `kind` ainda não é "bot" nessa hora, use a pasta
  - `deriveAbertas` (nova): B-3, chamada depois de `deriveOrca` e antes das ligações por tarefa. "Já ligada" se lê na tabela `edge` (`kind = 'spawn'`), não no conjunto `spawned`
  - a interface `Run` ganha `aberto_por`
- `src/lib/papel.ts`: `Fonte` "6", `TEXTO_FONTE`, `Entrada.pedido`, `candidatos`; `papelDaPosicao` ganha `entregue` (raiz sem filhos e entregue: `worker`); `semEspecialistaTexto` ganha `entregue`
- `src/server/papel.ts`: `deriveAgentes` recebe o mapa; grava `run.papel` com `supervisor`, `worker` (entregue pela Orca) ou `NULL`
- `src/server/metrics.ts`: `runTree` passa `entregue: r.papel === "worker"`; `coordenadora` devolve `semSupervisor`, verdadeiro quando a execução é `worker`, não chamou ninguém, e quem a chamou não tem `papel` gravado; o tipo `ListedRun.parte` ganha o campo
- `src/components/RunTabs.tsx`: a linha de quem chamou e a contagem
- `src/components/openable.ts`: só o comentário que cita "Parte de" passa a citar "Chamado por"

Não mude o esquema do banco: as colunas `papel` e `aberto_por` já existem.

## Context
Os testes já estão no repositório: `tests/unit/quem-chamou.spec.ts` (QC-1 a QC-14), `tests/e2e/quem-chamou.spec.ts` (QT-1 a QT-3) e os migrados `abrir-filho`, `abrir-trace` e `grafo-tela` (só a palavra "Parte de" virou "Chamado por"). Rode o unitário primeiro. O painel lê só ids e horas dos comandos, nunca o texto deles: mantenha assim.

## Ciclo anterior

- causa: o H-7 (teste antigo do cabeçalho) exigia a palavra supervisor numa conversa sem delegação, contra o B-7; o código do worker estava certo
- correcao: o H-7 agora espera 1 agente. O código do ciclo anterior já está na pasta: confira contra o contrato e termine, sem reescrever
- skill: provar os testes na base exata em que a folha vai rodar, inclusive os antigos do eval

## Goal
Quem abre a execução de um worker vê quem o chamou, se foi sem supervisor, e qual especialista ele é. Nenhum worker da Orca aparece como "conversa direta".

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/quem-chamou.spec.ts`: 13 falham e 6 passam. Passam porque provam o que não pode ligar ou o que já vale hoje: QC-1 "estado de outro objeto" e "outro despacho", QC-3, QC-4, QC-5 e QC-12
  - QC-1 (compacto, várias linhas, estado antes do id): `expected [] to deeply equal [ 'm>w' ]`
  - QC-2 e QC-2b: `expected [] to deeply equal [ 'b1>w (inferida)' ]`; QC-14: `expected [ 'w>n' ] to deeply equal [ 'b1>w (inferida)', 'w>n' ]`
  - QC-6: `expected [] to deeply equal [ 'm>f' ]`; QC-7: `expected [] to have a length of 1`; QC-8: `expected +0 to be 10`
  - QC-9, QC-10 e QC-11: o papel sai `'agente'` no lugar de `'worker'` ou `'supervisor'`; QC-13: `Cannot read properties of undefined (reading 'label')`
- `tests/e2e/quem-chamou.spec.ts`: os 3 falham. QT-1 e QT-2 esperam o `parte-de` com "Chamado por …" e recebem `element(s) not found`; QT-3 espera `1 supervisor · 3 workers · 0 juízes` e recebe `1 supervisor · 0 workers · 0 juízes`

## Rótulos
- texto novo: `Chamado por`, `, sem supervisor`
- texto que sai: `Parte de` (na linha do cabeçalho), "1 supervisor" fixo

## Bordas
- entrada: preâmbulo colado no meio de um pedido, ou id citado na tarefa, não faz worker (tests/unit/dispatch.spec.ts, eval_1)
- legado: pedido antigo sem a linha Papel diz "aberto sem especialista" (tests/unit/quem-chamou.spec.ts, eval_1)
- colisao: duas sessões do mesmo bot com comando em curso não se escolhem (tests/unit/quem-chamou.spec.ts, eval_1)
- tempo: comando que voltou mais de 2 s antes do nascimento, ou começou mais de 60 s antes, não conta (tests/unit/quem-chamou.spec.ts, eval_1)
- falha: sem os dados da Orca, valem só o anúncio e o `aberto_por` (tests/unit/dispatch.spec.ts, eval_1)
- real: contagem de workers da Orca soltos na prévia, antes e depois (tests/unit/quem-chamou.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, as provas de ligação e as regras vizinhas
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/quem-chamou.spec.ts && npm run typecheck && npx vitest run tests/unit/quem-chamou.spec.ts tests/unit/dispatch.spec.ts tests/unit/papel.spec.ts tests/unit/todos-com-especialista.spec.ts tests/unit/papel-estrutural-r.spec.ts tests/unit/runs-por-id.spec.ts tests/unit/abrir-filho.spec.ts tests/unit/abrir-trace.spec.ts; }
# eval_2: só os casos de tela que a folha cria ou muda
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/quem-chamou.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quem-chamou.spec.ts tests/e2e/abrir-filho.spec.ts tests/e2e/abrir-trace.spec.ts tests/e2e/execucao-cabecalho.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "quem chamou, papel e especialista, com totais iguais (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-8]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "o cabeçalho diz quem chamou, se foi sem supervisor, e o papel certo (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-6, B-7]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
  sandbox_type: host
  output_artifacts: []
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
- supervisor: Helena | agentspec:architect:genai-architect
- worker: Rosa | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, os testes

## Open Questions
(none)
