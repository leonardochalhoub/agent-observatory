---
id: T-20261222-trace-acabamento
title: "A página de um trace com o desenho aprovado"
titulo: "Trace: o desenho da amostra"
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
  - src/components/TraceNaOrdem.tsx
  - src/components/PassoLinha.tsx
  - src/components/PassoPainel.tsx
  - src/components/trace-na-ordem.css
  - src/i18n/traces.json
creates_paths:
  - src/lib/duracao-do-passo.ts
  - tests/unit/duracao-do-passo.spec.ts
  - tests/e2e/trace-acabamento.spec.ts
  - tests/fixtures/idioma/traces-acabamento.json
source_note: "F18a trace-acabamento"
created: 2026-12-24T09:41:45Z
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
accepted_at: 2026-12-24T09:57:08Z
evidence_refs: []

tests:
  paths:
    - tests/unit/duracao-do-passo.spec.ts
    - tests/e2e/trace-acabamento.spec.ts
signed_off: true
signed_off_by: supervisor:Lina
signed_off_at: 2026-12-24T09:42:52Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c0a9ec338dde42b7faf6633774780353d2854a0f23c4d3869c684ab8828465e5
accepted_tier: 1
accepted_attempt_id: db8d74af-2ea4-4756-a912-df6efbf33c6e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c0a9ec338dde42b7faf6633774780353d2854a0f23c4d3869c684ab8828465e5
acceptance_record_digest: sha256:8a64dc2c747d7f8b849f0de8dee64ddb8be3d039a74532a315e69eb2b50ff8da
---
Papel: worker Teca | especialista-telas; leia a definição dela e atue como tal.

# A página de um trace com o desenho aprovado (folha 4 da tarefa 153)

## Pedido do dono
"essa parte dos traces e suas informações não está legal, boa. antes estava melhor, e eu te pedi para melhorar aquilo" (23/12). "eu quero que você trunque tudo que é possível das entradas e saídas, e deixe em fácil visualização a literal entrada e a saída que 'alguém' recebeu. Se o usuário quiser saber mais, tem botões para olhar tudo. Do jeito que está está muito denso e difícil de encontrar o que se quer. esse monte de texto etc etc etc pode ser exportado como json file" (22/12). "eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output" (22/12). "eu quero a parte de traces e spans como uma aba, filtrável, útil" (21/12). "às vezes você escreve SUPERVISOR e às vezes supervisor. Vamos determinar um padrão geral. sempre SUPERVISOR maiúsculo, assim como WORKER . e o nome do modelo quero sempre em negrito" (23/12).

Fonte: Task-Spec `SPEC_F65_TRACE_LITERAL.md` v2 (fora do repositório), R-26, R-27 e anexo I. Só estilo e texto: nenhuma rota muda. Roda depois da folha 3 (`trace-casos-raros`); o que ela leva (R-19 a R-22, R-25, "Com erro N", 5 linhas por bloco, frase de sem passos) não é desta folha, mas não pode quebrar.

