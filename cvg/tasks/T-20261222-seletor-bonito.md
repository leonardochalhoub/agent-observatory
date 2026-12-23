---
id: T-20261222-seletor-bonito
title: "O seletor de idioma bonito, par do interruptor de tema"
titulo: "Seletor de idioma e botão de tema do mesmo jeito"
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
  - src/lib/idioma.ts
  - src/components/Idioma.tsx
  - src/components/idioma.css
  - src/components/tema.css
  - src/app/globals.css
creates_paths:
  - tests/e2e/seletor-bonito.spec.ts
source_note: "F18a seletor-bonito"
created: 2026-12-23T15:50:39Z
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
accepted_at: 2026-12-23T16:11:18Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/seletor-bonito.spec.ts
signed_off: true
signed_off_by: supervisor:Paula
signed_off_at: 2026-12-23T15:52:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:979b6e0b4daf56ff37400d863c4ba3af9f33947914f23d6b7f88e22ceb826230
accepted_tier: 1
accepted_attempt_id: 6893a516-fc4f-46dd-a51b-83f0eabd5964
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:979b6e0b4daf56ff37400d863c4ba3af9f33947914f23d6b7f88e22ceb826230
acceptance_record_digest: sha256:a6c346ab96d85b9957a07ccd5f249ab5812f2dac31becd422e0ae36c8d920e81
---
Papel: worker Vito | especialista-telas; leia a definição dela e atue como tal.

# O seletor de idioma bonito, par do interruptor de tema

## Pedido do dono
"O toggle de idiomas está feio. ajude a montar uma spec para deixar esse toggle muito bonito. Numa escala sua de 0 a 10, quero pelo menos 9" (23/12, 11h08). E, sobre as siglas: "não é PT, é PT-BR" (23/12, 11h28). O bot Designer desenhou e deu nota 9,2 à amostra que o dono recebeu; estas são as medidas dela.

## Behavior
- **B-1** — A partir de 1200 px, os três idiomas ficam à vista num trilho liso de 246 × 32, sem bordas, e um pino cheio de 80 × 26 fica por baixo do escolhido. O pino é a única marca do escolhido [pedido: "deixar esse toggle muito bonito"]
- **B-2** — O interruptor de tema é da mesma família: trilho de 56 × 32 e pino de 26, com as mesmas cores do seletor, a 12 px dele em toda largura [pedido: "deixar esse toggle muito bonito"]
- **B-3** — As siglas dizem idioma e país: PT-BR, ES-ES e EN-US. A barra inteira continua cabendo sem rolar, com números grandes nas abas, nos três idiomas [pedido: "não é PT, é PT-BR"]
- **B-4** — Ao trocar, o pino desliza até o escolhido em 180 ms; quem pede menos movimento não vê nada se mexer. O segmento sob o mouse se destaca, e o foco do teclado tem um anel de 2 px [pedido: "deixar esse toggle muito bonito"]
- **B-5** — Abaixo de 1200 px, um botão de 94 × 32 com bandeira, sigla e seta abre a lista de 280 px, alinhada a ele pela direita, com os nomes inteiros, linhas de 44 px e o aviso todo à vista [pedido: "deixar esse toggle muito bonito"]
- **B-6** — Pelo teclado, as setas trocam, Home e End vão às pontas, e na lista Enter confirma e fecha, sem abrir de novo [pedido: "deixar esse toggle muito bonito"]

## Onde mexer (arquivo e função)
1. `src/lib/idioma.ts`: em `IDIOMAS`, as siglas `PT-BR`, `ES-ES` e `EN-US`. Nada mais neste arquivo.
2. `src/components/Idioma.tsx`:
   - `Bandeira`: `viewBox="0 0 18 18"`, sem `width` nem `height`, redonda pelo CSS. Brasil: campo, losango `M9 3 16 9 9 15 2 9Z` e círculo de raio 2.9 no centro. Espanha: campo `faixa-a` e uma `faixa-b` `M0 4.5H18V13.5H0Z`. Estados Unidos: campo `faixa-a`, três listras `faixa-b` (`M0 2.57H18V5.14H0ZM0 7.71H18V10.29H0ZM0 12.86H18V15.43H0Z`), `canto` `M0 0H9.5V10.29H0Z` e `estrelas` (seis quadrados de 1.4 em x 3, 5.2, 7.4 e y 3.2, 6.4). Por cima de todas, `<circle className="anel" cx="9" cy="9" r="8.5" />` no lugar do `contorno`.
   - `SeletorDeIdioma`: no botão, depois da sigla, a seta (`svg.idioma-seta`, `viewBox="0 0 12 12"`, `M3 4.5 6 7.5 9 4.5`, `aria-hidden`). No `radiogroup`, a classe `idioma-trilho` e a propriedade CSS `--escolhido` com a posição do idioma em `ORDEM` (0, 1 ou 2); dentro dele, antes das opções, `<span className="idioma-pino" aria-hidden="true" />`. Em cada opção, `lang` do idioma dela e, no fim, o certo (`svg.idioma-certo`, `viewBox="0 0 16 16"`, `M3.5 8.5 6.5 11.5 12.5 5`, `aria-hidden`).
   - `onKeyDown` no `radiogroup`: Home e End chamam `preventDefault()`, focam o rádio da ponta e escolhem o idioma dele (com `muda` e `setTrocado`, como o `onChange`); Enter com a lista aberta (`:popover-open`) chama `preventDefault()` ANTES de `hidePopover()`. Sem isso, o foco volta ao botão no meio da tecla e o mesmo Enter abre a lista de novo.
