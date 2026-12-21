---
id: T-20261220-abrir-trace-c2
title: "Abrir worker e juiz por id, botão Abrir o trace e rótulo curto do pai (F9a-1, ciclo c2)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []
tests:
  na: "testes do supervisor, commitados antes do bind"

touches_paths:
  - src/components/openable.ts
  - src/server/metrics.ts
  - src/components/Detail.tsx
creates_paths: []
source_note: "(none)"
created: 2026-12-20T22:10:00Z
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
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-20T23:33:27Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4d355f2e177ed97f4c88e56c8ff40f129015f7ec4735ce0bdefb70e640877cd2
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T00:01:08Z
accepted_tier: 1
accepted_attempt_id: e59471f1-aaca-461e-a1d2-e097d7dabcd1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4d355f2e177ed97f4c88e56c8ff40f129015f7ec4735ce0bdefb70e640877cd2
acceptance_record_digest: sha256:e0664c8195fb204f9718456fdaffc1c6b26dbf6dcc11ae494248d180664304c8
---

# Abrir worker e juiz por id, botão Abrir o trace e rótulo curto do pai (F9a-1, ciclo c2)

> **Why:** O dono quer acesso ao trace de cada worker e de cada juiz. Hoje `/?run=<id>` só abre filha de tipo main/bot/supervisor, o juiz fica "Execução não encontrada", o detalhe não leva ao trace e o "Parte de" mostra o começo cru da primeira mensagem da coordenadora. Protótipo descartável, fora da árvore, provou os testes e a suíte da área.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o c1 (Haiku 5.5 high) chegou a GREEN na 1ª iteração (eval_1, eval_2, eval_3 verdes) mas o gate parou a folha no limite duro (44,6 min) dentro do settlement, que roda os 3 evals de novo (cerca de 4,5 min); a estimativa de 22,3 min (mediana das últimas S) não cobre loop mais settlement quando o eval tem build e playwright, e o 1º `fundo` do ciclo ainda perdeu 3 min morto por uma folha F8b esquecida (`.git/folha/rodape.json`, mesma raiz)
- correcao: o estado da folha esquecida saiu de `.git/folha`; c2 reabre com o mesmo contrato, um degrau acima (Sonnet 5.5 low), relógio novo só do ciclo
- skill: fabrica-licoes, "Painel": `folha.py fundo` olha todas as folhas abertas da mesma raiz; estado de folha parada tem de ser fechado (`fim`) ou apagado antes de abrir outra; eval com build mais playwright (3 evals, ~4,5 min no settlement) pede estimativa de pelo menos 45 min

## Goal

Toda execução que tem mãe por aresta `spawn` (worker, juiz, subagente, supervisor despachado) abre por `/?run=<id>` e por `/api/runs?id=N&limit=1` como trace próprio, com `parte {id, root, label}`. O `label` da mãe é um título curto, nunca texto de mensagem. O detalhe de um agente ganha o link "Abrir o trace". Pronto quando eval_1, eval_2 e eval_3 passam.

## Context

Três arquivos, sem tipo novo de aresta; os spans do worker já saem da API de passos e a Tabela já os mostra (guarda AT-3).
`src/components/openable.ts`: `despachada(r)` passa a ser só `r.child` (qualquer tipo, inclusive juiz e subagente). `tipoAbrivel`/`openable` não mudam: a lista paginada segue só com raízes.
`src/server/metrics.ts`, função `coordenadora`: o `label` do pai nunca usa a 1ª mensagem. Regra: se o pai é `kind === "bot"`, sem `name` nem `title`, e tem `role`, o rótulo é `redact(r.role)` (nome do bot do Orca); senão é `nomeDaExecucao(r, null).label` (nome ou título registrado, ou o título de reserva `Claude · <repo> · <data>`). `primeiroPedido` não entra mais ali. A lista de Execuções não muda.
`src/components/Detail.tsx`, `DetalheAgente`: no `cab`, depois do selo do papel, quando `node` existe e `String(node.id) !== run`: `<a data-testid="abrir-trace" href={`/?run=${node.id}`}>Abrir o trace</a>`. Vale para worker, juiz e supervisor; na tela da própria execução o botão não repete.
Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Também quero acesso a traces do worker, e suas spans.
Abrir qualquer execução por id, com o trace de cada worker.
O Parte de usa o título curto do cartão, nunca texto cru de mensagem.
Os totais da raiz e do FinOps não mudam.

## Behavior

