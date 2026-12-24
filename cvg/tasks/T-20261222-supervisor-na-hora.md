---
id: T-20261222-supervisor-na-hora
title: "Supervisor recém-aberto diz quem é na hora"
titulo: "Supervisor na hora: papel e especialidade em até 3 s"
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
  - src/server/derive.ts
  - src/server/papel.ts
  - src/server/ingest.ts
  - src/server/metrics.ts
  - src/server/traces.ts
  - src/lib/papel.ts
  - src/components/AgentCard.tsx
  - src/components/Graph.tsx
  - src/components/Traces.tsx
  - src/i18n/fonte.json
creates_paths:
  - tests/unit/supervisor-na-hora.spec.ts
source_note: "F18a supervisor-na-hora"
created: 2026-12-24T00:12:19Z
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
accepted_at: 2026-12-24T00:55:28Z
evidence_refs: []

tests:
  paths:
    - tests/unit/supervisor-na-hora.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T00:16:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e942207da1b62194403b38beeb996da8b3114967073c41624eaba2c07b1c5c6c
accepted_tier: 1
accepted_attempt_id: fea766ea-03e2-4fe6-8a8a-7ff8b170ba59
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e942207da1b62194403b38beeb996da8b3114967073c41624eaba2c07b1c5c6c
acceptance_record_digest: sha256:0aefab754d2798ca9c2eccc9078767a47dce91b1b97a3ea8e06f7dc616cad065
---
Papel: worker Davi | especialista-dados-ts; leia a definição dela e atue como tal.

# Supervisor na hora: o supervisor recém-aberto diz quem é em até 3 s

## Pedido do dono
"isso está errado. supervisor sem especialidade?". Causa medida: o supervisor se declarou no registro de nascimento às 20h42min03s e o painel só leu entre 20h44min17s e 20h44min25s, porque a linha nova entrava na fila do `derive`, que espera quatro vezes a duração da última volta.

## Behavior
- **B-1** — Linha `supervisor` nova no registro vale na leitura seguinte (até 3 s), sem esperar o `derive`: papel, especialista, catálogo e o nome mostrado, pela mesma regra do `derive`. O `derive` seguinte responde o mesmo [pedido: "isso está errado. supervisor sem especialidade?"]
- **B-2** — Sessão que o painel ainda não leu recebe a declaração quando entra no banco. Linha repetida vale uma vez; linha quebrada, de pasta em /tmp ou de sessão desconhecida não muda nada [pedido: "supervisor sem especialidade?"]
- **B-3** — Sessão aberta por despacho do Orca que ainda não se declarou (sem linha `Papel:`, sem especialista de fonte nenhuma e não aberta por um supervisor) é SUPERVISOR, com "abrindo" no lugar da especialidade, na arquitetura, em Execuções, na página da tarefa e no trace [pedido: "supervisor sem especialidade?"]
- **B-4** — Com 2 minutos do começo da sessão sem declaração: "abriu sem dizer a especialidade", com a cor de aviso (`selo-warn`), nos três idiomas [pedido: "supervisor sem especialidade?"]
- **B-5** — Conversa sem despacho continua "conversa direta, sem especialista" [pedido: "isso está errado."]
- **B-6** — Com o `derive` em espera, a declaração na hora só roda quando há novidade (registro mudou ou execução nova): leitura sem nada novo não a chama [pedido: "isso está errado."]

## Onde mexer (arquivo e função)
1. `src/server/derive.ts`:
   - `despachados(db, byId, so?)`: a leitura do preâmbulo sai de `deriveDispatch` para esta função; com `so`, lê só as mensagens dessas execuções.
   - `supervisoresDoRegistro(byExt, linhas)`: a regra do supervisor nascido sai de `derive` para esta função, usada pelos dois caminhos. Sem segunda cópia.
   - `export declaraNaHora(db, config, depois)`: alvo = supervisores do registro mais execuções com id maior que `depois`; chama `deriveAgentes(..., alvo)` e devolve os ids que mudaram.
