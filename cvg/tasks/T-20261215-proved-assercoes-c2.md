---
id: T-20261215-proved-assercoes-c2
title: "E-PROV de acordo com as regras do dono e com as fontes dos Passos e do contexto"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - tests/e2e/procedencia.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/procedencia.spec.ts
source_note: "T3b, SPEC_RESTANTE_PAINEL_V1.md"
created: 2026-12-15T07:08:43Z
tags: []
owner: (none)
priority: P1
severity: bugfix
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
signed_off_at: 2026-12-15T07:09:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ad38ed36ba3d8c2a4461fbd7c9f187df4370815f44f5da11300ac7fdda3ce58d
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T07:15:02Z
accepted_tier: 1
accepted_attempt_id: 15815ea1-8963-4140-8428-e961b7193da3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ad38ed36ba3d8c2a4461fbd7c9f187df4370815f44f5da11300ac7fdda3ce58d
acceptance_record_digest: sha256:80e2dab7b943e5ea977d368807addefd5cc583643c97c467da4b239440e9364b
---

# "E-PROV de acordo com as regras do dono e com as fontes dos Passos e do contexto"

> **Why:** As asserções do E-PROV são anteriores às regras do dono (um nó por agente, total não repetido, cartão aberto pelo foco, papel e temperatura) e não conheciam as fontes dos Passos e do contexto.

---

## Goal

Os três E-PROV passam, e cobrem também os Passos e o contexto máximo. Pronto quando o Exit Check passa.

---

## Context

- Só `tests/e2e/procedencia.spec.ts` muda (o teste é a entrega; o produto já está nos PRs 75 a 78). Os ajustes vêm de `proced-testes.patch` (um nó por agente, nunca agrupado; total não repetido no cabeçalho; foco abre o cartão, que é percorrido à parte) e da triagem do T3b.
- Cada ajuste cita a regra no PR: especialista é data-metric sem dígito (papel-estrutural); cabeçalho de contagem (cartao-papel B-6); textos fixos de temperatura (cartao-temperatura); regra do cache do Codex (custo-acabamento: trinta min, suposição); API do detalhe `/agentes/` (detalhe-a); aba Entrada e saída é só histórico (detalhe-c); cada chamada do detalhe traz a própria fonte (detalhe-chamadas), agora conferida contra o gabarito; passos e contexto máximo ganham regra própria.
- Nenhuma asserção é afrouxada ou pulada.

---

## Ciclo anterior

- causa: o merge do painel-v1 depois do bind pôs os arquivos de outras folhas no diff da base (BLAST_RADIUS); o relógio contou também o desvio das folhas total e duracao-dup
- correcao: ciclo novo sobre o painel-v1 atual, sem merge depois do bind
- skill: registrado no RELATORIO_T3b (folha só de teste: fazer o merge do painel-v1 ANTES do bind)

---

## Pedido do dono

- "Nunca se afrouxa nem se pula uma asserção"
- "muda o teste e cita a regra"

---

## Behavior

- **B-1** [pedido: "Nunca se afrouxa nem se pula uma asserção"] — os três E-PROV passam contra o produto atual.
- **B-2** [pedido: "muda o teste e cita a regra"] — a asserção de cada passo (tokens, US$, duração de modelo e de ferramenta, agente) e do contexto máximo confere as linhas apontadas contra as fixtures, e cada chamada do detalhe é conferida contra o gabarito.

---

## Casos (um teste por linha, escritos antes do bind)

| Caso | Teste |
|---|---|
| solo-main | procedencia E-PROV (solo-main) |
| codex-main | procedencia E-PROV (codex-main) |
| cartões, faces e topo | procedencia E-PROV cartões |

---

## Bordas

- entrada: `tests/e2e/procedencia.spec.ts`
- legado: n/a — sem migração
- colisao: `tests/e2e/procedencia.spec.ts` (irmãos iguais, handoff e chamada repetida)
- tempo: n/a — não depende de data
- falha: `tests/e2e/procedencia.spec.ts` (sem dado nunca vira zero)
- real: n/a — conferência na prévia depois do merge

---

## Papéis

- supervisor: Lia | agentspec:test:test-generator
- worker: Nuno | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Success Criteria

Checkout limpo precisa de `npm ci` antes. Os evals rodam `npm run build` antes dos testes.

```bash
# eval_1
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/procedencia.spec.ts --max-failures=1
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: typecheck, build e e2e da folha
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 600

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
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: claude-haiku-5-5
    effort: high
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` pelo `folha.py fim`.

- **Key metric:** evals verdes na conferência limpa; vermelhos não passam da base.
- **Alert condition:** mesmo achado depois de corrigido, 10 min sem commit ou veredito, ou o teto do `folha.py progresso`.
- **Log tail:** saída de `npx playwright test` no worktree do loop.

---

## Anti-Patterns

- **Não afrouxe** nem pule asserção.
- **Não copie** texto de mensagem real para fixture.

---

## Do-Not-Touch

- `tests/fixtures/`, `factory/`, `cvg/`, `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`.

---

## Open Questions

(none — this task is fully specified)
