# SPEC_FRONTEND_PAINEL_V1: front-end do agent-observatory nos moldes do Caixa Forte

Data: 2026-12-15. Item 62. Substitui a T7 da `SPEC_RESTANTE_PAINEL_V1.md`. A T6 (julgamento único e PR final) vem depois desta.

- Pedido do dono (14/12): "deixar todo o site bonito, profissional e funcional, nos moldes do Caixa Forte. Do jeito que está agora está muito feio, muito mal feito."
- Fonte da direção visual: resposta do bot Designer (15/12), que mediu a prévia a 1440 e a 390 px e leu o caixa-forte-app.
- Escopo: só front-end. Nenhuma mudança de dado, API, ingestão ou cálculo. Se uma tela pede um dado que a API não dá, a folha para e reporta; não inventa.

## 1. O que está errado hoje (medido pelo Designer)
- A fonte é system-ui. O fundo é branco chapado. O menu são links azuis sublinhados. Não há cartões, e a tela de execução fica colada em x=0.
- O FinOps rola na horizontal: scrollWidth é 1545 a 1440 px e 1375 a 390 px, porque o select "Projeto" estoura a largura.
- A 390 px:
  - o grafo sobrepõe cartões e corta texto;
  - os botões de zoom ficam por cima do primeiro cartão.
- "Carregando…" e "reconectando…" aparecem em texto solto, sem esqueleto e sem ação.
- Pendências que já existiam:
  - E-UI: três zonas a 1440 e folha inferior a 390;
  - E-ARCH: ponta de seta e retorno tracejado (desenho quase pronto em `grafo-c2.patch`);
  - o gesto de toque e Enter no nó abre o cartão e não leva ao painel.

## 2. Linguagem visual (copiar os valores do Caixa Forte, não as classes)
O painel usa CSS simples (`src/app/globals.css`), sem Tailwind, e assim continua. Os tokens do caixa-forte-app viram CSS variables com os mesmos nomes. Os componentes usam só `var(--...)`; nenhuma cor fica fixa em componente.

- **Fonte do Caixa Forte:** `app/globals.css`, `app/layout.tsx`, `components/ui/{card,badge,button,input,select}.tsx` e `components/theme-*.tsx`.
- **Cores, tema claro:**
  - página `--color-canvas #dcdce0`, cartões `--color-subtle #fff`, borda `#71717a`, muted `#3f3f46`, texto preto;
  - income `#14532d`, expense `#7f1d1d`, warn `#b45309`.
- **Cores, tema escuro:**
  - canvas `#09090b`, subtle `#18181b`, borda `#27272a`;
  - muted `#a1a1aa`, body `#d4d4d8`, strong `#e4e4e7`, ink `#fafafa`;
  - income `#22c55e`, expense `#ef4444`, warn `#fbbf24`.
- **Gráficos:** `--chart-1..8` nos dois temas, com os valores do Caixa Forte. As quatro séries do FinOps passam a usar `var(--chart-N)`.
- **Fonte:**
  - Geist Sans e Geist Mono por `next/font/google`, que baixa no build e serve local;
  - números e custos em `tabular-nums`;
  - IDs, caminhos e branches em Geist Mono.
- **Forma:**
  - raio de 4, 6 e 8 px;
  - sombra só `shadow-sm`;
  - escala de espaço de 4 px;
  - cartão com padding 16 (compacto) ou 24;
  - página com largura máxima de cerca de 1280 e margem lateral de 16 (390 px) a 24 (1440 px).
- **Controles:**
  - botões com 32 px de altura na barra;
  - foco com anel de 2 px (`--color-strong`) e offset de 2;
  - variantes secondary, outline e ghost;
  - selos com `ring-1` interno.
- **Títulos de seção:** text-sm, peso médio, cor muted.
- **Estado por forma e texto, nunca só por cor:**
  - concluído: ● e texto;
  - falhou: ✕, texto e cor expense;
  - rodando: ▶, texto e cor income;
  - "sem dado" ou "não registrado": muted e itálico.
- **Movimento:** nenhuma animação nem transição. Esqueleto em cor sólida.

## 3. Regras do dono que continuam valendo
- Grafo:
  - de cima para baixo: juiz acima do supervisor, supervisor acima dos workers, sub-workers abaixo;
  - botões de zoom e de centralizar.
- Juiz sozinho não aparece. Nó sem dado não aparece. Não há dado duplicado.
- **Passar o mouse num nó da arquitetura mostra custo, tokens e tempo do agente.** Isto é pedido do dono e fica, mesmo com o cartão flutuante saindo do clique (ver 4.C).
- Todo gráfico começa com o eixo y em 0.
- Sem dado mostra "não registrado" ou "sem dado", nunca 0 nem valor presumido.
- Custos em US$ com 2 casas.
- Listas e tabelas:
  - mostram até 30 itens; o resto fica em `<details>` fechado com "Mais N itens";
  - o total é a soma de todos os itens.
- Só dados fictícios em teste, fixture e screenshot no git. O painel roda só em 127.0.0.1.

