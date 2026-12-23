---
id: T-20261222-desempenho-etapas
title: "As etapas de cada tarefa: minutos, aceite e horários"
titulo: "Etapas por tarefa"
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
  - src/server/ingest.ts
creates_paths:
  - src/server/etapas.ts
  - tests/unit/etapas.spec.ts
source_note: "F18a desempenho-etapas"
created: 2026-12-23T22:37:20Z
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
accepted_at: 2026-12-23T22:42:48Z
evidence_refs: []

tests:
  paths:
    - tests/unit/etapas.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-23T22:37:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e73bc823e560833c687a61868447c54c70a3c4e84eb989ce908ada2029b9f009
accepted_tier: 1
accepted_attempt_id: 3fdf1a93-e726-49f4-8b5f-db2f8430f64a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e73bc823e560833c687a61868447c54c70a3c4e84eb989ce908ada2029b9f009
acceptance_record_digest: sha256:cca3c965caff20df4a7cc090abfe536e0d07a9d2b4cc60a5fa63f04be79bff03
---
Papel: worker Davi | especialista-dados-ts.

# As etapas de cada tarefa: quanto levou, se foi aceita e quando

## Pedido do dono
"precisamos aprender lições com tarefas que demoraram demais em relação à complexidade que você vai mensurar. Isso deve ficar escrito em tabelas. para cada tarefa, uma estimativa de esforço e tempo, data e time início e fim [...] e vamos analisar todas as tarefas e as causas das demoras." (23/12, 18h33)

Esta folha entrega só as etapas (dados, sem tela e sem rota). A aba Agile, feita por outra pessoa, chama `etapasPorTarefa`: nome e assinatura não mudam.

## Behavior
- **B-1** — `etapasPorTarefa(db)` devolve, por número de tarefa, as etapas XS e S lidas do medidor, em ordem de início: folha, título, tamanho, minutos, aceita ou não, início, fim, ciclo (1, 2, ... da mesma folha) e o motivo da recusa (código ou preparo) [pedido: "data e time início e fim"]
- **B-2** — O mesmo ciclo visto em dois worktrees conta uma vez, pela chave (projeto, folha, hora de início), e vale a linha mais nova. Pasta sem git é cópia: não soma o que um repositório já trouxe. Projetos diferentes não se fundem [pedido: "vamos analisar todas as tarefas"]
- **B-3** — A etapa liga à tarefa pela sessão: a da SUPERVISORA, ou a do executor alcançada pelas arestas sem entrar em outra SUPERVISORA. Sessão de várias tarefas: vale o despacho aberto quando a folha começou; sem dono único, a etapa fica de fora. Itens que dividem o mesmo despacho: a regra de `donoDasSessoes` [pedido: "para cada tarefa"]
- **B-4** — Linha quebrada, arquivo que sumiu, tamanho fora de XS e S, linha sem hora ou sem sessão conhecida: fica de fora, sem erro e sem tirar as outras. Nunca zero no lugar do que falta [pedido: "Isso deve ficar escrito em tabelas"]

## Onde mexer (arquivo e função)
1. **`src/server/ingest.ts`**: só exportar `principalDe` (acrescentar `export`; nada mais muda).
2. **`src/server/etapas.ts`** (novo):

