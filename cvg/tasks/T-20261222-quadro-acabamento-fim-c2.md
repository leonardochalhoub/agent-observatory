---
id: T-20261222-quadro-acabamento-fim-c2
title: "Quadro at 390 px: tab rows, eye and move button targets"
titulo: "Quadro no celular: abas iguais e alvos de toque maiores"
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
  - src/components/quadro.css
  - src/components/vigia.css
  - tests/e2e/quadro-acabamento-fim.spec.ts
creates_paths: []
source_note: "tarefa 339, última etapa; só CSS, sem dado, sem texto novo"
created: 2026-12-26T14:00:00Z
tags: [risco-baixo]
owner: (none)
priority: P2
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
    - tests/e2e/quadro-acabamento-fim.spec.ts
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T13:39:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c089a8991b429b52d211a3f706d97c7157e5ac0f0fde5ea30fcf4852e221e98f
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T13:55:33Z
accepted_tier: 1
accepted_attempt_id: 77ea2c77-2cd4-480f-9859-df637ae7acc6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c089a8991b429b52d211a3f706d97c7157e5ac0f0fde5ea30fcf4852e221e98f
acceptance_record_digest: sha256:cff8aa95125f9956b2e19b50dc58db3d16378d73a014ee5c8f21cd4eae6ff02f
---

# Quadro no celular: abas em linhas iguais, alvos do Vigia e do botão de mover

## Pedido do dono
"Designer na prévia: escuro 8,9, claro 8,8. Falta: 1. As cinco abas em linhas iguais a 390 px. 2. Olho com alvo de 44 px e botão de mover sem contorno, os dois com nome acessível. 3. Só se couber sem folha nova: respiro do Vigia e a linha vazia no cartão sem descrição. Nada além disso."

## Ciclo anterior
- causa: o contrato mandava só `width: 44px`; o `margin-inline: -4px` herdado deixa o alvo com 36 px e o AQ-2 caiu duas vezes igual
- correcao: o contrato manda também `margin-inline: 0` no olho até 640 px
- skill: lição 094 (ler a falha antes de subir o modelo)

## Behavior
- **B-1** — GIVEN o quadro a 390 px WHEN a barra das cinco abas aparece THEN ela tem duas linhas (3 em cima, 2 embaixo), cada uma do começo ao fim da barra, e nenhum rótulo corta [pedido: "As cinco abas em linhas iguais a 390 px"]. Prova: AQ-1.
- **B-2** — GIVEN o quadro a 390 px WHEN o olho do Vigia aparece THEN o alvo tem 44 × 44 px e o nome acessível começa por "Vigia" [pedido: "Olho com alvo de 44 px"]. Prova: AQ-2.
- **B-3** — GIVEN um cartão a 390 px WHEN o botão de mover aparece THEN ele não tem contorno nem fundo em repouso, tem 44 × 44 px e nome acessível "Mudar a posição de…" [pedido: "botão de mover sem contorno"]. Prova: AQ-3.
- **B-4** — GIVEN o quadro a 390 px WHEN a linha do Vigia e a barra das abas aparecem THEN há pelo menos 4 px entre elas [pedido: "respiro do Vigia"]. Prova: AQ-4.

## Context
- Só CSS: nenhum texto novo, nenhum número, rota ou componente muda. Nenhuma chave nova em `src/i18n`: os dois nomes acessíveis já existem (`Vigia {estado}` em `src/components/Vigia.tsx:232`, chave em `principal.json`; `Mudar a posição de “{titulo}”` em `src/components/MoverCartao.tsx:136`, chave em `principal.json:227`).
- A barra de abas é `AbasDoQuadro` (`src/components/Quadro.tsx:881-894`), usada também pelo quadro da Agile (`src/components/QuadroAgile.tsx:638`, raiz `.quadro.qe`). O botão de mover (`BotaoPosicao`) também é da Agile. Por isso as regras novas miram `.quadro:not(.qe)`, como as regras de 390 px que já estão em `quadro.css`.
- Medida de base (página de teste sem build, fonte do sistema, contagens inventadas): larguras naturais das cinco abas 104, 125, 109, 94 e 105 px; a barra tem 358 px. Hoje quebra em 3 (346 px) e 2 (203 px): as linhas têm larguras diferentes.
- A linha vazia do cartão sem descrição vem da reserva de 42 px do `.quadro-meta` (quadro.css, bloco de 640 px). Essa reserva também garante a altura do pé para o botão de mover (teste QC-11). Por isso o item 3b fica fora desta folha (ver Open Questions).

