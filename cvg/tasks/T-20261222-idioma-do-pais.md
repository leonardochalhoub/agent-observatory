---
id: T-20261222-idioma-do-pais
title: "O site abre no idioma do país, com o ícone e o nome da página na aba"
titulo: "Idioma do país, ícone e nome da página na aba"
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
  - src/app/layout.tsx
  - src/components/Idioma.tsx
  - src/components/ThemeButton.tsx
  - src/components/Caminho.tsx
creates_paths:
  - src/server/pais.ts
  - src/components/Marca.tsx
  - src/components/marca.css
  - src/components/Titulo.tsx
  - src/app/icon.svg
  - tests/unit/idioma-do-pais.spec.ts
  - tests/e2e/idioma-do-pais.spec.ts
  - tests/e2e/nome-na-aba.spec.ts
source_note: "F18a idioma-do-pais"
created: 2026-12-23T21:35:32Z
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
accepted_at: 2026-12-23T21:58:08Z
evidence_refs: []

tests:
  paths:
    - tests/unit/idioma-do-pais.spec.ts
    - tests/e2e/idioma-do-pais.spec.ts
    - tests/e2e/nome-na-aba.spec.ts
signed_off: true
signed_off_by: supervisor:Lorena
signed_off_at: 2026-12-23T21:36:33Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ed0231f855bced34fa192940f055240a201f13170fbe36fa05e3667d64ebee3a
accepted_tier: 1
accepted_attempt_id: 2995f633-a49e-44bc-8210-f660c5c666b8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ed0231f855bced34fa192940f055240a201f13170fbe36fa05e3667d64ebee3a
acceptance_record_digest: sha256:6b215b8c817197980c3df16b06ef923d7f93a0ed5519d851b8590f810c7633bb
---
Papel: worker Ivo | especialista-telas; leia a definição dela e atue como tal.

# O site abre no idioma do país do usuário, com o ícone e o nome da página na aba do navegador

## Pedido do dono
"O padrão do site é português. está errado. O padrão do site vem da língua esperada do país do usuário" (23/12, 16h33). Antes, 16h30: "entrei no site, e escolheu espanhol padrão. eu estou no Brasil deveria ser pt-br". A regra, 15h29: "se for Brasil e Portugal e Angola, países que falam Português, togglado pra PT_BR. Se for da Espanha, Venezuela, países que falam espanhol, ES-ES, se for de outro país, EN-US".

Sobre o ícone (15h48 e 16h08): "Esse ícone será commitado e deve ser o ícone favcom que fica em cima, na aba do app agent observatory", "adicionamos oficialmente do lado Esquerdo do botão" e "quero a opção 3". O desenho é do bot Designer, e o dono já escolheu.

Sobre o nome na aba do navegador (18h13): "o texto das abas do navegador devem falar sobre o que a página é, cmoo Factories, no mínimo. estão todas como agent observatory apenas. soma isso à spec sobre o favicon".