3. `src/components/idioma.css` (reescreva o arquivo):
   - `:root { --trilho: light-dark(#e4e4e7, #27272a); --pino: light-dark(#18181b, #f4f4f5); --no-pino: light-dark(#fafafa, #18181b); --desliza: 180ms cubic-bezier(.3, .7, .2, 1); }`. O tema usa as mesmas quatro.
   - `header.top .idioma`: `display: flex; align-items: center; flex: none; margin-left: auto`; com `margin-right: -4px` em `@media (min-width: 1201px), (max-width: 600px)`. O filete (`::after`) sai.
   - `.bandeira`: 18 × 18, `clip-path: circle(50%)`, opacidade 1 em todo estado; `.anel` sem preenchimento, traço de 1 px `rgb(0 0 0 / .18)`. As cores dos países são as de hoje; `estrelas` é branca.
   - `.idioma-sigla`: fonte da página (não a mono), 12/16, peso 600 e `letter-spacing: .04em` em todo estado; só a cor muda.
   - `.idioma-opcao`: `position: relative`, em linha. O rádio cobre a opção inteira (`position: absolute; inset: 0; width: 100%; height: 100%`), sem borda nem fundo, e é ele que recebe o clique e o foco; o resto fica por cima, com `z-index: 1` e `pointer-events: none`. O anel de foco é o do site (a regra `:focus-visible` do `globals.css`): não escreva outro.
   - A partir de 1200 px: botão, nomes, aviso e certos somem; a lista vira caixa comum (`position: static`, sem borda, fundo nem sombra, `margin: 1px 0 0`). Trilho de 246 × 32, `padding: 3px`, raio 16, fundo `--trilho`. Pino absoluto em 3 px, 80 × 26, raio 13, fundo `--pino`, `transform: translateX(calc(var(--escolhido) * 80px))`, `transition: transform var(--desliza)`; com o trilho em `:active`, mais `scale(.97)` em 80 ms. Opção de 80 × 26, vão de 6, raio 13, cor `--color-muted`, com `::before` de `inset: -9px 0` para o alvo de 44 px; sob o mouse, fundo `light-dark(rgb(0 0 0 / .05), rgb(255 255 255 / .1))` e cor `--color-ink`; escolhida, sem fundo e cor `--no-pino`.
   - Abaixo de 1200 px: botão de 94 × 32, raio 16, sem borda, fundo `--trilho`, cor `--color-ink`, vão de 5, `padding: 0 6px 0 7px`, `margin: 1px 0 0`, e `::before` de `inset: -6px 0` para o alvo de 44 px. A seta de 12 px gira 180° com a lista aberta (`.idioma:has(.idioma-lista:popover-open)`), com `transition: transform var(--desliza)`. Lista `position: absolute; inset: 48px 92px auto auto` (até 600 px, `right: 8px`), `width: min(280px, calc(100vw - 16px))`, `max-height: calc(100vh - 56px)`, `padding: 6px`, `overflow-y: auto`, `white-space: normal`, borda de 1 px `light-dark(#d4d4d8, var(--color-border))`, raio 12, fundo `--color-subtle`, cor `--color-ink`, sombra `0 8px 24px light-dark(rgb(0 0 0 / .15), rgb(0 0 0 / .35))`. Nela, pino e siglas somem; cada opção tem 44 px, raio 8, `padding: 0 12px`, vão de 12, bandeira de 20, nome 14/20 peso 500 e o certo de 16 px só na escolhida, que tem o fundo `--trilho`; sob o mouse, metade dele. O aviso: 12/16, `--color-muted`, `margin: 4px 0 0`, `padding: 8px 12px 12px`, filete em cima `light-dark(#e4e4e7, var(--color-border))`.
   - `@media (prefers-reduced-motion: reduce)`: seta e pino com `transition-duration: 0s`, e o pino sem o `scale`.
