---
id: T-20261226-relatorios-csv-b
title: "Levar o Baixar CSV dos Traces para a linha do ao vivo"
titulo: "Botão do CSV dos Traces na linha do ao vivo"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261226-relatorios-csv]
supersedes: (none)

touches_paths:
  - src/components/Traces.tsx
  - src/components/baixar.css
creates_paths: []
source_note: "tarefa 346, correção da folha 1"
created: 2026-12-26T12:00:00Z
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
execution_backend: any
signed_off: true
signed_off_by: supervisor:Lia
signed_off_at: 2026-12-26T08:42:07Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T08:59:36Z
evidence_refs: []

tests:
  na: "teste comitado antes da assinatura"
signed_off_sig: hmac-sha256-v3:705d1b9b:59cbca879c0fd560f256a8cef6ffffad210e316a0e13fba778238a9686c810c9
accepted_tier: 1
accepted_attempt_id: 29c4caba-f8c8-4b7e-a430-4961a5525633
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:59cbca879c0fd560f256a8cef6ffffad210e316a0e13fba778238a9686c810c9
acceptance_record_digest: sha256:2d42bcfd6d82f8575c437c01b7cc443501fa519c581bbd1a891b7979e54ade0f
---

# Botão do CSV dos Traces na linha do ao vivo

## Pedido do dono
Revisão 1, item 24 (spec `~/.local/share/factory/specs/346/v1.md`): "Design com a Designer: botão bonito, elegante, profissional, de preferência pequeno e transparente."

## Behavior
- **B-1** — GIVEN a aba Traces com linhas a 1248×790 WHEN a lista aparece THEN o "Baixar CSV" está na `.ao-cab`, antes do ao vivo e à direita, a linha mede no máximo 32 px, e não há linha própria empurrando a tabela [pedido: "de preferência pequeno e transparente"]

## Context
A folha `relatorios-csv` pôs o botão em `.baixar-linha`, entre os filtros e a tabela: a tabela desceu 36 px (`traces-cabe` TCB-2, já vermelho na base, foi de 282 para 318). O caso BC-4 de `tests/e2e/baixar-csv.spec.ts` já está escrito (o WORKER não mexe em `tests/`).

## Goal
O botão não custa altura à lista de Traces, e BC-1 a BC-4 passam.

## Onde mexer
- `src/components/Traces.tsx`: a `.baixar-linha` some. Dentro da `.ao-cab`, antes do `<AoVivo>`, e só com `linhas.length > 0`: `<div className="baixar-cab">` com o `span.baixar-aviso` (`role="status"`, o aviso de divergência) e o `<BaixarCsv>`, com as mesmas props de hoje.
- `src/components/baixar.css`: nos seletores, `.baixar-linha` vira `.baixar-cab`; a regra `.baixar-linha` vira `.baixar-cab { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 4px 12px; margin-left: auto; }` (sem margem vertical). O aviso vazio não pode ocupar lugar (`.baixar-aviso:empty { position: absolute; }`). O FinOps não muda.

## Bordas
- entrada: n/a — nenhum dado novo; a posição é medida no navegador (eval_2)
- legado: o CSV, o FinOps e a pílula do ao vivo seguem iguais, casos BC-1, AT-2 e AT-11 (eval_2)
- colisao: botão e pílula na mesma linha sem um passar por cima do outro (eval_2)
- tempo: n/a — sem data nova; o nome do arquivo segue coberto pela unidade (eval_1)
- falha: página que falha ainda mostra o aviso, caso BC-3 (eval_2)
- real: 390 e 984 px com botão de 44 px e sem rolagem lateral, caso BC-2 (eval_2)

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/csv.spec.ts && ( set -o pipefail; { npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/csv.spec.ts tests/unit/static.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/baixar-csv.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "BC-|AT-2 |AT-11 " tests/e2e/baixar-csv.spec.ts tests/e2e/ao-vivo-em-todas.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade do CSV e varredura de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "o botão na linha do ao vivo, os downloads de antes e a pílula de Traces"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Lia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os dois arquivos.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- mexer em `ao-vivo.css`, no FinOps ou no `BaixarCsv.tsx`

## Do-Not-Touch
- `src/server/`, `src/app/`, `tests/`, `package.json`

## Open Questions
(none)
