---
id: T-20261222-ao-vivo-base
title: "Todas as telas ao vivo: a pílula, a pausa e os seis tempos em sete telas"
titulo: "Ao vivo com pausa em sete telas"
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
  - src/components/data.ts
  - src/app/factories/page.tsx
  - src/components/Factories.tsx
  - src/components/CabecaDaLista.tsx
  - src/components/RunTabs.tsx
  - src/components/Agile.tsx
  - src/components/Fontes.tsx
  - src/lib/idioma.ts
creates_paths:
  - src/components/AoVivo.tsx
  - src/components/ao-vivo.css
  - src/i18n/ao-vivo.json
  - tests/unit/ao-vivo-base.spec.ts
  - tests/e2e/ao-vivo-base.spec.ts
  - tests/fixtures/idioma/ao-vivo.arquivos
source_note: "F18a ao-vivo-base"
created: 2026-12-24T14:00:06Z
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
accepted_at: 2026-12-24T14:43:07Z
evidence_refs: []

tests:
  paths:
    - tests/unit/ao-vivo-base.spec.ts
    - tests/e2e/ao-vivo-base.spec.ts
    - tests/fixtures/idioma/ao-vivo.arquivos
signed_off: true
signed_off_by: supervisor:Zoé
signed_off_at: 2026-12-24T14:18:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5106b19f3e5b1201241711a86af9e8305a3d9c0d7e2067ac01cb6410391b4cab
accepted_tier: 1
accepted_attempt_id: 09ebe938-86b6-4c1a-843a-db056ec95720
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5106b19f3e5b1201241711a86af9e8305a3d9c0d7e2067ac01cb6410391b4cab
acceptance_record_digest: sha256:ce08dfb3492eb7f7b175fcc11ec55139887e684f52b063509344ed003197ca7b
---
Papel: worker Vera | especialista-telas.

# Ao vivo, parte 3: a pílula, a pausa e os seis tempos nas sete telas livres

## Pedido do dono
"deixe esses dados do ao vivo mais bonitos. o Botão de pausar está muito feio, e coloque ao lado esquerdo de onde estiver ao vivo uma animação bonita que simula um ao vivo de TV. Se pausar o timer, muda o ícone e o texto com os dados da última foto, e quero poder mudar o tempo padrão do refresh, me dê 6 opções ao lado do botão de pausar" (23/12, 14h32). E: "esta tela está ao vivo? eu quero todas ao vivo, com opção de pausar" (23/12, 19h08).

Fonte: SPEC_F78_AO_VIVO (seções 4, 5 e anexo G) e REVISAO_DESIGNER_F45 (itens 3, 5 e 8). Telas: Factories, a página de uma factory, Tarefas, Execuções, a página de uma execução, Agile e Ingestão.

