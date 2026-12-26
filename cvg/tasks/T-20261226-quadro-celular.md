---
id: T-20261226-quadro-celular
title: "Quadro on mobile: five columns that swipe, coloured options"
titulo: "Quadro no celular: colunas que passam com o dedo e opções coloridas"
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
  - src/components/quadro-epico.css
  - src/components/Quadro.tsx
  - src/components/QuadroAgile.tsx
  - tests/e2e/agile-quadro.spec.ts
  - tests/e2e/quadro-tela.spec.ts
creates_paths:
  - tests/e2e/quadro-no-celular.spec.ts
source_note: "tarefa 339; SPEC_232 v8, R-13 e R-14, prova A-7 (folha 3 da 232)"
created: 2026-12-26T05:00:00Z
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

tests:
  paths:
    - tests/e2e/quadro-no-celular.spec.ts

signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T05:18:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fa5cabe04c7f2eafbcb633c669e54a52f9af4727adac4ffa4478e59c96f0b73d
accepted_by: leochalhoub
accepted_at: 2026-12-26T05:42:03Z
accepted_tier: 1
accepted_attempt_id: 42c0d3d5-87a5-457b-a9a7-2dcea10095be
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fa5cabe04c7f2eafbcb633c669e54a52f9af4727adac4ffa4478e59c96f0b73d
acceptance_record_digest: sha256:d359e3f4df3109c45a748eea26c58199e6d794790c00f1d7971e2a6633f2df76
---
Papel: worker Caio | especialista-telas.

# Quadro no celular: cinco colunas que passam com o dedo

## Pedido do dono
"as opções aqui devem ter as cores dos status que representam. No smartphone acredito que vale não só os filtros, mas realmente um kanban menor responsivo" (23/12, sobre a foto do quadro).

## Behavior
- **B-1** — A 390 px, cada uma das cinco opções do quadro (`aba-<id>`, no Dashboard e na Agile) tem a cor da coluna que representa (o mesmo `--cor` da coluna) e um sinal em SVG, na cor dela, com forma própria. Vale nos temas claro e escuro. [pedido: "as opções aqui devem ter as cores dos status que representam"] Prova: QC-1 (Dashboard), QC-7 (Agile).
- **B-2** — A 390 px, as cinco colunas ficam lado a lado numa faixa com `scroll-snap-type: x mandatory`: a escolhida inteira à vista, a ponta da seguinte com pelo menos 24 px, e a página não rola de lado. [pedido: "realmente um kanban menor responsivo"] Prova: QC-2 (Dashboard), QC-8 (Agile).
- **B-3** — Tocar numa opção leva a faixa até a coluna dela (a borda esquerda da coluna cai na margem de 16 px da faixa). Passar a faixa com o dedo troca a opção marcada, e só uma fica marcada. Ao abrir, a faixa está na coluna marcada, inclusive quando ninguém espera você e quando os dados chegam depois. [pedido: "realmente um kanban menor responsivo"] Prova: QC-3 e QC-9 (Dashboard), QC-8 (Agile).
- **B-4** — A coluna "Com erro" vazia tem borda de 1 px sólida, na mesma cor de borda das outras, nos dois temas e a 390 e 1248 px. Hoje a cor dessa borda é outra, medida em QC-5, e isso a faz parecer selecionada. [pedido: "as cores dos status que representam"] Prova: QC-5.
- **B-5** — A 390 e a 360 px, os cinco nomes dos atalhos ficam em 12 px sobre 16 px, com vão de 4 px entre atalhos, e nenhum corta, em português, espanhol e inglês. [pedido: "um kanban menor responsivo"] Prova: QC-6.

