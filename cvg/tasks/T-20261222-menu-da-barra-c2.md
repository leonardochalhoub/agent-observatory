---
id: T-20261222-menu-da-barra-c2
title: "Menu de três pontos no fim da barra, com Desempenho e Ingestão dentro"
titulo: "Menu da barra"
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
  - src/components/ThemeButton.tsx
  - src/components/MaisPaginas.tsx
  - src/components/mais-paginas.css
  - src/app/globals.css
  - src/i18n/casca.json
creates_paths:
  - src/components/MaisPaginas.tsx
  - src/components/mais-paginas.css
source_note: "F67 menu-da-barra (anexo SPEC_F67_MENU_DA_BARRA.md, v1)"
created: 2026-12-24T04:40:00Z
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
accepted_at: 2026-12-24T06:09:35Z
evidence_refs: []

tests:
  na: "testes escritos antes do bind: tests/e2e/menu-da-barra.spec.ts e tests/e2e/barra-e-menu.spec.ts (vermelhos na base)"
signed_off: true
signed_off_by: supervisor:Mila
signed_off_at: 2026-12-24T05:42:40Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7117bc2ccff64bb2d5b8e21501e550ca3435ef650fb1da6a260aade84f5666f8
accepted_tier: 1
accepted_attempt_id: c023e0a2-e7a8-4160-b31a-631ade7b5f81
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7117bc2ccff64bb2d5b8e21501e550ca3435ef650fb1da6a260aade84f5666f8
acceptance_record_digest: sha256:9d54b25e7a1850238eab1abcaac785371790e932fba777467c60244db0bac6a9
---
Papel: worker Bento | especialista-telas.

# Menu de três pontos no fim da barra, com Desempenho e Ingestão dentro (F67)

## Pedido do dono
"mude o local do desempenho para o final das opções. quero que você crie um ícone [Designer] bonito acredito com dois pontos ou três, indicando que é um menu para outras coisas. ali dentro, um card deve aparecer contando Performance e Ingestão" (24/12/2026 01:26, chat do Professor).

Decisões do anexo que valem aqui: D1 (fundo escurecido até 720 px), D2 (o nome em português é Desempenho; em espanhol Desempeño; em inglês Performance), D3 (só muda o lugar na barra; as duas páginas e os endereços `/desempenho` e `/ingestao` continuam). Direção do Designer: `DIRECAO_DESIGNER_268_MENU.md` (F2). Amostra visual, só referência: `~/.local/state/professor/268/menu.css` e `menu.js`. Quando a amostra e o anexo discordarem, vale o anexo.

## Ciclo anterior

- causa: erro nos testes: innerHeight no Node, índices de aba, cor do anel, rádio de idioma, rótulo do botão nas duas páginas; a pasta do laço sumiu com o reinício
- correcao: testes corrigidos antes do laço; rodar no código do laço antes de assinar quando houver
- skill: factory-licoes

## Goal
A barra mostra as seis páginas de todo dia; Desempenho e Ingestão ficam num cartão aberto pelo botão de três pontos, sem mudar endereço nem página.

## Behavior
- **B-1** — A barra mostra seis abas, nesta ordem: Dashboard, Factories, Tarefas, Execuções, Traces, FinOps. Logo depois, o último filho da barra é o botão de três pontos [pedido: "mude o local do desempenho para o final das opções"]
- **B-2** — Clique, Enter ou Espaço no botão abrem o cartão com duas linhas, Desempenho e Ingestão. Cada linha tem ícone, nome e frase, e a linha inteira leva à página [pedido: "ali dentro, um card deve aparecer contando Performance e Ingestão"]
- **B-3** — Passar o mouse não abre. Esc fecha e devolve o foco ao botão; clique fora fecha; escolher uma página fecha. Com o cartão aberto, Tab vai do botão à primeira linha e depois à segunda. Sem JavaScript, o botão e os dois links funcionam [pedido: "indicando que é um menu para outras coisas"]
- **B-4** — Em `/desempenho` e em `/ingestao`, o botão mostra o nome da página antes dos pontos, com traço de 2 px embaixo; só a linha dela no cartão tem `aria-current="page"` [pedido: "mude o local do desempenho para o final das opções"]
- **B-5** — De 360 a 1920 px, a barra não rola, não corta e não se sobrepõe, e o cartão cabe inteiro; a 390 px ele vai de 8 a 382 px, com o fundo escurecido atrás, e o botão tem 44 px de altura [pedido: "um ícone [Designer] bonito"]
- **B-6** — Nomes, frases, o nome do botão para o leitor de tela e o do cartão seguem o idioma do site, nos três idiomas; contraste de 4,5:1 nos textos e 3:1 nos pontos, nos dois temas [pedido: "um card deve aparecer contando Performance e Ingestão"]
- **B-7** — Os endereços `/desempenho` e `/ingestao` não mudam: abrem direto, com as páginas de hoje, e um link com consulta (`?tarefa=12&periodo=6meses`) marca Desempenho no botão [pedido: "mude o local do desempenho para o final das opções"]