## Behavior
- **B-1** [pedido: "eu quero todas ao vivo"] Nas sete telas um dado que muda aparece sem recarregar, e a hora da pílula muda junto.
- **B-2** [pedido: "esta tela está ao vivo?"] Cada uma das sete telas tem uma pílula no alto, com o sinal e a hora dos dados, e nenhum `LiveStatus` nem faixa `.stale`. Nunca fica abaixo dos botões de período, não há rolagem de lado a 1272, 984 e 390, e no toque o alvo tem 44 px.
- **B-3** [pedido: "uma animação bonita que simula um ao vivo de TV"] Ponto com dois anéis que se abrem, só nos tons do texto (laranja `--espera-t` só no estado velho). Com menos movimento pedido, nada se mexe.
- **B-4** [pedido: "eu quero todas ao vivo"] Falhando a resposta, a tela mantém os dados que tinha e o conteúdo se move 0 px (Ingestão também); a pílula diz "Sem atualizar" com a hora, e "Tentar agora" busca de novo. O `Estado` de erro só aparece quando não há dado nenhum.
- **B-5** [pedido: "com opção de pausar"] Pausada e sem ação de quem usa: zero pedidos (com aviso, volta da aba ou conexão caindo), nenhuma animação, e a resposta que já tinha saído é descartada. Trocar filtro ou período pausada é ação de quem usa e pede uma vez.
- **B-6** [pedido: "Se pausar o timer, muda o ícone e o texto com os dados da última foto"] Pausada, a pílula mostra o ícone de pausa, "Pausado" e "última foto HH:MM:SS". "última foto" é palavra do dono: não trocar.
- **B-7** [pedido: "com opção de pausar"] Retomar pede em até 1 s, sem respeitar o tempo escolhido. A pausa não sobrevive a recarregar.
- **B-8** [pedido: "quero poder mudar o tempo padrão do refresh, me dê 6 opções"] 2 s, 5 s, 15 s, 30 s, 1 min e 5 min em `localStorage["obs-atualizar"]` (segundos); fora da lista ou ausente conta 2. Vale o maior entre a escolha e o mínimo da tela. Com escolha acima de 2 s, a primeira janela conta da busca de abertura. Vale nas outras telas e depois de recarregar, com 10% de folga.
- **B-9** [pedido: "o Botão de pausar está muito feio"] A pílula abre um painel com o botão da pausa e os seis tempos, no desenho do CSS abaixo. O botão diz, também no leitor de tela (`title` e `aria-describedby`), que os agentes continuam trabalhando.
- **B-10** [pedido: "esta tela está ao vivo?"] Sete estados por função pura, nesta ordem: pausado; sem-conexao; sem falha, buscando (pedido no ar há MAIS de 600 ms) ou vivo; com falha, velho (dado com 60 s ou mais), parado (duas falhas ou 30 s ou mais), recente. A conexão ao vivo caída conta como falha.
- **B-11** [pedido: "esta tela está ao vivo?"] Um `role="status"` dentro da pílula só fala ao entrar em falha ("Sem atualizar") e ao voltar ("Dados atualizados").
- **B-12** [pedido: "eu quero todas ao vivo, com opção de pausar"] Sem pílula montada, `data.ts` se comporta como hoje: pausa e tempo não valem (D14). Dashboard, página da tarefa, Traces, FinOps e Desempenho não mudam.
- **B-13** [pedido: "me dê 6 opções ao lado do botão de pausar"] Painel `popover="auto"`: Enter abre com o foco no tempo escolhido, as setas trocam, Esc fecha e devolve o foco; posição 8 px abaixo da pílula e a 8 px ou mais das bordas da janela.
- **B-14** [pedido: "o Botão de pausar está muito feio"] Textos nos três idiomas; a 390 e a 360 a pílula fica em uma linha e o painel cabe na janela.

## Onde mexer (arquivo e função)

`src/components/data.ts`, novos (assinaturas exatas, os testes importam as quatro primeiras):

```ts
export const TEMPOS_ATUALIZAR_S = [2, 5, 15, 30, 60, 300] as const;
export function tempoDoAtualizar(valor: string | null): number;               // fora dos seis ou null: 2
export function intervaloEfetivo(ms: number, segundos: number): number;       // Math.max(ms, segundos * 1000)
export type EstadoDaPilula = "vivo" | "buscando" | "pausado" | "recente" | "parado" | "velho" | "sem-conexao";
export function estadoDaPilula(e: { pausada: boolean; online: boolean; falhas: number; dadosMs: number | null; pedidoDesdeMs: number | null; agora: number }): EstadoDaPilula; // dadosMs null: idade 0
export function registraPilula(): () => void;   // pausa e tempo só valem com pílula montada
export function leituraDaPilula(): { pausada: boolean; tempo: number; falhas: number; certo: number | null; ultimoMs: number | null; pedidoDesdeMs: number | null; proxima: number | null };
export function pausaAoVivo(sim: boolean): void;
export function escolheTempo(segundos: number): void;
export function ouveAPausa(l: () => void): () => void;
export function tentaAgora(): void;
export function useBatida(ms: number): number;  // sai de Agile.tsx e Fontes.tsx e vira uma só; pausada não bate
```

