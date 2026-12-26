---
id: T-20261222-link-de-arquivo
title: "Baixar imagem e apresentação funcionam com uma factory escolhida"
titulo: "Baixar imagem e apresentação funcionam com uma factory escolhida"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 15
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/FactoryNoTopo.tsx
creates_paths:
  - tests/e2e/link-de-arquivo.spec.ts
source_note: "(none)"
created: 2026-12-26T10:07:10Z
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
signed_off_by: supervisor:Lúcia
signed_off_at: 2026-12-26T10:36:40Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T10:55:17Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/link-de-arquivo.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:15184b92907c0524e656f549ba3b49bd6c8844ab3e74dc4e31e0253b1c92954c
accepted_tier: 1
accepted_attempt_id: bf9f4410-2d8f-4d6b-a075-d7d495f8cebc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:15184b92907c0524e656f549ba3b49bd6c8844ab3e74dc4e31e0253b1c92954c
acceptance_record_digest: sha256:290125e1ee25759990c7810eaa90ec49d125a0cf76a69e851cc341bc3f0af892
---

# Baixar imagem e apresentação funcionam com uma factory escolhida

> **Why:** com uma factory ou um período escolhido, o clique em "Baixar imagem" e em "Baixar apresentação" cancela o download.

---

## Pedido do dono
Baixar imagem e apresentação funcionam com uma factory escolhida.

---

## Context

`src/components/FactoryNoTopo.tsx`, função `completa` (captura de clique na janela): completa todo `a[href]` da mesma origem com a factory e o período. Um link de arquivo é `blob:http://...`, que tem a mesma origem: passa no filtro, e o `href` vira `http://127.0.0.1:porta/<uuid>?factory=...`. O navegador segue esse endereço, não acha o arquivo e cancela o download. Atinge "Baixar imagem" (página `/tarefas/N`) e "Baixar apresentação" (Tokenomics) quando há factory ou período escolhido.

Os links comuns entre abas continuam sendo completados como hoje; a correção não pode tirar isso.

---

## Goal

Um link de arquivo (com atributo `download`, ou com endereço que não é http nem https, como `blob:`) sai do clique com o mesmo endereço, mesmo com factory ou período escolhido. Os links comuns de uma aba para outra continuam levando a factory e o período. Teste novo `tests/e2e/link-de-arquivo.spec.ts` com LA-1 (PNG da imagem da tarefa) e LA-2 (HTML da apresentação da Tokenomics).

---

## Behavior

- **B-1** — GIVEN uma tela com `?factory=` escolhida e um link de arquivo (com `download` ou endereço `blob:`) WHEN o link é clicado THEN o download chega inteiro, com o mesmo endereço do link, sem factory nem período acrescentados [pedido: "Baixar imagem e apresentação funcionam com uma factory escolhida"]
- **B-2** — GIVEN a mesma tela com factory e período escolhidos e um link comum de uma aba para outra WHEN o link é clicado THEN o endereço segue levando a factory e o período [pedido: "Baixar imagem e apresentação funcionam com uma factory escolhida"]

---

## Vermelho na base
- tests/e2e/link-de-arquivo.spec.ts LA-1 e LA-2: o defeito que esta folha conserta. A completação do clique troca o `blob:` por `http://127.0.0.1:porta/<uuid>?factory=...`, e o download chega `canceled`.

## Bordas

- entrada: `?factory=` com id válido e período escolhido; sem factory nem período, o clique segue como hoje (tests/e2e/link-de-arquivo.spec.ts)
- legado: links comuns entre abas (B-2) são cobertos por `tests/e2e/filtro-barra.spec.ts` (FB-4), que não muda
- colisao: n/a — só `FactoryNoTopo.tsx` muda; o teste é arquivo novo
- tempo: o endereço é completado no clique, antes de o navegador seguir (captura na janela) (tests/e2e/link-de-arquivo.spec.ts)
- falha: link de outra origem e âncora `#` ficam como vieram (tests/e2e/link-de-arquivo.spec.ts)
- real: n/a — sem serviço externo; dados inventados

---

## Papéis
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer


## Success Criteria

```bash
# eval_1: os tipos passam com a correção
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  test -f src/components/FactoryNoTopo.tsx && npm run typecheck
}

# eval_2: LA-1 e LA-2 passam (o arquivo novo sozinho), e a navegação entre abas (FB-4) segue verde
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  test -f tests/e2e/link-de-arquivo.spec.ts || return 1
  npm run build &&
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/link-de-arquivo.spec.ts &&
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/filtro-barra.spec.ts
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: os tipos passam com a correção em FactoryNoTopo.tsx
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: LA-1 (PNG da imagem da tarefa) e LA-2 (HTML da apresentação) passam, e FB-4 segue verde
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 600

retry_policy:
  max_iterations: 15
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata: {}
```

---

## Exit Check

```bash
# Final proof-of-done. Returns 0 only when ALL evals pass.
eval_1 && eval_2
```

---

## Rollback Plan

1. `git checkout -- src/components/FactoryNoTopo.tsx`
2. remover `tests/e2e/link-de-arquivo.spec.ts`
3. status da tarefa volta para `parked` com `blocked_reason`

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't** filtrar só pela origem — `blob:` tem a mesma origem da página; o critério é o atributo `download` ou o esquema do endereço — é o que causa o defeito.
- **Don't** tirar a completação dos links comuns — B-2 depende dela; FB-4 vigia.
- **Don't** mudar o teste ou o eval depois da assinatura — a trava HMAC deixa de valer.

---

## Do-Not-Touch

- todo outro arquivo do repositório
- `tests/e2e/filtro-barra.spec.ts`, `tests/e2e/imagem*.ts` e `tests/e2e/tokenomics-apresentacao.spec.ts` (só leitura)

---

## Open Questions

(none — this task is fully specified)
