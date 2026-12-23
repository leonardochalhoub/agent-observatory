---
id: T-20261222-registro-completo
title: "O painel lê o registro inteiro de cada Fábrica"
titulo: "Registro inteiro das Fábricas"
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
  - src/server/adapters/fabrica.ts
  - src/server/adapters/types.ts
  - src/server/config.ts
  - src/server/db.ts
  - src/server/ingest.ts
  - scripts/reconcile.ts
creates_paths:
  - tests/unit/registro-completo.spec.ts
source_note: "F18a registro-completo"
created: 2026-12-23T03:00:12Z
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
accepted_at: 2026-12-23T03:22:09Z
evidence_refs: []

tests:
  paths:
    - tests/unit/registro-completo.spec.ts
signed_off: true
signed_off_by: dono:item-141
signed_off_at: 2026-12-23T03:01:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:167d8957f61a8c360523cf9d0b25ec215d64a194c708ca46388c7e5ba3621537
accepted_tier: 1
accepted_attempt_id: 4c669f06-71b1-464c-a5c8-69fb692c521f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:167d8957f61a8c360523cf9d0b25ec215d64a194c708ca46388c7e5ba3621537
acceptance_record_digest: sha256:e5fbbdb38dfdc6eadd5aeb501c53876167cf4f0615a82cbe48408835301106b2
---
Papel: worker Bia | especialista-dados-ts; leia a definição dela e atue como tal.

# O painel lê o registro inteiro de cada Fábrica

## Pedido do dono
"na main page com dashboards que te pedi, e indicadores, quero um quadro kanban ao vivo" (22/12). O indicador de aceite sai do registro das Fábricas, e hoje o painel lê só uma parte dele.

## O que foi medido (22/12, cópia do banco real)
- `src/server/adapters/fabrica.ts` lê a hora do fim só em `ts`, mas o `folha.py` grava `ended_at` desde 15/12: 480 de 573 resultados estão sem hora.
- O painel lê só o arquivo do clone principal, que costuma estar num branch atrasado: de um projeto entram 91 de 488 linhas; de outro, nenhuma de 215.
- Com o conserto, as folhas passam de 468 para 1.127, os executores sem supervisor caem de 348 para 141, e as sessões sem especialista, de 1.337 para 699.

## Behavior
- **B-1** — A hora do fim da linha do registro é `ts` ou, na falta dele, `ended_at`. Vale para o fim das execuções da folha, para a hora do evento `run` e para a do veredito. O hash que identifica a tentativa não muda [pedido: "e indicadores"]
- **B-2** — O banco passa à versão 7: ao abrir um banco anterior, o cursor de todo `factory/runs.jsonl` deixa de valer, e o arquivo é relido. Na releitura, evento e veredito que estavam sem hora ganham a hora, sem criar um segundo: a chave do veredito traz a hora, então a linha antiga (chave com `null`) é renomeada para a nova. Nada é apagado [pedido: "e indicadores"]
- **B-3** — Para cada repositório conhecido (os de `factory_repos`, os do Orca e os das sessões Claude), a ingestão lê também o `factory/runs.jsonl` dos worktrees dele, achados em `.git/worktrees/<nome>/gitdir`, sem chamar o git. Pastas `cvg-wt-*` e `cvg-judge-*` ficam de fora. A linha conta uma vez, seja qual for o arquivo, com o projeto, a pasta (`cwd`) e os ids do repositório, e não os do worktree. Só o registro vem do worktree, não os specs nem os recibos [pedido: "e indicadores"]
- **B-4** — O repositório que já tem representante em `factory_repos` fica com ele, para nenhuma folha aparecer em dois projetos. É representante o próprio clone principal, um worktree dele, ou a pasta sem git com o mesmo nome de projeto (a prévia do painel roda numa cópia sem git) [pedido: "e indicadores"]
- **B-5** — Linha já lida de outro worktree não é novidade: não mexe em execução nenhuma, não entra em `runIds` e não provoca nova ligação [pedido: "ao vivo"]
- **B-6** — `npm run reconcile` relê os mesmos registros que a ingestão, e o relatório continua sem diferença [pedido: "e indicadores"]