- `Search` ganha `falhas` (seguidas), `saiu` e `proxima`. `falhas` da leitura = `Math.max(tentativa, ...das buscas)`.
- Pausar age como a aba escondida: fecha a conexão, para `pausa`, `vigia` e a nova tentativa, põe `<html data-pausado>` e sobe uma geração; resposta de geração anterior é descartada. `aoTrocarDeAba`, `liga` e `reconecta` não fazem nada pausados. Busca de URL nova (sem dado) ainda pede uma vez.
- Retomar religa e avisa todos na hora, e refaz o que falhou ou ficou sem dado.
- `useLiveCalmo(ms)` e a assinatura própria do `useBusca` usam a mesma janela (`intervaloEfetivo`); no `useBusca` o mínimo da tela é 0.
- `Stale()` devolve null enquanto houver pílula montada. `LiveStatus` continua (o Quadro usa até a parte 4).
- A última pílula a sair desfaz a pausa (numa troca de lugar, não: conferir num `queueMicrotask`).

`src/components/AoVivo.tsx` (novo): `export function AoVivo({ dados }: { dados?: number | null })`. Hora = `dados`; sem ela, a mais antiga entre as buscas (`certo`), depois `ultimoMs`; `America/Sao_Paulo`, 24 h. Redesenha a cada 500 ms e em `online`/`offline`; `online` vem de `navigator.onLine`. No servidor e antes de montar, "vivo" sem hora.

Marcação (do ensaio aprovado; classes que os testes usam):

```tsx
<span className="ao-vivo">
  <button type="button" popoverTarget={id} aria-haspopup="dialog" aria-label={t("{sinal}, {texto}. Abrir a pausa e os tempos", { sinal, texto: lido })}>
    <span className="ao-pilula" data-estado={estado}>
      <span className="ao-sinal" aria-hidden="true">{/* por estado, abaixo */}</span>
      <b className="ao-rotulo">{rotulo}</b>{" "}
      <i className="ao-filete" aria-hidden="true" />
      <span className="ao-texto"><span className="ao-pref">dados de </span><span className="ao-hora">10:33:12</span></span>
      <svg className="ao-indica" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4.5 6 8.5 10 4.5" /></svg>
    </span>
  </button>
  {/* só em parado e velho */}
  <span><button type="button" className="ao-tentar" onClick={tentaAgora}>{t("Tentar agora")}</button></span>
  <span className="sr-only" role="status">{fala}</span>
  <div id={id} popover="auto" className="ao-painel" role="dialog" aria-label={t("Atualização ao vivo")}>
    <button type="button" className="ao-pausa" data-pausado={pausada || undefined} aria-describedby={`${id}-explica`} title={explica}>{/* ícone */}Pausar atualização | Retomar atualização</button>
    <p id={`${id}-explica`} className="ao-explica">{explica}</p>
    <p className="ao-legenda">{t("Atualizar no máximo a cada")}</p>
    <div className="ao-grade-tempos" role="radiogroup" aria-label={t("Atualizar no máximo a cada")}>
      <button type="button" role="radio" aria-checked={true} tabIndex={0}>2 s</button>{/* 5 s, 15 s, 30 s, 1 min, 5 min */}
    </div>
  </div>
</span>
```

Nome do botão (axe `label-content-name-mismatch`): contém o texto visível. `lido` = o `.ao-texto` inteiro como texto ("dados de {hora}", "última foto {hora}", "dados com {n} min", "atualizando…", com " · tentando de novo em {n} s"); `sinal` = o rótulo; abaixo de 900 px, onde `.ao-pref` some, `sinal` = rótulo + o que sobra visível (a hora; em buscando e velho, o texto). O `{" "}` depois do rótulo separa as palavras para o leitor.

Sinal por estado: vivo = `<i className="anel-v"/><i className="anel-v"/><i className="ponto"/>`; recente = `<i className="ponto oco"/>`; buscando = `<svg className="arco" viewBox="0 0 14 14">` (arco de 270 graus); pausado = `<svg className="pausa" viewBox="0 0 12 12">` (duas barras de 3 x 12); parado, velho e sem-conexao = `<svg viewBox="0 0 14 14">` (triângulo de aviso).