## 4. Telas (ordem do Designer: A, H, E, B, C, D, F, G)
### A. Casca e navegação (todas as telas)
- Barra superior:
  - 48 px, em subtle, com borda inferior;
  - marca à esquerda;
  - abas Execuções, FinOps e Ingestão como botões ghost, com `aria-current="page"` e sublinhado de 2 px na aba atual;
  - Tema à direita.
- Abaixo de 900 px, a barra vira uma linha com rolagem horizontal só dela.
- O conteúdo fica em cartões sobre o canvas, com a largura máxima e as margens da seção 2.

### H. Estados globais
- Um componente único `Estado`, com as variantes vazio, carregando e erro, usado em todas as telas:
  - vazio: frase curta e uma ação (por exemplo, "Limpar filtros");
  - carregando: linhas de esqueleto sólidas, sem animação;
  - erro: mensagem e botão "Tentar de novo".
- "reconectando…" nunca aparece sozinho. Vira um aviso discreto no cabeçalho, com o botão.

### E. FinOps
- Filtros num cartão:
  - períodos como grupo de botões com `aria-pressed`;
  - datas e projeto na mesma linha, que quebra em duas a 390 px;
  - nada estoura a largura.
- 4 KPIs em cartões (custo, tokens, chamadas, agentes), com número grande tabular.
- Avisos de qualidade num cartão com ⚠, texto curto e detalhe recolhível.
- Gráfico:
  - y começa em 0;
  - balão por barra;
  - legenda como botões;
  - altura de 240;
  - cores `var(--chart-N)`.
- A tabela abaixo do gráfico segue a regra de 30 itens.
- A página não rola na horizontal.

### B. Execuções, lista
- Cartões compactos de 3 linhas:
  - nome;
  - projeto curto e fonte;
  - selos de workers, acima de 200k e status.
- Data e custo à direita. O item aberto tem borda strong.
- Busca e filtros num bloco acima.
- Mostra 30 itens; o resto fica em `<details>`.
- Estados:
  - vazio: "Nenhuma execução neste filtro", com "Limpar filtros";
  - carregando: 6 linhas de esqueleto.

### C. Execução, cabeçalho e grafo
- Cabeçalho num cartão:
  - título, projeto e tempo;
  - "1 supervisor · N workers · N juízes";
  - total e custo.
- O grafo fica num cartão:
  - altura: viewport menos o cabeçalho, com mínimo de 440 px a 1440 e de 360 px a 390.
- Nós:
  - mesma largura (232 px);
  - altura medida pelo conteúdo e passada ao dagre;
  - nunca sobrepostos;
  - texto nunca cortado.
- Supervisor com borda strong e o rótulo SUPERVISOR. Juiz com o selo "Juiz · tipo".
- E-ARCH:
  - ponta de seta em toda aresta;
  - retorno tracejado;
  - legenda fixa num canto que não cobre nó;
  - partir de `grafo-c2.patch`.
- A 390 px:
  - o padrão é uma lista em árvore (supervisor e filhos recuados);
  - o grafo abre por um botão;
  - zoom e centralizar nunca cobrem um nó.
- Estados:
  - vazio: "Esta execução não delegou a ninguém";
  - erro: mensagem e "Tentar de novo".
- Gesto (decisão do Designer, ajustada à regra do dono):
  - **Mouse:**
    - passar o mouse destaca o nó e suas ligações e mostra um balão pequeno com custo, tokens e tempo (regra do dono), sem botões dentro;
    - clicar abre o painel de detalhe.
  - **Toque:**
    - um toque abre o detalhe direto, como folha inferior;
    - não há cartão intermediário;
    - num grupo recolhido, um toque expande e um toque no filho abre.
  - **Teclado:**
    - os nós seguem a ordem do Tab, pai antes dos filhos;
    - Enter ou Espaço abre o detalhe;
    - o foco vai para o título do painel (`tabindex=-1`);
    - o painel rola (overflow-y auto, altura máxima da viewport);
    - Esc fecha e devolve o foco ao nó.
  - O cartão flutuante que hoje abre no clique deixa de existir. O resumo do agente fica no nó e no balão do mouse.
  - Nada do cartão de hoje se perde. Modelo, esforço, temperatura, custo, tokens, tempo e contexto vão para a face do nó, agora com altura medida, ou para o balão. Desde a T5, o esforço só aparece no cartão.

### D. Painel de detalhe
- A 1440 px:
  - coluna de 380 px à direita;
  - cabeçalho fixo com nome, selos e Fechar;
  - abas Decisões, Tokens, Pensamento e Passos;
  - só o corpo rola.
- A 390 px:
  - folha inferior com `role="dialog"` e `aria-modal`;
  - alça no topo;
  - 70 vh de altura;
  - fecha com Esc, com Fechar ou arrastando.
- As abas usam `role="tablist"` e mudam com as setas do teclado.

### F. Tabela de agentes
- Colunas na ordem que o dono já pediu.
- Cabeçalho e primeira coluna fixos. A rolagem fica só dentro da tabela.
- Números à direita.
- A linha mostra foco visível, e Enter abre o detalhe.
- O selo ">200k" usa a cor warn e leva texto.

