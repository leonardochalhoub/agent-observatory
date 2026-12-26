---
id: T-20261222-quadro-ajustes-pe
title: "Project board: initials first, epic sum row, total at the top"
titulo: "Quadro de projeto: sigla no começo, soma e total à vista"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: claude
parent: (none)
depends_on: [T-20261222-quadro-projeto]
supersedes: (none)

touches_paths:
  - src/components/QuadroAgile.tsx
  - src/components/quadro-epico.css
  - src/components/como-trabalhamos.css
  - src/components/agile.css
  - tests/e2e/quadro-projeto.spec.ts
  - tests/e2e/agile-quadro.spec.ts
creates_paths: []
source_note: "tarefa 333, relatório 333 (defeitos 1 e 2 vistos na prévia) e ajustes pedidos pelo coordenador em 26/12 (B-4 a B-7)"
created: 2026-12-26T12:00:00Z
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
execution_backend: claude
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/e2e/quadro-projeto.spec.ts
signed_off_by: supervisor:Clarice
signed_off_at: 2026-12-26T16:33:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:772649e5f458eecd8cc282b46c380f33411e19d4a9da1ebd3f3ad2c706300892
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T17:06:08Z
accepted_tier: 1
accepted_attempt_id: 87c6a9d9-079e-44a9-9564-31f1f096c73a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:772649e5f458eecd8cc282b46c380f33411e19d4a9da1ebd3f3ad2c706300892
acceptance_record_digest: sha256:3e6964d262ab9d95a28b6bebf743d9d48d6bf79057ddb8fda6104c1b18c17c6e
---

# Ajustes do quadro de projeto: sigla no começo, soma na linha do épico, total no alto, abas e busca

## Pedido do dono
Palavras da spec, copiadas:
- "Em Kanbans e listas, o nome começa com a sigla do Agile (ex.: EP-27, OBS-232, OBS-257)." (spec 333, P1)
- "Uma linha **DEVE** somar o valor investido das histórias à vista, por épico e no total" (spec 333, R-5)
- Defeitos vistos na prévia, relatório 333, itens 1 e 2: "a sigla aparece abaixo do título"; "história concluída mostra 'real 6 h 53 (em aberto)'".
- Ajustes do coordenador, 26/12: soma do épico na linha do nome dele; total junto de "Quadro do projeto · Ver nas tarefas", com prova a 1272 × 649; abas da aba Agile iguais em todas as visões; em Épicos, "Fechar todos" não cai para outra linha.

## Goal
Os sete comportamentos abaixo passam nos testes AJ-1 a AJ-7 de `tests/e2e/quadro-projeto.spec.ts`, e os casos QP-2 e QP-3 (soma e total, que já passam na base) continuam verdes.

## Context
- O quadro da aba Agile é `src/components/QuadroAgile.tsx`, o da folha `quadro-projeto` (contrato `T-20261222-quadro-projeto`). Esta folha só ajusta a apresentação: **não** muda o que a soma conta, a grade de cinco colunas, o arrasto nem a sprint.
- Sigla do cartão: `h.chave`, hoje numa linha **abaixo** do título (`QuadroAgile.tsx:556-557`). Sigla do épico: a chave da faixa (`l.faixa.chave`), que a faixa hoje não mostra; o nome vem de `nomeDo` (`QuadroAgile.tsx:169`).
- Tempo: `custos.data.tempos` vem de `/api/agile/trabalho`. O servidor manda `aberta: true` também para histórias concluídas. A causa no servidor (`src/server/desempenho.ts`, função `monta`) não foi confirmada; esta folha corrige no cliente (B-3), e a correção no servidor é outra folha.
- Soma: função `soma` em `QuadroAgile.tsx:331-342`; total em `:344`; soma das faixas soltas em `:351`; soma depois dos cartões em `:659-664`.
- Abas: `.agile-visoes` é montado em `ComoTrabalhamos.tsx:91`. A regra `.agile .agile-visoes button { border: 0 }` que a nota de pedido citava **não existe** em `como-trabalhamos.css` linha 3: a linha 3 não tem `border`. A regra geral de botão do agile é `agile.css:9` (`.agile button:where(:not(.quadro *))`). A causa da borda que aparece numa das visões não foi identificada: o worker mede no navegador antes de mudar.
- Busca de Épicos: `agile.css:36` (`flex: 1 1 220px; min-width: 220px`). O botão "Fechar todos" é `.agile .agile-todos` (`agile.css:47`).
- Faixa: o cabeçalho é `button.qe-faixa-cab` (`QuadroAgile.tsx:641`), com o nome em `<b>` (`:650`); `quadro-epico.css:26-32` dá a aparência. Sem cabeçalho (até 900 px) não há faixa: `agile-quadro.spec.ts:475-476` confere isso.
- Cabeçalho do quadro: `div.quadro-cab` com `h2` "Quadro do projeto" e o link "Ver nas tarefas" (`QuadroAgile.tsx:716-720`); `quadro.css:8` dá a linha.

