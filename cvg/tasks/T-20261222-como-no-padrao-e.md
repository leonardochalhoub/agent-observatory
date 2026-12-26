---
id: T-20261222-como-no-padrao-e
title: "Como trabalhamos: fundo, cartões e letra das outras visões, e baixar a página em PDF"
titulo: "Como trabalhamos no padrão do site, com PDF para baixar"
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
  - src/components/ComoTrabalhamos.tsx
  - src/components/como-trabalhamos.css
  - src/components/tokenomics/pdf.tsx
  - src/components/tokenomics/pdf.css
  - src/i18n/tokenomics.json
  - tests/unit/como-no-padrao.spec.ts
  - tests/e2e/como-no-padrao.spec.ts
  - tests/fixtures/como/medida-inventada.json
  - tests/fixtures/como/textos-antes.json
creates_paths: []
source_note: "tarefa 334, SPEC_334_COMO_TRABALHAMOS v2"
created: 2026-12-26T03:13:42Z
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
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/unit/como-no-padrao.spec.ts
    - tests/e2e/como-no-padrao.spec.ts
    - tests/fixtures/como/medida-inventada.json
    - tests/fixtures/como/textos-antes.json
signed_off_by: supervisor:Miguel
signed_off_at: 2026-12-26T04:29:05Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a5189bf27053f040a3d1885b1ce62eea1d1edbd5f16b7115f833e0cdee78fe6a
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T04:40:12Z
accepted_tier: 1
accepted_attempt_id: f6ebe2bf-203d-4526-b4f3-35fd60725781
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a5189bf27053f040a3d1885b1ce62eea1d1edbd5f16b7115f833e0cdee78fe6a
acceptance_record_digest: sha256:2e4da8c95321faa290118d5888fd4d248bd2a0cbcd54ffec124eb0fe6482bba4
---

# Como trabalhamos no padrão do site, com PDF para baixar

## Pedido do dono
"Está bonito, mas pode melhorar, com a Designer. O layout destoa das outras abas e subabas, como o Tokenomics (marrom em vez do preto padrão do dark mode). Nessa página e no Tokenomics, botão para baixar PDF da própria página: relatório bonito e responsivo, em retrato ou paisagem."

Da spec aprovada: "A visão Como trabalhamos parece parte do mesmo site, e você leva a página num PDF bonito."; "O botão **DEVE** ser a mesma peça da Tokenomics, e não uma segunda."; "Os valores, os princípios, os números e os selos **NÃO DEVEM** mudar."

## Behavior
- **B-1** — GIVEN a visão nos temas claro e escuro WHEN ela abre THEN o fundo da página é o das outras visões e os 16 cartões (4 valores e 12 princípios) têm o fundo, a borda e o raio das fichas delas (`--color-subtle`, `--contorno`, 12 px) [pedido: "O layout destoa das outras abas e subabas"]
- **B-2** — Todo o texto da visão usa a letra do site (a do `body`), sem a letra própria dos títulos, números e horas [pedido: "O layout destoa das outras abas e subabas"]
- **B-3** — Textos, números, links e selos são os mesmos de antes, nos três idiomas: muda a roupa, não o que a página diz [pedido: "Os valores, os princípios, os números e os selos **NÃO DEVEM** mudar."]
- **B-4** — A visão tem "Baixar PDF" com "Retrato" (marcado) e "Paisagem", a MESMA peça da Tokenomics (`PdfBotao` de `tokenomics/pdf.tsx`), com 44 px a 984, borda visível e sem rolagem lateral a 1272, 984 e 390; chama `window.print()` e o `@page` segue o rádio [pedido: "botão para baixar PDF da própria página"]
- **B-5** — No papel, retrato e paisagem, claro mesmo com a tela escura, sem texto cortado, sem rolagem lateral e sem cartão, medida, cena ou item cortado ao meio (`break-inside: avoid`), com os mesmos números da tela [pedido: "relatório bonito e responsivo, em retrato ou paisagem"]
- **B-6** — No papel saem o menu, a faixa, o rodapé, a linha das visões (`.agile-cab`) e o próprio botão, os rádios e o aviso: o PDF leva só a página, sem dado pessoal nem segredo além do que ela já diz [pedido: "botão para baixar PDF da própria página"]
- **B-7** — O botão e as orientações saem no idioma da tela (textos que já existem em `src/i18n/tokenomics.json`) [pedido: "botão para baixar PDF da própria página"]

