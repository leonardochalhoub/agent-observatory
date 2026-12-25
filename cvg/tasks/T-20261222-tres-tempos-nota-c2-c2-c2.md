---
id: T-20261222-tres-tempos-nota-c2-c2-c2
title: "Dashboard: tempos dos agentes, consertos do Designer"
titulo: "Dashboard: consertos dos três tempos"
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
  - src/components/TempoDosAgentes.tsx
  - src/components/dashboard.css
  - src/i18n/principal.json
creates_paths: []
source_note: "consertos do Designer (25/12/2026, quarta rodada) sobre a faixa da folha dashboard-tres-tempos-c2"
created: 2026-12-25T00:00:00Z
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
pontos: 3
tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-25T13:29:58Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b0bedd961f5dedcc345f417dcb97467b8fe573dc0e9c16c06d74a3cfa28c7be4
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T13:42:55Z
accepted_tier: 1
accepted_attempt_id: ac7d2c46-b726-4db8-a37a-def6101d961d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b0bedd961f5dedcc345f417dcb97467b8fe573dc0e9c16c06d74a3cfa28c7be4
acceptance_record_digest: sha256:cce010b5c9929bd4ccbca93dbc65479b5ad1ac08d36de60293a2cc40b70d098b
---

## Success Criteria

```bash
export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
# eval_1: tipos, conta pura, conta no banco, consulta fixa, textos do idioma e as proibições de src. Até 2 min: typecheck 75 s + vitest 45 s.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 75 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 45 nice -n 10 npx vitest run tests/unit/dashboard-tres-tempos.spec.ts tests/unit/dashboard.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: telas da faixa (o arquivo novo, sozinho) e os antigos que medem o que muda (-g). O build roda fora da trava; a trava só em volta do playwright. Orçamento: 2 min (novo) + 1 min (antigos).
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git diff --quiet -- next-env.d.ts || git checkout -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock timeout 150 npx playwright test tests/e2e/dashboard-tres-tempos.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock timeout 90 npx playwright test tests/e2e/pagina-inicial.spec.ts tests/e2e/idioma-principal.spec.ts tests/e2e/aviso-no-canto.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/tira-do-quadro.spec.ts tests/e2e/quadro-aberto.spec.ts -g "PI-4|PI-6|IP-2|AC-1|QT-7|CB-1|CB-2|TQ-6|QA-3" 2>&1 | tail -40
}
```

## Pedido do dono

- "Precisa ter cards para o que foi ltieralmente dos agentes, e o que foi o resto, e quero explicação desse resto. Custa caro usar os bots?" (SPEC_F100 P1, 24/12/2026)
- "a resposta leva até 1 s" (SPEC_F100, A-1)
- "Sim, quadro mais baixo" (dono, 25/12/2026)
- "a página não pode rolar a 1272x649" (direção do Designer, 25/12/2026)
- Consertos do Designer (25/12/2026, quarta rodada):
  - "cada número com o seu rótulo visível" e "uma linha por tempo como no layout de 390, mesmo que a página role na vertical (nunca de lado)" (de 984 a 1139 px)
  - "Sai a exigência de não rolar a 984x662 e a faixa de 28 px"
  - "Três formas de marcador: agentes círculo cheio, conversas balão, só aberto círculo vazio"; "Sem amarelo na conversa"
  - "Custo das conversas visível na faixa": US$ com o valor de `porFactory["sem-factory"].custo`, pela função `usd` de `format.ts`
  - "alvo de 44 px abaixo de 1200 px" (o "?")
  - "a 390, Vigia olhando não pode ficar sobreposto a outro texto"
  - "A 1272x649 continua: sem rolar, faixa de 40 px numa linha (agora com o custo), quadro >= 285 px"

## Context

