---
id: T-20261222-teste-simples-orca-361
title: "Supervisor identifica caller e confirma worker"
titulo: "Origem do chamador e estados reais do worker"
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
  - src/server/teste-simples.ts
  - src/server/teste-simples.md
creates_paths: []
source_note: "Novo ciclo da spec 361 v2. Contrato baseado em worker-show real, recortado e sanitizado, e prova real isolada de pergunta concluída em outro terminal. Risco item-360:e5211 já aceito; o novo PR aguarda outro aval do dono."
created: 2026-12-27T02:55:56Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "O teste externo tests/unit/teste-simples-orca.spec.ts foi fornecido antes do binding e está disponível na árvore de teste; não integra a escrita do laço."
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
evidence_refs: []
tests:
  na: "TSP-U1, TSD-U3 e tests/unit/teste-simples-orca.spec.ts são pré-fornecidos e fora da escrita; eval_1 executa os três sem alteração."
signed_off: true
signed_off_by: dono:item-360:e5211
signed_off_at: 2026-12-27T02:58:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ffc8f6952df201b9f578138fe777eaeb83e1f1ee2cd935bf9caee2efd21696db
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T03:12:20Z
accepted_tier: 1
accepted_attempt_id: a01657a1-ac24-40ca-b53c-9b3fa7790e3a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ffc8f6952df201b9f578138fe777eaeb83e1f1ee2cd935bf9caee2efd21696db
acceptance_record_digest: sha256:bce31aed687affbe231e309f4bf9aa418dbaa0877c0c878f140b4f81bfe898bf
---
Papel: worker Lia | especialista-dados-ts.

## Pedido do dono
"Abra o ciclo novo, com versão nova da spec registrada: contrato de identificação do chamador, prova de início, leitura de dispatch.status e worker.state, e especialista fora do prefixo agentspec. O teste usa a forma real da saída do worker-show (copiada de uma execução real, sem dado privado), nunca inventada. Antes de assinar, prove uma pergunta real de ponta a ponta fora do painel do dono, em outra porta."

## Goal
Atualizar o adaptador e sua instrução operacional para identificar corretamente o caller chat/terminal, provar início com os campos reais do `worker-show`, interpretar `dispatch.status` junto com `worker.state`, reconhecer `math-proof-worker` e devolver somente a resposta final do worker.

## Context
O laço atual valida `OBS_TESTE_SIMPLES_FROM`, inicia o supervisor por `worker-start`, observa com `worker-show` e extrai marcadores de `worker-read`. O protótipo aprovado está na árvore irmã `../prova-361-orca`; use os dois arquivos aprovados como base, com consulta read-only ao commit indicado nos Guardrails. O teste externo deste contrato contém projeções do formato real de `worker-show --json --full`: uma falha em terminal de fundo, uma sessão ativa e um supervisor/worker concluídos. Os IDs, handles, sessões, metadados não usados e todo transcript foram removidos; as relações entre `dispatch.id`, `worker.dispatchId`, `assigneeHandle`, `agentTerminalHandle` e os IDs dos efeitos foram mantidas com aliases redigidos. A prova real isolada de ponta a ponta ocorreu em outra porta e foi confirmada por capturas de estado, marcadores e resposta final; não inclua seus IDs nem conteúdo de conversa em código, teste ou log.

O serviço usa `OBS_TESTE_SIMPLES_FROM` como caller do primeiro supervisor. Para uma execução de terminal, esse valor já vem configurado com o handle completo `term_...` da sessão atual; para chat, ele contém o `orca_session_id:...` completo do preâmbulo. O processo servidor não substitui esse valor por `ORCA_TERMINAL_HANDLE` nem por `ORCA_AGENT_SESSION_ID`.

