---
id: T-20261213-ligacao-orca-resultado
title: "Workers no grafo de quem chamou, pelo resultado registrado"
status: ready
signed_off: true
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/server/derive.ts
  - src/server/metrics.ts
  - src/components/Runs.tsx
  - tests/unit/dispatch.spec.ts
creates_paths:
  - tests/unit/dispatch.spec.ts
source_note: "Pedido direto do dono."
created: 2026-12-14T02:00:00Z
evidence_refs: []
tags: [v1]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T01:57:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:57a1bd2612f39fa5d72e6144013d27a6cab74eddfe51fc02f51b4524a494ca3c
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-14T02:10:38Z
accepted_tier: 1
accepted_attempt_id: 63fd07ae-21d8-4d30-8ac2-db6559c0db95
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:57a1bd2612f39fa5d72e6144013d27a6cab74eddfe51fc02f51b4524a494ca3c
acceptance_record_digest: sha256:4ef2b7852d98563c9ce84d93f5d45df4258a896320b1b07624e2ee477422169c
---

# "Workers no grafo de quem chamou, pelo resultado registrado"

> **Why:** cada worker da Orca aparece como execução solta.

---

## Goal

O grafo de quem chamou mostra os workers; a lista não os mostra à parte.

---

## Context

Só prova registrada liga; nunca inventar ligação. Nenhum comando é lido nem interpretado. Julgue só este diff, contra a regra de B-1.

---

## Pedido do dono

"O dono está há horas esperando ver workers no grafo." "o worker tem o dispatch id no preâmbulo (início da primeira mensagem); o pai é a sessão cujo RESULTADO de ferramenta traz 'dispatchId=<esse id>' junto de 'state=ready', com horário pouco antes do nascimento do worker (janela curta). Zero ou mais de um candidato = sem ligação ('não registrado'), nunca adivinhar. Sessões cvg-judge ficam fora de deriveDispatch." "Ligação de juízes continua estacionada." "O grafo de quem chamou mostra os workers; a lista não os mostra à parte."

## Behavior

- **B-1** — Worker: `--dispatch-id` no preâmbulo (início da primeira mensagem, antes da tarefa). Pai: a única sessão com um resultado de ferramenta que tem, na mesma linha, `dispatchId=<id>` e `state=ready`, cuja chamada começou até 60 s antes do nascimento do worker (o resultado em si volta segundos depois do nascimento, porque a ferramenta espera o worker ficar pronto). Cria aresta spawn. Zero ou mais de uma sessão: sem ligação. O comando nunca é lido. Vale sobre a pasta-mãe do Orca. [pedido: "junto de 'state=ready'"]
- **B-2** — Sessão codex em pasta `cvg-judge-*` não é worker nem pai por despacho, nem participante; sai da lista. A ligação dela está estacionada. [pedido: "Sessões cvg-judge ficam fora de deriveDispatch"]
- **B-3** — A lista (e `?run=`) não mostra quem foi criado por outra execução nem juiz. Bot sem criador é mostrado. [pedido: "a lista não os mostra à parte"]

---

## Bordas

- entrada: preâmbulo colado, id só na tarefa, id parecido, followUpOf, ready ausente ou em outra linha (tests/unit/dispatch.spec.ts)
- legado: arestas são refeitas a partir do banco a cada ciclo (tests/unit/derive.spec.ts)
- colisao: duas sessões candidatas não ligam; dois resultados da mesma sessão ligam (tests/unit/dispatch.spec.ts)
- tempo: chamada depois do nascimento ou mais de 60 s antes não liga (tests/unit/dispatch.spec.ts)
- falha: corpo cortado antes da linha não liga (eval_1, caso sem-ready)
- real: eval_1 e cópia do banco real: 82 ligações por despacho

## Ciclo anterior

- causa: a prova interpretava o comando shell do coordenador, e o juiz achava um caso de borda novo por rodada
- correcao: desenho trocado; vale só o resultado registrado, sem ler comando
- skill: fabrica-licoes, provar pelo resultado registrado; 2a borda do mesmo mecanismo troca o desenho

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/dispatch.spec.ts && npm run build && npx vitest run && npx playwright test tests/e2e/juiz-tela.spec.ts tests/e2e/grafo-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de ligacao-orca-resultado
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 90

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
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Reverter o PR.

## Observability Hooks

Arestas com origin `dispatch`.

## Anti-Patterns

Ligar por semelhança sem prova.

## Do-Not-Touch

src/server/db.ts e os adaptadores.

## Open Questions

Nenhuma.
