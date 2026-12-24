---
id: T-20261222-como-trabalhamos
title: "Como trabalhamos: o botão na aba Agile e a página com o Manifesto e as provas"
titulo: "Como trabalhamos"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-como-medido]
supersedes: (none)

touches_paths:
  - src/components/Agile.tsx
  - src/lib/idioma.ts
  - src/app/layout.tsx
creates_paths:
  - src/components/ComoTrabalhamos.tsx
  - src/components/como-trabalhamos.css
  - src/lib/manifesto.json
  - src/i18n/como.json
  - tests/unit/como-manifesto.spec.ts
  - tests/e2e/como-trabalhamos.spec.ts
  - tests/fixtures/como/como-trabalhamos.css
  - tests/fixtures/como/como.json
  - tests/fixtures/como/manifesto.json
  - tests/fixtures/idioma/como-trabalhamos.arquivos
source_note: "SPEC_F81_COMO_TRABALHAMOS.md, anexo A-F, folha 2 (como-trabalhamos)"
created: 2026-12-24T15:28:27Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "folha como-medido na base (PR 402)"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
accepted: true
evidence_refs: []

tests:
  paths:
    - tests/unit/como-manifesto.spec.ts
    - tests/e2e/como-trabalhamos.spec.ts
    - tests/fixtures/como/como-trabalhamos.css
    - tests/fixtures/como/como.json
    - tests/fixtures/como/manifesto.json
    - tests/fixtures/idioma/como-trabalhamos.arquivos
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-24T16:02:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9057c4da2394769b16efdee1fad702a81df45c25c90b7d4bae4cc564628f93a8
accepted_by: leochalhoub
accepted_at: 2026-12-24T16:23:55Z
accepted_tier: 1
accepted_attempt_id: 306ec994-f15d-4037-addd-3624e263895e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9057c4da2394769b16efdee1fad702a81df45c25c90b7d4bae4cc564628f93a8
acceptance_record_digest: sha256:09fa40ca770cf372cc8c40d0036c85c711f1423a22f655cfd1540c8d4bf730d0
---
Papel: worker Hugo | task-architect; a folha é lida pelo executor de tela (`especialista-telas`).

# Como trabalhamos: o botão na aba Agile e a página com o Manifesto e as provas

## Pedido do dono
"https://agilemanifesto.org/ essa é uma referência para nós. tente fazer um storytelling mostrando que seguimos todo o indicado. Pesquisa na internet sobre cultura DevOps também" (23/12). E: "ser muito bonito é fundamental" (23/12). E: "essas páginas também podem caber numa tela, com o footer" (23/12). E: "que traduza tudo, menos os inputs do usuário e os traces etc." (22/12). E: "toda a UI precisa estar de acordo com o padrão numérico" (23/12). E: "eu quero todas ao vivo, com opção de pausar" (23/12).