Textos por estado (rótulo · texto): vivo e recente "Ao vivo" · "dados de {hora}"; buscando "Ao vivo" · "atualizando…"; pausado "Pausado" · "última foto {hora}"; parado "Sem atualizar" · "dados de {hora}" mais " · tentando de novo em {n} s" dentro de `.ao-pref`; velho "Sem atualizar" · "dados com {n} min" (minutos inteiros); sem-conexao "Sem conexão" · "dados de {hora}". Sem hora, sem o texto.

Telas:
- `src/app/factories/page.tsx` e `Factories.tsx`: o `h1` passa para dentro de `ListaDeFactories`, numa `.ao-cab` com a pílula; `Periodos` perde o `LiveStatus` e a prop `certo`.
- `Factories.tsx`, uma factory: pílula no fim da `.factory-topo`, depois do selo; os dois `<h1>Factory</h1>` sem dados usam a `.ao-cab`.
- `CabecaDaLista.tsx` (Tarefas e Execuções): a pílula no lugar do `LiveStatus`, com `dados`.
- `RunTabs.tsx`, `Cabecalho`: a pílula nos três lugares do `LiveStatus`.
- `Agile.tsx`: a pílula logo depois do `h1`, dentro da `.agile-cab`.
- `Fontes.tsx`: o `h1` numa `.ao-cab` com a pílula; o `Estado` de erro só com `falhou && !l`; a `fontes-situacao` continua na tela quando a falha vem depois do dado (tirar o `!falhou`).

`src/i18n/ao-vivo.json` (novo) e `src/lib/idioma.ts` (importar e espalhar `aoVivo` em `TEXTOS`, no meio da lista). Formato `"Português": ["Espanhol", "Inglês"]`:

```json
{
  "Ao vivo": ["En vivo", "Live"],
  "Pausado": ["Pausado", "Paused"],
  "Sem atualizar": ["Sin actualizar", "Not updating"],
  "Sem conexão": ["Sin conexión", "Offline"],
  "dados de {hora}": ["datos de {hora}", "data as of {hora}"],
  "última foto {hora}": ["última captura {hora}", "last snapshot {hora}"],
  "atualizando…": ["actualizando…", "updating…"],
  "dados com {n} min": ["datos de hace {n} min", "data {n} min old"],
  "tentando de novo em {n} s": ["reintentando en {n} s", "retrying in {n} s"],
  "Tentar agora": ["Reintentar ahora", "Retry now"],
  "Dados atualizados": ["Datos actualizados", "Data updated"],
  "Atualização ao vivo": ["Actualización en vivo", "Live updates"],
  "Pausar atualização": ["Pausar la actualización", "Pause updates"],
  "Retomar atualização": ["Reanudar la actualización", "Resume updates"],
  "Para os dados e o movimento da tela. Os agentes continuam trabalhando.": ["Detiene los datos y el movimiento de la pantalla. Los agentes siguen trabajando.", "Stops the data and the motion on this screen. The agents keep working."],
  "Atualizar no máximo a cada": ["Actualizar como máximo cada", "Refresh at most every"],
  "{sinal}, {texto}. Abrir a pausa e os tempos": ["{sinal}, {texto}. Abrir la pausa y los tiempos", "{sinal}, {texto}. Open pause and refresh options"]
}
```

`src/components/ao-vivo.css` (novo). Primeiro o anexo G, literal (não se refaz):