- A folha `dashboard-tres-tempos-c2` já entregou a faixa "Tempo dos agentes" (`src/components/TempoDosAgentes.tsx`, `dashboard.css`, `principal.json`). Esta folha só corrige o que o Designer pediu na quarta rodada; a conta (`tresTempos`, `trabalhoDeAgente`, `/api/dashboard`) não muda.
- Hoje, abaixo de 1140 px, `.tempo-nome` sai da linha (clip) e `.tempos` tem 28 px; isso sai. De 984 a 1139 px cada parte vira uma linha, como a 390.
- Cor da conversa: o FinOps não tem cor própria de bot. A linha "Sem factory" (os bots) é barra de custo, `.finops .barras-barra` (`barras.css:23`), com `var(--serie-custo)`. A conversa usa esse mesmo token. Se o Designer quiser outro, é decisão dele (ver Open Questions).
- Custo no rótulo: `usd(porFactory["sem-factory"].custo.nanoUsd)` (`format.ts`, dá "≈ US$ 2,00"). Sem custo calculado: "custo não calculado", nunca zero.
- Alvo do "?": a área de toque é o `::after` com `inset: -10px` (24 + 20 = 44 px), abaixo de 1200 px.

## Ciclo anterior

- causa: TD-4 procura texto que a cena não tem
- correcao: mede o elemento data-testid vigia
- skill: factory-licoes

## Ciclo anterior

- causa: alvo do ? com 42 px
- correcao: contrato escreve inset -11px
- skill: factory-licoes

## Ciclo anterior

- causa: CB-2 e TQ-6 exigiam não rolar a 984
- correcao: a 984 a página pode rolar; testes ajustados
- skill: factory-licoes

## Goal

A faixa "Tempo dos agentes" fica legível em todas as larguras: de 1140 px para cima, numa linha de 40 px; de 984 a 1139 px e a 390 px, uma linha por tempo com o rótulo visível (a página pode rolar na vertical, nunca de lado). Os marcadores são três formas, a conversa tem o custo do FinOps no rótulo, o "?" tem alvo de 44 px, e a 390 o Vigia não cobre texto.

## Behavior