### G. Ingestão
- 4 KPIs em cartões.
- Tabela de problemas com 30 itens e o resto recolhível.
- Vazio: "Nenhuma linha ignorada", com ✓.

### Layout geral (E-UI)
- A 1440 px, três zonas:
  - lista de 280 a 320 px;
  - centro flexível;
  - detalhe de 380 px.
- A 390 px: uma coluna, com o detalhe em folha inferior.

## 5. Critérios de aceite (viram evals; Playwright e `@axe-core/playwright`, já instalados)
Medidos em 1440 e 390 px, nos temas claro e escuro, em todas as telas: Execuções, execução com grafo, Tabela, Linha do tempo, detalhe, FinOps e Ingestão.

- **Largura:** `document.documentElement.scrollWidth <= innerWidth`.
- **Contraste:** axe-core com 0 violações de `color-contrast`. Texto ≥ 4,5:1; texto grande e borda de controle ≥ 3:1.
- **Tipografia:**
  - a fonte computada do body é Geist;
  - o corpo tem ≥ 14 px;
  - nenhum texto visível fica abaixo de 12 px a 390.
- **Toque:** alvos ≥ 44×44 px a 390 e ≥ 24×24 a 1440.
- **Foco:**
  - todo elemento interativo mostra um anel de ≥ 2 px com contraste ≥ 3:1;
  - a ordem do Tab segue a tela: menu, filtros, lista, grafo ou tabela, detalhe;
  - nenhum foco fica preso;
  - Esc fecha e devolve o foco à origem.
- **Grafo:**
  - a interseção dos retângulos de quaisquer dois nós é 0;
  - em todo nó, `scrollHeight <= clientHeight`;
  - toda aresta tem marcador de seta;
  - o retorno é tracejado;
  - zoom, centralizar e legenda não cobrem nó.
- **Gesto:**
  - um clique abre o painel uma vez;
  - o foco fica dentro do painel;
  - o corpo do painel rola;
  - Esc devolve o foco ao nó;
  - um toque abre;
  - passar o mouse mostra custo, tokens e tempo sem abrir o painel.
- **Movimento:** nenhum `animation-name` nem `transition-duration` computado diferente de none ou 0.
- **Estados:** cada tela tem teste de vazio, carregando e erro, com texto e botão. "não registrado" e "sem dado" nunca viram 0.
- **Listas:** até 30 itens visíveis, `<details>` fechado com a contagem, e o total igual à soma.
- **Cor:**
  - status reconhecível em escala de cinza, por ícone e texto;
  - eixo y em 0;
  - custo com 2 casas;
  - nenhuma cor fixa em `src/components` (grep por `#[0-9a-f]{3,6}` e `rgb(` fora de globals.css = 0).
- **Tema:** claro e escuro passam os mesmos testes.

Um teste transversal novo, `tests/e2e/visual-geral.spec.ts`, cobre largura, contraste, fonte, movimento e cor fixa em todas as telas. Ele nasce vermelho na F1 e cada tarefa deixa verde a parte das suas telas. A lista de telas cobertas cresce por tarefa, para que o eval de cada folha falhe no início.

## 6. Tarefas (um supervisor por vez; folhas S; executor Haiku 5.5)
| Tarefa | Telas | Folhas sugeridas | Tipo |
|---|---|---|---|
| F1 | A e H | tokens, fonte e tema; barra e navegação; componente Estado em todas as telas; `visual-geral` com a casca | B |
| F2 | E e G | filtros sem estouro; KPIs e avisos; gráfico com `var(--chart-N)` e tabela; Ingestão | B (gráfico: carregar a skill dataviz) |
| F3 | B e cabeçalho de C | cartões da lista e filtros; cabeçalho da execução com estados | B |
| F4 | C (grafo) | layout medido sem sobreposição; E-ARCH (seta, tracejado, legenda); gesto e balão do mouse; árvore a 390 | C (xhigh) |
| F5 | D, F e E-UI | painel em coluna e folha inferior; abas pelo teclado; Tabela fixa e Enter; três zonas | B |

Pronto da spec:
- os 3 e2e completos seguidos ficam verdes, E-UI e E-ARCH incluídos;
- screenshots das 7 telas, a 1440 e a 390, nos dois temas, com dados fictícios em `~/.local/share/obs-shots/F*`;
- o dono confere no Windows.

## 7. Mudança de processo para esta spec (lição do tempo gasto até a T5)
Até a T5, cada folha levou cerca de 1 h. Metade foi conferência: duas suítes e2e completas por folha.

Nesta spec:
- **Conferência por folha:**
  - typecheck;
  - unidade;
  - evals da folha;
  - e2e só dos arquivos das telas que a folha tocou, mais `visual-geral`.
- **E2e completo:**
  - uma vez no fim de cada tarefa (F1 a F5), antes do `worker_done`, contra a base daquela tarefa;
  - uma regressão achada ali vira uma folha de correção na mesma tarefa.
- O resto da seção 3 da `SPEC_RESTANTE_PAINEL_V1.md` continua valendo: cadeado, base por SHA, evals que falham no início, sem juiz, prévia e dados.