```css
/* pílula ao vivo: só tokens do tema */
:root { --ao-trilho: light-dark(#e4e4e7, #27272a); --ao-ink: light-dark(#18181b, #f4f4f5); --ao-inv: light-dark(#fafafa, #18181b); --ao-hover: light-dark(rgb(0 0 0 / .05), rgb(255 255 255 / .1)); }
.ao-vivo { position: relative; display: inline-flex; align-items: center; flex: none; }
.ao-vivo > button { position: relative; min-height: 0; min-width: 0; padding: 0; border: 0; border-radius: 16px; background: transparent; box-shadow: none; }
.ao-vivo > button::before { content: ""; position: absolute; inset: 0; }
.ao-pilula { display: inline-flex; flex: none; align-items: center; gap: 8px; height: 32px; padding: 0 12px 0 10px; border-radius: 16px; background: var(--ao-trilho); color: var(--color-ink); font-size: 12px; line-height: 16px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ao-vivo > button:hover .ao-pilula { background-image: linear-gradient(var(--ao-hover), var(--ao-hover)); }
.ao-vivo > button:focus-visible { outline: 2px solid var(--color-ink); outline-offset: 2px; }
.ao-rotulo { font-weight: 600; }
.ao-pilula:is([data-estado="vivo"], [data-estado="buscando"], [data-estado="recente"], [data-estado="pausado"]) .ao-rotulo { text-transform: uppercase; letter-spacing: .08em; }
.ao-filete { flex: none; width: 1px; height: 14px; background: var(--color-muted); opacity: .5; }
.ao-texto { color: var(--color-muted); }
.ao-pilula[data-estado="velho"] :is(.ao-texto, .ao-sinal) { color: var(--espera-t); }
.ao-pilula[data-estado="velho"] .ao-texto { font-weight: 600; }
.ao-sinal { position: relative; flex: none; display: inline-block; width: 20px; height: 20px; color: var(--ao-ink); }
.ao-sinal .ponto { position: absolute; left: 6px; top: 6px; width: 8px; height: 8px; border-radius: 50%; background: var(--ao-ink); }
.ao-sinal .ponto.oco { background: transparent; border: 1.5px solid var(--ao-ink); }
.ao-sinal .anel-v { position: absolute; left: 0; top: 0; width: 20px; height: 20px; border: 1.5px solid var(--ao-ink); border-radius: 50%; opacity: 0; transform: scale(.4); animation: ao-anel 1.6s ease-out infinite; }
.ao-sinal .anel-v + .anel-v { animation-delay: .8s; }
@keyframes ao-anel { 0% { transform: scale(.4); opacity: .55; } 100% { transform: scale(1); opacity: 0; } }
.ao-sinal svg { position: absolute; left: 3px; top: 3px; width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.ao-sinal svg.pausa { left: 4px; top: 4px; width: 12px; height: 12px; fill: currentColor; stroke: none; }
.ao-sinal svg.arco { animation: ao-gira 1s linear infinite; }
@keyframes ao-gira { to { transform: rotate(360deg); } }
.ao-indica { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 2; }
.ao-painel { position: absolute; z-index: 30; right: 0; top: 40px; width: min(280px, calc(100vw - 16px)); padding: 12px; display: grid; gap: 12px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-subtle); box-shadow: 0 8px 24px rgb(0 0 0 / .3); white-space: normal; text-align: left; }
.ao-painel button.ao-pausa { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-width: 0; min-height: 32px; height: 32px; padding: 0 12px; border: 0; border-radius: 16px; background: var(--ao-trilho); color: var(--color-ink); font-size: 13px; line-height: 16px; font-weight: 600; box-shadow: none; }
.ao-painel button.ao-pausa svg { width: 12px; height: 12px; flex: none; fill: currentColor; }
.ao-painel button.ao-pausa[data-pausado] { background: var(--ao-ink); color: var(--ao-inv); }
.ao-explica { margin: -4px 0 0; font-size: 12px; line-height: 16px; color: var(--color-muted); }
.ao-legenda { margin: 0 0 -6px; font-size: 12px; line-height: 16px; color: var(--color-muted); }
.ao-grade-tempos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.ao-grade-tempos button { min-width: 0; min-height: 44px; height: 44px; padding: 0; border: 0; border-radius: 12px; background: var(--ao-trilho); color: var(--color-ink); font-size: 13px; font-weight: 600; box-shadow: none; }
.ao-grade-tempos button[aria-checked="true"] { background: var(--ao-ink); color: var(--ao-inv); }
.ao-grade-tempos button[aria-checked="true"]::before { content: "✓ "; }
/* os lugares: na linha do título, à direita */
.cab-lista { align-items: center; }
@media (min-width: 701px) { .agile-cab > .ao-vivo { order: 1; } }
@media (max-width: 700px) {
  .agile-cab { display: flex; }
  .agile-cab h1 { flex: 1 1 0; margin: 0; }
  .agile-cab > .agile-busca { flex: 1 1 100%; order: 3; }
  .agile-cab > .agile-medida { flex: 1 1 0; order: 4; }
  .agile-cab > .agile-todos { flex: none; order: 4; margin: 0; }
}
.ao-cab { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 16px; min-height: 32px; margin: 8px 0; }
/* :first-child: vence o `.factories h1`, que tem o mesmo peso */
.ao-cab > h1:first-child { margin: 0; }
.factory-topo > .factory-selo { align-self: center; }
.factory-topo > .ao-vivo { margin-left: auto; }
@media (min-width: 900px) { .factory-topo > .ao-vivo { margin-left: 0; } .run-cabecalho > .ao-vivo { grid-area: aviso; } }
@media (max-width: 899px) {
  .run-cabecalho > .ao-vivo { order: 1; display: flex; justify-content: flex-end; align-items: center; min-height: 44px; }
  .run-cabecalho > .cab-linha { order: 2; }
  .run-cabecalho > .tabs { order: 3; }
  .factory-topo > .ao-vivo { display: flex; align-items: center; min-height: 44px; }
}
@media (pointer: coarse), (max-width: 899px) { .ao-vivo > button::before { inset: -6px 0; } .ao-painel button.ao-pausa { height: 44px; min-height: 44px; border-radius: 22px; } }
@media (max-width: 899px) { .ao-pref, .ao-pilula .ao-filete { display: none; } }
@media (prefers-reduced-motion: reduce) { .ao-sinal .anel-v { animation: none; opacity: .5; transform: scale(1); } .ao-sinal .anel-v + .anel-v { display: none; } .ao-sinal svg.arco { animation: none; } }
```