- **B-1** — De 1140 px para cima, a faixa é uma linha de 40 px com os rótulos. De 984 a 1139 px, e abaixo de 984, cada um dos três tempos ocupa uma linha, com o número, o "h" e o rótulo visíveis (mesmos textos de hoje); sem rolagem de lado. [pedido: "cada número com o seu rótulo visível"] Prova: TD-4 (eval_2).
- **B-2** — Sai a exigência de a página caber em 984 × 662 e a faixa de 28 px. Saem também os ajustes de aperto da media query que só serviam a isso (`.tempos` 28 px, `.indicadores` com `margin-top: 8px`, `.indicador` com `padding: 8px`, `.dashboard .quadro` com `margin-top: 0`). [pedido: "Sai a exigência de não rolar a 984x662 e a faixa de 28 px"] Prova: TD-4 (eval_2).
- **B-3** — As três partes somam o total do título "Tempo dos agentes · {total}", em horas inteiras (regra de B-2 da folha c2, sem mudança de conta). [pedido: "e o que foi o resto"] Prova: TD-U1 (eval_1); TD-1 (eval_2).
- **B-4** — "agentes trabalhando" são as horas de agente das factories declaradas (conta de intervalos da aba Tokenomics), não a soma da duração. [pedido: "ltieralmente dos agentes"] Prova: TD-U2 e TD-U3 (eval_1); TD-3 (eval_2).
- **B-5** — O rótulo das conversas com bots diz "conversas com bots · custa {usd}", com `usd(porFactory["sem-factory"].custo.nanoUsd)` do mesmo período; sem custo calculado, "conversas com bots · custo não calculado", nunca zero. A explicação do "?" traz o mesmo valor. [pedido: "Custo das conversas visível na faixa"] Prova: TD-2 (eval_2); TD-6 (eval_2) em es e en.
- **B-6** — Três marcadores: agentes círculo cheio (`border-radius: 50%`, `--run-t`); conversas balão (`border-radius: 8px 8px 8px 2px`, `--serie-custo`, a cor de custo do FinOps); só aberto círculo vazio (`border: 1px`, sem fundo, `--color-muted`). Nada amarelo (`--run-b`) na conversa. [pedido: "Três formas de marcador: agentes círculo cheio, conversas balão, só aberto círculo vazio"] [pedido: "Sem amarelo na conversa"] Prova: TD-1 (eval_2).
- **B-7** — O "?" tem alvo de 44 px abaixo de 1200 px: a 21 px do centro, para cada lado, o `elementFromPoint` acerta o botão (a 1199 px e a 390 px). Acima de 1200 px, o botão segue com 24 px. [pedido: "alvo de 44 px abaixo de 1200 px"] Prova: TD-4 (eval_2).
- **B-8** — A 390 px, "Vigia olhando" não cobre outro texto: as caixas medidas (Range) não se cruzam. [pedido: "a 390, Vigia olhando não pode ficar sobreposto a outro texto"] Prova: TD-4 (eval_2).
- **B-9** — A 1272 × 649, a página não rola (nem de cima nem de lado), a faixa tem 40 px numa linha com o custo, e o quadro fica com 285 px ou mais. A linha inteira em espanhol e em inglês cabe em 1224 px (1272 − 48). [pedido: "faixa de 40 px numa linha (agora com o custo)"] Prova: TD-1 e TD-6 (eval_2).
- **B-10** — Cada número tem a fonte que a pessoa abre ("Ver a fonte"). [pedido: "e quero explicação desse resto."] Prova: TD-3 (eval_2).
- **B-11** — Os textos novos existem em português, espanhol e inglês em `src/i18n/principal.json`; nos dois idiomas testados, a faixa sai traduzida, com contraste de 4,5:1 ou mais (axe, `color-contrast`). [pedido: "Precisa ter cards para o que foi ltieralmente dos agentes"] Prova: TD-6 (eval_2); `tests/unit/idioma-principal.spec.ts` e `tests/unit/idioma.spec.ts` (eval_1).
- **B-12** — `dashboard()` faz um número fixo de consultas e a resposta leva até 1 s numa cópia do banco (critério medido fora do eval, como na folha c2). [pedido: "a resposta leva até 1 s"] Prova: TD-U4 (eval_1).
- **B-13** — Trocar de período ou de factory troca os três números e o total juntos. [pedido: "e o que foi o resto"] Prova: TD-2 (eval_2).
- **B-14** — O "?" abre a explicação por clique, Enter, Espaço ou passagem do mouse; Esc e clique fora fecham, e o foco volta ao botão; a explicação não empurra a linha. [pedido: "quero explicação desse resto."] Prova: TD-5 (eval_2).

A 984 × 662 a página pode rolar na vertical o que os rótulos pedem; CB-2 e TQ-6 só exigem isso de 1272 para cima (CB-2 a 984 confere só a rolagem de lado).

## Bordas

- entrada: sem execução no período, o total é "0 h" e as partes são zero de verdade (tests/e2e/dashboard-tres-tempos.spec.ts, TD-3)
- legado: resposta sem o campo `trabalho`: as partes dizem "sem dado" e a página segue (tests/e2e/dashboard-tres-tempos.spec.ts, TD-3)
- colisao: factory escolhida no alto; "conversas com bots" mostra "–" e "só no total" (tests/e2e/dashboard-tres-tempos.spec.ts, TD-3)
- tempo: comando de 25 min conta 25; pergunta de 3 h conta zero (tests/unit/dashboard-tres-tempos.spec.ts, TD-U2)
- falha: custo de bots não calculado vira "custo não calculado", nunca zero (tests/e2e/dashboard-tres-tempos.spec.ts, TD-2)
- real: n/a — os testes usam dados inventados (fa-loja, sem-factory); a medida com a cópia real fica fora desta folha

## Formato

- Alvo do "?" abaixo de 1200 px: o pseudo-elemento de `.tempo-explica` em `dashboard.css` leva `inset: -11px`. O botão tem 24 px com borda de 1 px e o pseudo-elemento parte de dentro da borda (22 px): com `-10px` o alvo sai com 42 px; com `-11px`, 44 px.

