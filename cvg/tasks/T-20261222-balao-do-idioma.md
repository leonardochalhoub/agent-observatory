---
id: T-20261222-balao-do-idioma
title: "Balão do idioma inteiro a partir de 1200 px, sem rolar o cabeçalho"
titulo: "Balão do idioma: nome inteiro e sem corte"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/globals.css
  - src/components/idioma.css
  - tests/e2e/bandeira-sigla.spec.ts
  - tests/e2e/logo-acende.spec.ts
creates_paths: []
source_note: "F18a balao-do-idioma"
created: 2026-12-24T17:46:30Z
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
accepted_at: 2026-12-24T18:32:47Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/bandeira-sigla.spec.ts
signed_off: true
signed_off_by: supervisor:Simone
signed_off_at: 2026-12-24T18:11:19Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e7a6fef5e2ea73e19c3c349b52bd06e84fa09a49fbf62d4744c4fe89c8cb0ca4
accepted_tier: 1
accepted_attempt_id: 5c8a985a-420b-4609-ae5c-dbdbe4f0efb8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e7a6fef5e2ea73e19c3c349b52bd06e84fa09a49fbf62d4744c4fe89c8cb0ca4
acceptance_record_digest: sha256:2add84d60e161e131c6b8a2a58e7a26d1460cb3841d1b851646771406511d88e
---
Papel: worker Nina | especialista-telas; leia a definição dela e atue como tal.

# Balão do idioma: o nome inteiro à vista a partir de 1200 px, sem rolar o cabeçalho

## Pedido do dono
"o balão com o nome do idioma sai cortado a partir de 1200 px" (texto do pedido de 24/12, resumido pelo coordenador). Medido no painel-v1: escondido, o balão faz o cabeçalho rolar 22 px, e por isso LA-1 (tests/e2e/logo-acende.spec.ts:51) está vermelho.

## Behavior
- **B-1** — A partir de 1200 px, a barra do cabeçalho não rola na horizontal: `header.top` não tem `overflow-x: auto` e o balão do nome pode sair da barra sem criar rolagem [pedido: "o balão com o nome do idioma sai cortado a partir de 1200 px"]
- **B-2** — Com o mouse em uma bandeira, o balão do nome aparece inteiro: o ponto 4 px acima da base do balão é o próprio balão, e não o que está por cima dele [pedido: "o balão com o nome do idioma sai cortado a partir de 1200 px"]
- **B-3** — Com a sigla aberta (3 s depois de escolher), nenhum balão de nome fica à vista, nem o da bandeira sob o mouse [pedido: "o balão com o nome do idioma sai cortado a partir de 1200 px"]

## Onde mexer (arquivo e função)
1. `src/app/globals.css`, linha 51, regra `header.top`: sai `overflow-x: auto;`. Não mexa no resto da regra.
2. `src/components/idioma.css`, bloco `@media (min-width: 1200px)`:
   - `.idioma-opcao .idioma-nome` (a regra que hoje tem `top: calc(100% + 8px)`): passa a ter `top: 0`.
   - As duas regras que mostram o balão, `.idioma-opcao:hover .idioma-nome` e `.idioma-opcao input:focus-visible ~ .idioma-nome`, ganham `top: calc(100% + 8px)`. Sem isso o balão fica em cima da bandeira.
   - Regra nova, logo depois delas: `.idioma-trilho:has(.idioma-sigla.aberta) .idioma-opcao .idioma-nome { visibility: hidden; transition-delay: 0s; }`.
3. `tests/e2e/bandeira-sigla.spec.ts`: já está no commit do branch (BS-8 com `elementFromPoint` 4 px acima da base, e BS-14 com a sigla aberta). Não mexa nele.

## Armadilhas
- O `top` do balão é do mesmo bloco de media: não ponha a regra nova fora de `@media (min-width: 1200px)`.
- Sem `pointer-events: auto` na hora da medida, `elementFromPoint` devolve a bandeira, e BS-8 falha com o balão certo: a medida já faz isso sozinha, não tire.
- Não troque `toBeVisible` por `toHaveCount`: não vê corte. O teste de corte é o ponto de `elementFromPoint`.
- O Next regrava `next-env.d.ts`: não leve essa mudança no commit.

## Context
Estilo puro: nenhuma mudança em `src/server`, `src/lib` ou nos textos. O ensaio do coordenador (mesmo CSS, sete larguras, 1140 a 1920 px) está em `~/.local/state/obs-197/balao/final.mjs`, só para conferir; não é prova.

## Goal
Com o mouse, o nome do idioma aparece inteiro, não corta; o cabeçalho não rola a 1200 px e acima; com a sigla aberta, nenhum balão fica à vista; LA-1 e BS-8 ficam verdes.

## Bordas
- entrada: largura de 1200 px exata e 1199 px, nas duas bandeiras de fora do meio (tests/e2e/bandeira-sigla.spec.ts, eval_2)
- legado: a partir de 1200 px, o pino e a sigla da escolhida continuam como antes, com BS-1 a BS-7 verdes (tests/e2e/bandeira-sigla.spec.ts, eval_2)
- colisao: o balão de uma bandeira na borda direita do cabeçalho, que não pode criar rolagem (tests/e2e/logo-acende.spec.ts, eval_2)
- tempo: sigla aberta e fechada em 3 s, sem hora fixa (tests/e2e/bandeira-sigla.spec.ts, eval_2)
- falha: CSS fora do bloco de 1200 px muda o balão abaixo de 1200 px (tests/e2e/bandeira-sigla.spec.ts, eval_2)
- real: a tela com os três idiomas no navegador de teste, com o balão do nome de cada um (tests/e2e/bandeira-sigla.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: tipos e a unidade de estilo do balão (typecheck e vitest, sem navegador)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/static.spec.ts
}
# eval_2: o cabeçalho e o balão na tela, em 1200 e 1272 px, com o mouse e a sigla aberta
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && set -o pipefail
  npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true
  if [ "$rc" -ne 0 ]; then return "$rc"; fi
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/logo-acende.spec.ts tests/e2e/bandeira-sigla.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade de estilo (typecheck e vitest estático, até 2 min)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "cabeçalho sem rolagem a 1200 px (LA-1), balão inteiro com o mouse (BS-8) e nenhum balão com a sigla aberta (BS-14), em navegador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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
- supervisor: Simone | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste (os dois da folha já estão prontos no commit)
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