4. `src/components/tema.css` (reescreva; o `ThemeButton.tsx` não muda): botão de 56 × 44, `margin: 1px 0 0`, sem borda nem fundo, sem `outline` próprio; o anel de foco vai no trilho (2 px `--accent`, a 2 px, como o do site). Trilho de 56 × 32, raio 16, sem borda, fundo `--trilho`. Pino de 26 em 3 px, redondo, fundo `--pino`, cor `--no-pino`, `transition: transform var(--desliza)`; no escuro, `translateX(24px)` e a lua no lugar do sol, pelos mesmos dois seletores de hoje (sistema e `data-theme`). Ícones de 14 px, traço 2.57; os gravados a 9 px das pontas, em `--color-muted`. Saem `--tema-trilho`, `--tema-pino` e `--tema-icone-pino`.
5. `src/app/globals.css`: antes da regra de 1200 px, `@media (max-width: 1320px) { header.top nav a { padding: 0 8px; } }`; na de 1200 px, o `padding` das abas passa de `0 6px` para `0 5px`.

## Armadilhas
- O `globals.css` tem `* { transition: none }`: a transição precisa estar na regra da própria classe, e `transition` só pode citar `transform`.
- `header.top` tem `white-space: nowrap`, e a lista herda: sem o `normal`, o aviso sai da caixa.
- Uma regra de mídia precisa vir depois da regra comum que ela muda.
- Não mexa em `src/i18n/`, em `ThemeButton.tsx` nem nos testes.

## Context
Os testes já estão no repositório. Novo: `tests/e2e/seletor-bonito.spec.ts` (SB-1 a SB-5). Ajustados para o desenho novo: `idioma-seletor`, `tema-novo`, `visual-geral`, `tokens-tema`, `casca`, `controles-tipografia`, `menu-390` e `tests/unit/idioma.spec.ts`.

## Goal
O dono olha a barra e vê dois controles que são um par: dá gosto de clicar, e as siglas dizem o idioma e o país.

## Mensagens esperadas na base (medidas em 23/12)
Na base, 10 dos 22 casos de `seletor-bonito`, `idioma-seletor` e `tema-novo` falham, cada um pelo desenho que ainda não existe:
- `SB-1`: o trilho não existe (a página espera por ele até o limite de tempo).
- `SB-2`: `Failed to execute 'getComputedStyle' on 'Window'`: não há pino.
- `SB-3`: o segmento sob o mouse não existe. `SB-4`: as medidas do botão e da lista são outras (`984 dark pt: botão`). `SB-5`: End não leva ao último idioma (`Expected: focused`, `Received: inactive`).
- `IS-1`: esperado `PT-BR, ES-ES, EN-US`, recebido `PT, ES, EN`. `IS-4`: esperado `PT-BR`, recebido `PT`.
- `TN-1`: largura do interruptor de tema, esperado `>= 56`, recebido `52`. `TN-2`: contraste entre pino e trilho no claro, esperado `>= 3`, recebido `1.38`. `TN-6`: a duração do movimento do pino é outra.
- Unidade (`tests/unit/idioma.spec.ts`): as siglas esperadas são as novas.

## Rótulos
- texto novo: "PT-BR", "ES-ES" e "EN-US" no lugar de "PT", "ES" e "EN"

## Bordas
- entrada: Home, End, setas, Enter e mouse (tests/e2e/seletor-bonito.spec.ts e tests/e2e/idioma-seletor.spec.ts, eval_2)
- legado: a escolha guardada antes continua valendo, com o mesmo cookie (tests/e2e/idioma-seletor.spec.ts, eval_2)
- colisao: a barra cabe sem rolar com 113, 2.251 e 11.199 nas abas, em seis larguras e três idiomas (tests/e2e/idioma-seletor.spec.ts, eval_2)
- tempo: n/a — nada aqui depende de hora
- falha: valor desconhecido no cookie conta como português e tema do sistema (tests/e2e/idioma-seletor.spec.ts e tests/e2e/tema-novo.spec.ts, eval_2)
- real: as três janelas do dono, 1248 × 790, 984 × 662 e 390, nos dois temas (tests/e2e/seletor-bonito.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e as siglas novas
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts
}
# eval_2: medidas, cores, movimento e teclado do par, e a barra inteira nos três idiomas
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/seletor-bonito.spec.ts tests/e2e/idioma-seletor.spec.ts tests/e2e/tema-novo.spec.ts tests/e2e/tokens-tema.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "as siglas com idioma e país (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "o par inteiro: medidas, cores, movimento, foco, teclado, lista e a barra sem rolar nos três idiomas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 170
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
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
- supervisor: Paula | agentspec:architect:genai-architect
- worker: Vito | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