## Behavior
- **B-1** — GIVEN `OBS_TESTE_SIMPLES_FROM` contém o caller da sessão atual WHEN o servidor chama o primeiro `worker-start` THEN `--from` preserva o valor completo e validado, tanto para `term_...` de terminal de fundo quanto para `orca_session_id:...` de chat. O servidor não escolhe `ORCA_TERMINAL_HANDLE` ou `ORCA_AGENT_SESSION_ID`, não reduz o valor a UUID e rejeita caller vazio, cru ou inválido. O pedido do supervisor distingue a origem do primeiro despacho da origem do worker filho: o supervisor usa a sua própria sessão, nunca o caller de `OBS_TESTE_SIMPLES_FROM`. [pedido: "contrato de identificação do chamador"]
- **B-2** — GIVEN `worker-start` devolve um recibo com `dispatchId` WHEN `worker-show --json --full` é lido THEN o início só fica provado se `result.dispatch.id` for igual ao ID do recibo e a `result.worker.dispatchId`, com evidência de criação e entrada aceita. No terminal, os efeitos `kind: terminal, action: created` e `kind: dispatch_input, state: accepted` trazem IDs iguais entre si, a `dispatch.assigneeHandle` e a `worker.agentTerminalHandle`; `sessionId` pode faltar. Preserve também a forma de prova da sessão chat já existente. Recibo sozinho, IDs divergentes, sessão/handle divergente ou efeito ausente não provam início nem registram tempo de início. [pedido: "prova de início"]
- **B-3** — GIVEN o supervisor ou worker é acompanhado WHEN `worker-show` informa estado THEN o adaptador lê `result.dispatch.status` e `result.worker.state` em conjunto. `dispatched` com `ready` continua em andamento; `completed` com `succeeded` pode concluir após resposta final legível; qualquer falha terminal encerra como falha sem esperar timeout. `dispatch.status: completed` com `worker.state: failed` nunca é sucesso. [pedido: "leitura de dispatch.status e worker.state"]
- **B-4** — GIVEN o supervisor envia ao adaptador os marcadores `OBS_TSD_<nonce>_WORKER_DISPATCH=<id>` e `OBS_TSD_<nonce>_WORKER_SPECIALIST=<especialista>` WHEN `worker-read` retorna transcript THEN o parser observa o par vindo do supervisor, preserva nonce e ID iguais, e aceita especialista simples `math-proof-worker` sem prefixo `agentspec:`. O supervisor pede a repetição das mesmas duas linhas no encerramento; conteúdo similar vindo de outra origem não cria nem substitui o worker. [pedido: "especialista fora do prefixo agentspec"]
- **B-5** — GIVEN o worker foi confirmado concluído WHEN `worker-read` traz blocos de texto THEN a resposta é somente o último texto de mensagem assistant. Mensagens user, tool-call e tool-result não viram resposta. Se não existir texto final de assistant, encerra com falha explicada e resposta vazia, sem usar prompt ou ferramenta como fallback. [pedido: "prove uma pergunta real de ponta a ponta fora do painel do dono"]

## Guardrails
- Edite apenas `src/server/teste-simples.ts` e `src/server/teste-simples.md`.
- Comece pelo protótipo aprovado no commit `d834ea2f2c72a6a1e6f0b29c62e719410da2df2c`, consultando somente `git show d834ea2f2c72a6a1e6f0b29c62e719410da2df2c:src/server/teste-simples.ts` e `git show d834ea2f2c72a6a1e6f0b29c62e719410da2df2c:src/server/teste-simples.md`. Use o protótipo da árvore irmã como referência e ajuste somente esses dois arquivos ao contrato. Não faça commit. O risco item-360:e5211 já foi aceito e não exige novo aval do PR.
- Preserve o passo real da Factory `~/miniconda3/envs/dev-env/bin/python ~/fabrica/bin/folha.py supervisor --especialista agentspec:architect:genai-architect --nome Teo` antes do primeiro `worker-start`, no pedido ou no Markdown operacional.
- No primeiro `worker-start`, use exclusivamente o caller validado de `OBS_TESTE_SIMPLES_FROM`. Em chamada de chat, o preâmbulo contém o `orca_session_id:...` completo. Em terminal de fundo, o caller configurado é o `term_...` completo; não use variável de sessão do servidor como substituto.
- No segundo despacho, o supervisor usa a própria sessão: chat usa o `orca_session_id:...` completo do próprio preâmbulo; terminal usa o `term_...` completo indicado no `--from` do `worker_done` do preâmbulo ou `ORCA_TERMINAL_HANDLE` da própria sessão. Nunca use `ORCA_AGENT_SESSION_ID`, UUID cru, caller da prévia ou outro identificador.
- Preserve TSP-U1 em `tests/unit/teste-simples-pergunta.spec.ts` e TSD-U3 em `tests/unit/teste-simples-desligado.spec.ts`. A cópia de `tests/unit/teste-simples-orca.spec.ts` é pré-fornecida antes do binding e fica fora da escrita do laço; o executor não altera esses três testes. O fonte externo fornecido contém recortes reais redigidos dentro do próprio teste e não depende de arquivo local de fixture.
- O teste novo mantém `worker-show --json --full` na forma real observada, incluindo `dispatch.status`, `worker.state`, `dispatch.id`, `worker.dispatchId`, handles e `effects[].id`. Pode criar casos negativos derivados desses recortes para IDs divergentes e `completed` com worker failed; não invente formato de saída nem use captura de sucesso inventada.
- Mantenha nonce hexadecimal e formato dos marcadores. A mensagem inicial tem um par; a observação real do transcript pode conter o mesmo par repetido no encerramento. Reconheça especialista `math-proof-worker` sem `agentspec:`.
- Não inclua IDs reais, handles completos, conversa ou dados de execução reais em teste, fixture, log ou código. Valores de teste são sintéticos; aliases nos recortes preservam somente relações dos campos reais.
- Não faça dispatch real no eval. O teste mocka `execFile`; a prova real isolada já foi executada em outro terminal e não deve ser repetida pela folha.
- Mantenha a pergunta como dado não confiável. Use stdin/arquivo seguro para a spec do worker, sem incluir pergunta em shell, comando ou argumento CLI.
- Use apenas `~/miniconda3/envs/dev-env/bin/python` se automação Python for necessária. Sem build, e2e, Playwright ou mudanças de tela.