## Behavior
- **B-1** — GIVEN um cartão no quadro de projeto WHEN é desenhado THEN a sigla (`.agile-chave`) fica dentro de `[data-testid="quadro-titulo"]`, antes do título, com um espaço de texto entre os dois, na primeira linha do título; nenhuma sigla fica abaixo do título [pedido: "Em Kanbans e listas, o nome começa com a sigla do Agile"]
- **B-2** — GIVEN um épico com faixa WHEN o cabeçalho da faixa é desenhado THEN diz a sigla, um espaço de texto e o nome; o nome continua só no `<b>`; a faixa "Ainda sem épico" não tem sigla [pedido: "o nome começa com a sigla do Agile"]
- **B-3** — GIVEN uma história na coluna Concluída, mesmo com `aberta: true` vinda do servidor WHEN o cartão diz o tempo THEN não diz "(em aberto)"; nas outras colunas, o real de quem não terminou continua dizendo "(em aberto)" [pedido: "história concluída mostra"]
- **B-4** — GIVEN um épico com histórias à vista e o quadro por épico WHEN o cabeçalho da faixa é desenhado THEN a soma (`data-testid="soma-epico"`, com `data-epico`) fica dentro do cabeçalho, na mesma linha do nome, no texto "nome · N histórias · ≈ US$ x · N pontos", sem o rótulo "Total" e sem ":"; a soma sai da lista de depois dos cartões. Sem cabeçalho de faixa (até 900 px), a soma continua depois dos cartões, como na base, e o primeiro cartão não desce [pedido: "soma do épico na linha do nome dele"]
- **B-5** — GIVEN o quadro de projeto WHEN aberto THEN o total (`data-testid="soma-total"`) fica dentro de `.quadro-cab`, na altura de "Quadro do projeto" e de "Ver nas tarefas"; a 1272 × 649, o total e a soma do primeiro épico ficam dentro da janela sem rolar; a 390 px o total continua antes dos cartões (QP-3) [pedido: "com prova a 1272 × 649"]
- **B-6** — GIVEN as visões da aba Agile WHEN cada uma está aberta THEN cada botão de `.agile-visoes` tem borda de 0 px, altura de 28 px e fonte de 13 px, o mesmo em todas as visões [pedido: "abas da aba Agile iguais em todas as visões"]
- **B-7** — GIVEN a aba Épicos com a janela de 1248 a 1300 px WHEN a barra de busca é desenhada THEN "Fechar todos" (`.agile-todos`) fica na mesma linha da busca (diferença de topo menor que 4 px); o conserto é só o mínimo da busca, de 220 para 200 px, sem regra nova para outras larguras [pedido: "não cai para outra linha"]