## Peças do desenho
Amostra aprovada pela Designer (9,1). Vale o CSS abaixo (seletores `.ct-barra`, `.ct-cabecalho-pdf` são o DOM que a amostra injetou: crie-os no componente), e o texto da página não muda. O `<PdfBotao />` e o cabeçalho do papel ficam FORA do `article.ct`; o cabeçalho usa também a classe `pdf-cabecalho` (o CN-1 a ignora) e mostra "Como trabalhamos" + data dd/mm/aaaa. Rodapé do papel: `content` do `@page como` com número de página e "Cópia da tela em {data}" (chave nova em `src/i18n/tokenomics.json`, nos três idiomas). Abaixo de 1200 px o link "medido" tem 44 px de altura de toque e foco visível.

### Medido nas outras visões (escuro, 1272)
- Agile (Épicos, Relatórios): `--color-subtle`, 1px `--contorno`, raio 12, padding 12-18px. **Seguido** (é o que o CN-2 exige).
- Tokenomics `.tk .card`: `--color-subtle`, 1px `--color-border`, raio 8. Não seguido.
- Sugestão da Designer (transparente, ink 14%, raio 14): não usada; contraria a medida e o CN-2.

### Tela
| Bloco | Seletor | Regra |
|---|---|---|
| página | `.ct` | largura do `main` (alinha com a linha das visões); 14/21; `--color-body`; sai `body:has(.ct)`, `--tk-*`, Fraunces |
| título / subtítulo | `.ct-titulo` / `.ct h2` | 24/32 600 / 16/24 600, `--color-ink` |
| texto | `.ct-abre`, `.ct-corpo` | 72ch, `--color-muted` |
| rótulos | `small`, `.ct-no`, `.ct-fonte` | 12px muted |
| número | `.ct-prova b` | 24/32 |
| cartões | placar, 16 ideias, 5 lentes, 3 do que falta, manifesto | cartão Agile, padding 14/18/16, vão 12 |
| listas | `.ct-cenas`, `.ct-dora` | um cartão só; itens separados por 1px `--linha` |
| selo | `.ct-selo` | pílula 1px `currentColor`, sem fundo, 12/500; `--ok-t`, `--espera-t`, `--color-muted` |
| grade | valores 2; doze 3, 2 (<=899), 1 (<=700); lentes flex `1 1 170px` (sem vazio) | |
| botão | `.ct-barra` > `<PdfBotao />` | à direita, acima do título; 36px, 44px <=1199 |

### Papel
- `main:has(.ct) { page: como }` + `@page como`: margem 15mm (vence o 10mm do `PdfBotao` sem tocar a Tokenomics), número em `@bottom-right`, aviso em `@bottom-left`.
- Cabeçalho `.ct-cabecalho-pdf` (classe que o CN-1 precisa ignorar: ver abaixo), só no papel.
- Claro e fundo branco: vêm do `@media print` de `pdf.css`. Texto >= 10pt. Cartões 0,5pt, sem fundo.
- `break-inside: avoid` em placar, artigos, cenas, linhas DORA, falta; cenas e DORA sem moldura externa. `h2/h3` com `break-after: avoid`.
- Somem: casca, `.agile-cab`, `.ct-barra`, manifesto recolhido e seu h2. Fontes ficam.
- 2 colunas nas ideias nas duas orientações (`@media (orientation)` não pegou no `page.pdf`); falta em 3.
- Resultado: retrato 4 folhas, paisagem 5; no olho, nenhuma com mais de 1/3 em branco.

### Para o contrato (atenção)
1. `<PdfBotao />` e o cabeçalho ficam **fora** do `article.ct`: o `<style>` dele é nó de texto e reprovaria o CN-1. O CN-1 só ignora `.pdf-cabecalho`; usar essa classe também serve, mas `pdf.css` a esconde só sob `.tk`.
2. "Cópia da tela em {data}" é texto novo: precisa entrar em `src/i18n` (fora dos `touches_paths`) e em Rótulos. Sem isso, cortar o aviso. O texto vai em `content` do `@page`, gerado pelo componente.
3. O `@page` com margem de 15mm encurta a folha do CN-4 (ele simula 10mm, 718px): as regras de papel fixam as colunas e não dependem da largura.
4. 390px: a prévia já tem 3px de rolagem lateral, **sem** a amostra (pílula `.ao-vivo`). O CN-3 pede 0; conferir.

