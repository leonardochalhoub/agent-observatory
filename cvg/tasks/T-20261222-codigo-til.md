---
id: T-20261222-codigo-til
title: "Tokenomics: o registro de pastas do código aceita \"~/\" e expande antes do git"
titulo: "Tokenomics: \"~/\" no registro do código"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-codigo-por-dia]
supersedes: (none)

touches_paths:
  - src/server/codigo.ts
creates_paths: []
source_note: "defeito achado depois da folha codigo-por-dia: o registro real grava \"~/\" e a leitura não expande"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: bug
due_date: (none)
precondition: "codigo-por-dia no branch task/codigo-por-dia (dc7b66d1)"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
evidence_refs: []

tests:
  na: "teste escrito antes do bind: tests/unit/codigo-til.spec.ts"
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-25T11:37:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fbb366bd370dda5b6ddc71d91fcac11476725c5945e68d2d42812bfe788a62d8
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T11:41:14Z
accepted_tier: 1
accepted_attempt_id: 72f99774-17ce-4c52-9220-708c76f66ec2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fbb366bd370dda5b6ddc71d91fcac11476725c5945e68d2d42812bfe788a62d8
acceptance_record_digest: sha256:82affca8b7f6f5ba86c8a212403f76fa6e801f4d6e77ed624ed778b256e5c6c2
---

Papel: worker Davi | especialista-dados-ts.

# Tokenomics: o registro de pastas do código aceita "~/"

## Pedido do dono

O codigo.json real grava "pasta" começando com "~/", e a leitura não expande: toda leitura do git falha.

## Behavior

- **B-1** — Ao ler o registro do código, a pasta que começa com "~/" (ou é só "~") vira a pasta do usuário, antes de qualquer comando do git. Caminho absoluto e "~" no meio do caminho ficam como estão. O ramo não muda. [pedido: "toda leitura do git falha"]

## Context

- `src/server/codigo.ts`, `lerRegistroDoCodigo`, lê `pasta` e `ramo` sem tratar o "~". `contaRepositorio` recebe a pasta crua e o git não a entende.
- Não há outra folha tocando `src/server/codigo.ts` neste momento.

## Goal

Toda pasta do registro chega ao git já expandida, e os testes TIL-1 a TIL-5 passam.

## Onde mexer (arquivo e função)

- `src/server/codigo.ts`:
  - `export function expandeTil(caminho: string): string` (nova) — `"~"` vira `homedir()`; `"~/" + resto` vira `join(homedir(), resto)`; qualquer outro valor volta igual.
  - `lerRegistroDoCodigo` passa `pasta: expandeTil(valor.pasta)` ao montar cada entrada. O `ramo` não muda.
  - Sem outra mudança no arquivo.

## Behavior → provas

- B-1 → TIL-1 a TIL-5 (`tests/unit/codigo-til.spec.ts`)

## Bordas

- tempo: n/a — a expansão é uma conta sobre a string; sem disco, sem rede e sem relógio.
- falha: n/a — `homedir()` sempre devolve um valor; uma pasta que não existe continua sendo tratada como hoje (`contaRepositorio` devolve `null`).
- real: o "~/" do registro real vira a pasta do dono antes do git (eval_1: tests/unit/codigo-til.spec.ts, TIL-1 e TIL-5).
- entrada: "~/x" e "~" expandem; "a~b" fica como está (eval_1: tests/unit/codigo-til.spec.ts, TIL-1, TIL-2 e TIL-4).
- legado: o caminho absoluto, que já funcionava, não muda (eval_1: tests/unit/codigo-til.spec.ts, TIL-3).
- colisao: n/a — a folha escreve um arquivo só, e o branch parte do mesmo HEAD da folha codigo-por-dia.

## Rollback Plan

Reverter o commit da folha. O registro continua o mesmo; só volta a falhar a leitura do "~/".

## Success Criteria

```bash
# eval_1: tipos; a expansão (TIL-1 a TIL-5); a folha codigo-por-dia continua como estava (um arquivo de teste por vez)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 110 npx tsc --noEmit 2>&1 | tail -40 \
  && timeout 110 npx vitest run tests/unit/codigo-til.spec.ts --maxWorkers=2 2>&1 | tail -40 \
  && timeout 110 npx vitest run tests/unit/codigo-por-dia.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; expandeTil e lerRegistroDoCodigo com \"~/\", \"~\", caminho absoluto e \"a~b\"; a suíte da folha codigo-por-dia"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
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

- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
- juiz: Teo | agentspec:python:code-reviewer

## Observability Hooks

(none)

## Anti-Patterns

- Expandir o "~" no meio do caminho, ou em qualquer lugar fora de `lerRegistroDoCodigo`.
- Mudar o `ramo`, ou o caminho absoluto.
- Escrever um caminho pessoal no teste ou no código: a comparação usa `homedir()`.
- Mexer nos testes para passar.

## Do-Not-Touch

- `src/lib/codigo.ts`
- `src/server/ingest-worker.ts`
- `src/server/tokenomics.ts`
- `src/lib/tokenomics.ts`
- `src/components/tokenomics/engenheiro.tsx`
- `src/app/tokenomics/page.tsx`
- `src/i18n/tokenomics.json`
- `config/tokenomics.json`
- `tests/unit/codigo-por-dia.spec.ts`
- `tests/unit/codigo-til.spec.ts`
- `tests/e2e/tokenomics-codigo.spec.ts`
- `tests/unit/tokenomics.spec.ts`
- `tests/fixtures/tokenomics-config.json`
- `next-env.d.ts`

## Open Questions

(none)