- Faixa: `section.tempos`, `data-testid="tempos-faixa"`, igual à c2. Só muda o CSS: de 1140 px para cima, 40 px numa linha; de 984 a 1139 px e abaixo de 984, `.tempo-partes` em coluna, uma parte por linha, `.tempo-nome` visível (sem clip).
- Marcadores: `.tempo-marca.agentes`, `.tempo-marca.bots` e `.tempo-marca.aberto` com as formas de B-6. Barra de 4 px (`.tempo-barra`) igual à c2; a conversa usa `--serie-custo` na barra também.
- "?": `button.tempo-explica` com 24 px; abaixo de 1200 px, a área de toque é o `::after` com `inset: -10px` (44 px).
- Rótulo: `t("conversas com bots · custa {usd}", { usd: usd(custo) })` em `TempoDosAgentes.tsx`; a chave nova entra em `principal.json` com as três línguas.
- Só tokens (`var(--...)`), sem cor fixa em `.ts` ou `.tsx`.

## Textos (pt é o texto de tela; es e en entram em `src/i18n/principal.json`)

- "conversas com bots · custa {usd}" → "chats con bots · cuesta {usd}" / "bot conversations · costs {usd}"
- Os demais rótulos da c2 não mudam.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a conta pura (tresTempos), a conta no banco (trabalhoDeAgente, dashboard), a consulta fixa, os textos do idioma e as proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-11, B-12]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a faixa a 1272 (40 px numa linha, quadro >= 285, sem rolagem), o custo no rótulo e no ?, a linha de 1140 para cima, os tempos em linha de 1139 a 390 sem rolagem de lado, o alvo de 44 px do ?, o Vigia a 390, a cor e a forma dos marcadores, o popover, os três idiomas com contraste e a linha em es e en"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-13, B-14]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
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
eval_2
eval_1
```

## Do-Not-Touch

- `src/components/Quadro.tsx`
- `src/components/quadro.css`
- `src/server/quadro.ts`
- `src/server/factories.ts`
- `src/components/format.ts`
- `src/components/Vigia.tsx`
- `src/components/vigia.css`
- `tests/e2e/dashboard-cena.ts`
- `tests/e2e/app.ts`
- `tests/e2e/idioma-tela.ts`
- `tests/fixtures/idioma/principal.json`
- `tests/fixtures/expected.json`

## Anti-Patterns

- Trocar o total da faixa por `curto`, que não soma com as partes.
- Mudar a cor da conversa para `--run-b` (amarelo) ou para uma cor fixa.
- Mostrar zero onde falta o custo: "custo não calculado" é a resposta.
- Afrouxar o teste de largura ou de altura para passar, sem a conta escrita no comentário.
- Esconder o Vigia com `display: none` para passar o teste de sobreposição.

## Open Questions

- Cor da conversa: o FinOps não tem cor de bot. Uso `--serie-custo` (a barra de custo da própria FinOps). O Designer confirma; se quiser outro token, muda só `dashboard.css`.
- Esforço: pedido como S, mas a folha tem 3 caminhos (`touches_paths`), e o validador manda M (até 3). Virou M; o Designer confirma se quiser S com a folha quebrada.
- Vigia (390): se a sobreposição vier de `Vigia.tsx`/`vigia.css`, a folha para e volta com o achado; esses arquivos estão fora desta folha.
- Os textos es e en do rótulo com o custo são propostas; o Designer revisa.
- Pedido do dono: as linhas de "Pedido do dono" vêm da folha c2 e carregam a atribuição da conversa. Se o repositório for público e isso não puder ir no commit, o dono diz como trocar.

## Papéis
- supervisor: Sofia | agentspec:architect:genai-architect
- worker: Tiago | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os três arquivos da folha (`TempoDosAgentes.tsx`, `dashboard.css`, `principal.json`) e os testes.

## Observability Hooks

(none)