### Rodada 2 (Designer 8,9)
- 390: `.agile-cab .ao-vivo` e seu botão com `max-width:100%`, `min-width:0`, quebra de linha, só na visão `.ct`; `scrollWidth` 390 (antes 393).
- Papel: `letter-spacing:0; word-spacing:0; text-rendering:geometricPrecision; font-kerning:normal`. A 200 dpi o espaçamento está regular. Geist sai embutida como Type 3 (vetorial); o número e o aviso do `@page` usam Arial.
- `break-inside: avoid` fica só em cartões e itens, nunca na `.ct-bloco`.
- Selo dos valores e lentes a 12px do texto (sem `margin-top:auto`); nas 12 ideias ele segue no topo do cartão.
- `.ct` com `padding-right:1px` no papel (borda direita cortada).


```css
/* AMOSTRA: substitui todas as regras .ct de como-trabalhamos.css (as .agile-visoes ficam). Só tokens do site. */
.ct { margin: 16px 0 48px; color: var(--color-body); font-size: 14px; line-height: 21px; }
.ct h1, .ct h2, .ct h3, .ct h4 { margin: 0; color: var(--color-ink); font-weight: 600; letter-spacing: 0; }
.ct .ct-titulo { font-size: 24px; line-height: 32px; text-wrap: balance; }
.ct h2 { font-size: 16px; line-height: 24px; }
.ct h3, .ct h4 { font-size: 14px; line-height: 20px; }
.ct p { margin: 0; }
.ct a { color: var(--color-ink); text-decoration: underline; text-underline-offset: 3px; }
.ct .ct-abre, .ct .ct-corpo { max-width: 72ch; margin-top: 8px; color: var(--color-muted); }
.ct-bloco { margin-top: 32px; }

/* o cartão das outras visões da Agile */
.ct-placar, .ct-valores article, .ct-doze article, .ct-calms article, .ct-cenas, .ct-dora, .ct-falta > div, .ct-inteiro {
  border: 1px solid var(--contorno); border-radius: 12px; background: var(--color-subtle); box-shadow: light-dark(0 1px 2px rgb(0 0 0 / .06), 0 0 transparent); }
.ct article:focus { outline: none; }
.ct article:focus-visible { outline: 2px solid var(--color-ink); outline-offset: 2px; }

/* selo: pílula leve, ícone + palavra */
.ct [data-selo] { color: var(--color-muted); }
.ct [data-selo="sim"] { color: var(--ok-t); }
.ct [data-selo="parte"] { color: var(--espera-t); }
.ct-selo { justify-self: start; display: inline-flex; align-items: center; gap: 6px; padding: 1px 8px; border: 1px solid currentColor; border-radius: 999px; font-size: 12px; line-height: 18px; font-weight: 500; white-space: nowrap; }

.ct-placar { margin-top: 16px; padding: 14px 18px; }
.ct-pontos { display: flex; flex-wrap: wrap; gap: 8px 32px; }
.ct .ct-pontos small { display: block; font-size: 12px; line-height: 16px; color: var(--color-muted); }
.ct-pontos > div > div { display: flex; flex-wrap: wrap; margin-left: -8px; }
.ct .ct-pontos button { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; }
.ct .ct-pontos button:hover { background: var(--passa); }
.ct .ct-placar p { margin-top: 6px; color: var(--color-muted); }
.ct .ct-placar b { font-weight: 600; color: var(--color-ink); }
.ct .ct-quais { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
.ct .ct-quais button { font: inherit; color: var(--color-ink); text-align: left; text-decoration: underline; text-underline-offset: 4px; }

.ct .ct-prova { color: var(--color-muted); }
.ct .ct-prova b { display: block; font-size: 24px; line-height: 32px; color: var(--color-ink); }
.ct .ct-prova small { display: block; margin-top: 4px; font-size: 12px; line-height: 18px; }
.ct-fonte { display: inline; font-size: 12px; line-height: 18px; }
.ct-fonte > summary { display: inline; list-style: none; cursor: pointer; text-decoration: underline dotted; text-underline-offset: 3px; }
.ct-fonte > summary::-webkit-details-marker { display: none; }
.ct-fonte > span { display: block; margin-top: 4px; }

/* história: UM cartão, cenas separadas por linha (sem cartão dentro de cartão) */
.ct .ct-cenas { margin: 12px 0; padding: 0 18px; list-style: none; }
.ct-cenas li { display: grid; grid-template-columns: 56px minmax(0, 72ch); gap: 16px; padding: 14px 0; }
.ct-cenas li + li { border-top: 1px solid var(--linha); }
.ct-hora { font-size: 14px; line-height: 20px; font-weight: 600; color: var(--color-ink); }
.ct-hora small { display: block; font-size: 12px; line-height: 18px; font-weight: 400; color: var(--color-muted); }
.ct .ct-cenas p { color: var(--color-muted); }

.ct-valores { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
.ct-valores article { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 14px 18px 16px; }
.ct-valores h3 span { display: block; font-weight: 400; color: var(--color-muted); }
.ct-valores .ct-selo { margin-top: 4px; }
.ct-doze { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
.ct-doze article { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 14px 18px 16px; }
.ct-cab { display: flex; align-self: stretch; align-items: center; justify-content: space-between; gap: 8px; }
.ct .ct-no { font-size: 12px; line-height: 16px; color: var(--color-muted); }

/* lentes: flex, para a última linha crescer e não deixar buraco */
.ct-calms { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
.ct-calms article { flex: 1 1 170px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 14px 18px 16px; }
.ct .ct-letra { font-size: 16px; line-height: 20px; font-weight: 600; color: var(--color-muted); }
.ct-calms .ct-selo { margin-top: 4px; }
.ct .ct-sub { margin-top: 24px; font-size: 16px; line-height: 24px; }
.ct .ct-dora { margin: 12px 0 0; padding: 0 18px; }
.ct-dora > div { display: grid; grid-template-columns: 200px minmax(0, 1fr) 100px; gap: 16px; align-items: start; padding: 12px 0; }
.ct-dora > div + div { border-top: 1px solid var(--linha); }
.ct-dora dt, .ct-dora dd b { font-weight: 600; color: var(--color-ink); }
.ct-dora dd { margin: 0; }
.ct-dora dd b { display: block; }
.ct-dora dd b span { display: inline-block; }
.ct-dora dd > span:not([data-selo]) { font-size: 12px; line-height: 18px; color: var(--color-muted); }
.ct-dora dd:last-child { justify-self: end; }

.ct-falta { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 12px; margin-top: 12px; }
.ct-falta > div { padding: 14px 18px 16px; }
.ct .ct-falta p { margin-top: 6px; color: var(--color-muted); }
.ct-inteiro { margin-top: 32px; }
.ct-inteiro > summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding: 8px 18px; font-weight: 600; list-style: none; cursor: pointer; }
.ct-inteiro > summary::-webkit-details-marker { display: none; }
.ct-inteiro[open] > summary svg { transform: rotate(180deg); }
.ct-dois { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 32px; padding: 8px 18px 24px; }
.ct-mani { display: grid; gap: 12px; align-content: start; max-width: 72ch; }
.ct .ct-mani ul, .ct .ct-mani ol { display: grid; gap: 6px; margin: 0; }
.ct .ct-mani ol { padding-left: 22px; list-style: decimal; }
.ct .ct-mani .ct-miudo, .ct .ct-fontes { font-size: 12px; line-height: 18px; color: var(--color-muted); }
.ct .ct-mani .ct-miudo { white-space: pre-line; }
.ct .ct-fontes { margin-top: 16px; }

/* botão PDF (a peça PdfBotao, FORA do article.ct), no canto direito, acima do título */
.ct-barra { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px; margin: 8px 0 0; }
.ct-barra + .ct { margin-top: 8px; }
.agile .ct-barra .pdf-botao { min-height: 36px; padding: 0 14px; border: 1px solid var(--color-control-border); border-radius: 8px; background: var(--color-subtle); color: var(--color-ink); font-weight: 600; }
.ct-barra .pdf-folha { display: flex; gap: 12px; margin: 0; padding: 0; border: 0; }
.ct-barra .pdf-folha label { display: flex; gap: 6px; align-items: center; min-height: 36px; font-size: 13px; cursor: pointer; }
.ct-barra .pdf-folha input { width: 16px; height: 16px; margin: 0; padding: 0; accent-color: var(--color-ink); }
.ct-barra .pdf-aviso { flex-basis: 100%; margin: 0; text-align: right; font-size: 13px; }
.ct-barra .pdf-aviso:empty { position: absolute; }
.ct-cabecalho-pdf { display: none; }

@media (max-width: 1199px) {
  .ct .ct-pontos button { width: 44px; height: 44px; }
  .ct .ct-quais button, .agile .ct-barra .pdf-botao, .ct-barra .pdf-folha label { min-height: 44px; }
  .ct-fonte > summary { padding: 13px 0; }
}
@media (max-width: 899px) { .ct-doze { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) {
  .ct-valores, .ct-doze { grid-template-columns: minmax(0, 1fr); }
  .ct .ct-quais span { flex-basis: 100%; }
  .ct-pontos { gap: 4px; }
  .ct-pontos > div:last-child > div { display: grid; grid-template-columns: repeat(6, 44px); }
  .ct-calms article { flex-basis: 100%; }
  .ct-dora > div { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .ct-dora dd:last-child { justify-self: start; }
}

/* papel */
body:has(.ct) main { page: como; }
@page como { margin: 15mm; @bottom-right { content: counter(page) " / " counter(pages); font: 10pt sans-serif; } }
@media print {
  /* os tokens claros vêm do @media print de pdf.css (importado junto com PdfBotao) */
  header.top, [data-testid="faixa"], [data-testid="rodape"], .stale, .agile-cab, .ct-barra, .ct-inteiro { display: none !important; }
  .shell:has(.ct) { margin: 0; width: 100%; max-width: none; }
  html main:has(.ct) { max-width: none; margin: 0; padding: 0; }
  .ct-cabecalho-pdf { display: flex; justify-content: space-between; gap: 16px; padding-bottom: 6px; border-bottom: .5pt solid var(--contorno); font-size: 10pt; }
  .ct-cabecalho-pdf p { margin: 0; }
  .ct { max-width: none; margin: 10px 0 0; font-size: 10.5pt; line-height: 1.45; }
  .ct :is(small, .ct-selo, .ct-no, .ct-fonte, .ct-miudo, .ct-fontes), .ct .ct-prova small, .ct-dora dd > span:not([data-selo]) { font-size: 10pt !important; }
  .ct-placar, .ct-valores article, .ct-doze article, .ct-calms article, .ct-falta > div { border-width: .5pt; background: none; box-shadow: none; }
  /* lista longa não vira um bloco só: sem moldura externa, quebra entre as linhas */
  .ct .ct-cenas, .ct .ct-dora { padding: 0; border: 0; background: none; box-shadow: none; }
  .ct-cenas li, .ct-dora > div { border-top: .5pt solid var(--contorno); }
  .ct-placar, .ct article, .ct-cenas > li, .ct-dora > div, .ct-falta > div { break-inside: avoid; }
  .ct h2, .ct h3, .ct .ct-sub, .ct-bloco > .ct-corpo { break-after: avoid; }
  .ct-bloco { margin-top: 14px; }
  .ct-bloco:has(> .ct-inteiro) > h2 { display: none; }
  .ct-falta { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ct-pontos { gap: 4px 32px; }
  .ct .ct-pontos button, .ct .ct-quais button { width: auto; min-width: 28px; height: auto; min-height: 24px; }
  .ct-cenas li { padding: 9px 0; }
  .ct-valores, .ct-doze, .ct-valores article, .ct-doze article, .ct-calms article { gap: 6px; }
  .ct-valores, .ct-doze { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ct-valores article, .ct-doze article, .ct-calms article, .ct-falta > div { padding: 10px 12px; }
  .ct-calms article { flex: 1 1 180px; }
  .ct-dora > div { grid-template-columns: 160px minmax(0, 1fr) 90px; }
  .ct-dora dd:last-child { justify-self: end; }
}

/* 390: a pílula "ao vivo" passava 3px da janela */
@media (max-width: 700px) {
  .agile:has(.ct) .agile-cab > * { min-width: 0; max-width: 100%; }
  .agile:has(.ct) .agile-cab .ao-vivo { flex-shrink: 1; flex-wrap: wrap; }
  .agile:has(.ct) .agile-cab .ao-vivo button { max-width: 100%; min-width: 0; flex-shrink: 1; flex-wrap: wrap; }
}
/* papel: espaçamento regular; o selo a 12px do texto */
@media print {
  .ct, .ct *, .ct-cabecalho-pdf * { letter-spacing: 0 !important; word-spacing: 0 !important; text-rendering: geometricPrecision; font-kerning: normal; font-variant-numeric: normal; }
  .ct-valores .ct-selo, .ct-calms .ct-selo { margin-top: 6px; }
}
/* a borda da direita encostava no corte da folha */
@media print { .ct { padding-right: 1px; } }

```