- **B-1** [pedido: "Abrir qualquer execução por id"] — THEN THEN worker, juiz e subagente com mãe por spawn voltam em `?id=<id>&limit=1` com `parte`; a raiz, o id inexistente e o juiz sem mãe por spawn seguem sem linha nova (unit: `tests/unit/abrir-trace.spec.ts` AT-1; `tests/unit/runs-por-id.spec.ts` RI-3, RI-5).
- **B-2** [pedido: "nunca texto cru de mensagem"] — THEN THEN `parte.label` é o nome do bot ou o título de reserva, sem a 1ª mensagem (unit AT-2; e2e ATE-1; `tests/unit/abrir-filho.spec.ts` AF-1 migrado).
- **B-3** [pedido: "acesso a traces do worker"] — THEN THEN o detalhe de worker, juiz e supervisor mostra o link "Abrir o trace" para `/?run=<id>`, e a própria execução não o repete (e2e ATE-2).
- **B-4** [pedido: "suas spans"] — THEN THEN a tela de um worker aberto por id mostra os Passos dele, e a soma dos tokens das chamadas de modelo é o "Só este agente" (unit AT-3, guarda; e2e ATE-1).
- **B-5** [pedido: "Os totais da raiz e do FinOps não mudam"] — THEN THEN a lista paginada segue só com raízes e os totais não mudam (guarda: `totais.spec.ts`, `procedencia.spec.ts`, `abrir-filho.spec.ts` AF-2, AF-3).

## Testes por comportamento

B-1: AT-1, RI-3, RI-5 (juiz com mãe só no unit; o ATE-3 é guarda do juiz sem mãe). B-2: AT-2, ATE-1, AF-1. B-3: ATE-2. B-4: AT-3, ATE-1. B-5: AF-2, AF-3, `totais.spec.ts`, `procedencia.spec.ts`.

Mensagem esperada de cada teste na base (medida): AT-1 `juiz: expected [] to deeply equal [ 3 ]`; AT-2 `expected 'You are working inside Orca. You are …' not to contain 'You are working inside Orca'`; ATE-1 `Received string: "Parte de You are working inside Orca. You are a dispatched worker."`; ATE-2 `expect(locator).toBeVisible()` do `abrir-trace` (elemento não achado); RI-5 `expected [] to deeply equal [ 2001 ]`. AT-3 e ATE-3 passam na base: são guardas.

Testes antigos contraditos, migrados antes do bind (nenhuma asserção de dado perdida): `tests/e2e/grafo-tela.spec.ts` (o teste dos ids que a lista esconde: quem tem `parte` na API abre com a linha, quem não tem segue "não encontrada"); `tests/unit/abrir-filho.spec.ts` AF-1 (label do pai: título de reserva, sem a 1ª mensagem); `tests/unit/runs-por-id.spec.ts` RI-3 (sem o worker, que agora abre; coberto por RI-5); `tests/unit/runs-id-rapido.spec.ts` RR-1 (os casos do worker e do juiz saíram dos hashes: agora abrem com `parte`, cobertos por RI-5 e AT-1; os demais hashes não mudam). Os demais e2e e unit da área passaram no protótipo.

## Bordas

- entrada: id inexistente, malformado e juiz sem mãe (tests/unit/runs-por-id.spec.ts RI-3, RI-5)
- legado: n/a — a lista e o `?run=` da raiz não mudam (tests/unit/abrir-filho.spec.ts AF-2)
- colisao: pai bot sem nome registrado vira o nome do bot; com título registrado vale o título (tests/unit/abrir-trace.spec.ts AT-2)
- tempo: n/a — sem relógio
- falha: n/a — sem I/O novo
- real: n/a — fixtures sintéticas; o supervisor mede `/?run=3500` e um executor da 3500 na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/abrir-trace.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/abrir-trace.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/abrir-trace.spec.ts && npm run build >/dev/null 2>&1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/abrir-trace.spec.ts tests/e2e/abrir-filho.spec.ts tests/e2e/grafo-tela.spec.ts; }
eval_3() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/abrir-trace.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/abrir-trace.spec.ts tests/unit/abrir-filho.spec.ts tests/unit/runs-por-id.spec.ts tests/unit/runs-id-rapido.spec.ts tests/unit/dispatch.spec.ts tests/unit/exec-lista.spec.ts tests/unit/tree.spec.ts; }
eval_1 && eval_2 && eval_3
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 200
  - id: eval_3
    description: eval_3
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 30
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
eval_1 && eval_2 && eval_3
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