## Onde mexer (arquivo e função)
- `src/server/adapters/fabrica.ts`: `files` acrescenta `config.livros`; `parseLine` usa o repositório do livro, a hora de B-1 e a saída antecipada de B-5 (consulta a chave do evento `run`); exporte a regra do nome do projeto e a que acha o registro de uma pasta com a guarda de `filesIn`. Sem nenhum repositório configurado, o `factory_home` é o próprio repositório
- `src/server/config.ts`: campo opcional `livros` (`{ arquivo, repo }[]`), preenchido só pela ingestão
- `src/server/adapters/types.ts`: a linha `decision` ganha `origem` opcional, o caminho que entra na chave no lugar do arquivo lido; no registro, é sempre o do repositório
- `src/server/ingest.ts`: `descobreRepos` devolve `{ repos, livros }`; `writer` completa a hora que faltava; `ingestAll` passa os `livros`
- `src/server/db.ts`: `VERSION = 7` e a releitura do registro para qualquer versão anterior (hoje só a 1)
- `scripts/reconcile.ts`: o trecho que percorre `config.factory_repos`

## Context
Os testes já estão no repositório: `tests/unit/registro-completo.spec.ts` e os da Fábrica que já existiam. Rode-os primeiro. Os repositórios dos testes são criados na hora, com git de verdade.

## Goal
O painel mostra todas as folhas de todas as Fábricas, cada uma uma vez, com hora.

## Mensagens esperadas na base (medidas em 22/12)
- RC-1: `expected [ null, null, null ] to deeply equal [ '2026-12-22T12:05:00.000Z', …(2) ]`
- RC-2: `expected [ null, null, null ] to deeply equal [ '2026-12-22T12:25:00.000Z', …(2) ]`
- RC-3: `expected [] to deeply equal [ …(4) ]`
- RC-4: `expected [ [ 'um', 'caixa', 1, 1, 1, 1 ] ] to deeply equal [ …(2) ]`
- RC-5: `expected [ Array(2) ] to deeply equal [ …(4) ]`
- RC-6 passa na base: é guarda.

## Rótulos
- texto novo: n/a — nada muda na tela

## Bordas
- entrada: linha sem folha, sem hora nenhuma ou inválida segue como hoje (tests/unit/juiz-ledger.spec.ts, eval_1)
- legado: banco da versão 6 e da versão 1 (tests/unit/registro-completo.spec.ts e tests/unit/juiz-ledger.spec.ts, eval_1)
- colisao: a mesma linha em vários worktrees e o mesmo nome de folha em dois repositórios (tests/unit/registro-completo.spec.ts e tests/unit/dados.spec.ts, eval_1)
- tempo: linha com `ts` e `ended_at` usa `ts` (tests/unit/registro-completo.spec.ts, eval_1)
- falha: repositório sem git, sem worktree ou com pasta apagada é ignorado sem erro (tests/unit/repos-da-fabrica.spec.ts, eval_1)
- real: na cópia do banco real, 61 registros lidos uma vez, segunda volta em 84 ms, nenhum veredito repetido (tests/unit/registro-completo.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, os testes da folha e os da Fábrica e da ingestão
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/registro-completo.spec.ts && npm run typecheck && npx vitest run --maxWorkers=3 tests/unit/registro-completo.spec.ts tests/unit/repos-da-fabrica.spec.ts tests/unit/fabrica.spec.ts tests/unit/fabrica-absorvido.spec.ts tests/unit/juiz-ledger.spec.ts tests/unit/especialista-do-registro.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/effort-ingestao.spec.ts tests/unit/custo-compactacao.spec.ts tests/unit/ingest.spec.ts tests/unit/dados.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "registro inteiro, cada folha uma vez, com hora, e reconciliação sem diferença (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 5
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
```

## Papéis
- supervisor: Lígia | agentspec:architect:genai-architect
- worker: Bia | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