## Context
- Base: `origin/painel-v1` (8354a00c).
- Hoje, até 900 px, o quadro mostra uma coluna por vez: `quadro.css` esconde `.quadro-coluna:not([data-escolhida="true"])`, e `AbasDoQuadro` (Quadro.tsx) põe os botões sem cor nem sinal.
- A Agile usa o mesmo `AbasDoQuadro` (QuadroAgile.tsx) e o mesmo `.quadro-grade` no cabeçalho (`.qe-cabs`). As células de épico (`.qe-cel`, quadro-epico.css) também escondem tudo menos a escolhida até 900 px.
- Tokens que já existem (quadro.css e globals.css): `--criado`, `--run-a`, `--espera`, `--erro`, `--ok`. Não crie cor fixa em `.ts` ou `.tsx`.
- Testes já ajustados nesta folha, antes da assinatura: QT-7 (quadro-tela) e AQ-9 (agile-quadro) esperavam uma coluna por vez; agora esperam as cinco.
- Ponto de partida: `~/.local/state/obs-232/teo/proto-cel.patch` passou em tudo na base antiga; aplique com `git apply` e conserte o que mudou. Defeito conhecido dele: em `useFaixa` a última aba nasce "andamento" e, se a marcada também for essa, a faixa não rola (QC-9 cai nos dois quadros, reproduzido em 26/12; os outros 8 casos passam); posicione pela posição real quando a grade aparece.
- NÃO use `display: contents` em `.qe-faixa`: cabeçalhos e células são grades separadas, com a rolagem sincronizada.
- AQ-9 tem limite de altura do primeiro cartão: 610 px passa a 700 px. A 390 as cinco opções (ícone e nomes em 12 px, B-5) quebram em duas linhas de 44 px, e uma linha não cabe em 358 px. Na base de hoje o protótipo mediu 698, porque o aviso de sprint vazia passou a ficar acima do quadro; o aviso não muda nesta folha.

## Goal
No celular, as cinco colunas passam com o dedo, e cada opção do quadro tem a cor e o sinal da situação que representa, nos dois quadros.

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 120 npm run typecheck 2>&1 | tail -20 && timeout 120 nice -n 10 npx vitest run tests/unit/pecas-do-quadro.spec.ts tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -20
}
# eval_2: build e os casos do quadro no celular (uma só entrada na fila de telas)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -30 && flock /tmp/agent-observatory-e2e.lock bash -c 'set -o pipefail; npx playwright test tests/e2e/quadro-no-celular.spec.ts 2>&1 | tail -40 && npx playwright test tests/e2e/quadro-tela.spec.ts tests/e2e/agile-quadro.spec.ts -g "QT-7:|AQ-9 |QC-7 |QC-8 |QC-9 " 2>&1 | tail -40'
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a unidade da lista de cores e de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build e os casos QC-1 a QC-9, QT-7 e AQ-9 no navegador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 260
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Bordas
- entrada: 390 e 360 px, em pt, es e en, com o nome de atalho mais longo (eval_2)
- legado: o quadro de uma coluna por vez até 900 px passa a cinco colunas, QT-7 e AQ-9 (eval_2)
- colisao: cabeçalho e células de épico da Agile rolam juntos, QC-8 (eval_2)
- tempo: n/a — só layout e estado da tela
- falha: n/a — os esqueletos sem dado não mudam
- real: n/a — dados inventados da cena; o dono confere na prévia

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Teo | agentspec:architect:the-planner
- worker: Nilo | claude-best-practices-specialist
- worker: Caio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Do-Not-Touch
- `src/app/globals.css`
- `src/components/AoVivo.tsx`
- `src/components/ao-vivo.css`
- `src/components/desempenho-partida.css`
- `src/lib/estado.ts`

## Rollback Plan
Reverter os quatro arquivos da folha (`touches_paths`); estacionar com contexto se o eval_2 falhar por navegador, sem mudar o teste.

## Observability Hooks
(none)

## Anti-Patterns
- cor fixa em `.ts` ou `.tsx`, ou um cinza de "vazio" fora do token: a opção zero também tem a cor da coluna
- uma só faixa para o cabeçalho e outra para as células da Agile: a célula sai da coluna no primeiro passar
- estado da opção só pelo toque: passar com o dedo também tem de trocar a opção (QC-3)
- editar qualquer teste da folha (os três de `tests/` já vêm prontos e não se tocam)
- mexer em teste da folha para fazê-lo passar
- texto novo sem as três línguas em `src/i18n/*.json`

## Open Questions
- Na Agile, as células `.qe-cel` seguem a mesma faixa de cinco colunas (este contrato assume que sim, por QC-8). Se o Designer quiser outra forma para as faixas de épico, a folha para e pergunta antes.
- Nenhum texto novo nesta folha: se a implementação acrescentar algum, ele entra nos três idiomas, na mesma folha.