## Bordas
- entrada: chat mantém `orca_session_id:...`; terminal mantém `term_...` completo no primeiro `--from` (eval_1).
- colisao: recibo, IDs discordantes, efeito ausente e handle discordante não marcam início (eval_1).
- tempo: a combinação real de `dispatch.status` e `worker.state` determina andamento, sucesso ou falha; falha encerra sem timeout (eval_1).
- legado: markers vêm do supervisor; especialista sem `agentspec:` é reconhecido; só texto final assistant chega à resposta (eval_1).
- falha: sem texto final de assistant, falha com resposta vazia; pergunta/tool não viram fallback (eval_1).
- real: prova isolada real já confirmada fora do painel do dono; eval_1 não despacha Orca real.

## Success Criteria
```bash
eval_1() {
  root=$(git rev-parse --show-toplevel) || return
  ( cd "$root" || exit; set -o pipefail; timeout 120 bash -c 'npm run typecheck && npx vitest run tests/unit/teste-simples-orca.spec.ts tests/unit/teste-simples-pergunta.spec.ts tests/unit/teste-simples-desligado.spec.ts --maxWorkers=2' 2>&1 | tail -50 )
}
```

## Exit Check
```bash
eval_1
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, TSP-U1, TSD-U3 e teste externo de caller, prova de início, estados, marcador, especialista e resposta final"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, guardrails]
  produce: [code, docs]
  required_tools: [git, bash, node, npm]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts:
    - path: src/server/teste-simples.md
      type: operational-instructions
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Forte | agentspec:architect:genai-architect
- worker: Lia | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Restaurar `src/server/teste-simples.ts` e `src/server/teste-simples.md` e estacionar com contexto. O teste externo pré-fornecido não faz parte do rollback da escrita do laço.

## Observability Hooks
(none)

## Anti-Patterns
- usar `ORCA_TERMINAL_HANDLE` ou `ORCA_AGENT_SESSION_ID` do servidor para substituir `OBS_TESTE_SIMPLES_FROM` no primeiro despacho
- reaproveitar o caller externo no `--from` do worker filho
- tratar recibo ou IDs divergentes como prova de início
- declarar sucesso por `dispatch.status` sem considerar `worker.state`
- interpretar falha como timeout ou usar prompt/ferramenta como resposta
- aceitar somente especialistas com prefixo `agentspec:`
- ler marcador fora do transcript do supervisor
- alterar os testes pré-fornecidos, repetir dispatch real ou colocar dados privados em fixture

## Do-Not-Touch
- `tests/unit/teste-simples-pergunta.spec.ts`
- `tests/unit/teste-simples-desligado.spec.ts`
- `tests/unit/teste-simples-orca.spec.ts`
- `src/app/api/teste-simples/route.ts`
- `src/app/teste-simples/page.tsx`
- `src/components/TesteSimples.tsx`
- `cvg/tasks/T-20261222-teste-simples-pergunta-361-c2.md`
- `cvg/tasks/T-20261222-teste-simples-fecho-361.md`
- `cvg/tasks/T-20261222-teste-simples-integracao-361.md`

## Open Questions
(none)