## Goal
Em 390 px: AQ-1 a AQ-4 passam; os testes antigos do quadro e do Vigia seguem verdes no fechamento; nenhum arquivo de `src/` além dos dois CSS muda.

## Onde mexer

### `src/components/quadro.css`
- No bloco `@media (max-width: 900px)` que tem `.quadro-abas button` (perto da linha 37), acrescentar uma regra:
  ```css
  /* tarefa 339, última etapa: cada linha de abas ocupa a largura toda, dividida entre as suas abas (3 em cima, 2 embaixo) */
  .quadro:not(.qe) .quadro-abas button { flex: 1 1 auto; }
  ```
  `flex: 1 1 auto` (e não `1 1 0`) porque o rótulo tem `nowrap`: com base zero, as cinco caberiam numa linha só e cortariam.
- No bloco `@media (max-width: 640px)`, perto da linha 308 (`.quadro:not(.qe) .quadro-cab .vigia`): acrescentar `margin-bottom: 4px;` (respiro, B-4).
- No mesmo bloco, depois da linha 322 (`.quadro-posicao { position: absolute; ... }`):
  ```css
  .quadro:not(.qe) .quadro-coluna .quadro-posicao > button { border: 0; background: transparent; }
  ```
  Sem contorno e sem fundo (como o ícone de ordem, T341-8). O contorno de foco do navegador continua.

### `src/components/vigia.css`
- No bloco `@media (max-width: 640px)` (linhas 79-81), acrescentar `.vigia-olho { width: 44px; margin-inline: 0; }` (o `margin-inline: -4px` de até 900 px encolhe o invólucro e o `max-width: 100%` deixa o olho com 36 px) (o alvo a 390 px passa a ser 44 × 44; a 48 px de hoje fica só no computador, B-11 de VE-1).

## Bordas
- entrada: 390 px (eval_2)
- legado: 984 e 1248 px não mudam (eval_2)
- colisao: n/a — as regras miram .quadro:not(.qe); a Agile não muda
- tempo: n/a — só posição e aparência.
- falha: n/a — sem estado novo.
- real: n/a — dados inventados da cena.

## Success Criteria

```bash
# eval_1: tipos (o arquivo de teste compila)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 200 npm run typecheck 2>&1 | tail -20
}
# eval_2: o arquivo novo sozinho (build antes; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -30; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock bash -c 'set -o pipefail; npx playwright test tests/e2e/quadro-acabamento-fim.spec.ts --reporter=line 2>&1 | tail -40'
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "os arquivos de teste compilam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "AQ-1 a AQ-4 passam no navegador a 390 px (AQ-5 fica fixme)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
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
  required_tools: [git, bash, node]
  timeout_minutes: 25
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
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Do-Not-Touch
- `src/components/*.tsx` e `src/i18n/*.json` (só CSS nesta folha; nenhum texto novo)
- `src/app/globals.css` (a regra global de `button` continua)
- regras de `.quadro.qe` e de `quadro-epico.css` / `sprint-quadro.css` (Agile)

## Rollback Plan
Reverter as quatro linhas de CSS acrescentadas em `quadro.css` e `vigia.css`.

## Observability Hooks
(none)

## Anti-Patterns
- tirar o contorno de foco do botão de mover ou do olho (`:focus-visible` precisa continuar visível)
- usar `display: none` ou `visibility` para "resolver" um alvo
- mudar a reserva de 42 px do `.quadro-meta` para remover a linha vazia (quebra QC-11; ver Open Questions)
- dar `flex: 1 1 0` às abas (cortaria os rótulos em uma linha)
- editar teste para o teste passar

## Open Questions
1. "Em linhas iguais" foi lido como: cada linha de abas ocupa a largura toda e divide-a entre as suas abas (3 em cima, 2 embaixo). Uma linha só não cabe em 390 px sem cortar (larguras naturais somam 553 px; a barra tem 358 px). Se o dono quis outra coisa, AQ-1 muda junto.
2. Item 3b (linha vazia no cartão sem descrição) fica FORA desta folha. Tirar a reserva de 42 px do pé quebra QC-11 ("o botão cabe na altura do pé", `acima >= -0.5`) para cartão sem descrição. Decisão do dono: (a) aceitar mudar QC-11 para esses cartões e ligar AQ-5 (`test.fixme` → `test`), ou (b) deixar como está. Sem resposta, segue (b).
3. O quadro da Agile usa as mesmas abas e o mesmo botão de mover e não muda (escopo `.quadro:not(.qe)`). Se o dono quiser o mesmo acabamento lá, é outra folha.