## Behavior
- **B-1** — Na primeira visita, a página já sai do servidor no idioma do país do usuário: países de língua portuguesa em PT-BR, de língua espanhola em ES-ES, os outros em EN-US. O país vem do fuso do computador; nada é perguntado fora dele. Fuso sem país (`UTC`, `Etc/...`) fica em português [pedido: "O padrão do site vem da língua esperada do país do usuário"]
- **B-2** — O idioma que o usuário escolhe no seletor vence o do país e continua valendo. O cookie muda de nome, para esquecer uma vez a troca feita sem querer pelas setas do teclado [pedido: "entrei no site, e escolheu espanhol padrão"]
- **B-3** — Depois de um clique no seletor, as setas do teclado rolam a página e não trocam o idioma. Quem chega ao seletor pelo teclado continua trocando com as setas [pedido: "eu estou no Brasil deveria ser pt-br"]
- **B-4** — A aba do navegador mostra o ícone do painel, que se adapta ao tema do sistema [pedido: "deve ser o ícone favcom que fica em cima, na aba do app agent observatory"]
- **B-5** — No alto de toda página, o ícone de 20 px fica 8 px à esquerda do nome, na cor do texto, com a estrela dourada no tom do tema do painel. A barra cabe inteira, sem rolar, de 984 px para cima, nos três idiomas e com números grandes nas abas. De 601 a 983 px, e até 379 px, fica só o ícone, e o nome continua para o leitor de tela; de 601 a 983 px, onde ainda faltar lugar, só as abas rolam. O idioma e o tema nunca ficam cortados [pedido: "adicionamos oficialmente do lado Esquerdo do botão"]
- **B-6** — A aba do navegador diz primeiro o que a página é e por último o nome do painel, no idioma do site: `Factories · Agent Observatory`. Na página de uma tarefa, de uma execução ou de um trace vêm a palavra e o nome (`Tarefa: Regar as mudas · Agent Observatory`); na de uma factory, só o nome dela; na lista recortada, a aba e de quem é o recorte (`Tarefas · Factory Horta · Agent Observatory`). O servidor já manda a página com o nome da aba, há um `<title>` só, e trocar o idioma troca o nome sem recarregar [pedido: "o texto das abas do navegador devem falar sobre o que a página é"]

## Onde mexer (arquivo e função)
1. `src/server/pais.ts` (novo): exporta `idiomaDoFuso(fuso: string): Idioma`. Duas listas de países (ISO 3166): português `BR PT AO MZ CV GW ST TL`; espanhol `ES MX CO AR PE VE CL EC GT CU BO DO HN PY SV NI CR PA UY PR GQ`. Os fusos de cada país vêm de `new Intl.Locale("und-" + pais).getTimeZones()`; o TypeScript 5.9 ainda não conhece esse método: `as Intl.Locale & { getTimeZones(): string[] }`. Compare só a cidade, o texto depois da última `/`: `America/Buenos_Aires` e `America/Argentina/Buenos_Aires` são o mesmo lugar. Monte os dois conjuntos uma vez, ao carregar o arquivo. Ordem da decisão: cidade da lista portuguesa, ou fuso sem `/`, ou que começa com `Etc/`, dá `pt`; cidade da lista espanhola dá `es`; o resto dá `en`.
2. `src/lib/idioma.ts`: `COOKIE_IDIOMA` passa a `"obs-idioma-escolhido"`, com um comentário dizendo por quê; `lerIdioma(valor, padrao: Idioma = "pt")` devolve `valor` quando ele é `pt`, `es` ou `en`, e `padrao` em qualquer outro caso. Nada mais neste arquivo.
3. `src/app/layout.tsx`: `lerIdioma(jar.get(COOKIE_IDIOMA)?.value, idiomaDoFuso(Intl.DateTimeFormat().resolvedOptions().timeZone))`; a linha do nome (`<strong><a className="marca" …>`) vira `<Marca />`; sai o `export const metadata`; e `<Titulo />` entra como primeiro filho de `<CaminhoProvider>`, antes do `<header>`.
4. `src/components/Idioma.tsx`: no `onClick` do rádio, com `e.detail > 0` (mouse ou toque), `e.currentTarget.blur()` ANTES de `hidePopover()`. Com `detail` 0 é o teclado: não faça nada. Nada mais neste arquivo.
5. `src/components/Marca.tsx` (novo, componente de servidor, importa `./marca.css`): `<strong><a className="marca" href="/">`, dentro o SVG `marca-icone` (`viewBox="0 0 32 32"`, `aria-hidden="true"`, `focusable="false"`) e `<span className="marca-nome">Agent Observatory</span>`. O desenho: num `<g transform="rotate(-30 14 15)">`, `<rect x="4" y="11" width="20" height="8" rx="2" />` e `<path d="M19 11V19" />`; fora dele, `<path d="M15 19V23.5M15 23.5 8.5 29.5M15 23.5 21.5 29.5" />` e `<path className="estrela" d="M27 2.3 28.2 5 31 6 28.2 7 27 9.7 25.8 7 23 6 25.8 5Z" />`.
6. `src/components/marca.css` (novo), exatamente estas regras:

