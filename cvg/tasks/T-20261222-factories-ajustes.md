---
id: T-20261222-factories-ajustes
title: "Acertar entrelinha, colunas, estado repetido e brilho dos cartões das Factories"
titulo: "Ajustes dos cartões das Factories"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Factories.tsx
  - src/components/factories.css
  - tests/unit/factories-cartoes-leves.spec.ts
  - tests/e2e/factories-cartoes-leves.spec.ts
  - tests/e2e/factories.spec.ts
creates_paths: []
source_note: "tarefa 324, ajustes 1 a 4 do Designer"
created: 2026-12-26T01:30:00Z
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
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/unit/factories-cartoes-leves.spec.ts
    - tests/e2e/factories-cartoes-leves.spec.ts
    - tests/e2e/factories.spec.ts
signed_off_by: supervisor:Marta
signed_off_at: 2026-12-26T01:32:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:cf3950e41f34c9d623fd2f36484a6ef1c2e5726c29afeed67e76479e3cdb2484
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T01:43:37Z
accepted_tier: 1
accepted_attempt_id: fe565c61-0092-482f-8443-825870d5330f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cf3950e41f34c9d623fd2f36484a6ef1c2e5726c29afeed67e76479e3cdb2484
acceptance_record_digest: sha256:caa564a937cc631f10aa426b2fbb0e8ee2c9130817ea876a8ea5c98e5e19b622
---

# Ajustes dos cartões das Factories

Papel: worker Nina | especialista-telas.

## Pedido do dono
- "os ajustes 1 a 4: entrelinha a 984, vazio sob cartões curtos, estado repetido, brilho fraco"
- "Meta: nota 9"

## Context
Só `src/components/Factories.tsx` e `src/components/factories.css`, sobre a 324 já no `painel-v1`. Causas: abaixo de 1200 px o `min-height: 44px` dos links (`inline-flex`) estica a linha da frase e a do nome; a grade deixa buraco sob o cartão curto; `Agora` escreve `.factory-rotulo`, que repete o selo; a borda é a cor a 75% e o brilho é fraco. A página `/factories/[id]` não muda.

## Behavior
- **B-1** — GIVEN a tela a 984 px THEN a frase da caixa mantém linhas de 18 px com `text-wrap: pretty`, do nome ao selo há só o gap de 14 px, e os links seguem com área de toque de 44 px abaixo de 1200 [pedido: "entrelinha a 984"]
- **B-2** — GIVEN cartões de alturas diferentes THEN enchem colunas e, na mesma coluna, há 16 px entre um e o de baixo [pedido: "vazio sob cartões curtos"]
- **B-3** — GIVEN uma caixa de execução THEN não há o rótulo "Em andamento"/"Esperando você" dentro dela; a frase é a antiga, e o estado fica no selo do alto [pedido: "estado repetido"]
- **B-4** — GIVEN a caixa THEN a borda é a cor cheia do estado, o brilho no escuro é `0 0 16px 2px` a 60% e a opacidade anda de .45 a 1; com movimento reduzido ou pausa, .7 sem animação [pedido: "brilho fraco"]

## Contrato
- Link da tarefa no cartão: `display: inline`, sem `min-height`; a área vem de `padding` vertical (4 px; 14 px abaixo de 1200), que não muda a altura da linha. A frase (`.factory-agora`) leva `text-wrap: pretty`.
- Link do nome: abaixo de 1200 segue com 44 px e ganha `margin: -10px 0`, para a linha continuar com 24 px.
- `.factory-cartoes`: `display: block; columns: 3 340px; column-gap: 16px`. `.factory-cartao`: `break-inside: avoid; margin-bottom: 16px`. A ordem no DOM não muda.
- Sai o `.factory-rotulo` (marcação e CSS). `data-estado` e `--brilho-t` ficam.
- `.fac-exec`: `border: 1.5px solid var(--brilho-cor)` (3:1 no claro). Escuro (os dois seletores de tema do arquivo): `box-shadow: 0 0 16px 2px` com a cor a 60%. O claro segue com a sombra de hoje. `@keyframes`: 0.45 a 1.

## Goal
Os cartões ficam sem entrelinha solta nem buraco, com o estado dito uma vez e o brilho visível.

## Bordas
- entrada: n/a — sem entrada nova
- legado: a página da factory não muda (eval_2, FT-6, FT-7)
- colisao: três cartões em duas colunas e em uma (eval_2, CL-9)
- tempo: n/a — sem mudança em data
- falha: carregando e erro seguem como hoje (eval_2, FT-8)
- real: n/a — sem serviço externo; a tela é olhada na prévia

## Success Criteria

```bash
# eval_1: tipos, DOM sem navegador, CSS e tabelas de idioma
eval_1() {
  set -o pipefail
  timeout 240 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 240 npx vitest run tests/unit/factories-cartoes-leves.spec.ts tests/unit/factories-selos.spec.ts tests/unit/factories-periodo.spec.ts tests/unit/factories-tela.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}

# eval_2: a tela; o build vem antes e fora da trava; a trava só em volta do playwright
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/factories-cartoes-leves.spec.ts tests/e2e/factories.spec.ts tests/e2e/atalhos.spec.ts tests/e2e/factories-periodo.spec.ts tests/e2e/factories-e-numeros.spec.ts tests/e2e/periodo-factories.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, caixa sem rótulo, CSS do brilho e tabelas de idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4]
    terminal: true
    expected_duration_sec: 180
  - id: eval_2
    description: "entrelinha a 984, colunas, frase sem rótulo, brilho e testes antigos da aba"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 180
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
eval_1 && eval_2
```

## Rollback Plan

Reverter o merge da folha; não há dado nem esquema.

## Papéis
- supervisor: Marta | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- cor fixa em `.tsx`; reticências ou `line-clamp`; animar outra coisa que não `opacity`
- tirar a área de toque de 44 px para ganhar entrelinha
- editar teste para passar

## Do-Not-Touch
- `cvg/`
- `src/server/`
- `src/app/`
- `src/lib/`
- `src/i18n/`
- `src/components/data.ts`
- `config/`

## Open Questions
(none)