## Context
Anexo técnico, lido inteiro (A como é feito, B textos, C medidas, D testes que mudam, E bordas). Fonte da barra: `src/components/ThemeButton.tsx`, com a lista `ABAS` de oito páginas (F4 do anexo). O seletor de idioma já usa `popover` nativo (`src/components/Idioma.tsx`): o cartão usa o mesmo recurso, sem biblioteca nem `keydown`/`mousedown` próprios.

Nove arquivos de teste escrevem a lista das oito abas e mudam junto. Além deles, a mesma lista aparece em `traces-tabela`, `visual-geral` e `seletor-bonito` (que pegava a última aba com `.last()`), e foram ajustados na mesma folha. `barra-oito-abas.spec.ts` sai: vira `barra-e-menu.spec.ts`, com A-5, BO-2 e BO-3 (o idioma e a página do trace, que não mudam).

## Onde mexer (arquivo e função)
1. **`src/components/ThemeButton.tsx`**: `ABAS` passa a ter seis entradas. `Abas()` renderiza as seis abas e, como último filho do `<nav aria-label="Principal">`, o `<MaisPaginas />` (botão). O cartão vai logo depois do `<nav>`, ainda dentro do `<header>`. **`abaDe` continua devolvendo "Desempenho" e "Ingestão" para `/desempenho` e `/ingestao`** (usam `Marca.tsx` e `Titulo.tsx`): a lista que `abaDe` consulta tem de incluir as duas, mesmo que a barra não as desenhe.
2. **`src/components/MaisPaginas.tsx`** (novo): o botão `button.mais` (`type="button"`, `popovertarget="mais-paginas"`, `aria-label` conforme B-6), com `span.pontos` contendo três `i` (aria-hidden). Em `/desempenho` ou `/ingestao`, o botão também mostra o nome da página. O cartão é `div#mais-paginas` com `popover="auto"`, com as duas linhas `a` (ícone `svg` 24×24 só traço, nome, frase). A lista de duas páginas mora aqui dentro. No `beforetoggle`, posiciona o cartão (medidas M44 a M46).
3. **`src/components/mais-paginas.css`** (novo): as medidas do anexo C, M1 a M43.
4. **`src/app/globals.css`**: só se o `.mais` não desfizer `header.top button` (`margin-left: auto`, altura 32 e a borda do `button` global) apenas pelo seu próprio seletor.
5. **`src/i18n/casca.json`** e o espelho **`tests/fixtures/idioma/casca.json`**: os textos do anexo B (ver "Textos"). `tests/fixtures/idioma/casca.arquivos` já lista `src/components/MaisPaginas.tsx`.
6. Os testes da lista "Testes que mudam" abaixo. Nada além dos arquivos em `touches_paths`.

## Textos (anexo B; chave é o português; `t(...)` no código)
- `"Mais páginas: Desempenho e Ingestão"` → `["Más páginas: Desempeño e Ingesta", "More pages: Performance and Ingestion"]` (nome do botão, leitor de tela)
- `"{pagina}. Mais páginas: Desempenho e Ingestão"` → `["{pagina}. Más páginas: Desempeño e Ingesta", "{pagina}. More pages: Performance and Ingestion"]` (dentro da página; `pagina` = `t(nome da página)`)
- `"Quanto cada tarefa passou do previsto, e por quê."` → `["Cuánto pasó cada tarea de lo previsto, y por qué.", "How far each task went over the estimate, and why."]`
- `"Os arquivos foram lidos? O que ficou de fora?"` → `["¿Se leyeron los archivos? ¿Qué quedó fuera?", "Were the files read? What was left out?"]`
- Nomes das páginas, que já existem: `Desempenho` (`desempenho.json`), `Ingestão` (`casca.json`).