```ts
export interface Etapa {
  folha: string;            // task_id da linha; sem ele, task
  titulo: string;           // titulo da linha; sem ele, a folha
  tamanho: "XS" | "S";      // size
  minutos: number;          // inteiro
  aceita: boolean;          // accepted === true
  inicio: string;           // ISO UTC
  fim: string;              // ISO UTC
  ciclo: number;            // 1, 2, ... pela hora de início, dentro de (tarefa, projeto, folha)
  recusa: "codigo" | "preparo" | null;  // motivo do retrabalho; null na aceita
}
export function etapasPorTarefa(db: Db): Map<number, Etapa[]>;
```

   - **Arquivos:** `SELECT path FROM cursor WHERE removed = 0 AND path LIKE '%/factory/runs.jsonl'` (são os que a ingestão achou, por `factory_repos` e `descobreRepos`). Arquivo ilegível é pulado. Sem git, sem configuração, só leitura.
   - **Projeto:** com `pasta = dirname(dirname(arquivo))`, `nomeDoProjeto(principalDe(pasta) ?? pasta)`.
   - **Cópia sem git** (`principalDe(pasta)` é `null`, como a prévia): leia essas por último e pule a linha cujo (folha, `started_at ?? ts ?? ended_at`) uma pasta com git já trouxe, seja qual for o nome do projeto. `runs.jsonl` é versionado: sem isso o mesmo ciclo conta duas vezes.
   - **Linha:** `fim` = `ended_at`, ou `ts`. Segundos = o primeiro número entre `ciclo_s`, `duration_s`, `wall_s`. `inicio` = `started_at`, ou `fim` menos os segundos. `minutos = Math.round((segundos ?? (fim - inicio) / 1000) / 60)`. Sem `fim`, ou sem `started_at` e sem segundos: fora.
   - **Recusa:** aceita (`accepted === true`): `null`. Senão, `"codigo"` quando `verify === "REFUTED"` ou `state === "EXHAUSTED"`; nas outras, `"preparo"`.
   - **Chave:** (projeto, folha, `started_at ?? ts ?? ended_at`). Repetida: fica a de `fim` maior; empate, a com mais campos. O filtro de tamanho vem depois da escolha.
   - **Sessões da linha, nesta ordem:** `supervisor_sessao.claude`, depois cada `executores[].sessao`, procuradas em `run.external_id`. Vale a primeira que der um dono.
   - **SUPERVISORA:** execução cujo 1º pedido (`primeiroPedido`) traz um `idDoDespacho`. Os despachos dela são os de todos os itens de `meta.orca` cujo `ref` ou `latest` é esse id.
   - **Candidatas de uma sessão:** sendo SUPERVISORA, os despachos dela; senão, os de toda SUPERVISORA que a alcança pela tabela `edge` sem passar por outra SUPERVISORA.
   - **Dono:** (1) candidatas de um item só: ele. (2) Todas com o mesmo `ref`: o de `startedAt` mais novo (sem hora perde); empate, o número maior. (3) Senão ficam as abertas no início da folha (`startedAt <= inicio <= settledAt`, sem `settledAt` = ainda aberta); aplica (1) e (2) nelas; o que não der, fica de fora.
   - Leia `edge` uma vez só, não um SELECT por nó.

## Armadilhas
- O banco não guarda tamanho nem minutos (`adapters/fabrica.ts` grava parte da linha no evento `gate`): leia os arquivos. Não mude o esquema, o adaptador nem apague dado.
- `duration_s` soma os ciclos anteriores; o do ciclo é `ciclo_s`.
- Nada de caminho, conversa ou comando no que a função devolve.

## Context
O teste já está no repositório: `tests/unit/etapas.spec.ts` (E-1 a E-8), com banco e arquivos inventados montados no próprio teste.

## Goal
Para cada tarefa, a lista das etapas XS e S com minutos, aceite e horários, cada ciclo uma vez e na tarefa certa.

## Mensagens esperadas na base (medidas em 23/12)
- Typecheck (4 erros, todos em `tests/unit/etapas.spec.ts`): `(6,33) TS2307: Cannot find module '../../src/server/etapas'` e três `TS7006: Parameter 'e' implicitly has an 'any' type` em `(62,112)`, `(98,24)` e `(114,45)`.
- `etapas.spec.ts`: o arquivo inteiro cai com `Cannot find module '../../src/server/etapas'`; nenhum dos 8 testes roda. Os 6 testes dos vizinhos passam na base.

## Bordas
- entrada: linha que não é JSON, tamanho M, sem hora ou sem folha (tests/unit/etapas.spec.ts, E-8, eval_1)
- legado: linha antiga com `task`, `ts` e `wall_s`, sem `task_id` nem `titulo` (E-2, eval_1)
- colisao: ciclo em dois worktrees, sessão de duas tarefas, dois itens no mesmo despacho (E-3, E-5, E-6, eval_1)
- tempo: despacho aberto na hora em que a folha começou; despacho ainda sem fim (E-5 e E-7, eval_1)
- falha: arquivo que sumiu e banco sem Orca (E-8, eval_1)
- real: worktree e cópia sem git no disco, mesmo nome de folha em dois projetos (E-3, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, as etapas e os vizinhos que usam ingest.ts
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/etapas.spec.ts && npx vitest run tests/unit/repos-da-fabrica.spec.ts tests/unit/tarefas-do-orca.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "etapas por tarefa com banco e arquivos inventados: ligação, ciclo único, colisões e bordas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 60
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
```

## Papéis
- supervisor: Olívia | agentspec:architect:genai-architect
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