## Rótulos
- Baixar PDF
- Cópia da tela em {data}

## Onde mexer (arquivo e função)
- `src/components/como-trabalhamos.css`: sai `body:has(.ct)`, os `--tk-*` próprios e a letra própria; entram os tokens do site. **As regras `.agile-visoes` do começo do arquivo valem para todas as visões: não mudam.**
- `src/components/ComoTrabalhamos.tsx`: `ComoTrabalhamos` ganha `<PdfBotao />`, importado de `"./tokenomics/pdf"`; o `var(--tk-paper)` de `SinalDoSelo` acompanha os tokens
- `src/components/tokenomics/pdf.css`: as regras do botão e dos rádios estão presas em `.tk .barra`; passam a valer também aqui (`.agile button` zera a borda). No `@media print`, as regras para `.ct`. A Tokenomics continua igual
- `src/components/tokenomics/pdf.tsx`: só se a peça precisar; o caminho não muda (`tokenomics-pdf.spec.ts` o lê)

## Context
Tokenomics ganhou a peça na tarefa 325 (folha `tokenomics-pdf`, PR 528): o navegador imprime a própria página, sem dependência nova; o `@media print` de `pdf.css` já redefine os tokens globais para o claro. Os testes desta folha já estão no repositório. Não edite testes. `textos-antes.json` foi gravado da tela na base `5296a630`, com a medida inventada de `medida-inventada.json`.

