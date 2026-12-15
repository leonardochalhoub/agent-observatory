---
id: T-20261215-nomes-repetidos-c2
title: "Nomes repetidos na mesma execução levam a hora"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []

touches_paths:
  - src/lib/titulo.ts
  - src/components/Graph.tsx
  - src/components/Tabela.tsx
  - src/components/Timeline.tsx
  - tests/unit/nomes-repetidos.spec.ts
  - tests/e2e/nomes-repetidos.spec.ts
tests:
  paths:
    - tests/unit/nomes-repetidos.spec.ts
    - tests/e2e/nomes-repetidos.spec.ts
source_note: "(none)"
created: 2026-12-15T11:10:00Z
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T14:19:33Z
evidence_refs: []
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T13:47:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f701b31d46b6000bee7f307a36ea4794723835a8fefef1fb91746286e30a2a62
accepted_tier: 1
accepted_attempt_id: bb350bcc-4669-4c2c-8f90-c400afe66af6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f701b31d46b6000bee7f307a36ea4794723835a8fefef1fb91746286e30a2a62
acceptance_record_digest: sha256:75d48af3b78a1fe4e3dcffb780072344cf54ff02ec2c2bd41866346b4e97e68e
---

# "Nomes repetidos na mesma execução levam a hora"

> **Why:** os 8 juízes da execução "Terminar o E2E da Escola Sem Diploma" aparecem todos como "avaliador gpt-6.3-astra"; quem lê não distingue um do outro.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior
- causa: c1 parou no teto 2x (81 min); o código do executor ficou verde, mas dois testes meus (R2/R4 sem espera de renderização; mock de juízes sem papel juiz) custaram dois loops.
- correcao: testes corrigidos e commitados; o código verde do c1 entra como base do c2 (patch de referência).
- skill: teste que lê o DOM espera o elemento; mock de dado leva todos os campos que a regra lê; confira o teste no worktree mantido antes de rerodar o loop.

## Goal

Nomes iguais dentro da mesma execução levam a hora de início (regra 2.4: "Repetidos levam a hora"), no nó do grafo, na coluna Nome da Tabela e na Linha do tempo, com a mesma regra nos três. Nunca UUID. Pronto quando `eval_1` passa.

## Context

- `src/lib/titulo.ts` ganha `comHora(itens: { id: number; texto: string; inicio: string | null }[]): Map<number, string>`, pura. Só os textos que se repetem entre os itens ganham ` · HH:MM:SS` (hora de início em America/Sao_Paulo, 24 h, via `Intl.DateTimeFormat`); sem início legível, ` · hora não registrada`; se ainda sobrar igual (mesmo segundo ou os dois sem hora), acrescenta ` (1)`, ` (2)` na ordem crescente do id. Texto que não se repete fica igual.
- `Graph.tsx`: o título de cada nó (`fullName`, usado na face e no `title`) passa a vir do mapa de `comHora` sobre todos os nós da árvore (`texto` = `tituloDoNo(...)`, `inicio` = `n.own.startedAt`).
- `Tabela.tsx`: `celulas(no, agora, nome?)` aceita o nome já com a hora; quando dado, `nome.texto` e `nome.completo` partem dele (o corte de 60 caracteres vale só para a parte do nome e a hora e o `(n)` sempre ficam visíveis: corte o nome base antes de juntar); sem o 3º argumento nada muda. O componente `Tabela` monta o mapa com `comHora` sobre os nós.
- `Timeline.tsx`: o rótulo de cada faixa (o texto em negrito mais o do juiz, antes do estado) entra no `comHora` com o início da faixa e o resultado mostra a hora quando repetido.
- Repetido só conta dentro da mesma execução (a árvore que a tela mostra). O texto-base não muda (a regra de precedência de nomes já existe; esta folha só desambigua).
- Não há dado novo no servidor.

## Pedido do dono

"nomes iguais na mesma execução levam a hora (regra 2.4), no nó, na Tabela e na Linha do tempo"
"os 8 juízes da execução Terminar o E2E da Escola Sem Diploma aparecem todos como avaliador gpt-6.3-astra"
"nunca UUID"

## Behavior

- **B-1** [pedido: "nomes iguais na mesma execução levam a hora"] — só os nomes que se repetem na execução ganham ` · HH:MM:SS` (hora de início, America/Sao_Paulo); os demais ficam como são.
- **B-2** [pedido: "no nó, na Tabela e na Linha do tempo"] — o grafo, a coluna Nome e a Linha do tempo mostram o mesmo nome com hora para o mesmo agente.
- **B-3** [pedido: "aparecem todos como avaliador gpt-6.3-astra"] — oito juízes do mesmo modelo viram oito nomes diferentes; mesmo segundo ou sem hora ganham `(n)` ou `hora não registrada`, e nunca ficam iguais.
- **B-4** [pedido: "nunca UUID"] — nenhum nome, célula ou faixa mostra um UUID.

## Testes por comportamento

B-1: N1, N5, N6, R1, R5; B-2: N7, R1, R2, R3; B-3: N2, N3, N4, R1; B-4: N7, R4 (tests/unit/nomes-repetidos.spec.ts e tests/e2e/nomes-repetidos.spec.ts).

## Bordas

- entrada: `tests/unit/nomes-repetidos.spec.ts` (N4, início ausente ou ilegível; N8, lista vazia)
- legado: n/a — só leitura, nenhum dado gravado muda
- colisao: `tests/unit/nomes-repetidos.spec.ts` (N3, mesmo segundo; N2, oito iguais)
- tempo: `tests/unit/nomes-repetidos.spec.ts` (N6, fuso e virada de dia em America/Sao_Paulo)
- falha: n/a — só leitura
- real: `tests/e2e/nomes-repetidos.spec.ts` (R1 a R5 no navegador)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/nomes-repetidos.spec.ts && test -f tests/e2e/nomes-repetidos.spec.ts && npx vitest run tests/unit/nomes-repetidos.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npm test && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/nomes-repetidos.spec.ts tests/e2e/tabela-nome.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/linha-r1.spec.ts tests/e2e/linha-r2.spec.ts tests/e2e/grafo-tela.spec.ts tests/e2e/cartao-papel.spec.ts tests/e2e/juiz-tela.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: N1 a N8 e R1 a R5, mais a regressão do grafo, da Tabela e da Linha do tempo
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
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

Reverter o commit da folha. Só leitura e tela.

## Observability Hooks

- Screenshot da prévia com os juízes da execução do E2E com a hora.

## Anti-Patterns

- Não editar os testes.
- Não limpar nem reescrever o texto do nome; só acrescentar a hora.
- Não mexer em `src/server/` nem no layout do grafo (a altura dos nós é fixa).

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server/
- src/lib/graph-layout.ts
- .cvg/
- factory/

## Open Questions

(none)
