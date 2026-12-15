---
id: T-20261215-finops-nomes-api-c2
title: "FinOps API: nome legível por agente e projetos agrupados, sem mudar nenhum número"
status: parked
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/server/metrics.ts
  - tests/integration/
creates_paths: []
tests:
  paths:
    - tests/integration/finops-nomes.spec.ts
    - tests/integration/finops.spec.ts
    - tests/integration/metrics.spec.ts
source_note: "(none)"
created: 2026-12-15T21:23:39Z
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
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T21:24:34Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:0448a7915bd6da265873f50c93bd9b6d0aa7f7e03bf83311eec93659d62bb9be
---

# "FinOps API: nome legível por agente e projetos agrupados, sem mudar nenhum número"

> **Why:** Na prévia com dados reais a tabela Por agente mostra UUID e a Por projeto lista mais de 1000 pastas temporárias de worktree.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

`finops()` devolve, em cada linha de byAgent, o campo `name` (nome legível da execução, o mesmo da lista de Execuções, com a hora quando o nome se repete) e agrupa byProject pelo projeto curto da lista de Execuções (pastas cvg-wt e cvg-judge viram o grupo cópia temporária). O filtro de projeto e a fonte dos números aceitam o grupo. Nenhum número muda. Pronto quando eval_1 passa. Este é o ciclo 2 (o código do ciclo 1 estava correto; o teste tinha erro de tipo, já corrigido).

## Context

- Só `src/server/metrics.ts`. O teste `tests/integration/finops-nomes.spec.ts` (N-1 a N-5) já existe e está vermelho na base; é o alvo, não o edite.
- Projeto curto de uma execução: `repoOf(cwd && redact(cwd), redact(project))` (de `src/server/label.ts`, já importado), a mesma função de `listRuns`. `byProject` passa a usar esse valor como `key` (e como chave do tempo de parede em `byRun`).
- Nome do agente: o `label` que `listRuns` calcula para a execução (`labelOf` com a primeira mensagem do usuário, mesma regra de `USER_MESSAGES`). Reaproveite essa lógica numa função só, sem copiar. `byAgent` mantém `key` = `external_id` (a fonte do número usa a chave) e ganha `name`. Nomes repetidos entre as linhas passam por `comHora` de `src/lib/titulo.ts` (id, texto, início da execução) e ficam únicos.
- Filtro: onde hoje há `run_id IN (SELECT id FROM run WHERE project = ?)` (em `finops`, em `sources`, em `totalMetric` e na comparação do cost-state), o `project` passa a casar o nome cru OU o projeto curto. Faça isso numa função só que devolve os ids das execuções (inteiros, inseridos na SQL, sem concatenar texto vindo da URL).
- O select de projeto da tela segue com os nomes crus; nada de componente muda nesta folha.

## Pedido do dono

"Nunca UUID."
"com a hora quando o nome se repete"
"Agrupe pela mesma regra da lista de Execuções"
"A soma dos grupos tem que ser igual ao total."
"Aqui pode mudar a API do FinOps, para devolver o nome e o grupo do projeto, sem mudar nenhum número."
"Um teste confere que o total antes e depois é o mesmo."

## Behavior

- **B-1** [pedido: "Agrupe pela mesma regra da lista de Execuções"] — GIVEN execuções em pastas cvg-wt e cvg-judge com nomes de projeto diferentes WHEN `finops()` roda THEN `byProject` tem um grupo chamado cópia temporária e nenhuma chave com cvg-wt ou cvg-judge, e as chaves são únicas (N-1).
- **B-2** [pedido: "A soma dos grupos tem que ser igual ao total."] — GIVEN o mesmo recorte WHEN `byProject` é somado THEN a soma das linhas com chamada é igual ao total, e o total é igual ao de antes do agrupamento (N-1).
- **B-3** [pedido: "Nunca UUID."] — GIVEN um agente cujo id é um UUID WHEN `finops()` roda THEN a linha de `byAgent` mantém a chave original e traz `name` igual ao nome da lista de Execuções, sem UUID (N-2).
- **B-4** [pedido: "com a hora quando o nome se repete"] — GIVEN duas execuções com o mesmo nome WHEN `finops()` roda THEN os `name` diferem pela hora de início e todo `name` do recorte é único (N-3).
- **B-5** [pedido: "Aqui pode mudar a API do FinOps, para devolver o nome e o grupo do projeto, sem mudar nenhum número."] — GIVEN o grupo ou o nome cru de um projeto WHEN o filtro de projeto e a fonte do número são pedidos THEN ambos valem, com o mesmo conjunto de execuções do grupo (N-4, N-5).

## Testes por comportamento

B-1: N-1; B-2: N-1; B-3: N-2; B-4: N-3; B-5: N-4 e N-5. Regressão: `finops.spec.ts` e `metrics.spec.ts` (integração).

## Bordas

- entrada: projeto cru, grupo e inexistente no filtro (tests/integration/finops-nomes.spec.ts N-4)
- legado: projetos de nome simples seguem iguais (tests/integration/finops.spec.ts)
- colisao: dois nomes iguais ganham a hora, todo name único (tests/integration/finops-nomes.spec.ts N-3)
- tempo: n/a — a hora vem do início já gravado; recorte de período não muda
- falha: execução sem cwd cai no projeto cru (repoOf), nunca vazio (tests/integration/finops.spec.ts)
- real: tests/integration/finops-nomes.spec.ts e finops.spec.ts (ingestão real da fixture)

## Rótulos

- (nenhum)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/integration/finops-nomes.spec.ts && npm run typecheck && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/integration/finops-nomes.spec.ts tests/integration/finops.spec.ts tests/integration/metrics.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: N-1 a N-5 e regressão de finops e metrics
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 25
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Ciclo anterior
- causa: o teste N-2 do supervisor tinha erro de tipo (Map string para string onde cabe número) e o typecheck do eval reprovou um código que passava nos 5 testes
- correcao: tipo do mapa corrigido no teste, commitado antes do bind do c2
- skill: rodar `npm run typecheck` nos testes novos antes do bind (lição do painel F3)

## Observability Hooks

- Screenshots da prévia (1440 e 390, claro e escuro).

## Anti-Patterns

- Não mude nenhum número, só nome e agrupamento.
- Não concatene texto da URL na SQL.
- Não copie a lógica de rótulo: reuse `labelOf`/`repoOf`/`comHora`.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
