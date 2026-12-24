---
id: T-20261222-faixa-e-bandeira
title: "A tabela aberta do FinOps numa faixa, a frase de Sem factory e a sigla de três segundos na bandeira"
titulo: "Faixa do FinOps e bandeira"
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
  - src/components/Finops.tsx
  - src/components/Barras.tsx
  - src/components/barras.css
  - src/components/Idioma.tsx
  - src/components/idioma.css
  - tests/e2e/bandeira-sigla.spec.ts
  - tests/e2e/barra-e-menu.spec.ts
  - tests/e2e/finops-acabamento.spec.ts
  - tests/e2e/finops-barras.spec.ts
  - tests/e2e/finops-faixa.spec.ts
  - tests/e2e/finops-tabelas.spec.ts
  - tests/e2e/foco-teclado.spec.ts
  - tests/e2e/idioma-seletor.spec.ts
  - tests/e2e/seletor-bonito.spec.ts
  - tests/e2e/visual-geral.spec.ts
creates_paths: []
source_note: "F18a faixa-e-bandeira"
created: 2026-12-24T15:19:51Z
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
accepted_at: 2026-12-24T16:01:02Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/finops-faixa.spec.ts
    - tests/e2e/bandeira-sigla.spec.ts
signed_off: true
signed_off_by: supervisor:Antônia
signed_off_at: 2026-12-24T15:22:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:06b0734710a4578c06b12d5744c84ed7d35a9b4c6f37a2ca01e85e639f8f2120
accepted_tier: 1
accepted_attempt_id: 2dd63c53-8853-40dc-867e-f1ff7b70791b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:06b0734710a4578c06b12d5744c84ed7d35a9b4c6f37a2ca01e85e639f8f2120
acceptance_record_digest: sha256:9e72c8e75012146391cfdee613b0d84de7fa8e060f6e738c299530d13154e82b
---
Papel: worker Lara | especialista-telas; leia a definição dela e atue como tal.

# A tabela aberta do FinOps numa faixa, a frase de Sem factory e a sigla de três segundos na bandeira

## Pedido do dono
"quando estiver selecionado, dá um flash de 3 segundos do PT-BR, depois fecha para a bandeira, o mesmo quando clicar em outro idioma. Dá o flash, aparece ES-ES, fecham juntos o que foi selecionado novo, e ficam apenas as bandeiras, com a selecionada em destaque" (23/12/2026, 14h20, chat do Professor, com foto do botão). E, sobre a tabela aberta, "quando expandir, expanda tudo e a página se ajusta" (23/12, 23h09), citado na decisão D8 da spec. Os dois acertos do FinOps para a nota 9 são os da spec (F2, nota do Designer, 8,9; sobe para 9,3 com os dois).

Medido antes da folha (painel-v1 base `spec/finops-idioma`): com a tabela aberta num cartão, os outros dois esticam e ficam com uns 300 px de vazio (F2); "Sem factory" parece um link inteiro; o botão troca de largura ao virar "Fechar" (direção do Designer, 24/12). A varredura de 11 telas (F1) continua valendo para o que não é desta parte.

