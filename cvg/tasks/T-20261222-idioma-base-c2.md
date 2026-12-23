---
id: T-20261222-idioma-base-c2
title: "Português, espanhol e inglês com bandeira ao lado do tema, e a barra do topo já traduzida"
titulo: "Seletor de idioma e barra traduzida"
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
  - src/app/layout.tsx
  - src/app/globals.css
  - src/components/ThemeButton.tsx
  - src/components/Caminho.tsx
  - src/components/caminho.css
  - src/components/data.ts
creates_paths:
  - src/i18n/casca.json
  - src/lib/idioma.ts
  - src/components/Idioma.tsx
  - src/components/idioma.css
source_note: "F18a idioma-base"
created: 2026-12-23T11:53:22Z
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
accepted_at: 2026-12-23T13:02:15Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Paula
signed_off_at: 2026-12-23T12:41:23Z
signed_off_sig: hmac-sha256-v3:705d1b9b:bff19ddd8fdafc6fc6e9a5b5d814981540c081d1ee43a231575c1147e814e81c
accepted_tier: 1
accepted_attempt_id: 3bdef5fa-8420-485d-b317-9ebd9b953843
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bff19ddd8fdafc6fc6e9a5b5d814981540c081d1ee43a231575c1147e814e81c
acceptance_record_digest: sha256:0f24826c4d98e2723af8ac18eb09744eb83bb447c15eb655485a094a9cec191e
---
Papel: worker Lara | especialista-telas; leia a definição dela e atue como tal.

# Português, espanhol e inglês com bandeira ao lado do tema, e a barra do topo já traduzida

## Pedido do dono
"adicione a seu lado esquerdo toggle pt-br/spanish spain/english usa with flags, que traduza tudo, menos os inputs do usuário e os traces etc. toda operação nunca pode ser traduzida. tradução é para todo o resto" (22/12). Esta folha faz a base: o seletor, a tabela de textos e tudo o que aparece em todas as páginas (barra, caminho e avisos). As telas vêm depois, uma por vez, com a mesma função. O desenho é direção do Designer.

## Behavior
- **B-1** — A partir de 1200 px, entre as abas e o tema, ficam três segmentos à vista, cada um com a bandeira desenhada e a sigla (PT, ES, EN); o escolhido tem fundo, peso 600 e uma linha embaixo [pedido: "toggle pt-br/spanish spain/english usa with flags"]
- **B-2** — Abaixo de 1200 px fica um botão com a bandeira e a sigla de agora, que abre uma lista com os três nomes, cada um no próprio idioma, e a frase que diz o que não é traduzido. Esc ou clique fora fecha e devolve o foco ao botão [pedido: "adicione a seu lado esquerdo toggle"]
- **B-3** — Escolher traduz na hora a barra, o caminho, o recorte das listas e os avisos, sem recarregar nem recomeçar a página e sem perder o foco: filtro, rolagem e o que estiver aberto continuam como estavam; muda o `lang` do `<html>` e avisa o leitor de tela. A escolha vale ao recarregar e nas outras páginas, e o servidor já entrega a página no idioma [pedido: "que traduza tudo"]
- **B-4** — Nome de tarefa, de factory, de execução e de agente nunca muda, nem quando é igual a um texto da tabela [pedido: "toda operação nunca pode ser traduzida"]
- **B-5** — A barra continua com 48 px, sem rolagem, a 1248, 1200, 1199 e 984 px, com números grandes nas abas, nos três idiomas; a 390 e 360 px a página não rola para o lado [pedido: "adicione a seu lado esquerdo toggle"]
- **B-6** — Texto de tela fora da tabela não passa: ele não compila (`Chave`) ou o ID-4 o acusa, com arquivo e linha. Os arquivos conferidos estão em `tests/fixtures/idioma/casca.arquivos` [pedido: "que traduza tudo"]
- **B-7** — Texto de interface que o servidor manda pronto tem tradução por `traduz`; o que não está na tabela aparece como veio, nunca vazio nem trocado [pedido: "que traduza tudo"]