e, no fim do arquivo, o que o protótipo mostrou faltar:

```css
/* o painel é um popover: fechado não aparece (o display:grid acima venceria o do navegador) */
.ao-painel:not(:popover-open) { display: none; }
.ao-painel:popover-open { position: fixed; inset: auto; margin: 0; color: var(--color-ink); }
.ao-tentar { position: relative; margin-left: 8px; min-height: 32px; font-size: 12px; }
@media (max-width: 899px) { .ao-tentar { min-height: 44px; margin-left: 4px; } }
/* pausado, nenhuma animação da página anda (esta regra, uma vez só) */
html[data-pausado] :is(*, *::before, *::after) { animation-play-state: paused !important; }
```

## Context
- A conexão compartilhada e a espera crescente já existem em `data.ts` (folha ao-vivo-a).
- Toda navegação do painel recarrega a página: a pausa em memória não sobrevive (B-7).
- "Pausar movimento" do desenho fica até a parte 4. `Quadro.tsx`, `Graph.tsx`, `FinOps.tsx`, `Traces.tsx`, `Desempenho.tsx` e `giro.ts` não mudam.
- A tarefa 197 também mexe em `src/lib/idioma.ts`: quem entrar depois junta o `painel-v1` antes.
- Repositório público: nos testes, só dados inventados.

## Goal
Nas sete telas livres a pessoa sabe se os números são de agora, pausa, retoma e escolhe um de seis tempos; nada muda nas telas sem pílula.