## Medidas (anexo C e lugar do A, uma por uma)
- **M1** botão 44 × 32.
- **M2** área de clique de 48 de altura (`::after` com `inset: -8px 0`).
- **M3** até 720 px: botão de 44 de altura e `::after` sem folga.
- **M4** pontos de 4 px.
- **M5** vão de 3 px entre os pontos.
- **M6** pontos em `--color-muted`; com o mouse, aberto ou na página de dentro, `--color-ink`.
- **M7** pílula aberta de 32 × 28, atrás dos pontos.
- **M8** raio da pílula 14.
- **M9** fundo da pílula `rgb(255 255 255 / .10)` no escuro e `rgb(0 0 0 / .06)` no claro.
- **M10** foco: anel de 2 px em `--color-ink`, afastado 2, em volta da pílula.
- **M11** na página de dentro: nome de 14 px, peso 500, `--color-ink`.
- **M12** na página de dentro: vão de 13 px entre o nome e os pontos.
- **M13** na página de dentro: traço de 2 px em `--color-strong`, como nas outras abas.
- **M14** até 720 px, a célula do botão ocupa duas colunas da grade.
- **M15** cartão de 320 px de largura.
- **M16** cartão com raio 12.
- **M17** cartão com borda de 1 px em `--color-border` nos dois temas.
- **M18** cartão com fundo `--color-subtle`.
- **M19** respiro do cartão de 8.
- **M20** vão do cartão de 4.
- **M21** sombra do cartão `0 12px 32px rgb(0 0 0 / .5)` no escuro e `rgb(24 24 27 / .16)` no claro.
- **M22** linha com altura mínima de 64.
- **M23** linha com raio 8.
- **M24** linha com respiro de 8 (vertical) e 12 (horizontal).
- **M25** linha com colunas `32px minmax(0, 1fr)`.
- **M26** linha com vão de 12.
- **M27** caixa do ícone de 32, raio 8, fundo igual ao da linha com o mouse.
- **M28** ícone de 18 px.
- **M29** ícone com traço de 1,8.
- **M30** ícone em `viewBox 0 0 24 24`, só traço. Desempenho: `M12 14l4-4` e `M3.34 19a10 10 0 1 1 17.32 0`. Ingestão: `M12 2.5V10m-3-3 3 3 3-3`, `M7 5H6.2a2 2 0 0 0-1.8 1.1L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-2.4-5.9A2 2 0 0 0 17.8 5H17` e `M2 12.5h5.5l2 3h5l2-3H22`.
- **M31** nome da linha: 14 px, linha de 20, peso 600.
- **M32** frase da linha: 13 px, linha de 18, `--color-muted`, até 2 linhas, sem reticências.
- **M33** (ver M31) o nome e a frase são os textos de B-6.
- **M34** linha com o mouse, com o foco ou na página atual: `rgb(255 255 255 / .08)` no escuro e `rgb(0 0 0 / .05)` no claro.
- **M35** página atual: barra de 3 px em `--color-ink` à esquerda da linha.
- **M36** a barra da página atual tem 12 px de folga em cima e embaixo.
- **M37** fundo escurecido: `::backdrop` com `rgb(0 0 0 / .4)`, só até 720 px.
- **M38** movimento só ao abrir, com `@starting-style`: opacidade de 0 a 1, e `translateY(-4px)` a 0, em 140 ms, `cubic-bezier(.3, .7, .2, 1)`. Fechar é na hora. Com `prefers-reduced-motion`, nada se move.
- **M39** topo do cartão = altura da barra + 4 px.
- **M40** esquerda do cartão = esquerda do botão − 8 px, sem passar de `innerWidth − 16 − 320`.
- **M41** até 720 px: `left: 8px; width: calc(100vw − 16px)`.
- **M42** o cartão é `position: absolute; inset: auto; margin: 0` no `beforetoggle`.
- **M43** o botão fica como último filho do `<nav>` (a conferência conta só as `a` do nav; o `header.top nav a` tem seis).

## Bordas
- entrada: `/desempenho?tarefa=12&periodo=6meses` marca Desempenho no botão, como a rota sem consulta (`tests/e2e/menu-da-barra.spec.ts`, A-4, eval_2).
- legado: link antigo para as duas páginas abre igual (`tests/e2e/menu-da-barra.spec.ts`, A-7, eval_2).
- colisao: abrir o cartão com a lista de idiomas aberta fecha a lista, e o contrário (`tests/e2e/menu-da-barra.spec.ts`, BORDA colisao, eval_2). As abas com número grande continuam cabendo (`tests/e2e/barra-e-menu.spec.ts`, A-5).
- tempo: trocar de idioma com o cartão aberto troca os textos na hora (`tests/e2e/menu-da-barra.spec.ts`, BORDA tempo, eval_2).
- falha: sem JavaScript, o botão abre e os dois links funcionam (`tests/e2e/menu-da-barra.spec.ts`, BORDA falha, eval_2).
- real: n/a — lacuna declarada, sem teste automático: a prévia a 1272 × 649, 984 × 662 e 390 × 844, nos dois temas, é conferida à mão pelo Designer.