## Onde mexer (arquivo e função)
1. `src/i18n/casca.json` (novo): cópia exata de `tests/fixtures/idioma/casca.json` (`cp`). A chave é o texto em português, e o valor, `[espanhol, inglês]`. Falta um texto? Some ao `src/i18n/casca.json`; não mude o combinado.
2. `src/lib/idioma.ts` (novo): `TEXTOS` (a soma das tabelas), `Chave = keyof typeof TEXTOS`, `Idioma = "pt" | "es" | "en"`, `IDIOMAS` (cada um com `lang`, `sigla` e `nome`), `COOKIE_IDIOMA = "obs-idioma"`, `lerIdioma(valor)` (o que não for `es` nem `en` é `pt`), `define(idioma)`, `localAtual()` e `t(chave, valores?)`. O idioma de agora fica numa variável do módulo, porque `t` também é chamado fora de componentes. `t` troca cada `{nome}` pelo valor numa passada só; lugar sem valor continua escrito; propriedade herdada (`constructor`) não é valor. E `traduz(texto)`, para o texto de interface que já vem pronto do servidor e que as próximas telas vão usar: em português devolve o próprio texto; nos outros, o igual da tabela ou a chave com `{lugares}` que casa com o texto inteiro, com os valores postos na tradução. Quando mais de uma casa, vence a que tem mais texto fixo. Fora da tabela, o texto volta como veio.
3. `src/components/Idioma.tsx` (novo, `"use client"`):
   - `IdiomaProvider({ inicial, children })`: guarda o idioma em estado, chama `define(idioma)` ao desenhar (antes dos filhos) e oferece `{ idioma, muda }`; `muda` troca `document.documentElement.lang`, grava o cookie (`path=/`, um ano, `samesite=lax`) e o estado.
   - `useIdioma()`: lê o contexto. Todo componente que mostra texto e não é redesenhado pelo pai chama `useIdioma()` no começo: ao trocar de idioma ele se redesenha no lugar. Não use `key={idioma}`: ela recomeça a página e apaga o que a pessoa escolheu (IS-10).
   - `SeletorDeIdioma()`: `div.idioma` com `button.idioma-botao` (`popoverTarget="idioma-lista"`, nome acessível `t("{sigla}, idioma: {nome}")`, porque o nome falado precisa conter a sigla à vista; dentro, bandeira e sigla), a lista `div#idioma-lista` (`popover="auto"`, classe `idioma-lista`, `data-testid="idioma-lista"`) e um `span role="status"` só para leitor de tela, vazio até a primeira troca. Dentro da lista, `div role="radiogroup"` com nome `t("Idioma")` e, por idioma, um `label` com `input type="radio"` de verdade (`aria-label` = nome do idioma), o `svg` da bandeira, a sigla e o nome; depois, o parágrafo com a frase do que não é traduzido (também no `title` do grupo). O rádio nativo já dá as setas e um Tab só. O clique do mouse fecha a lista (`event.detail > 0` e `hidePopover()`), as setas não.
4. `src/components/idioma.css` (novo): o desenho.
5. `src/app/layout.tsx`: lê o cookie, põe `lang` no `<html>`, embrulha tudo no `IdiomaProvider`, e põe `SeletorDeIdioma` entre `Abas` e `ThemeButton`. O que está dentro de `.shell` não muda.
6. `src/components/ThemeButton.tsx`, `src/components/Caminho.tsx` e `src/components/data.ts`: todo texto passa por `t("…")`. `Abas`, `ThemeButton`, `Caminho`, `RecorteDaLista`, `Stale` e `LiveStatus` chamam `useIdioma()` na primeira linha. Constante fora de componente guarda a chave (tipo `Chave`), e o `t` entra na hora de desenhar. Em `alvoDoEndereco`, `lista` continua em português (é a chave). Nome que vem do servidor não passa por `t`.
7. `src/app/globals.css` e `src/components/caminho.css`: abaixo de 1200 px, a barra tem `gap` de 12 px, as abas têm 6 px de lado (a regra de 600 px continua valendo depois dela) e a aba recortada perde o ponto: o número já a marca. Até 600 px, com números nas abas, cada uma tem 2 px de lado: "Execuções 2.251" cabe a 360 px.

## Medidas e cores
- Segmento: `label` de 56 × 44 (o alvo); dentro, o próprio `input` com `appearance: none` é o desenho de 56 × 32, com borda de 1 px `var(--color-control-border)`, cantos de 6 px nas pontas e fundo `var(--color-subtle)`; escolhido: `color-mix(in srgb, var(--color-muted) 14%, var(--color-subtle))` e linha de 2 px `var(--color-ink)` embaixo. Bandeira e sigla ficam por cima, com `pointer-events: none`. Sigla: 12 px em `var(--font-geist-mono)`.
- Bandeira: `svg` de 20 × 14, raio 2, contorno de 1 px `var(--color-control-border)`, `aria-hidden="true"`, sem emoji. Brasil: verde, losango amarelo, círculo azul. Espanha: faixas 1:2:1, vermelha, amarela, vermelha. Estados Unidos: sete listras, quatro vermelhas, e o canto azul. As cores ficam no CSS, por classe: cor fixa em `.tsx` reprova (V5).
- Entre o idioma e o tema, um filete de 1 px `var(--color-border)` de 20 px de altura, com 12 px de cada lado.
- Botão abaixo de 1200 px: 64 × 36, com o alvo esticado a 44 por um pseudo-elemento; até 600 px, 44 de altura. Lista: `position: fixed` a 48 px do topo e 16 da direita, 264 px de largura, linhas de 44, raio 8. A partir de 1200 px a mesma lista aparece na barra: o CSS desfaz o que o navegador dá a `[popover]` (`display`, `position`, `inset`, `margin`, `border`, `padding`, `background`, `overflow`, `color`).
- `header.top button` do `globals.css` dá `margin-left: auto` e 32 px a todo botão da barra: quem vai para a direita agora é `.idioma`; o tema fica com `margin-left: 0`.