## Behavior
- **B-1** — Em cada cartão, "Ver todos (N)" (ou "Ver como tabela") é um botão com `aria-expanded` e `aria-controls`, fora de `<details>`. Aberto, a lista inteira vai numa faixa `<section class="card barras-faixa" data-testid="finops-faixa">` logo depois do cartão dela: uma coluna, 53 linhas de 32 px, sem barra de rolagem por dentro [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-2** — Uma faixa por vez: abrir outra fecha a anterior. A escolha segue quando o período muda. Ao abrir, a página rola até o título da faixa ficar a 16 px do topo (`scroll-margin-top: 16px`), sem animação com movimento reduzido, e o foco fica no botão [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-3** — A altura dos três cartões não muda com a faixa aberta: 436 px a 1272, 343, 343 e 428 a 984, 363, 383 e 468 a 390 (medidas do ensaio do Designer) [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-4** — "Fechar" aparece no começo e no fim da faixa: botão com borda de 1 px, 28 px de altura a 1272 e 44 a 390. Fechar, e o Esc com o foco na faixa ou no botão dela, devolvem o foco ao botão do cartão [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-5** — A frase de "Sem factory" é texto de 12 px, sem sublinhado. "Ver de onde vem" é o link, para `/factories/sem-factory`, com alvo de 24 px; abaixo de 900 px, em linha própria com 44 px; se não couber, desce, nunca corta [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-6** — Escolhido um idioma, a sigla dele aparece ao lado da bandeira por 3 segundos, a 1200 px ou mais: abre em 180 ms, a sigla 60 ms depois; fecha em 180 ms, 3 s depois da última escolha. Outra escolha no meio recomeça a conta. Ao abrir a página, nada aparece. Movimento reduzido: 0 ms [pedido: "dá um flash de 3 segundos do PT-BR, depois fecha para a bandeira"]
- **B-7** — Parado, o seletor mostra só as bandeiras, com a escolhida em destaque. Clicar numa bandeira, inclusive na já escolhida, ou andar com as setas do teclado, abre a sigla dela [pedido: "ficam apenas as bandeiras, com a selecionada em destaque"]
- **B-8** — A sigla é enfeite (`aria-hidden`); o aviso "Idioma: …" do leitor de tela continua e é o que se fala. Mouse em cima de uma bandeira mostra o nome do idioma num balão (atraso de 400 ms); com o teclado, na hora. O grupo se chama "Idioma", cada bandeira é um rádio com o nome por extenso [pedido: "dá o flash, aparece ES-ES, fecham juntos o que foi selecionado novo"]
- **B-9** — A 1200 px, as abas do cabeçalho não mudam de lugar (0 px), nem com contadores de quatro algarismos, em nenhum dos três idiomas; sobram 16 px ou mais entre a última aba e o trilho. O trilho vai de 108 para 154 px e o pino de 34 para 80 px, crescendo para a esquerda. Conta: 154 = 3 + 80 (escolhida) + 2 × 34 (as outras) + 3, e o pino fica em 3 + n × 34 (en em 71, es em 37) [pedido: "dá o flash, aparece ES-ES, fecham juntos o que foi selecionado novo"]
- **B-10** — Abaixo de 1200 px, o botão tem 56 × 32 px (alvo de 44) e só a bandeira e a seta. A sigla sai por 3 s num balão de 28 px embaixo do botão, alinhado à direita dele, sem empurrar a barra; a 390 px, escolher não muda a largura do botão nem a altura da barra [pedido: "ficam apenas as bandeiras, com a selecionada em destaque"]
- **B-11** — Mouse, toque e teclado seguem a mesma regra. Trocar de página com a sigla aberta não deixa relógio pendurado [pedido: "dá o flash, aparece ES-ES, fecham juntos o que foi selecionado novo"]

## Onde mexer (arquivo e função)
1. `src/components/Finops.tsx`: o componente guarda qual faixa está aberta (uma por vez, por id do cartão), e a escolha segue quando o período muda. A faixa entra no DOM logo depois do cartão dela. A frase de "Sem factory" vira texto sem sublinhado, com o link "Ver de onde vem" para `/factories/sem-factory`.
2. `src/components/Barras.tsx`: sai o `<details>`; o cartão recebe o botão com `aria-expanded` e `aria-controls`, e o conteúdo da faixa vem do pai. O cartão de factory ganha classe própria (o `:nth-child(3)` do CSS não serve mais, porque a faixa muda a ordem dos filhos). Nome em `<strong>` de peso 600; número em 400.
3. `src/components/barras.css`: `.barras-par { grid-auto-flow: row dense }`; faixa com `grid-column: 1 / -1; grid-row: auto; display: block`; tabela até 720 px, à esquerda, colunas de número de 200 px, `tabular-nums`, só linhas horizontais de 32 px, cabeçalho na mesma cor apagada; a 390 px, cada linha tem duas partes (nome e custo; embaixo, os tokens em 12 px).
4. `src/components/Idioma.tsx`: a sigla por opção com `class="idioma-sigla"` e `aria-hidden="true"`; sem `title` no grupo nem na opção; o aviso vai para `aria-describedby`, apontando para `.idioma-aviso`; o nome do idioma (`.idioma-nome`) vira balão só com CSS; timers de 180 ms, 60 ms e 3 s, com movimento reduzido a 0 ms.
5. `src/components/idioma.css`: trilho de 108 para 154 px e pino de 34 para 80 px a partir de 1200 px; anel de todas as bandeiras `rgb(0 0 0 / .35)`; botão de 56 × 32 px abaixo de 1200 px, com alvo de 44 px; balão de 28 px a 390 px.
6. Textos novos: "Ver como tabela", "Ver todos ({n})", "Ver de onde vem", "Por modelo", "Por projeto" já estão em `finops.json`; "Fechar" está em `fonte.json` e "Por factory" em `principal.json`. `t()` junta as tabelas: não criar chave nova para eles.

## Armadilhas
1. A faixa é irmã do cartão, não filha: o `:nth-child` e o grid precisam contar a faixa. Teste do grid em 1272, 984 e 390.
2. Movimento reduzido: sigla e balão somem e aparecem sem deslizar (0 ms). O botão "Pausar movimento" do painel não vale para a sigla: ele é dos dados e do quadro (decisão do Designer).
3. O atraso de 400 ms do balão é `transition-delay` do CSS; o relógio do navegador (`page.clock`) não o controla. O teste confere o valor, não o tempo.
4. `traduz` não recebe a faixa inteira: os nomes de modelo e de projeto são dado, saem crus.
5. A varredura da parte 5 olha o `aria-label` e o `title`: o aviso de "Idioma: …" fica no status; nada de `title` no grupo.
6. Os testes antigos que medem `details > summary` mudam juntos (BA-4, BA-5, BA-8, BA-9, A-9, N-3 e FT-1 do foco, ver Context).
7. Classes e nomes do seletor: a sigla tem `class="idioma-sigla"` na opção do trilho e no balão abaixo do botão (a 1200 px abaixo; o botão em si não tem sigla); o nome por extenso tem `class="idioma-nome"`. O botão abaixo de 1200 px tem o nome falado por extenso ("Português (Brasil)"), sem sigla. Nenhum `title` no grupo nem na opção. Os testes SB-1, SB-4, BO-2, IS-4 e V3 dependem disso.

## Context
- Testes novos: `tests/e2e/finops-faixa.spec.ts` (FA-1 a FA-7) e `tests/e2e/bandeira-sigla.spec.ts` (BS-1 a BS-12, com `page.clock`).
- Testes antigos adaptados, só na estrutura (botão e faixa no lugar de `details > summary`): `finops-barras` (BA-4, BA-5 sem o limite de 380 px, BA-8, BA-9), `finops-acabamento` (A-9: o link "Ver de onde vem" e o alinhamento dos botões do pé), `finops-tabelas` (N-3, a tabela aberta na faixa).
- Testes do seletor de idioma, ajustados aos números do anexo G (trilho 154 px, pino e opção escolhida 80 px, opções não escolhidas 34 px, botão abaixo de 1200 px com 56 × 32 px e nome falado sem sigla, sigla por 3 s no balão): `seletor-bonito` (SB-1: trilho, pino e segmentos; SB-4: botão 56 × 32; o caso do Enter: sigla no balão), `barra-e-menu` (BO-2: sem `title` na opção, pino 80 px em 3, 37 e 71; a medida do idioma em 154 e 56 px), `idioma-seletor` (IS-4: botão sem sigla no texto, nome por extenso, sigla no balão; IS-5 não muda), `visual-geral` (V3/V8: nome do botão "Português (Brasil)" em todas as larguras).
- Testes do seletor que não mudam: `menu-da-barra` (mede o botão "Mais páginas", não o do idioma); `controles-tipografia` (exclui o botão do idioma da lista de repouso); `tokens-tema` (mede as cores do tema e exclui o pino do idioma); `nome-na-aba` (troca o idioma pela lista, com o mesmo id e a mesma caixa); `idioma-do-pais` (clica no botão e nos rádios, sem medir texto nem tamanho).
- Testes novos de tela: `tests/e2e/finops-faixa.spec.ts` (FA-1 a FA-7) e `tests/e2e/bandeira-sigla.spec.ts` (BS-1 a BS-12, com `page.clock`; BS-6 e BS-7 mockam `/api/caminho` com contadores de quatro algarismos, 1.234, 2.345 e 3.456).
- Conserto só no teste: `foco-teclado.spec.ts`, FT-1 (causa em `~/.local/state/obs-f18a/fechar/VERMELHOS_CONHECIDOS.md`): o anel de `button.tema` é `.tema-trilho`, e o de `button.mais` é o `::before` de `.pontos`.

## Goal
Com a tabela aberta, nada se mexe nos cartões; a lista inteira cabe numa faixa só, e a sigla diz o idioma escolhido por três segundos, sem mudar o cabeçalho.

## Rótulos
- Ver como tabela
- Ver todos
- Ver de onde vem
- Fechar

## Bordas
- entrada: nome de modelo ou projeto com o texto de um rótulo do site ("Todos", "Fechar") sai igual nos três idiomas (tests/e2e/finops-faixa.spec.ts FA-2; tests/e2e/bandeira-sigla.spec.ts BS-11).
- legado: resposta sem linhas (cartão vazio) não tem botão nem faixa (tests/e2e/finops-barras.spec.ts BA-8).
- colisao: trocar o idioma com a faixa aberta não muda a faixa nem pede o FinOps de novo; a faixa aberta com o período sem execução some, e volta com os dados (tests/e2e/finops-faixa.spec.ts FA-2; tests/e2e/bandeira-sigla.spec.ts BS-2).
- tempo: escolha, sigla de 3 s, segunda escolha no meio, recomeço da conta, e trocar de página com a sigla aberta sem relógio pendurado (tests/e2e/bandeira-sigla.spec.ts BS-1, BS-2 e BS-3).
- falha: sem caso novo nesta folha; o aviso de idioma ao leitor de tela já vem do status (tests/e2e/bandeira-sigla.spec.ts BS-12).
- real: 53 modelos, 7 projetos e as três janelas, com a altura dos cartões igual à de quando estão fechados (tests/e2e/finops-faixa.spec.ts FA-1 e FA-3).

## Success Criteria

```bash
# eval_1: typecheck e a unidade do idioma (ID-1 e ID-4 com as chaves novas)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  timeout 120 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
}
# eval_2: a faixa, a bandeira e a sigla na tela, e os testes antigos que mudaram; cada arquivo sozinho, com o build antes
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-faixa.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/bandeira-sigla.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-barras.spec.ts -g "BA-" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-acabamento.spec.ts -g "A-9" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-tabelas.spec.ts -g "N-3" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/foco-teclado.spec.ts -g "FT-1" 2>&1 | tail -40 || return 1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a unidade do idioma: as chaves novas na tabela, e nenhum texto de tela fora dela"
    runnable: bash
    check_type: deterministic
    verifies: [B-8, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a faixa com o cartão, uma por vez, Fechar e Esc; a sigla de 3 s com relógio; as abas fixas a 1200 px; e os testes antigos que mudaram de estrutura (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-10, B-11]
    terminal: true
    expected_duration_sec: 300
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
- supervisor: Antônia | agentspec:architect:genai-architect
- worker: Lara | especialista-telas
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