## Bordas
- entrada: história sem épico (faixa "Ainda sem épico", sem sigla de épico, B-2); história sem pontos e sem valor (QP-2, "parcial" e "sem dado") (tests/e2e/quadro-projeto.spec.ts)
- legado: resposta de trabalho sem `tempos` deixa o cartão com "sem dado" (QP-1 e QP-2 já cobrem) (tests/e2e/quadro-projeto.spec.ts)
- colisao: total no cabeçalho ao lado de "Ver nas tarefas" e o cartão de projeto a 390 px (AJ-5 e QP-3) (tests/e2e/quadro-projeto.spec.ts)
- tempo: nenhum prazo novo; datas continuam as de hoje (QP-1 cobre a data prevista com sprint) (tests/e2e/quadro-projeto.spec.ts)
- falha: sem a resposta de trabalho, o total e os cartões dizem "sem dado" e o quadro segue (QP-2 cobre) (tests/e2e/quadro-projeto.spec.ts)
- real: 1272 × 649 (AJ-5), 390 px (QP-3) e a faixa de 1248 a 1300 px (AJ-7); os três idiomas não mudam de texto nesta folha, por isso a conferência de idioma fica no eval_1

## Success Criteria

```bash
# eval_1: guarda de idioma e varredura de src (tipos saem do build do eval_2)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/idioma-principal.spec.ts && ( set -o pipefail; timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 --testTimeout=30000 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/quadro-projeto.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "AJ-|QP-2 |QP-3 |AQ-9 |A-5 .R-6." tests/e2e/quadro-projeto.spec.ts tests/e2e/agile-quadro.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "varredura de src e idioma (texto novo fora da tabela); guarda, não discrimina"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "AJ-1 a AJ-7 (sigla, faixa, em aberto, soma no cabeçalho, total no alto a 1272 × 649, abas, busca) e QP-2 e QP-3 como guarda"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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
  timeout_minutes: 60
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

## Vermelho na base
**Não medido nesta rodada.** A máquina estava com carga 17 a 23 e sem memória livre, e o roteiro manda compilar e rodar navegador só pela fila de vagas. O que se espera:
- AJ-1 (sigla abaixo do título), AJ-2 (cabeçalho sem sigla), AJ-3 ("(em aberto)" na concluída), AJ-4 (soma depois dos cartões) e AJ-5 (total fora do cabeçalho) vermelhos pelo motivo previsto.
- AJ-6 e AJ-7 dependem de medição: a causa das abas e a faixa de largura que quebra não foram vistas no código. Se passarem na base, a folha não prova nada: não assinar antes de medir.
- QP-2 e QP-3 verdes na base e depois.

## Papéis
- supervisor: Clarice | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: desligado | agentspec:python:code-reviewer

## Rollback Plan
Reverter os quatro arquivos de `touches_paths`. Nenhum dado é gravado.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/` (o worker não escreve testes)
- mudar a conta da soma, o rótulo "Total no filtro" ou o texto "parcial" de uma soma
- mudar nome de épico ou de história (nenhum nome muda nesta folha)
- tirar "(em aberto)" de histórias em andamento, em espera ou com erro
- mostrar zero onde falta valor, ponto ou tempo
- criar texto novo: a folha não toca em `src/i18n`; se for preciso, a folha volta ao coordenador

## Do-Not-Touch
Fora da folha, sem mudança: `src/server/desempenho.ts`, `src/server/agile/trabalho.ts`, `src/components/Quadro.tsx`, `src/components/sprint-quadro.tsx`, `src/components/ComoTrabalhamos.tsx`, `src/i18n/principal.json`, `package.json`.

## Open Questions
- **D1:** sem cabeçalho de faixa (até 900 px), a soma do épico fica depois dos cartões: antes deles o primeiro cartão descia a 2172 px (AQ-9).
- **Q1:** a causa de "(em aberto)" numa concluída está no servidor (`desempenho.ts`, `monta`), que manda `aberta: true`. Esta folha corrige só no cliente; a correção no servidor vira outra folha.
- **Q2:** o defeito das abas (B-6) e "Fechar todos" (B-7) medido na prévia: cai em 1248 px com o mínimo de 220 px.
- **Q3:** se o total não couber com a janela de 649 px a 1272 px (AJ-5), a folha não muda a grade de cinco colunas: volta ao coordenador.
- **Prazo e pontos:** a definir pelo coordenador. Esforço S (quatro arquivos de superfície, uma tela) e backend `any`: confirmar que o backend está em `TASKSPEC_LONG_HORIZON_BACKENDS`.