## Behavior (testes que provam)
- B-8, B-10, B-14 e as regras de CSS de B-3: `tests/unit/ao-vivo-base.spec.ts`, mais `idioma.spec.ts`.
- B-1, B-2, B-4 a B-7, B-9, B-11, B-13, B-14: `tests/e2e/ao-vivo-base.spec.ts` (AV-1 a AV-7, AV-2b, AV-4b).
- B-12: AV-8 (Dashboard com 300 s guardados) e `factories.spec.ts` FT-10.
- Antigos ajustados ao que a pílula substitui: `aba-escondida` AB-1 a AB-4, `ao-vivo-casos` (conexão, evento repetido, lista), `ao-vivo-titulo`, `cabecalho-compacto` K-1, `aviso-calmo` AV-2, `estado` E5 e E6, `execucoes-rota` ER-1, `idioma-seletor` IS-7, `listas-idioma` LI-5, `reconexao` D2 D3 e D6, `fontes-acabamento` AC-3. Medidas de altura sem mudança no teste: `agile-epicos` AG-2 e `fontes-cabe` A-3.
- Trocam de regra, não só de seletor: E5, AV-2 (aviso-calmo), IS-7, D2 D3 e D6 passam a cobrar a pílula no lugar de "reconectando…" e da faixa `.stale`; com duas falhas ela já diz "Sem atualizar".

## Bordas
- entrada: 600 ms, 29,9 s, 30 s, 59,999 s e 60 s; tempo "7", "-5", "abc" e null [pílula: os sete estados] [valor guardado dentro da lista vale] (tests/unit/ao-vivo-base.spec.ts)
- legado: tela sem pílula segue como hoje [AV-8] (tests/e2e/ao-vivo-base.spec.ts)
- colisao: resposta que saiu antes da pausa [AV-2b]; aviso e volta da aba durante a pausa [AV-2] (tests/e2e/ao-vivo-base.spec.ts)
- tempo: 30 s escolhidos, nada em 26 s e um pedido até 33 s [AV-3] (tests/e2e/ao-vivo-base.spec.ts)
- falha: 500 em Factories e na Ingestão, conteúdo parado [AV-4] [AV-4b]; conexão caída pausada [AV-2] (tests/e2e/ao-vivo-base.spec.ts)
- real: as sete telas no servidor compilado, em três larguras e três idiomas [AV-5] [AV-6] (tests/e2e/ao-vivo-base.spec.ts)

## Success Criteria

```bash
# eval_1: tipos, as funções puras, os textos, o CSS e as guardas do repositório (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && test -f src/components/AoVivo.tsx && npm run typecheck 2>&1 | tail -40 && timeout 120 npx vitest run tests/unit/ao-vivo-base.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts 2>&1 | tail -40
}
# eval_2: build e, com a trava, as telas novas e os casos antigos que a pílula toca
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && npm run build 2>&1 | tail -40; r=$?; git checkout -q -- next-env.d.ts; test $r -eq 0 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo-base.spec.ts tests/e2e/aba-escondida.spec.ts tests/e2e/ao-vivo-casos.spec.ts tests/e2e/ao-vivo-titulo.spec.ts tests/e2e/cabecalho-compacto.spec.ts tests/e2e/aviso-calmo.spec.ts tests/e2e/estado.spec.ts tests/e2e/execucoes-rota.spec.ts tests/e2e/idioma-seletor.spec.ts tests/e2e/listas-idioma.spec.ts tests/e2e/reconexao.spec.ts tests/e2e/fontes-acabamento.spec.ts tests/e2e/fontes-cabe.spec.ts tests/e2e/factories.spec.ts tests/e2e/agile-epicos.spec.ts -g "ao-vivo-base|AB-[1-4]:|AT-[1-4]:|K-1:|AV-2: com 20 s|E5:|E6:|ER-1:|IS-7:|LI-5:|D2 D3|D6 pedido|AC-3 \(E-3\)|FT-9:|FT-10:|AG-2 |A-3 e R-6: 1272 × 649, (dark|light), pt|ao vivo: grafo (conexão|evento)|ao vivo: lista" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, estados e tempos da pílula, textos em três idiomas, regras do CSS e guardas do repositório"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-8, B-10, B-14]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "no servidor compilado: as sete telas com a pílula, pausa, tempos, falha, teclado, três idiomas; os casos antigos que a pílula toca; e o Dashboard sem mudança"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-5, B-6, B-7, B-8, B-9, B-11, B-12, B-13, B-14]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 90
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
- supervisor: Zoé | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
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