## Context
Os testes já estão no repositório: `idioma.spec.ts` (unidade), `idioma-seletor.spec.ts` e o apoio `idiomas.ts` são novos; `casca`, `visual-geral` e `menu-390` contam o idioma na ordem do Tab. `listas-no-recorte` (LR-6) espera o caminho chegar antes de clicar na aba. `t`, `define` e as tabelas são a base das próximas folhas.

## Ciclo anterior

- causa: o teste IS-10 marcava a página principal antes de o quadro chegar, que é outra busca; com a máquina cheia, os 17 elementos do quadro contavam como recriados pela troca
- correcao: o teste espera o quadro antes de marcar; o código do primeiro ciclo volta inteiro, sem mudança
- skill: factory-licoes: teste que compara antes e depois espera cada busca da página, não só a primeira

## Goal
O dono troca o idioma num clique, em qualquer página, e a barra, o caminho e os avisos obedecem, sem tocar no conteúdo do trabalho.

## Mensagens esperadas na base (medidas em 23/12)
Falham 12, por falta do que esta folha faz. Os outros testes destes arquivos já passam e devem continuar passando (o IS-8 é um deles: valor desconhecido no cookie conta como português).
- IS-1 a IS-3: não existe `radiogroup` com o nome "Idioma", nem os rádios com o nome de cada idioma
- IS-4 e IS-5: falta `.idioma-botao` na barra abaixo de 1200 px
- IS-6, IS-7 e IS-9: o `lang` do `<html>` continua `pt-BR` e os textos, em português
- IS-10: não existe o rádio "English (United States)" para clicar
- C7 e V3 (`casca`, `visual-geral`): depois da última aba o foco vai para "Modo escuro", esperava "Português (Brasil)"
- MN-1: falta "PT" entre a última aba e "Modo escuro" a 390 px
- `tests/unit/idioma.spec.ts` não abre: falta `src/lib/idioma.ts`

## Rótulos
- texto novo: os da tabela `tests/fixtures/idioma/casca.json`, nos três idiomas

## Bordas
- entrada: cookie com valor desconhecido, `EN` ou `constructor` conta como português (tests/unit/idioma.spec.ts, eval_1; tests/e2e/idioma-seletor.spec.ts, eval_2)
- legado: em português, todo texto continua igual ao de hoje (tests/e2e/caminho-no-topo.spec.ts, eval_2)
- colisao: tarefa com nome igual a um texto da tabela não é traduzida (tests/e2e/idioma-seletor.spec.ts, eval_2)
- tempo: n/a — nenhuma conta de tempo; a hora do aviso ao vivo já vem pronta
- falha: texto do servidor sem tradução aparece como veio (tests/unit/idioma.spec.ts, eval_1); sem JavaScript, a página chega no idioma escolhido; busca com falha avisa no idioma (tests/e2e/idioma-seletor.spec.ts, eval_2)
- real: n/a — nenhum dado real muda; os testes usam o servidor de teste

## Success Criteria

```bash
# eval_1: typecheck, a tabela e a função de tradução
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/lib/idioma.ts && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/ao-vivo-casos.spec.ts
}
# eval_2: o seletor nas três janelas, por mouse e teclado, e a barra e o caminho nos três idiomas
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/idioma-seletor.spec.ts tests/e2e/casca.spec.ts tests/e2e/menu-390.spec.ts tests/e2e/caminho-no-topo.spec.ts tests/e2e/idioma.spec.ts tests/e2e/tema-novo.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a tabela tem os três idiomas, t traduz e nenhum texto das telas prontas fica fora (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-6, B-7]
    terminal: true
    expected_duration_sec: 50
  - id: eval_2
    description: "o seletor funciona por mouse e teclado nas três janelas, a barra cabe e o conteúdo do trabalho não muda (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 170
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
eval_1
eval_2
```

## Papéis
- supervisor: Paula | agentspec:architect:genai-architect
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
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
