---
id: T-20261222-pontos-nota
title: "Acertos do Designer no painel de Pontos"
titulo: "Pontos: acertos do Designer"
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
  - src/components/PainelPontos.tsx
  - src/components/muda.css
  - src/i18n/agile-muda.json
creates_paths: []
source_note: "F18a pontos-nota"
created: 2026-12-25T11:11:04Z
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
accepted_at: 2026-12-25T11:57:06Z
evidence_refs: []

tests:
  na: "teste commitado antes do bind: tests/e2e/agile-escala.spec.ts"
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-25T11:18:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:75f3a4b8e1e1eb013f02eb9fb7ccca5a0007318f6a7ec2ede8cf1b62530083d8
accepted_tier: 1
accepted_attempt_id: 740b3abc-d01c-41c5-930d-f87b53990498
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:75f3a4b8e1e1eb013f02eb9fb7ccca5a0007318f6a7ec2ede8cf1b62530083d8
acceptance_record_digest: sha256:f407435ed508da9f02eebb56f26dfa73c02c8a9224c6f6e244ea490007f56080
---
Papel: worker Breno | especialista-telas.

# Painel de Pontos: os acertos pedidos pelo Designer

## Pedido do dono
- "colocar os story points esperados por mim para aquela atividade" (24/12). O painel está no ar (nota 7,5 do Designer); esta folha faz os seis acertos dele para chegar a 9.

## Behavior
- **B-1** — A borda das cartas tem contraste de pelo menos 3:1 com o fundo do painel nos dois temas (use `var(--color-control-border)` se medir 3:1; senão `var(--fraco)`). [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-5 (eval_2).
- **B-2** — História concluída sem o valor do dono: sem pergunta, cartas, botão nem a frase dos nossos; no lugar, "Ficou sem palpite seu." (chave nova nos três idiomas: ["Quedó sin tu estimación.","Left without your estimate."]). Os três quadros seguem. [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-6 (eval_2).
- **B-3** — Até 899 px, o painel vem antes dos Detalhes (a espera continua a primeira): `order` no painel dentro da media query. [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-4 (eval_2).
- **B-4** — Nos três quadros, nome, valor e nota ficam na mesma altura: a linha do valor tem 36 px também com o cadeado (centrado). O cadeado tem 32 x 32 px e a nota (`small`) 12 px. [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-1 (eval_2).
- **B-5** — O botão desativado "Escolha uma carta" é preenchido apagado (`var(--trilho)`, texto `var(--fraco)`) e sem contorno (`border-color: transparent`). [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-1 (eval_2).

## Onde mexer
1. `src/components/muda.css`: regras `.painel-pontos`.
2. `src/components/PainelPontos.tsx`: o ramo da concluída sem valor e o tamanho do cadeado.
3. `src/i18n/agile-muda.json`: a chave nova.

## Goal
O painel de Pontos sem os defeitos que o Designer mediu.

## Context
- `src/components/PainelPontos.tsx`, `src/components/muda.css`, `src/components/conversa.css` (a media query de 899 px usa `order`; `.conversa-coluna` vira `display: contents`).

## Bordas
- entrada: n/a — sem campo novo.
- legado: n/a — sem dado novo.
- colisao: n/a — sem gravação nova.
- tempo: concluída sem hora de começo: quadro Medido com "–" (eval_2).
- falha: n/a — a peça de falha não muda.
- real: n/a — a prévia se olha à mão, sem gravar ponto.

## Success Criteria

```bash
# eval_1: tipos e textos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: os três arquivos de tela afetados
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run build 2>&1 | tail -40 && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && flock /tmp/agent-observatory-e2e.lock timeout 480 npx playwright test tests/e2e/agile-escala.spec.ts tests/e2e/agile-muda.spec.ts tests/e2e/conversa-na-tarefa.spec.ts --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e textos nos três idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "o painel com o desenho da amostra: cartas, quadros, medidas, 390 px e o campo dos Detalhes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 90
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Helena | agentspec:architect:genai-architect
- worker: Breno | especialista-telas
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