2. `src/server/papel.ts`, `deriveAgentes(..., so?)`: grava só `so`; com `so`, as leituras de `event` vão pelo índice da execução (`registro` só das de fonte `fabrica`; `Skill` só de `so` e de quem as abriu). Despacho sem declaração grava `papel = 'supervisor'` e `fontes = {"semDeclaracao":true}`. Nenhuma coluna nova.
3. `src/server/ingest.ts`: com o `derive` em espera, roda `declaraNaHora` em `BEGIN IMMEDIATE` só quando muda a marca guardada em `derivados` (hash do registro, maior run.id, quantas execuções novas já têm a primeira mensagem). Os ids mudados entram em `runIds`.
4. `src/lib/papel.ts`: `Abertura`, `TEXTO_ABERTURA`, `PRAZO_DA_DECLARACAO_MS = 120_000`, `classeDaAbertura`; `especialistaRotulo` passa o texto sem especialista por `traduz`.
5. `src/server/metrics.ts`: `summary` ganha `abertura` (por `clock()`, nunca `Date.now()`; 2 min cravados já avisa); em `runTree`, `semEspecialista` é o texto da abertura quando houver. `src/server/traces.ts`: `TraceRow.abertura`.
6. `src/components/AgentCard.tsx`, `Graph.tsx`, `Traces.tsx`: a classe de aviso e o texto traduzido.
7. `src/i18n/fonte.json` ganha os dois textos, iguais a `tests/fixtures/idioma/fonte.json`.

## Armadilhas
- A aba Tarefas (lista) não mostra papel; a página da tarefa mostra pelo `Graph`, ou seja, por `runTree`. Não mexa em `src/server/tarefas.ts`.
- `fontes` pode ter `semDeclaracao` sem `especialista`: a janela da fonte (`metrics.ts`) já pula esse caso; mantenha assim.
- `started_at` é `string | null` no tipo `Run`: `despachados` já descarta as execuções sem hora e devolve também `nasceu` (a hora em ms), para `deriveDispatch` não ler o campo de novo (sem isso, o typecheck falha).
- Não mexa nos testes.

## Context
Os testes já estão no repositório. Novo: `tests/unit/supervisor-na-hora.spec.ts` (NH-1 a NH-9). Ajustados: `tests/unit/quem-chamou.spec.ts` (QC-11, dizia a regra antiga) e `tests/fixtures/idioma/fonte.json`.

## Goal
O dono abre um supervisor e o painel já diz que é um supervisor e qual a especialidade, ou que ainda está abrindo.

## Mensagens esperadas na base
- NH-1: `a declaração vale já: expected [ 'worker', null, null ] to deeply equal [ 'supervisor', …(2) ]`; NH-2 e NH-3: `to deeply equal [ 'supervisor', …(1) ]`; NH-5 e NH-6: `to deeply equal [ 'supervisor', null, 'abrindo' ]`; NH-4 e NH-7: `expected undefined to be null`; NH-8: `to deeply equal [ 'supervisor', 'sem-declaracao' ]`; NH-9: `uma vez por linha nova: expected +0 to be 1`.
- QC-11: `Faça x: expected [ 'worker', null, …(1) ] to deeply equal [ 'supervisor', null, …(1) ]`; ID-1: `fonte.json: abrindo: expected undefined to deeply equal [ 'abriendo', 'opening' ]`.

## Rótulos
- texto novo: "abrindo" e "abriu sem dizer a especialidade"

## Bordas
- entrada: linha quebrada, repetida, de /tmp ou de sessão desconhecida (tests/unit/supervisor-na-hora.spec.ts, eval_1)
- legado: despacho antigo sem linha `Papel:` e sem criador supervisor passa a aparecer como supervisor com o aviso (tests/unit/quem-chamou.spec.ts, eval_1)
- colisao: declaração na hora e `derive` completo dão a mesma resposta (tests/unit/supervisor-na-hora.spec.ts, eval_1)
- tempo: 1min59 e 2min01 (tests/unit/supervisor-na-hora.spec.ts, eval_1)
- falha: n/a — o erro desfaz a transação (`ROLLBACK`) e a leitura seguinte tenta de novo, como já faz o `derive`; não há teste desse caminho
- real: n/a — medido à mão numa cópia do banco real (6645 execuções, 363 mil eventos); a conferência final é na prévia, sem teste automático

## Success Criteria

```bash
# eval_1: typecheck, a declaração na hora, o papel nas telas pelo servidor, registro, ingestão e idioma
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/supervisor-na-hora.spec.ts tests/unit/quem-chamou.spec.ts tests/unit/idioma.spec.ts tests/unit/derive-espacado.spec.ts tests/unit/ligar-por-nascimento.spec.ts tests/unit/especialista-do-registro.spec.ts tests/unit/todos-com-especialista.spec.ts
}
# eval_2: o cartão, o nó do grafo e o trace na tela
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao-papel.spec.ts tests/e2e/trace-cabecalho.spec.ts tests/e2e/traces-tabela.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a declaração na hora, o supervisor abrindo e o aviso aos 2 min, sem repetir trabalho (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "o cartão, o nó e o trace continuam dizendo o especialista na tela (e2e que já existem)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, os testes

## Open Questions
(none)
