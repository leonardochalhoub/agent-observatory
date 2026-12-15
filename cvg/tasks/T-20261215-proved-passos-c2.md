---
id: T-20261215-proved-passos-c2
title: "Cada numero da lista de Passos abre o arquivo e a linha que o explicam"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: T-20261215-proved-passos

touches_paths:
  - src/components/Spans.tsx
  - src/server/spans.ts
  - src/server/metrics.ts
  - src/app/api/provenance/route.ts
  - src/app/api/runs/[id]/spans/route.ts
  - tests/e2e/passos-fonte.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/passos-fonte.spec.ts
source_note: "T3b, SPEC_RESTANTE_PAINEL_V1.md"
created: 2026-12-15T05:18:47Z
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
signed_off_at: 2026-12-15T05:20:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d57a226446d8516bfad7829c44831846998e5fa002dc9ef2b3d6c403fd41856a
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T05:33:36Z
accepted_tier: 1
accepted_attempt_id: 5b27e528-a5c9-4c8f-9ac5-e97643c277e5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d57a226446d8516bfad7829c44831846998e5fa002dc9ef2b3d6c403fd41856a
acceptance_record_digest: sha256:b11872c1d54f5faf0858932d6d25840e1fb61fcb2c1041b2ad944de848d8c8d9
---

# "Cada numero da lista de Passos abre o arquivo e a linha que o explicam"

> **Why:** A lista de Passos mostra tokens, US$ e duracoes sem 'ver a fonte' (E-PROV).

---

## Goal

Todo numero da lista de Passos e um botao de fonte, e a fonte aponta o arquivo e a linha de cada chamada. Pronto quando o Exit Check passa.

---

## Context

- `src/components/Spans.tsx` monta cada passo como string (`text()`). Passe a montar JSX com o componente `Num` de `src/components/Provenance.tsx` (`text` = só o valor; `src` = o que vai para a API; `field` = data-field). O texto visível da linha continua igual (`modelo: X · 8 s (inferida) · 8.110 tokens · ≈ US$ 0,01`).
- `src/server/spans.ts` monta os passos: acrescente em cada `Span` de agente o `run` (id do agente) e no de modelo o `call` (id em `usage`).
- `src/server/metrics.ts` (`sources`) e `src/app/api/provenance/route.ts` dão a fonte. Novos pedidos: `?field=total|usd&call=<id>` (só as linhas daquela chamada, das `origins` de `usage`, com a mesma regra e a mesma nota do Codex dos outros pedidos) e `?field=duracao&step=m<id>|f<id>` (os DOIS registros: na ferramenta, a chamada e o resultado; no modelo, o evento anterior e a chamada, os mesmos que `runSpans` usa para calcular). Ids inválidos = 400.
- A duração do agente usa o pedido que já existe: `field=duracao&runs=<id>`. O total das chamadas usa `field=total&runs=<ids de todos os agentes da árvore>`.
- O que não tem valor (sem preço, sem duração) continua texto simples, sem botão.

---

## Ciclo anterior

- causa: o P6 esperava as linhas 3,4,5,7,8,9; a fonte devolve só as que sustentam algum valor da chamada (origins)
- correcao: o P6 passa a exigir os quatro message.id, um por chamada
- skill: registrado no RELATORIO_T3b (expectativa de fonte vem das origins, não das linhas da fixture)

---

## Pedido do dono

- "o servidor precisa expor a fonte (arquivo e linha) por chamada, e `Spans.tsx` precisa mostrar o link, como as outras telas fazem."
- "Arquivo e linha de cada número"

---

## Behavior

- **B-1** [pedido: "o servidor precisa expor a fonte (arquivo e linha) por chamada, e `Spans.tsx` precisa mostrar o link, como as outras telas fazem."] — tokens e US$ de cada passo de modelo são botões `data-metric` (só o valor no texto, `data-field` `total` e `usd`) e a janela da fonte mostra o arquivo e a linha daquela chamada.
- **B-2** [pedido: "o servidor precisa expor a fonte (arquivo e linha) por chamada, e `Spans.tsx` precisa mostrar o link, como as outras telas fazem."] — a duração de cada passo (agente, modelo, ferramenta) é botão `data-metric` com `data-field="duracao"`; a fonte mostra os registros cujos horários dão a duração (dois, no modelo e na ferramenta).
- **B-3** [pedido: "o servidor precisa expor a fonte (arquivo e linha) por chamada, e `Spans.tsx` precisa mostrar o link, como as outras telas fazem."] — o total das chamadas é botão `data-metric` `data-field="total"` e aponta as linhas de todas as chamadas.
- **B-4** [pedido: "o servidor precisa expor a fonte (arquivo e linha) por chamada, e `Spans.tsx` precisa mostrar o link, como as outras telas fazem."] — passo sem preço ou sem duração não tem botão; `call`, `step` malformados dão 400.

---

## Casos (um teste por linha, escritos antes do bind)

| Caso | Teste |
|---|---|
| tokens de uma chamada | passos-fonte P1 |
| equivalente de uma chamada | passos-fonte P2 |
| duração do modelo | passos-fonte P3 |
| duração da ferramenta | passos-fonte P4 |
| duração do agente | passos-fonte P5 |
| total das chamadas | passos-fonte P6 |
| sem preço | passos-fonte P7 |
| pedido malformado | passos-fonte P8 |

---

## Bordas

- entrada: `tests/e2e/passos-fonte.spec.ts` (P8, id malformado)
- legado: n/a — sem migração; usa as colunas `origins`, `src_path`, `src_line` que já existem
- colisao: `tests/e2e/passos-fonte.spec.ts` (P1: várias linhas repetem o mesmo message.id e só a chamada certa é apontada)
- tempo: `tests/e2e/passos-fonte.spec.ts` (P3 e P4: a diferença dos horários dos dois registros é a duração)
- falha: `tests/e2e/passos-fonte.spec.ts` (P7, sem preço)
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
  test -f tests/e2e/passos-fonte.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-fonte.spec.ts tests/e2e/spans.spec.ts tests/e2e/span-kinds.spec.ts tests/e2e/rotulos-grafo.spec.ts --max-failures=2 && npx vitest run tests/unit/spans.spec.ts tests/unit/span-detail.spec.ts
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
    verifies: [B-1, B-2, B-3, B-4]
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
    model: claude-sonnet-5-5
    effort: low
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

- **Não edite** os testes: eles já dizem o comportamento pedido.
- **Não invente** fonte: sem registro, sem botão.
- **Não copie** o conteúdo das mensagens para a janela da fonte.

---

## Do-Not-Touch

- `tests/fixtures/`, `factory/`, `cvg/`, `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`.

---

## Open Questions

(none — this task is fully specified)
