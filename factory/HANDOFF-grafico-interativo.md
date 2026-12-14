# Handoff: folha 21 (grafico-interativo), fatia 1

Branch `leaf-grafico-interativo`, a partir de `origin/painel-v1` (8a10bc1). Nada mergeado; sem Task-Spec assinado; sem PR.

## Feito neste worker
- `tests/e2e/grafico-interativo.spec.ts`: GI-1 hover (séries ligadas + total + valor da linha da tabela), GI-2 clique na barra filtra o dia (De = Até, nenhuma pílula ativa), GI-3 legenda liga/desliga (Y começa em 0), GI-4 todas desligadas ("Nenhuma série ligada" e religar), GI-5 custo antes de tokens. Escrito antes do código, ainda não rodado contra a árvore: o vermelho esperado está em todos os cinco.
- `tests/e2e/app.ts`: `TOOLTIP` passa a casar só tooltip visível; `noChartPopups` deixa de exigir ausência de tooltip (regra nova do dono), tira o tooltip da comparação de texto e continua exigindo ausência de balão nativo (`title`). Quem usa: `procedencia.spec.ts` (finops), `finops.spec.ts` e `tempo.spec.ts` via `expectCharts`.
- Paleta validada com `scripts/validate_palette.js` (skill dataviz): as quatro cores atuais da FinOps (`#2a78d6`, `#eb6834`, `#1baf7a`, `#7a68d8`) passam no claro, com WARN de contraste (aqua 2.82:1, laranja/aqua sem 3:1) coberto pela tabela de cada gráfico. Não foram trocadas. Modo escuro não validado com essas cores; a paleta de referência escura (`#338ced`, `#e76624`, `#00a888`, `#9887ef`) passa sem WARN, se o dono quiser trocar.

## Falta (ordem)
1. Task-Spec curto `cvg/tasks/T-20261214-grafico-interativo.md` com Behavior GI-1..GI-5 (acima), Bordas (U n/a: a URL só entra na fatia seguinte; B n/a: nada é lido do banco antigo; V: todas desligadas; D: o dia do clique vem da chave do balde, já em São Paulo; S: balde sem dado não vira zero, e o tooltip mostra "sem dado").
2. Rodar o e2e novo contra a árvore atual e confirmar vermelho (tooltip e legenda ausentes). Build antes do teste.
3. Implementação pelo `cvg loop` com Haiku: `--model claude-haiku-5-5 --effort high --verify --judge codex`. Só mexer em `src/components/Finops.tsx` e `src/app/globals.css` (classe para legenda desligada, `aria-pressed="false"` com opacidade).
4. Juiz Codex, aceite, PR para `painel-v1`, merge só com UPHELD, prévia (`obs-previa`, 4400), Windows.

## Fatias seguintes (Task-Specs pequenos, não entram nesta)
- `grafico-url`: o dia e a série desligada na URL, com os 6 casos de parâmetro (ausente, vazio, malformado, inexistente, de outro tipo, fora da lista).
- Folha 10 (lista-30) ainda não está em `painel-v1` como pré-requisito formal; o componente `Capped` já limita a 30 linhas nas tabelas da FinOps, então não bloqueia.

## Riscos já vistos
- O tooltip do Recharts fica no DOM como `.recharts-tooltip-wrapper` com visibilidade oculta; por isso os helpers passam a checar `:visible`.
- Clique: usei `.recharts-bar-rectangle` do gráfico de custo (uma barra por balde). Confirmar no Recharts 3.11.3 se o clique chega ao `Bar` ou precisa do `onClick` do gráfico.
