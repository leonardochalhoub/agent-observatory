---
id: T-20261222-barra-oito-abas
title: "A barra do alto cabe com oito abas, com o idioma só em bandeiras"
titulo: "A barra do alto cabe com oito abas"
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
  - src/app/globals.css
  - src/components/Idioma.tsx
  - src/components/caminho.css
  - src/components/idioma.css
  - src/components/marca.css
  - tests/e2e/idioma-seletor.spec.ts
  - tests/e2e/seletor-bonito.spec.ts
  - tests/e2e/idioma-do-pais.spec.ts
  - tests/e2e/trace-primeira-tela.spec.ts
  - tests/e2e/traces-cabe.spec.ts
creates_paths:
  - tests/e2e/barra-oito-abas.spec.ts
source_note: "F18a barra-oito-abas"
created: 2026-12-24T00:15:12Z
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
accepted_at: 2026-12-24T00:38:41Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/barra-oito-abas.spec.ts
    - tests/e2e/idioma-seletor.spec.ts
    - tests/e2e/seletor-bonito.spec.ts
    - tests/e2e/idioma-do-pais.spec.ts
    - tests/e2e/trace-primeira-tela.spec.ts
    - tests/e2e/traces-cabe.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-24T00:18:59Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c081d91cef5f4962896635c9b0c8c8ed1ed5db7f4fb2342620062bb2e0bd1a92
accepted_tier: 1
accepted_attempt_id: c6553bb1-11ac-4230-bb78-b77a82643c42
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c081d91cef5f4962896635c9b0c8c8ed1ed5db7f4fb2342620062bb2e0bd1a92
acceptance_record_digest: sha256:d81ed504d9ea73e2d994ad127bd187110ddd0f57f7e4ff7430f912c49c8abc95
---
Papel: worker Lia | especialista-telas.

# A barra do alto cabe com oito abas

## Pedido do dono
"Nova spec para nova aba: performance/desempenho/disempeño para entrar agora na fila" (23/12, 18h33). Sobre o botão de idiomas (23/12, 14h21): "fecham juntos o que foi selecionado novo, e ficam apenas as bandeiras, com a selecionada em destaque". Esta folha só abre lugar na barra: a aba entra em outra folha, e a sigla de 3 segundos não entra aqui. Ela precisa caber com as sete abas de hoje e com a oitava.

## Behavior
- **B-1** — Com sete ou oito abas, em pt, es e en, com números grandes nas três abas que mostram contagem, de 360 a 1440 px nada rola de lado (documento, barra, `nav`), nenhuma aba é cortada e nada se sobrepõe na barra [pedido: "para nova aba: performance/desempenho/disempeño"]
- **B-2** — De 1200 px para cima o idioma são só as três bandeiras: trilho de 108 × 32, opção e pino de 34 × 26, bandeira de 18, sem sigla; 12 px até o tema em toda largura; abas com 8 px de cada lado (12 px acima de 1320) [pedido: "ficam apenas as bandeiras, com a selecionada em destaque"]
- **B-3** — Cada bandeira diz o idioma ao leitor de tela (`aria-label` do rádio, como hoje) e no `title` do `label`. Teclado, anel de foco de 2 px e o aviso `role="status"` seguem. A escolhida é marcada pelo pino (uma forma atrás dela), não só por cor [pedido: "com a selecionada em destaque"]
- **B-4** — De 721 a 1099 px a barra tem 92 px: primeira linha de 47 px (marca com o nome, idioma, tema) e segunda de 44 px (abas de 32), mais a borda de 1 px [pedido: "para nova aba: performance/desempenho/disempeño"]
- **B-5** — Até 720 px vale a grade de quatro colunas que hoje vale até 600: abas de 44 px em duas linhas, letra 13. Até 379 px, quando as abas têm número, letra 12 (com 13, oito abas passam 7 px a 360). Alvos de idioma e tema têm 44 px em toda largura [pedido: "para nova aba: performance/desempenho/disempeño"]
- **B-6** — De 1100 a 1199 px nada muda. Nas fronteiras 720/721, 1099/1100 e 1199/1200 vale exatamente uma regra de cada lado [pedido: "para nova aba: performance/desempenho/disempeño"]
- **B-7** — De 900 a 1099 px a página `/traces/<id>` continua sem rolar o documento, com o topo 44 px mais alto [pedido: "para nova aba: performance/desempenho/disempeño"]

## Onde mexer (arquivo e função)
`src/app/globals.css`
- `@media (max-width: 1200px)` de `header.top` vira `1199px`
- `@media (max-width: 600px)` de `header.top` vira `720px`
- novo, `(min-width: 721px) and (max-width: 1099px)`, ANTES do bloco de 720: `header.top { flex-wrap: wrap; height: auto; row-gap: 0; overflow-x: visible }` (sem o `row-gap: 0`, o `gap: 12px` do bloco de 1199 separa as linhas e a barra fica com 104), `header.top .marca { height: 47px }`, `header.top nav { order: 3; flex: 1 0 100% }`
- novo, depois do bloco de `.trace-pagina`: `@media (min-width: 900px) and (max-width: 1099px) { .trace-pagina { height: calc(100svh - 152px) } }` (hoje 108)

`src/components/marca.css`
- apagar o ramo `(min-width: 601px) and (max-width: 983px)` (o nome cabe); fica só `(max-width: 379px)`, ícone de 44 px de largura
- `(min-width: 601px) and (max-width: 1240px)` vira `721px`; nele, `gap: 12px` do `header.top` vira `column-gap: 12px` (senão ele vence o `row-gap: 0`)