## Testes que mudam (anexo D, com as citações achadas no grep)
- `barra-oito-abas.spec.ts` → **removido**. Vira `barra-e-menu.spec.ts`: A-5 (360 a 1920 px, pt; e es/en a 390 e 1920), BO-2 e BO-3. BO-2 agora pula do botão de três pontos para as bandeiras (`header.top nav .mais`).
- `caminho-no-topo.spec.ts` (linhas 63, 72, 73 e 149): seis abas; hrefs sem `/desempenho` e `/ingestao`.
- `casca.spec.ts` (8, 38, 58, 102): `ABAS` com seis; C2 testa `/desempenho` e `/ingestao` em bloco próprio (sem `a[aria-current]`, e o botão com o nome); C7 usa o botão com o nome "Mais páginas: Desempenho e Ingestão", e o anel dele fica no `.pontos::before`.
- `desempenho-tela.spec.ts` (28 e 29): seis abas; a linha 29 passa a ler o botão (`header.top nav .mais` = "Desempenho").
- `factories.spec.ts` (52): seis abas.
- `idioma-seletor.spec.ts` (10, 11, 12 e 112): listas pt, es e en com seis; o foco parte do `.mais` em vez do último `a`.
- `lista-de-tarefas.spec.ts` (32): seis abas.
- `menu-390.spec.ts` (6, 25 e 41): `ABAS` com seis; MN-1 espera o botão com o nome; MN-3 ganha um bloco para as duas páginas dentro do botão (traço de 2 px, nenhum `a[aria-current]`).
- `pagina-inicial.spec.ts` (20): seis abas.
- Achados no grep, também ajustados: `traces-tabela.spec.ts` (40), `visual-geral.spec.ts` (V3: lista e anel do botão via `aria-label` e `.pontos::before`), `seletor-bonito.spec.ts` (SB-3: foco no `.mais` e anel comparado no `.pontos::before`).
- Não mudam: `tests/unit/*` (só `idioma.spec.ts` lê `casca.arquivos` e o espelho), e os e2e que só visitam `/desempenho` ou `/ingestao` sem contar a barra.

## Bordas de fora do contrato
- Nenhuma. Os endereços, a página de dentro e o dado não mudam (D3).

## Success Criteria

```bash
# eval_1: tipos e unidade (textos da tabela e o arquivo de tela novo listado)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2
}
# eval_2: a tela de verdade, com o build feito; só o que a mudança altera (lista de abas, botão, cartão, foco, textos)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  for f in tests/e2e/menu-da-barra.spec.ts tests/e2e/barra-e-menu.spec.ts; do test -f "$f" || return 1; done
  npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/menu-da-barra.spec.ts tests/e2e/barra-e-menu.spec.ts tests/e2e/caminho-no-topo.spec.ts tests/e2e/casca.spec.ts tests/e2e/desempenho-tela.spec.ts tests/e2e/factories.spec.ts tests/e2e/idioma-seletor.spec.ts tests/e2e/lista-de-tarefas.spec.ts tests/e2e/menu-390.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/seletor-bonito.spec.ts -g "A-[1-7]|A-5|BORDA|BO-2|CM-2|CM-3|CM-7|C2:|C7:|DT-1|FT-1|IS-1|IS-3|LT-1|MN-|PI-1|TT-1|V3|SB-3"
}
```

Limite de navegador: 3 minutos para o eval_2. Motivo se passar: a lista das abas está em treze arquivos de tela, um caso ou dois em cada, e cada caso precisa rodar para provar a troca.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: textos da tabela e espelho (idioma.spec) e a varredura de src (static.spec)"
    runnable: bash
    check_type: deterministic
    verifies: [B-6]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "tela: seis abas na ordem, botão com pontos, cartão com as duas linhas, foco e Esc, traço na página de dentro, largura de 360 a 1920, idiomas e lista de testes que mudam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- supervisor: Mila | agentspec:architect:genai-architect
- worker: Bento | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha (inclusive restaurar `tests/e2e/barra-oito-abas.spec.ts`); estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- afrouxar uma medida do anexo C para o teste passar (M1 a M43 são a conta, cada uma com o seu número)
- criar biblioteca de popover ou `keydown`/`mousedown` próprios; o cartão é `popover="auto"`
- pôr o cartão dentro do `<nav>`: `header.top nav a` conta só as abas
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova em `.ts`/`.tsx`
- texto solto no componente: tudo passa por `t(...)`, e o arquivo novo entra em `casca.arquivos`
- sem protótipo: o desenho é o anexo

## Do-Not-Touch
- `src/server/**`, `src/components/Idioma.tsx`, `src/components/Marca.tsx`, `src/components/Titulo.tsx`, as telas Desempenho e Ingestão (só o lugar muda, D3), `config/`, `docs/`

## Open Questions
- (none) — a dúvida sobre o anel do botão (M10, em `--color-ink`, e C7 no escuro com a cor `--color-strong` das abas) fica para o juiz se o token do escuro for diferente.