## Behavior
- **B-1** — `/agile` abre a árvore, como hoje. `/agile?visao=como` abre a página. Um par de botões "Épicos" e "Como trabalhamos" fica na linha do título, com `aria-pressed`, dentro de `div[role=group][aria-label="Visão"]`. Trocar usa `window.history.pushState` e mantém os outros parâmetros. Voltar para "Épicos" acha a árvore como estava (épico aberto, medida e busca), e o botão Voltar do navegador também [pedido: "tente fazer um storytelling mostrando que seguimos todo o indicado"]
- **B-2** — A árvore continua cabendo em 649 px de altura a 1272 × 649, com o botão na linha do título e o sinal "ao vivo" ao lado [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-3** — A história tem o dia escrito uma vez em cada dia e a hora em todas as cenas. Mostra o custo por `usd` e o link "Abrir essa história, com a conversa inteira", que leva a `/tarefas/<n>?aba=conversa` [pedido: "tente fazer um storytelling mostrando que seguimos todo o indicado"]
- **B-4** — As 16 ideias (4 valores e 12 princípios) têm número, frase, selo e "medido", que abre a fonte e a regra. O alto da página soma 16 por selo, e cada sinal, com o mouse ou o teclado, leva ao cartão da ideia e põe o foco nele [pedido: "tente fazer um storytelling mostrando que seguimos todo o indicado"]
- **B-5** — "Em parte" e "ainda não" dizem por quê, no texto da ideia. O que não se mede diz "ainda não medimos". "O que ainda falta" lista só o que o número ainda não cumpre [pedido: "tente fazer um storytelling mostrando que seguimos todo o indicado"]
- **B-6** — A cultura DevOps aparece com as cinco letras da sigla CALMS (C, A, L, M, S) e com as cinco medidas do DORA. As duas últimas medidas dizem "ainda não medimos". "Tempo para se recuperar" muda de frase e de selo com 0, 1 e 5 casos [pedido: "Pesquisa na internet sobre cultura DevOps também"]
- **B-7** — O Manifesto aparece inteiro, com os 4 valores, os 12 princípios, os 17 autores e o aviso de cópia, letra por letra como no site oficial. Em português, ao lado do original; em espanhol, também; em inglês, só o original [pedido: "essa é uma referência para nós"]
- **B-8** — O rodapé diz a hora da medida e a do GitHub. A página só faz pedidos de leitura a `/api/agile/como`, a cada 60 s, pelo `useBusca` com a batida. Quando o arquivo muda, o número novo aparece sem recarregar, e o que estava aberto continua aberto [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-9** — Sem o arquivo, com ele pela metade ou de outra versão, aparecem "Os números desta página ainda não foram medidos.", o Manifesto e as fontes. Com um número só faltando, aquela ideia diz "ainda não medimos", com o selo "ainda não", e as outras continuam [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]
- **B-10** — O desenho é o da amostra aprovada: letra Fraunces 600 por `--font-fraunces`, cores `--tk-*` no escopo `.ct`, claro e escuro. A letra e as cores valem de 1272 a 390 px [pedido: "ser muito bonito é fundamental"]
- **B-11** — A página segue o idioma, o tema e o padrão de números, e funciona pelo teclado. Em 1272, 984, 800, 390 e 360 px nada corta nem rola para o lado. O contraste fica em 4,5:1 ou mais, todo botão tem nome, e o foco se vê [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."]

## Onde mexer (arquivo e função)
- `src/components/Agile.tsx`, função `Agile()`. Três mudanças: o `import` de `VisoesDaAgile` e de `ComoTrabalhamos` vindos de `./ComoTrabalhamos`; `<VisoesDaAgile />` logo depois de `<AoVivo dados={certo} />` dentro de `div.agile-cab`; e, **depois de todos os hooks** de `Agile()` e antes do `return` principal, `if (params.get("visao") === "como") return <ComoTrabalhamos />;`. A árvore não muda de outro jeito. Os parâmetros `aberto`, `medida` e `q` continuam no endereço, então voltar à árvore acha o mesmo estado.
- `src/app/agile/page.tsx`: **sem mudança** (ver Open Questions 2). A escolha da visão é client, como a do Desempenho com `useSearchParams`.
- novo `src/components/ComoTrabalhamos.tsx`. Exporta `ComoTrabalhamos()` (a página inteira) e `VisoesDaAgile()` (o par de botões). Monta `div.agile > div.agile-cab (h1 "Agile" + VisoesDaAgile) + article.ct`. Importa `./agile.css` **antes** de `./como-trabalhamos.css`. Não importa `Agile.tsx` (evita ciclo). Usa `useBusca<RespostaComo>("/api/agile/como", useBatida(60_000))`. O sinal de selo é um componente próprio do arquivo (não o `Sinal` de `Agile.tsx`, que é tipado por `Situacao`). Desenho e texto seguem `monta` do ensaio, item por item.
- novo `src/components/como-trabalhamos.css`: cópia com `cp tests/fixtures/como/como-trabalhamos.css src/components/como-trabalhamos.css`. Sha256 `cb491fbe77d815c9e9648c2f0630802e2555f812f7ff703b1db14d5ef8d153e1`. **Não digitar.**
- novo `src/lib/manifesto.json`: `cp tests/fixtures/como/manifesto.json src/lib/manifesto.json`. Sha256 `ad6929dc01929a911a08613d7aed59ea08e08d524d95c8364bf07533418befbf`.
- novo `src/i18n/como.json`: `cp tests/fixtures/como/como.json src/i18n/como.json`. Sha256 `d97eccffec4acff840fc7ec199f716841a0e691d4bd9836e6ff2b69f094ce57b`.
- `src/lib/idioma.ts`: uma linha `import como from "../i18n/como.json";` e `...como` na soma de `TEXTOS`. Sem chave repetida (checado: nenhuma das 139 chaves de `como.json` existe em outro JSON de `src/i18n`).
- `src/app/layout.tsx`: a letra Fraunces. Hoje não existe (a aba Tokenomics, 240, ainda não entrou na base): `import { Fraunces } from "next/font/google"`, `const fraunces = Fraunces({ subsets: ["latin"], weight: ["600"], variable: "--font-fraunces" })` e `${fraunces.variable}` no `className` do `<html>`, junto da Geist. Se a 240 entrar antes do bind, **reusar a dela** e não repetir.

Forma das cores e da letra no CSS pronto: `.ct { --tk-paper; --tk-card; --tk-ink; --tk-muted; --tk-line; --tk-fact; --tk-me }` em `light-dark(...)` (já no arquivo copiado), e `.ct h2, .ct h3, .ct h4, .ct .ct-prova b, .ct .ct-no, .ct .ct-letra, .ct .ct-hora { font-family: var(--font-fraunces), Georgia, serif }`.

## Context
- O anexo A-F de `SPEC_F81_COMO_TRABALHAMOS.md` (fora do repo) é a fonte. Esta folha é a parte 2 do anexo: o botão, a página, o CSS, os textos, o Manifesto e a letra.
- A folha 1 (`T-20261222-como-medido`) precisa estar na base: `src/lib/como.ts` (tipos e `selos`), `src/server/agile/como.ts` (`lerComo`) e `src/app/api/agile/como/route.ts` (`GET`).
- Os três prontos estão em `tests/fixtures/como/` (já commitados pela supervisora antes do bind) e a cópia sai de lá com `cp`. Os sha256 acima batem com os de `~/.local/share/agent-observatory-specs/F81/` (conferido).
- `useBatida` e `useBusca` já existem em `src/components/data.ts`. `format.ts` tem `int`, `usd`, `dataCurta`, `diaCurto` e `dolar`. `idioma.ts` tem `define`, `localAtual`, `t` e `traduz`.
- Repositório público: nome de projeto, história real e número medido não entram em nada que vai ao PR. A medida de teste é inventada (projetos "Aurora" e "Boreal").
- A medida de verdade fica em `~/.local/share/factory/agile/como-trabalhamos.json` (fora do repo). Só a prévia a lê.

## Goal
`/agile?visao=como` mostra a página com a história, as 16 ideias, a cultura DevOps, o que falta e o Manifesto inteiro, em três idiomas, com o selo de cada ideia vindo da régua. Sem medida, a página diz que não há medida e mostra o Manifesto. A árvore de épicos continua cabendo em 649 px.

## Behavior (testes que provam)
- B-1 a B-5, B-8, B-9, B-10 e B-11: `tests/e2e/como-trabalhamos.spec.ts` (CT-1 a CT-8), no servidor compilado, com `OBS_AGILE` numa pasta temporária que tem a medida inventada.
- B-6: `tests/e2e/como-trabalhamos.spec.ts`, CT-3 e CT-4.
- B-7 e a parte de idioma de B-11: `tests/unit/como-manifesto.spec.ts`, `tests/unit/idioma.spec.ts`, `tests/unit/idioma-principal.spec.ts`.
- B-2 e a árvore: `tests/e2e/agile-epicos.spec.ts`, só AG-2, AG-6, AG-11 e AV-5 a 1272 (`-g`).

Cobertura por eval (cada B-n tem pelo menos um `verifies`):
- B-1 → CT-1. B-2 → CT-7. B-3 → CT-2. B-4 → CT-3. B-5 → CT-3. B-6 → CT-3 e CT-4. B-7 → CT-6 e `como-manifesto.spec.ts`. B-8 → CT-4 e CT-8. B-9 → CT-5. B-10 → CT-7. B-11 → CT-7, CT-3 e os `idioma*.spec.ts`.

## Bordas
- entrada: arquivo ausente, vazio, pela metade, de 2 MB, com `versao: 2`, com número em texto, com `<b>` e aspas no texto da história (aparece como letra). Vem de CT-5 e da unidade de `como-leitura`. (eval_2)
- legado: `/agile?aberto=…&medida=…&q=…` abre como hoje; `visao=qualquer` abre a árvore (CT-1 e AG-6). (eval_2)
- colisao: o arquivo é trocado durante a leitura; trocar de visão três vezes em 1 s; a medida nova chega com "medido" e o Manifesto abertos (CT-4). (eval_2)
- tempo: `medidoEm` de ontem aparece com a data de ontem; o período vira o ano (`de` em 2026, `ate` em 2027) (CT-2 e CT-4). (eval_2)
- falha: a rota fora do ar mostra o aviso de sempre do painel, e o Manifesto continua (CT-5, com a rota interrompida). (eval_2)
- real: a prévia com a medida de verdade, a 1272 × 649 e a 390 × 844, nos dois temas. Fora da suíte; as fotos vão a `~/.local/share/obs-shots/277/`, nunca ao repo. (eval_2)

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min). Cada arquivo sozinho, porque vitest com vários arquivos sai 0 se um existir.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && test -f src/components/ComoTrabalhamos.tsx && test -f src/lib/manifesto.json && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/como-manifesto.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/idioma-principal.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: a página e a árvore no servidor compilado (até 3 min de navegador). Build antes e fora da trava; flock só em volta do playwright.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && npm run build 2>&1 | tail -40 && git checkout -q -- next-env.d.ts && test -f tests/e2e/como-trabalhamos.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/como-trabalhamos.spec.ts -g "CT-" 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-epicos.spec.ts -g "AG-2 |AG-6 |AG-11 " 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo-base.spec.ts -g "AV-5 .*1272" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; manifesto letra por letra com a fixture (pt, es, en; 4 valores, 12 princípios, 17 autores, aviso); idioma completo; guardas de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-7, B-11]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a página e a árvore no servidor compilado: botão e endereço, história, 16 ideias e teclado, medida nova sem recarregar, sem arquivo, Manifesto nos três idiomas, 1272/984/390 sem rolar, só GET, cultura DevOps; e AG-2, AG-6, AG-11 e AV-5 a 1272 da árvore"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-8, B-9, B-10, B-11]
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
  timeout_minutes: 120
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

- `npm run typecheck` verde e `npm run build` verde, com `next-env.d.ts` restaurado.
- `como-manifesto`, `idioma`, `idioma-principal` e `static` verdes, cada um sozinho.
- CT-1 a CT-8 e AG-2, AG-6, AG-11 e AV-5 a 1272 verdes no servidor compilado.
- A árvore a 1272 × 649 não rola, com o botão novo na linha do título.

## Papéis
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Iris | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter é tirar a linha de `Agile.tsx` (o import, o `<VisoesDaAgile />` e o `if (visao === "como")`), apagar os quatro arquivos novos e tirar o `...como` e o import de `idioma.ts`. O `layout.tsx` só perde o `fraunces`. Nenhum dado muda: a página só lê a medida.

## Observability Hooks
O pé da página diz a hora da medida e a do GitHub. A tela mostra "ainda não medimos" quando falta número, em vez de um zero. Nenhum log novo.

## Anti-Patterns
- Zero ou palpite no lugar de número que faltou (B-9).
- Cor fixa em `.ts` ou `.tsx`: a cor é `var(--tk-*)` ou `var(--color-*)` do CSS.
- `dangerouslySetInnerHTML`, `innerHTML` ou `child_process` em `src/` (`static.spec.ts`).
- Trocar a visão com um `router.push` que recarrega a página: usar `window.history.pushState`, como o Desempenho.
- Chamar a internet pela página: só `/api/agile/como`.
- Escrever o texto da história, nome de projeto ou número medido em um arquivo do repo.
- Repetir chave de `como.json` em outro JSON de `src/i18n`.
- Mudar um teste para passar: as expectativas são o contrato.

## Do-Not-Touch
- `src/app/agile/page.tsx`: sem mudança nesta folha.
- `src/components/data.ts` (`useBusca`, `useBatida` e `useLiveCalmo` são só usados).
- `src/components/agile.css` (é importado; só se lê).
- `src/components/Desempenho.tsx`, `src/components/ThemeButton.tsx` e `src/i18n/agile.json`.
- `src/app/api/**`, `src/server/**`, `src/lib/como.ts` e `src/server/agile/como.ts` (folha 1).
- `README*.md` e `docs/**`: sem comando novo nesta folha.

## Open Questions
1. **Tamanho acima do teto de leaf.** São 7 caminhos de escrita (3 tocados, 4 novos), e o teto de L é 5. O validador avisa isso para leaf acima do teto. Esta folha foi escrita como pediu o supervisor (uma folha, até 8 arquivos, até 12 fora de `tests/`), e o aviso fica aberto. A opção limpa é dividir em duas folhas leaf: 2a (`ComoTrabalhamos.tsx`, o CSS, o manifesto e o `como.json`, quatro caminhos) e 2b (`Agile.tsx`, `idioma.ts`, `layout.tsx`, três caminhos). Pede aprovação do supervisor. O backend `claude` já cumpre a exigência de L.
2. **`page.tsx` sem mudança.** O anexo pede que `page.tsx` escolha a visão. Mas a troca por `pushState` é client, e um componente de servidor não reage a ela. A escolha vai para `Agile()`, que já usa `useSearchParams`. Isso põe duas linhas em `Agile.tsx` onde o anexo pedia uma, e tira `page.tsx` da lista.
3. B-6 é provado por CT-3 e CT-4.
4. O sigilo dos nomes do dono é conferido pela SUPERVISORA no diff, antes do pull request.
5. **Fixtures de `tests/fixtures/como/` (CSS e `como.json`) saem depois da entrega**, segundo a supervisora. Quem apaga é ela, no mesmo PR; este contrato não apaga nada.
6. **Dependência de 240 (Tokenomics) e de 232.** Se a 240 entrar primeiro, reusar a letra dela no `layout.tsx` e não repetir. A 232 mexe em `Agile.tsx` na mesma aba.
7. **Lista `tests/fixtures/idioma/como-trabalhamos.arquivos`** precisa ter `src/components/ComoTrabalhamos.tsx` e `src/components/como-trabalhamos.css` (se o teste de idioma varrer CSS). Escrita antes do bind.
8. **AG-11 (teclado, 390 px, contraste) da árvore** também pode mudar com o botão novo. Não entra no `-g` desta folha; a supervisora decide se entra.

## Mensagens esperadas na base
- eval_1 falha no `test -f src/components/ComoTrabalhamos.tsx`: o componente ainda não existe.
- CT-1 a CT-8 caem com "botão Como trabalhamos não achado" ou com a página ausente.
- AG-2, AG-6, AG-11 e AV-5 a 1272 passam na base (a árvore não mudou ainda).