`src/components/caminho.css`
- `(max-width: 1200px)` (ponto da aba recortada) vira `1199px`
- `(max-width: 600px)` de `header.top nav:has(.aba-n)` vira `720px` (os outros blocos de 600 do arquivo ficam)
- novo: `@media (max-width: 379px) { header.top nav:has(.aba-n) a { font-size: 12px } }`

`src/components/idioma.css`
- margem de −4 px: `(min-width: 1201px), (max-width: 600px)` vira `(min-width: 1241px), (max-width: 720px)`
- `.idioma-lista` a 8 px da borda: `(max-width: 600px)` vira `720px`
- no bloco `min-width: 1200px`: 246 vira 108, 80 vira 34 (opção, pino e `translateX`, também no `prefers-reduced-motion`); saem `gap` e as cores de texto da opção. Sai `.idioma-trilho .idioma-sigla`

`src/components/Idioma.tsx`, `SeletorDeIdioma`: o `label.idioma-opcao` ganha `title={IDIOMAS[i].nome}` e perde o `span.idioma-sigla` (o do `button.idioma-botao` fica).

## Medidas
| largura | barra | abas | idioma | respiro da aba | letra |
|---|---|---|---|---|---|
| até 379 | grade | 2 linhas, 44 | botão 94×32 | 2 | 12 com número, 13 sem |
| 380 a 720 | grade, até 144 | 2 linhas, 44 | botão 94×32 | 2 ou 4 | 13 |
| 721 a 1099 | 92 | 1 linha, 32 | botão 94×32 | 5 | 14 |
| 1100 a 1199 | 48 | 1 linha, 32 | botão 94×32 | 5 | 14 |
| 1200 a 1320 | 48 | 1 linha, 32 | trilho 108×32 | 8 | 14 |
| acima de 1320 | 48 | 1 linha, 32 | trilho 108×32 | 12 | 14 |

## Context
Os testes já estão no repositório: `tests/e2e/barra-oito-abas.spec.ts` (põe a oitava aba no DOM, depois de Factories, se ela não existir; a lista do idioma fica a 8 px da borda até 720 e a 92 px acima) e cinco antigos ajustados, só onde a barra muda com razão:
- `idioma-seletor.spec.ts`: IS-1, as siglas passam a `""`; IS-5, a altura de 721 a 1099 é 92
- `seletor-bonito.spec.ts`: SB-1, 246 vira 108, 80 vira 34, e a conferência de peso e contraste da sigla vira "sem texto"; SB-2, 163 vira 71 e 83 vira 37
- `idioma-do-pais.spec.ts`: IC-2, a 768 o nome aparece; IC-3, teto de 92 de 721 a 1099
- `trace-primeira-tela.spec.ts` (TPT-1) e `traces-cabe.spec.ts` (TCB-2): a 984 os tetos de altura vão de 300 para 344 e de 322 para 366, porque o conteúdo desce 44 px de propósito

`title` no `label` esconde, sobre as bandeiras, o aviso que está no `title` do grupo; o grupo o mantém. O cabeçalho não é `sticky`: nada mais depende da altura dele.

## Goal
Com a aba Desempenho, a barra continua inteira em qualquer tela, sem rolar para achar uma aba.

## Mensagens esperadas na base (medidas em 23/12)
- BO-1: a 360 (pt, 8 abas) a barra passa 7 px; a 720 o `nav` passa 208 px, "Ingestão" sai da janela e as abas cobrem o idioma
- BO-2: as opções têm texto "PT-BR", "ES-ES", "EN-US", sem `title`, com 80 × 26
- SB-1: "dark pt: trilho"; SB-2: esperado 71, veio 163
- IS-1: "light: só as bandeiras, sem sigla"; IS-5: "984 pt", esperado 92, veio 48
- IC-2: "light 768"
- BO-3 e IC-3 passam na base: são guarda (reprovam a barra nova sem o ajuste do trace ou sem o teto de 92)
- TPT-1 e TCB-2 passam na base: são guarda

## Rótulos
- nenhum texto novo

## Bordas
- entrada: contagens de 113, 2.251 e 11.199 e os três idiomas não cortam aba (tests/e2e/barra-oito-abas.spec.ts, eval_2)
- legado: com as sete abas de hoje tudo cabe (tests/e2e/barra-oito-abas.spec.ts, eval_2)
- colisao: nenhum par de itens da barra se sobrepõe (tests/e2e/barra-oito-abas.spec.ts, eval_2)
- tempo: a troca de largura na mesma página redesenha sem recarregar (tests/e2e/barra-oito-abas.spec.ts, eval_2)
- falha: trilho largo, barra de uma linha a 984 ou letra 13 a 360 reprovam com a largura e o idioma (tests/e2e/barra-oito-abas.spec.ts, eval_2)
- real: servidor de produção com as fixtures, lista do idioma no lugar e `/traces/<id>` sem rolar (tests/e2e/barra-oito-abas.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/barra-oito-abas.spec.ts && npm run typecheck
}
# eval_2: a barra e quem olha para ela
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/barra-oito-abas.spec.ts tests/e2e/idioma-seletor.spec.ts tests/e2e/seletor-bonito.spec.ts tests/e2e/idioma-do-pais.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-primeira-tela.spec.ts tests/e2e/traces-cabe.spec.ts -g "TPT-1|TCB-2"; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "compila (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "barra com sete e oito abas, bandeiras, duas linhas, grade e trace (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 120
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

## Não faça nesta folha
- acrescentar a aba Desempenho; a sigla de 3 segundos; menu "Mais" ou rolagem das abas para fazer caber
- editar os testes; `!important`; cor nova
- tocar em `src/components/ThemeButton.tsx`, `src/lib/*`, `src/server/*`, os testes

## Papéis
- supervisor: Olívia | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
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