```css
/* o ícone e o nome no alto (F50): ícone de 20 px na cor do texto, com a estrela dourada, a 8 px do nome */
header.top .marca { gap: 8px; }
.marca-icone { display: block; flex: none; width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.7; stroke-linecap: round; stroke-linejoin: round; }
.marca-icone .estrela { fill: light-dark(#b7791f, #ffd166); stroke: none; }
/* onde não há lugar para o nome fica só o ícone, e o nome continua para quem ouve a tela: de 601 a 983 px, e até 379 px */
@media (max-width: 379px), (min-width: 601px) and (max-width: 983px) {
  header.top .marca { justify-content: center; width: 32px; }
  .marca-nome { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
@media (max-width: 379px) { header.top .marca { width: 44px; } }

/* o ícone tomou 28 px da barra: de 601 a 1240 px as abas ficam mais juntas, e onde ainda faltar lugar só elas rolam; o idioma e o tema nunca ficam cortados */
@media (min-width: 601px) and (max-width: 1240px) {
  header.top:has(.marca) { gap: 12px; }
  header.top:has(.marca) nav { gap: 1px; min-width: 0; margin: 0 -4px; padding: 6px 4px; overflow-x: auto; scrollbar-width: none; }
}
```

7. `src/components/ThemeButton.tsx`: a conta de qual aba cobre a página sai de dentro de `Abas` para `export function abaDe(rota: string, comRun: boolean): Chave | null`, com o mesmo resultado de hoje: `/` é `"Dashboard"`, ou `"Execuções"` com `?run=`; `/execucoes` só na própria rota; as outras na rota e nas filhas; fora das abas, `null`. `Abas` passa a usar `abaDe` para o `aria-current`. Nada mais neste arquivo.
8. `src/components/Caminho.tsx`: `PALAVRA` passa a ser exportada. Nada mais neste arquivo.
9. `src/components/Titulo.tsx` (novo, componente de cliente): devolve um `<title>` só, com o texto numa única string (o React o leva para o `<head>`, também no HTML do servidor). Chama `useIdioma()` para trocar com o idioma, `abaDe(usePathname(), useSearchParams().has("run"))` e `useCaminho()`, de onde saem `caminho` e `lista`. O último pedaço é sempre `Agent Observatory`, e os pedaços se juntam com ` · `. A ordem da decisão:
   - fora das abas (`abaDe` devolve `null`): só `Agent Observatory`;
   - sem caminho, ou antes de ele chegar: `t(aba)`;
   - com `lista` diferente de `null` (lista recortada): `t(aba)`, depois o `nome` do último passo;
   - senão, `t(PALAVRA[tipo]): nome` do último passo, ou só o `nome` quando `PALAVRA[tipo]` é `null` (factory).