## Behavior
- **B-1** — O estado diz "✓ Concluído" (primeira letra maiúscula, em qualquer idioma e estado), em `--ok-t` quando concluído, na pílula de hoje. [pedido: "antes estava melhor, e eu te pedi para melhorar aquilo"] Prova: TAC-1 (eval_2).
- **B-2** — O papel sai em maiúsculas e sem ícone: `text-transform: uppercase` sobre o valor cru (o `textContent` continua "worker"). [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"] Prova: TAC-1 (eval_2).
- **B-3** — Especialista: só o último trecho ("python-developer"), o nome inteiro no `title` e em "Mais detalhes". Modelo: `<b>` com `modeloCurto`, seguido de " · esforço médio" (low baixo, medium médio, high alto, xhigh muito alto, max máximo; outro valor sai como veio; sem valor, "não registrado"); o técnico no `title`. [pedido: "o nome do modelo quero sempre em negrito"] Prova: TAC-1, TAC-4 (eval_2).
- **B-4** — Temperatura: só até o primeiro " · "; o texto inteiro no `title` e em "Mais detalhes". [pedido: "Do jeito que está está muito denso"] Prova: TAC-1 (eval_2).
- **B-5** — Linhas 2 e 3 do cabeçalho em 13/20 com vão 14; na 3, tempo, custo, número de tokens e número de passos em `<b>` 600 `--color-ink`, e "N passos (M ferramentas)"; "nenhum erro" sem erro. O cabeçalho segue até 82 px. [pedido: "antes estava melhor"] Prova: TAC-1, TAC-2 (eval_2).
- **B-6** — Sem espaço (984 px), só "Quem pediu" cede com reticências. [pedido: "sem muitos cliques"] Prova: TAC-6 (eval_2).
- **B-7** — Botões com borda `--color-border`; "Mais detalhes" antes de "Baixar JSON". [pedido: "bem bonita e organizada"] Prova: TAC-1 (eval_2).
- **B-8** — Alto da lista dentro da caixa, 42 px com linha embaixo: "Passos (N)" 14/600; à direita, só com erro, "Todos" e "Com erro" num trilho arredondado e a seta "Ir ao próximo erro" 30 × 30; a lupa 30 × 30 (nome "Buscar nos passos", `aria-expanded`) abre no lugar do título o campo de mesmo nome, já com foco; Esc limpa, fecha e devolve o foco à lupa. Clicar de novo na lupa também limpa e fecha. [pedido: "filtrável, útil"] Prova: TAC-2 (eval_2), TNO-9 e TCR-3 (conferência).
- **B-9** — Linha do passo em 13 px, grade `40px 16px minmax(0,1fr) auto auto` (filha `40px 1px 14px minmax(0,1fr) auto auto`, frase em `--color-muted`), vão 9, respiro 5/12, ícone SVG por tipo (resposta, leu, editou, criou, rodou, buscou, falhou, outro) com `data-icone` no `passo-icone`; na linha com erro, barra `--erro`, ícone `--erro-t`, frase `--color-ink`. [pedido: "bem bonita e organizada"] Prova: TAC-3 (eval_2).
- **B-10** — "O trabalho inteiro" tem "00:00", ícone próprio (`data-icone="tudo"`) e a duração do trace; o escolhido tem fundo a 9% nos dois temas. [pedido: "antes estava melhor"] Prova: TAC-3 (eval_2).
- **B-11** — Duração de um passo (linha e painel): abaixo de 10 s, uma casa, com "0,1 s" no mínimo; de 10 s em diante, como hoje. [pedido: "mostre de forma muito boa"] Prova: DP-1 a DP-3 (eval_1), TAC-3 (eval_2).
- **B-12** — Alto do painel de 42 px com linha embaixo: nome 14/600 e, em 12 cinza, "N passos · duração do trace" ou "passo i de N · duração" (i conta a lista achatada, respostas e ferramentas). O modelo sai daqui: já está no cabeçalho. [pedido: "Do jeito que está está muito denso"] Prova: TAC-4 (eval_2).
- **B-13** — Bloco sem borda, fundo a 6%, raio 10, respiro 8/14/9, cabeçalho de 20 px e vão 3; rótulo 12/600 em maiúsculas por CSS, espaçado .04em; "Ver tudo (N caracteres)" e "Copiar" em 12, sublinhados, sem borda. [pedido: "deixe em fácil visualização a literal entrada e a saída"] Prova: TAC-4 (eval_2).
- **B-14** — Texto em JSON ou em código no bloco (o caso do JUIZ cortado no meio de uma linha): o `pre` sem fundo, respiro nem margem próprios (o estilo global de `pre` em `globals.css` é a causa), mono 12,5/20, 5 linhas inteiras em cada bloco a 1272 × 649. [pedido: "a literal entrada e a saída que 'alguém' recebeu"] Prova: TAC-5 (eval_2).
- **B-15** — Celular, lista: frase em até duas linhas, hora à esquerda e duração à direita embaixo, mínimo 56 px (filha também, recuada 32), sem barra nem filete; lupa e trilho com 44 px. [pedido: "Do jeito que está está muito denso"] Prova: TAC-7 (eval_2), TNO-M5 (conferência).
- **B-16** — Celular, passo: com `data-tela="passo"` o cabeçalho (e "Mais detalhes") some; "← Passos" e o nome ficam no alto do painel (dentro de `painel-cab`). Nada rola para o lado e o axe passa nos dois temas. [pedido: "sem muitos cliques"] Prova: TAC-7 (eval_2).
- **B-17** — Textos novos em `src/i18n/traces.json`, iguais aos de `tests/fixtures/idioma/traces-acabamento.json`. [pedido: "bem bonita e organizada"] Prova: idioma (eval_1), TAC-4 em espanhol (eval_2).

## Onde mexer (arquivo e função)
1. `src/components/TraceNaOrdem.tsx`: `Cabecalho` (B-1 a B-7; não use `PapelSelo`, que põe o símbolo), `Detalhes` (mais dois `Par`: "Especialista" e "Temperatura" inteiros), a coluna da esquerda (`barra-passos` dentro da mesma caixa da lista, título, trilho com `data-testid="trilho-erro"`, seta e lupa) e a linha `passo-todo`. Passe ao painel `duracaoMs={d.trace.durationMs}` e `posicao={índice do escolhido em todos + 1}`; a prop `modelo` sai.
2. `src/components/PassoLinha.tsx`: componente `Icone` (desenhos abaixo), `data-icone`, duração por `duracaoDoPasso(ms, localAtual())`. O link "↗" e a barra de tempo vão numa só célula (`<span className="tno-fim">`, sempre presente), senão a grade ganha uma coluna.
3. `src/components/PassoPainel.tsx`: `painel-cab` (voltar, `painel-titulo`, `data-testid="painel-meta"`, aviso), fora do respiro do corpo. A conta de linhas (`medir`) já lê as alturas do DOM.
4. `src/lib/duracao-do-passo.ts`: `export function duracaoDoPasso(ms: number, local = "pt-BR"): string` (abaixo de 10.000 ms, `max(ms,100)/1000` com uma casa no `local`; daí em diante `formatDuration`). Pura.
5. `src/i18n/traces.json`: as chaves de `traces-acabamento.json`, uma por linha como o arquivo já é. O resto já existe ("Passos", "{n} ferramentas", "nenhum erro", "{n} passos", "esforço {esforco}", "temperatura {t}").

Testids novos (contrato com os testes): `cab-l2` e `cab-l3` (os dois `p`), com um `span[data-dado]` filho por dado (`papel`, `especialista`, `modelo`, `temperatura`, `quem`; `tempo`, `custo`, `tokens`, `passos`, `erros`); `trilho-erro`; `painel-cab`; `painel-meta`. `barra-passos` passa a ser a faixa de 42 px, irmã de `lista-passos` dentro da caixa. Os demais testids, nomes acessíveis, pedidos ao servidor, teclado e endereço não mudam.

## Desenho (CSS da amostra, já nas classes `tno-`; provado no protótipo)
Acrescente em `src/components/trace-na-ordem.css` (ou funda nas regras de hoje). Cor só por token.

```css
.tno b, .tno strong { font-weight: 600; color: var(--color-ink); }
.tno-pilula[data-estado="done"] { color: var(--ok-t); }           /* <span data-estado={x.status}> */
.tno-btn { border-color: var(--color-border); }
.tno-cab { gap: 2px; }
.tno-meta { gap: 0 14px; height: 20px; font-size: 13px; line-height: 20px; }
.tno-meta > span { flex: none; }
.tno-meta > span[data-dado="quem"] { flex: 0 1 auto; }
.tno-maiuscula { text-transform: uppercase; }                     /* papel */
.tno-esquerda { gap: 0; overflow: hidden; border: 1px solid var(--color-border); border-radius: 10px; background: var(--color-subtle); }
.tno-barra-passos { flex-wrap: nowrap; align-items: center; gap: 8px; height: 42px; padding: 0 12px; border-bottom: 1px solid var(--color-border); }
.tno-nome { font-size: 14px; font-weight: 600; white-space: nowrap; color: var(--color-ink); }
.tno-barra-passos .tno-busca { flex: 1 1 0; }
.tno-trilho { display: inline-flex; gap: 2px; padding: 2px; border-radius: 16px; background: var(--color-canvas); }
.tno .tno-trilho button { height: 26px; padding: 0 11px; border: 0; border-radius: 13px; background: none; color: var(--color-muted); white-space: nowrap; cursor: pointer; }
.tno .tno-trilho button[aria-pressed="true"] { background: var(--color-ink); color: var(--color-canvas); }
.tno .tno-mini { display: inline-grid; flex: none; place-items: center; width: 30px; height: 30px; padding: 0; border: 1px solid var(--color-border); border-radius: 6px; background: none; cursor: pointer; }
.tno-mini svg { width: 15px; height: 15px; }
.tno-lista { border: 0; border-radius: 0; }
.tno-passo, .tno-passo[data-nivel="1"] { display: grid; grid-template-columns: 40px 16px minmax(0, 1fr) auto auto; gap: 0 9px; align-items: center; padding: 5px 12px; font-size: 13px; line-height: 20px; }
.tno-passo[data-nivel="1"] { grid-template-columns: 40px 1px 14px minmax(0, 1fr) auto auto; }
.tno-todo { border-bottom: 1px solid var(--color-border); }       /* 42 px, 600, como hoje */
.tno-passo[aria-selected="true"] { background: color-mix(in srgb, var(--color-ink) 9%, var(--color-subtle)); }
.tno-passo[data-erro="true"] { box-shadow: inset 3px 0 0 var(--erro); color: inherit; }
.tno-passo[data-nivel="1"] .tno-frase { color: var(--color-muted); }
.tno-passo[data-nivel="1"][aria-selected="true"] .tno-frase, .tno-passo[data-nivel="1"][data-erro="true"] .tno-frase { color: var(--color-ink); }
.tno-hora { text-align: left; }
.tno-icone { display: grid; place-items: center; color: var(--color-muted); }
.tno-icone svg { width: 16px; height: 16px; }
.tno-passo[data-nivel="1"] .tno-icone svg { width: 14px; height: 14px; }
.tno-passo[data-erro="true"] .tno-icone { color: var(--erro-t); }
.tno-filete { height: calc(100% + 10px); margin: -5px 0; }
.tno-fim { display: flex; align-items: center; gap: 8px; }
.tno-painel { padding: 0; }
.tno-painel-in { padding: 0 8px 8px; }
.tno-painel-cab { gap: 10px; height: 42px; margin: 0 -8px; padding: 0 12px; border-bottom: 1px solid var(--color-border); }
.tno-painel-cab .tno-painel-meta { flex: 0 1 auto; min-width: 0; overflow: hidden; color: var(--color-muted); font-size: 12px; white-space: nowrap; text-overflow: ellipsis; }
.tno-bloco { gap: 3px; padding: 8px 14px 9px; border: 0; border-radius: 10px; background: color-mix(in srgb, var(--color-ink) 6%, var(--color-subtle)); }
.tno-bloco-cab { align-items: baseline; height: 20px; }
.tno-rotulo { text-transform: uppercase; letter-spacing: .04em; }
.tno .tno-bloco-cab .tno-btn { height: auto; padding: 0; border: 0; background: none; color: var(--color-ink); font-size: 12px; line-height: 20px; text-decoration: underline; text-underline-offset: 3px; }
.tno-caixa pre { margin: 0; padding: 0; border-radius: 0; background: none; }
.tno-caixa pre code { display: block; line-height: 20px; }
.tno-gaveta { padding: 0 8px 8px; }

@media (max-width: 899px) {
  .tno[data-tela="passo"] .tno-cab, .tno[data-tela="passo"] > .tno-detalhes { display: none; }
  .tno-esquerda { overflow: visible; }
  .tno-barra-passos, .tno-painel-cab { flex-wrap: wrap; height: auto; min-height: 42px; padding-block: 6px; }
  .tno .tno-mini { width: 44px; height: 44px; }
  .tno .tno-trilho button { height: 44px; border-radius: 22px; }
  .tno-trilho { border-radius: 24px; }
  .tno .tno-bloco-cab .tno-btn { min-height: 44px; }
  .tno-bloco-cab { height: auto; }
  .tno-passo[data-nivel="0"], .tno-passo[data-nivel="1"], .tno-todo { grid-template-columns: 16px minmax(0, 1fr) auto; height: auto; min-height: 56px; row-gap: 0; }
  .tno-passo[data-nivel="1"] { padding-left: 32px; }
  .tno-passo .tno-hora { grid-column: 2; grid-row: 2; width: auto; }
  .tno-passo .tno-icone { grid-column: 1; grid-row: 1; }
  .tno-passo .tno-frase { grid-column: 2 / 4; grid-row: 1; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; white-space: normal; }
  .tno-passo .tno-duracao { grid-column: 3; grid-row: 2; }
  .tno-passo .tno-fim { grid-column: 3; grid-row: 1; }
  .tno-passo .tno-fim:empty, .tno-passo .tno-filete, .tno-passo .tno-barra { display: none; }
}
```

Ícones (`tela.js`, linhas 9 a 11), todos em `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`:

```
resposta <path d="M2.5 3.5h11v7.2h-6L4.6 13v-2.3H2.5z"/>
leu      <path d="M4 1.8h5.2L12 4.6v9.6H4zM6.2 7.4h3.6M6.2 10h3.6"/>
editou   <path d="M2.8 13.2l.6-2.7 7-7 2.1 2.1-7 7z"/>
criou    <path d="M4 1.8h5.2L12 4.6v9.6H4zM8 7v4M6 9h4"/>
rodou    <path d="M2.6 4.4 6 7.8l-3.4 3.4M7.6 11.6h5.6"/>
buscou   <circle cx="7" cy="7" r="4.2"/><path d="m10.2 10.2 3.2 3.2"/>     (também a lupa; frase "procurou")
falhou   <path d="m4 4 8 8M12 4l-8 8"/>
tudo     <circle cx="8" cy="8" r="5.6"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/>
outro    <circle cx="8" cy="8" r="2.4"/>
proximo  <path d="M8 2.6v9.6M4 8.6l4 4 4-4"/>                              (botão "Ir ao próximo erro")
```

Tipo do ícone: com erro, falhou; `kind` modelo, resposta; frase leu, editou, criou, buscou; rodou e rodouComando, rodou; procurou, buscou; o resto, outro.

## Armadilhas
- `globals.css` tem `pre { margin: 4px 0; background; padding: 6px }` e `button[aria-pressed="true"]`, `button[aria-selected="true"]`: por isso os resets acima.
- 5 linhas a 1272 × 649 contam com a fileira de botões (agente com contexto). Sem contexto não há fileira e cabem 6: é o certo (R-3). Os testes usam contexto; a folha 3 já faz o mesmo em TNO-2 e TNO-3 (`comContexto`). Não force 5.
- Aplique `ajustes.patch` depois da folha 3 (provado: aplica limpo sobre o `trace-na-ordem.spec.ts` dela, com deslocamento de 3 linhas). Em `trace-casos-raros.spec.ts` (TCR-3), acrescente `await page.getByRole("button", { name: "Buscar nos passos" }).click();` antes do `searchbox` ... `.fill("npm test")`.
- A folha 3 mexe nos mesmos componentes (lista grande, "Com erro N", "Mostrar passos anteriores"): leia o código dela antes e preserve.
- `next build` confere os tipos dos testes: com o teste unitário sem o módulo, o eval_2 fica vermelho no build.

## Context
Testes desta folha (em `~/.local/state/obs-153/trace-acabamento/`): novos `tests/e2e/trace-acabamento.spec.ts` (TAC-1 a TAC-7, cena de `trace-na-ordem-cena.ts`), `tests/unit/duracao-do-passo.spec.ts` (DP-1 a DP-3), `tests/fixtures/idioma/traces-acabamento.json` (8 chaves). Ajustados (`ajustes.patch`): `trace-na-ordem` (TNO-4: nomes curtos; TNO-9: abre a lupa), `trace-cabecalho` (TC-1: especialista curto), `trace-barra-filtros` (TBF-1: o alvo é a lupa), `trace-painel-io` (TP-1: o painel não repete o modelo).

Provado em 24/12 sobre `origin/painel-v1` 709ae15c (sem a folha 3), com protótipo descartável nunca commitado.

## Sem prova
- Tokens e custo por passo no alto do painel ("39.609 tokens · ≈ US$ 0,0035" no anexo I): `PassoDoTrace` não tem esses campos e nenhuma rota muda nesta folha. O resumo diz só "passo i de N · duração". Fica como lacuna do R-27, para o supervisor decidir se vira folha de servidor.
- "Com erro N" (folha 3), os dados reais e o desenho com as duas folhas juntas (conferir depois do merge da 3).

## Goal
A página de um trace tem o desenho da amostra aprovada, peça por peça, com o papel em maiúsculas e o modelo curto em negrito.

## Mensagens esperadas na base
Medidas em `painel-v1` 709ae15c, com os testes e o patch aplicados:
- eval_1: `tsc` para em `TS2307: Cannot find module '../../src/lib/duracao-do-passo'`. No vitest: a suíte `duracao-do-passo` não carrega e `idioma.spec` falha em "traces-acabamento.json: baixo".
- eval_2: o `next build` falha pelo mesmo `TS2307`.
- e2e com o teste unitário fora (só para ver o motivo): 7 de 7 vermelhas. TAC-1 "✓ concluído"; TAC-2 faixa de 30 px e não 42; TAC-3 linha não é grade de 13 px; TAC-4 não há `painel-cab`; TAC-5 `pre` com fundo e respiro; TAC-6 mais de um dado cortado; TAC-7 frase em uma linha.
- Com o protótipo: typecheck limpo, 39 unitários verdes, TAC 7 de 7, `trace-na-ordem` e medidas 22 de 22, e cabeçalho, painel-io, barra-filtros, ate-o-span e barra-e-menu verdes (59 de 61 numa rodada; as 2 eram TNO-2 e TNO-3 sem contexto na cena, verdes com ele). TAC em série: 78 s de e2e, fora o build.

## Rótulos
- texto novo (traces.json): "baixo", "médio", "alto", "muito alto", "máximo", "passo {n} de {total}", "Especialista", "Temperatura".
- texto que sai do alto do painel: o nome do modelo.

## Bordas
- entrada: esforço desconhecido ou ausente e especialista ausente mantêm o texto de hoje; nome de "Quem pediu" muito longo (tests/e2e/trace-acabamento.spec.ts)
- legado: trace sem temperatura diz "não registrada", como hoje (tests/e2e/trace-cabecalho.spec.ts)
- colisao: n/a — só estilo e texto; a troca rápida de passo segue coberta pelo TNO-14
- tempo: passo de 34 ms diz "0,1 s"; 12 s sem casa (tests/unit/duracao-do-passo.spec.ts)
- falha: n/a — nenhuma rota nem tratamento de falha muda
- real: n/a — conferência manual do supervisor na prévia, inclusive o JUIZ com JSON

## Success Criteria

```bash
# eval_1: tipos, a duração do passo, idioma e proibições de src (sem tela)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/duracao-do-passo.spec.ts tests/unit/linhas-do-bloco.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2
}
# eval_2: o desenho na tela (1272x649 a 1,5 claro e escuro, 984x662, 390x844), com o build e a trava do e2e
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build >/dev/null 2>&1 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-acabamento.spec.ts
}
```

Os demais arquivos de trace (na-ordem, medidas, casos-raros, cabeçalho, painel-io, barra-filtros, ate-o-span, barra-e-menu) rodam na conferência final.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, duração do passo, tabelas de idioma e proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-11, B-17]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "o desenho aprovado na tela, peça por peça (e2e, com build e trava)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15, B-16, B-17]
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
  required_tools: [git, bash, node]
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
- supervisor: Lina | agentspec:architect:genai-architect
- worker: Teca | especialista-telas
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