## Ciclo anterior

- causa: PD-1b mede a Tokenomics, ora lê antes de carregar e, lendo pronta, acusa dois defeitos da base
- correcao: tirar o PD-1b do eval e informar os defeitos
- skill: factory-licoes

## Goal
A visão Como trabalhamos parece parte do mesmo site, diz o mesmo de antes, e a pessoa leva a página num PDF em retrato ou paisagem.

## Mensagens esperadas na base (medidas em 5296a630)
- unidade: CNP-1 `not to match /F7F2E8|17130F|EFE7D8|211C16/i`; CNP-2 `to match /PdfBotao.../`
- e2e: CN-2 `claro: fundo Expected: "rgb(220, 220, 224)" Received: "rgb(247, 242, 232)"`; CN-3 `radio 'Retrato' ... element(s) not found`; CN-4 `pt Retrato: header.top Expected: hidden Received: visible`; CN-5 `button 'Descargar PDF' ... element(s) not found`
- CN-1 é guarda: passa na base e tem de continuar passando

## Bordas
- entrada: sem escolher nada o PDF sai em retrato (CN-3, eval_2)
- legado: a árvore, as outras visões e o PDF da Tokenomics não mudam (CT-1, CT-7, PDF-1, PDF-2, eval_2)
- colisao: o CSS de impressão vale para duas páginas sem uma estragar a outra (CN-4 e PDF-1/PDF-2, eval_2)
- tempo: o pé do papel traz a hora da medida e a do GitHub, como na tela (CN-1, eval_2)
- falha: sem medida ou com número faltando a página continua dizendo o que falta (CT-5, eval_2)
- real: n/a — o supervisor baixa o PDF na prévia depois do merge

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/como-no-padrao.spec.ts && npm run typecheck && npx vitest run tests/unit/como-no-padrao.spec.ts tests/unit/tokenomics-pdf.spec.ts tests/unit/como-selos.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40 )
}
# eval_2: tela e papel (build fora da trava)
eval_2() { ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/como-no-padrao.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" || exit 1; npm run build 2>&1 | tail -40; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "${rc:-1}" -eq 0 ] || exit "$rc"; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/como-no-padrao.spec.ts tests/e2e/como-trabalhamos.spec.ts tests/e2e/tokenomics-pdf.spec.ts tests/e2e/numero-na-lista.spec.ts -g "CN-|CT-(1|2|3|5|7) |PDF-(1|2) |NL-7 " 2>&1 | tail -40 ); }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, sem o papel marrom nem a letra própria, a mesma peça de PDF e os três idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "mesma roupa das outras visões, mesmos textos e números, botão, papel nas duas orientações e três idiomas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Papéis
- supervisor: Miguel | agentspec:architect:genai-architect
- worker: Rui | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- criar um segundo botão ou um segundo CSS de impressão
- cor nova ou hexadecimal nas regras `.ct`
- mudar, juntar ou apagar texto, número ou selo para o desenho caber
- editar teste ou `textos-antes.json` para passar

## Do-Not-Touch
- `tests/unit/tokenomics-pdf.spec.ts`
- `cvg/`
- `src/server/agile/como.ts`, `src/lib/como.ts`, `src/i18n/como.json`
- `src/app/tokenomics/page.tsx`

## Open Questions
(none)