10. `src/app/icon.svg` (novo): exatamente este arquivo. O Next o publica sozinho como ícone da aba; não escreva `icons` em `metadata`.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">
  <style>
    path, rect, line { stroke: #000; stroke-width: 2.2; }
    .s { fill: #B7791F; stroke: none; }
    @media (prefers-color-scheme: dark) {
      path, rect, line { stroke: #fff; }
      .s { fill: #FFD166; }
    }
    @media (max-width: 20px) {
      path, rect, line { stroke-width: 2.7; }
    }
  </style>
  <g transform="rotate(-30 14 15)" stroke-linejoin="round" stroke-linecap="round">
    <rect x="4" y="11" width="20" height="8" rx="2"/>
    <line x1="19" y1="11" x2="19" y2="19"/>
  </g>
  <path d="M15 19 L15 23.5 M15 23.5 L8.5 29.5 M15 23.5 L21.5 29.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="s" d="M27 2.3 L28.2 5 L31 6 L28.2 7 L27 9.7 L25.8 7 L23 6 L25.8 5 Z"/>
</svg>
```

## Armadilhas
- As cores fixas ficam só no CSS e no `icon.svg`: um teste antigo recusa cor escrita em `.ts` e `.tsx`.
- O teste do servidor roda com o fuso `UTC`, e os testes antigos esperam português: por isso fuso sem país é português.
- `idiomaDoFuso` roda só no servidor: não importe `src/server/pais.ts` em componente de cliente.
- Não mexa em `src/i18n/`, em `globals.css`, em `idioma.css` nem nos testes: as palavras das abas já estão traduzidas.
- `Titulo` precisa ficar dentro de `CaminhoProvider`; e o `metadata` do layout tem de sair, senão a página fica com dois `<title>`.

## Context
Os testes já estão no repositório. Novos: `tests/unit/idioma-do-pais.spec.ts` (PA-1 e PA-2), `tests/e2e/idioma-do-pais.spec.ts` (PA-3, PA-4 e IC-1 a IC-3) e `tests/e2e/nome-na-aba.spec.ts` (NA-1 a NA-3). Ajustados para o nome novo do cookie: `tests/e2e/idiomas.ts`, `idioma-tela.ts`, `idioma-seletor.spec.ts` e `tempo.spec.ts`, que roda com o fuso de Tóquio e agora escolhe português. Em `casca.spec.ts`, C1 mede o link do nome, e não o texto, porque o ícone vem antes dele.

## Goal
Quem abre o painel pela primeira vez o encontra na língua do seu país, sem escolher nada, reconhece o painel pelo ícone, e com várias abas abertas no navegador sabe qual é cada uma.

## Mensagens esperadas na base (medidas em 23/12)
- PA-1 e PA-2: `Cannot find module '../../src/server/pais'`.
- PA-3: `America/Sao_Paulo {"obs-idioma":"en"}`, com `Expected: "pt-BR"` e `Received: "en-US"`; PA-4: `1248: a página rola`, com `Expected: > 0` e `Received: 0`.
- IC-1: `locator('link[rel="icon"]')` com 0 elementos; IC-2: `Cannot read properties of null (reading 'getBoundingClientRect')`; IC-3: `"pt 900: passa 73 px"` e mais 14 linhas, de 900 a 601 px.
- NA-1: 21 páginas com `"Agent Observatory"` no lugar de `"Factories · Agent Observatory"`; NA-2 e NA-3: `toHaveTitle` recebe `"Agent Observatory"`.

## Rótulos
- texto novo: nenhum; o nome "Agent Observatory" continua igual nos três idiomas, e os nomes das páginas são os das abas

## Bordas
- entrada: valor desconhecido, vazio ou `constructor` no cookie fica no idioma do país (tests/unit/idioma-do-pais.spec.ts, eval_1)
- legado: o cookie antigo `obs-idioma` não conta mais (tests/e2e/idioma-do-pais.spec.ts, eval_2)
- colisao: a mesma cidade com dois nomes de fuso, Buenos Aires, dá o mesmo idioma (tests/unit/idioma-do-pais.spec.ts, eval_1)
- tempo: n/a — nada aqui depende de hora
- falha: fuso sem país, como `UTC`, fica em português (tests/unit/idioma-do-pais.spec.ts, eval_1); e, se o caminho não responde, a aba do navegador fica com o nome da página (tests/e2e/nome-na-aba.spec.ts, eval_2)
- real: as janelas do dono, 1248 e 984, e os celulares de 390 e 360, nos dois temas (tests/e2e/idioma-do-pais.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, o idioma de cada país e a escolha que vence
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma-do-pais.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: a primeira visita em três países, as setas depois do clique, o ícone e o nome da página na aba, e a barra que cabe
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/idioma-do-pais.spec.ts tests/e2e/nome-na-aba.spec.ts tests/e2e/idioma-seletor.spec.ts tests/e2e/seletor-bonito.spec.ts tests/e2e/casca.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o idioma de cada país, fuso sem país e a escolha que vence (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "a primeira visita em três países, a escolha guardada, as setas depois do clique, o ícone e o nome da página na aba, e a barra que cabe (e2e)"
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
- supervisor: Lorena | agentspec:architect:genai-architect
- worker: Ivo | especialista-telas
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
