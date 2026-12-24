---
id: T-20261222-aprendeu-causas
title: "Desempenho: cada causa diz quanto custou, se já tem lição, se o erro voltou, e abre as tarefas"
titulo: "Desempenho: a visão Causas com custo, lição e volta"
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
  - src/components/DesempenhoCausas.tsx
  - src/components/desempenho-causas.css
  - tests/e2e/desempenho-causas.spec.ts
  - tests/e2e/desempenho-causas-acabamento.spec.ts
  - tests/e2e/desempenho-causas-cena.ts
  - tests/e2e/aprendeu-causas.spec.ts
  - tests/e2e/aprendeu-cena.ts
  - src/server/desempenho.ts
  - tests/unit/desempenho-aprendeu.spec.ts
creates_paths: []
source_note: "F18a aprendeu-causas"
created: 2026-12-24T07:07:07Z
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
accepted_at: 2026-12-24T08:25:26Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/aprendeu-causas.spec.ts
    - tests/e2e/aprendeu-cena.ts
    - tests/e2e/desempenho-causas.spec.ts
    - tests/e2e/desempenho-causas-acabamento.spec.ts
    - tests/e2e/desempenho-causas-cena.ts
    - tests/unit/desempenho-aprendeu.spec.ts
signed_off: true
signed_off_by: supervisor:Isabel
signed_off_at: 2026-12-24T07:16:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2fcc2f3d6a81c35aa0093b2241becba2fb5b2d49969821bb4a084d98b9d8f41b
accepted_tier: 1
accepted_attempt_id: eb1f2409-c276-4854-9bed-b40e4256bace
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2fcc2f3d6a81c35aa0093b2241becba2fb5b2d49969821bb4a084d98b9d8f41b
acceptance_record_digest: sha256:f070261cfb61f0b878dbe239d84a21063bedcd548d7ca967a65189d331850f16
---
Papel: worker Lia | especialista-telas.

# Desempenho, visão Causas: custo, lição e volta de cada causa, a caixa de 246 px e o desenho da amostra (folha 3, aprendeu-causas)

## Pedido do dono
"vamos analisar todas as tarefas e as causas das demoras" (23/12, chat do Tech Lead). "A aba Performance precisa ser mais útil [...], porque as lições serão aprendidas via loop da dark factory. Ali precisa estar o suprassumo das informações sobre essas melhorias" (24/12, chat do Professor). "o dashboard main page deve caber na minha tela, sem barra de rolagem" (23/12, chat do Professor). "eu quero todas ao vivo, com opção de pausar" (23/12, chat do Tech Lead).

Origem completa: `SPEC_F73_ABA_APRENDEU.md` (v1), R-6 e R-7, critérios A-6 e A-7 (o que cabe à visão Causas), anexo D (medidas de Causas), anexo G (bordas), e a amostra aprovada (`~/.local/state/professor/270/tela.css` e `tela.js`, seção de Causas).

## Context
- A folha 1 (`aprendeu-dados`, já no branch `task/aprendeu-dados`) entrega, em `src/server/desempenho.ts`, `LinhaCausa.licao` (`leitura`, `com`, `de`, `desde`, `antesPct`, `depoisPct`; `null` quando a causa não tem lição) e `numeros.comparadas` e `numeros.base`. A resposta de `GET /api/desempenho` não muda nesta folha.
- Os textos desta visão já existem em `src/i18n/desempenho.json` (conferido: "A máquina estava cheia.", "Custou", "Parte", "Lição", "sem lição", "voltou em {n} de {m}", "cedo para dizer", "não voltou", "ajudou", "Barras de 0 a {max}.", "Custo: só as {n} tarefas estimadas antes de começar. Lição: todas as que vieram depois dela.", "Custo: as {n} tarefas comparadas, com estimativas feitas depois. Lição: todas as que vieram depois dela.", "Ver todas ({n})", "Ver menos", "Sem explicação", "Minutos sem registro.", "Por que demorou", "Abrir tarefas de {causa}", "Fechar tarefas de {causa}", "{n} tarefa", "{n} tarefas"). Esta folha não cria texto novo.
- A cena inventada é `tests/e2e/aprendeu-cena.ts` (no branch da folha 2, em `~/.local/state/obs-270/draft-tela/e2e/aprendeu-cena.ts`). Ela tem 8 causas e o "Sem explicação" (15 min), com a lição de pior leitura de cada causa.

## Dependências da folha 2 (`aprendeu-tela`, Desempenho.tsx)
Esta folha não toca `Desempenho.tsx`, o trilho, a faixa nem as Lições. Ela precisa que a folha 2 faça o seguinte, e os testes desta folha dependem disso:
- Props novas e opcionais: `comparadas?: number; base?: Resposta["numeros"]["base"]`. Sem elas (a folha 2 ainda não entrou), a nota usa `comparadas` 0 e `base` "antes"; a folha 2 as passa por spread `{...{ comparadas, base }}`, o que não quebra o tsc de nenhum lado. `linhasDasCausas` continua exportada de `DesempenhoCausas.tsx`, com a mesma assinatura.
- Trilho: a contagem de Causas é `linhas.length` (inclui "Sem explicação"), como hoje. O endereço `?visao=causas` abre a visão (já existe hoje).
- Faixa: `[data-testid=pesa-causa]` abre Causas com a causa da primeira linha aberta em `aberta`, sem mudar a URL além de `visao=causas`. Esta folha, ao montar, põe o foco na seta da causa aberta.
- `[data-testid=visao-causas]`, `[data-testid=pesa-causa]` e `footer` (o `Rodape.tsx`) existem como estão.
- `NOME_DA_CAUSA` continua exportada de `Desempenho.tsx`. `EXPLICA_CAUSA` e `estreito` deixam de ser usados aqui; a folha 2 remove o que ficar sem uso.

## Behavior
- **B-1** — Cada causa mostra o nome, a frase de `DIZ_DA_CAUSA`, o custo (`curto` dos minutos), a parte do tempo a mais (`int`, em %), as tarefas (contagem), a lição de pior leitura com o selo, e a seta. A causa sem lição diz "sem lição". A linha "Sem explicação" vai por último, com "—" no lugar da lição. [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-2** — "voltou em N de M" é `licao.com` e `licao.de` (o depois da lição de pior leitura). Leituras: "voltou em N de M" para `voltou`, "não voltou" para `nao-voltou`, "cedo para dizer" para `cedo` e "ajudou" para `ajudou`. A ordem das causas é a que a resposta dá (minutos, do maior ao menor; empate na ordem de `CAUSAS`). A tela não reordena causas. [pedido: "Ali precisa estar o suprassumo das informações sobre essas melhorias"]
- **B-3** — Clicar na linha (em qualquer parte dela) ou na seta abre a lista das tarefas daquela causa, da que mais custou à que menos (empate pelo número da tarefa). Cada tarefa é um link para `/desempenho?tarefa=<n>` (sem `visao`), com os minutos dela. A soma dos minutos da lista é o custo da causa. Uma linha aberta por vez. A seta é o botão de verdade (`aria-expanded`, com o nome "Abrir tarefas de {causa}" ou "Fechar tarefas de {causa}"). Esc, com a lista aberta, fecha e devolve o foco à seta. [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-4** — As barras partem de zero e usam a mesma escala em todas as linhas: a escala é o custo da primeira causa (a maior). Ela aparece no cabeçalho ("0" e o máximo) a 1272 e a 984, e em "Barras de 0 a {max}." no pé a 390. [pedido: "Ali precisa estar o suprassumo das informações sobre essas melhorias"]
- **B-5** — São mostradas 4 linhas. Abaixo, "Ver todas ({n})", com `n` = número de linhas incluindo "Sem explicação". Com "Ver todas" aberto, o botão diz "Ver menos". Se a causa aberta vier de fora e estiver fora das 4 primeiras, a visão abre com todas. [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-6** — A 1272 × 649, a caixa de Causas tem 246 px de altura, o rodapé fica em y 600, e a página não rola. A 984 × 662 e a 390 × 844 nada rola para o lado. As medidas do anexo D valem com 2 px de tolerância por peça. [pedido: "o dashboard main page deve caber na minha tela, sem barra de rolagem"]
- **B-7** — O texto tem contraste de 4,5:1 ou mais sobre o fundo da caixa, no tema claro (medido). Os textos têm a mesma altura nos três idiomas (pt, es, en) a 1272. [pedido: "o dashboard main page deve caber na minha tela, sem barra de rolagem"]
- **B-8** — Com a faixa aberta, Causas abre com a primeira causa aberta e o foco na seta dela (o foco é posto ao montar a visão). [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-9** — Sem nenhuma causa e sem "Sem explicação", a visão mostra o bloco de vazio de hoje ("Nada passou do previsto." e "Quando passar, a causa aparece aqui com os minutos."). Com só "Sem explicação", a visão mostra uma linha, sem vazio. [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-10** — Na lista de lições da rota (fora desta visão, mas que a Causas mostra pela lição de pior leitura), a ordem é: pior leitura (voltou, cedo, nao-voltou, ajudou); depois mais `depois.com`; depois mais `depois.de`; por fim a data mais antiga. Os minutos somados não entram na ordem. [pedido: "vamos analisar todas as tarefas e as causas das demoras"]

## Medidas (anexo D, Causas; x, y, largura × altura, em px; tolerância de 2 px por peça)
Derivação: o anexo não dá o `y` da caixa de Causas em 1272; ela usa o da caixa de Lições (314), porque o trilho é o mesmo. Os `x` das colunas saem do recuo de 18 px de cada lado da amostra (`.ap-rec`) e do vão do anexo; a conta está em "Contas".

**1272 × 649 (deviceScaleFactor 1.5)**
- M-C1 Caixa: x 24, y 314, 1224 × 246; borda 1 px; raio 12.
- M-C2 Cabeçalho: y 315, h 28 (12/16, 500, muted).
- M-C3 Linhas: quatro de 45 px (y 343, 388, 433, 478), contando a linha de baixo.
- M-C4 Pé: y 523, h 36 (com o "Ver todas").
- M-C5 Colunas, x e largura: Causa 43 / 250; Custou 313 / 96; Parte 429 / 48; barra 497 / 442; Lição 959 / 226; seta 1205 / 24, com o botão de 18 px centrado (x 1208). Vão de 20 px. Recuo de 18 px de cada lado.
- M-C6 Barra: x 497, largura 358, altura 8, raio 4; a contagem "N tarefas" fica à direita, 70 px, com vão de 14 px.
- M-C7 Rodapé: y 600, h 49 (M15 da folha 2).

**984 × 662**
- M-C8 Caixa: x 24, y 420, 936 × 255; cabeçalho de 28 (y 421); quatro linhas de 45 (y 449, 494, 539, 584); pé de 45 (y 629).
- M-C9 Colunas, x e largura: Causa 43 / 220; Custou 277 / 84; Parte 375 / 40; barra 429 / 304; Lição 747 / 160; seta 921 / 20 (botão de 18 px, x 922). Vão de 14 px. Barra com 220 px de trilho (304 menos 14 e 70).
- M-C10 Rodapé: y 689 (anexo D).

**390 × 844**
- M-C11 Caixa: x 16, y 720, 358 × 543; sem cabeçalho (oculto); quatro linhas de 109 px; pé de 105 px.
- M-C12 Linha (390): recuo 12 / 14. Linha 1: nome, custo (à direita) e seta (24 px). Linha 2: barra e contagem. Linha 3: lição à esquerda (x 31) e parte à direita (borda direita em x 359), com "do tempo a mais" no fim da parte, em 13 px.
- M-C13 Rodapé: h 133 (anexo D).

**Fontes e cores (amostra `tela.css`, não dadas no anexo D)**
- Nome 14/18, 600, ink; DIZ (frase da causa) 12/16, muted; custo 14, 600, ink; parte 14, body; contagem 13, body; selo com 24 de altura, 12/16, 600; seta 18; cabeçalho 12/16, 500, muted; pé 12/16, muted; "Ver todas" 13, 600, ink, com 28 de altura mínima.
- Cores só por `var(--...)`: `--color-subtle` (fundo), `--color-border`, `--fio` (linhas), `--aberta` (linha aberta), `--trilho` e `--tom-3` (barra), `--color-muted`, `--color-ink`, `--color-body`, `--passou` (selo "voltou"). Nenhuma cor fixa em `.ts` ou `.tsx`.

## Contas dos testes (todo número de teste sai daqui)
Cena: `CAUSAS` e `TAREFAS` de `aprendeu-cena.ts`. Minutos por causa, somando a lista de tarefas (`TAREFAS[].causas`):
- vaga 124 = 78 (312) + 34 (305) + 12 (309). Texto: "2 h 4 min".
- preparo 100 = 60 (298) + 40 (320). Texto: "1 h 40 min".
- escopo 60 = 60 (316). Texto: "1 h".
- testes 58 = 46 (305) + 12 (312). Texto: "58 min".
- codigo 49 = 18 (301) + 31 (320). Texto: "49 min".
- parada 38 = 12 (301) + 26 (298). Texto: "38 min".
- juiz 6 = 6 (309). Texto: "6 min".
- ferramenta 3 = 3 (312). Texto: "3 min".
- Sem explicação 15 = 12 (298) + 3 (309). Texto: "15 min".
- Total do tempo a mais: 124 + 100 + 60 + 58 + 49 + 38 + 6 + 3 + 15 = 453 (é `minutosAcima`).

Parte = minutos / 453, arredondada: vaga 27%, preparo 22%, escopo 13%, testes 13%, codigo 11%, parada 8%, juiz 1%, ferramenta 1%, Sem explicação 3%.

Lição de pior leitura de cada causa (`CAUSA_LICAO` da cena, com o depois):
- vaga: LICOES[0], voltou, depois 2 de 9 → "voltou em 2 de 9" (a outra, LICOES[1], é cedo).
- preparo: LICOES[6], voltou, depois 2 de 14 → "voltou em 2 de 14" (LICOES[7] também volta, mas com 1 de 9: perde por ter menos tarefas depois).
- escopo: LICOES[4], voltou, depois 1 de 6 → "voltou em 1 de 6".
- testes: LICOES[2], não voltou, depois 0 de 17 → "não voltou" (LICOES[3] é ajudou, pior no ranking).
- codigo: LICOES[9], não voltou, depois 0 de 18 → "não voltou".
- parada: LICOES[11], voltou, depois 2 de 10 → "voltou em 2 de 10".
- juiz: LICOES[5], cedo, depois 0 de 2 → "cedo para dizer".
- ferramenta: sem lição → "sem lição".
- Sem explicação: "—".

Barras (escala 124, a primeira causa): vaga 100%; preparo 100/124 = 80,6%; escopo 48,4%; testes 46,8%; codigo 39,5%; parada 30,6%; juiz 4,8%; ferramenta 2,4%; Sem explicação 15/124 = 12,1%. Largura da barra = percentual da trilha de 358 (1272) ou de 220 (984).

Ver todas: 8 causas mais "Sem explicação" = 9 linhas. Com 4 linhas de início, o botão diz "Ver todas (9)".

Lista da vaga, na ordem de minutos: 312 "Trocar o texto do botão de compra" 1 h 18 min; 305 "Lista de pedidos mostra quem está entregando" 34 min; 309 "Endereço completa sozinho pelo CEP" 12 min. Soma 124.

Lista do "Sem explicação": 298 "Aviso de estoque baixo chega no celular" 12 min, depois 309 com 3 min.

Altura de 390: 4 × 109 = 436; pé 105; caixa 436 + 105 + 2 = 543 (anexo). Trilho de Causas em 390 tem 44 px (sem filtros), em y 666; caixa em 666 + 44 + 10 = 720.

Altura de 984: cabeçalho 28 + 4 × 45 + pé 45 + borda 2 = 255 (anexo). Caixa em 420, rodapé em 420 + 255 + 14 = 689.

Altura de 1272: cabeçalho 28 + 4 × 45 + pé 36 + borda 2 = 246. Caixa em 314, até 560; rodapé em 600.

Contraste: medido com a fórmula WCAG (luminância relativa), entre a cor computada do texto e a do fundo da caixa, no tema claro. Mínimo 4,5.

## Armadilhas
- A barra é relativa à primeira causa, não a cada linha: quem escreve o cálculo com o máximo de cada linha quebra B-4.
- Números: contagem com `int` de `format.ts`; minutos com `curto` de `lib/indicadores` (o formato "2 h 4 min" é o da amostra). Nenhum número escrito à mão.
- "Sem explicação" nunca é causa para a faixa e vai sempre por último, com "—" na lição.
- Causas não reordena: a ordem da resposta é a da tela (B-2).
- Esta visão é só leitura: o `aberta` e o "Ver todas" vivem no componente ou no pai; nada grava no servidor.
- Nenhum `setInterval` novo. A atualização ao vivo é da folha 2 (`useLiveCalmo`).
- Não use `Date.now()` nem `new Date()` no componente; o relógio vem da resposta.
- Nada de `dangerouslySetInnerHTML`. Nada de `EXPLICA_CAUSA` nem `estreito` nesta visão (folha 2 remove o que ficar sem uso).
- O foco ao montar é posto só uma vez (ao montar), para não roubar foco de quem clica.
- A seta é o botão de verdade. A linha tem `onClick` só na `div`; a seta não tem `onClick` próprio, senão um clique abre e fecha de novo.

## Textos
Nenhum texto novo. Todos os usados existem em `src/i18n/desempenho.json` ou `principal.json` (conferido). Os nomes das causas são `NOME_DA_CAUSA` (já exportado). As frases de cada causa são `DIZ_DA_CAUSA`, que esta folha define como `Record<Causa, Chave>` com as frases já existentes. "Sem explicação" usa "Minutos sem registro." como frase.

## Arquivos
Produto (a folha toca): `src/components/DesempenhoCausas.tsx` (props novas: `comparadas`, `base`; `licao` em `LinhaDaCausa`), `src/components/desempenho-causas.css` (regras de Causas; sai o CSS de tabela antigo).
Não tocar: `Desempenho.tsx`, `desempenho.css`, `DesempenhoLicoes.tsx`, `DesempenhoCiclo.tsx`, `src/i18n/*`, `src/server/*`.

Testes novos: `tests/e2e/aprendeu-causas.spec.ts` (AC-1 a AC-9).
Testes que mudam (`testes.patch`, sem `desempenho-acertos.spec.ts`: a folha 3 não o toca): `tests/e2e/desempenho-causas.spec.ts` (DC-2, DC-3; DC-1 vira PG-4 e a faixa e o link de DC-2 viram PG-5), `tests/e2e/desempenho-causas-acabamento.spec.ts` (DC-A1, DC-A2; a parte de Tarefas abre `?visao=tarefas`), `tests/e2e/desempenho-causas-cena.ts` (ganha `ciclo`, `pedidoEntrega`, `licao` em cada causa, e as lições no formato novo).
Cena: `tests/e2e/aprendeu-cena.ts` é cópia sem mudança de `~/.local/state/obs-270/draft-tela/e2e/aprendeu-cena.ts` (em `draft-causas/e2e/`) e vai em creates_paths.
Fora desta folha: `tests/fixtures/idioma/desempenho.arquivos` (a folha 2 já põe `DesempenhoCiclo.tsx`; esta folha não cria arquivo novo de tela; se o `DesempenhoCausas.tsx` já estiver na lista, fica).

## Classes e testids que a prova usa
- `section.desempenho-caixa.dc-causas`: a caixa. Dentro, `h2.sr-only` com "Por que demorou" (só para leitor de tela; não ocupa altura).
- `.dc-cab` (cabeçalho, 28 px; some a 390), com `.dc-escala` contendo dois `span`: "0" e o máximo.
- `[data-causa="<causa>"]` (uma `div` por causa, inclusive `nada`), com `.dc-linha` dentro (45 px, `onClick` da linha).
- Dentro de `.dc-linha`, nesta ordem: `.dc-nome` (com `b` e `small`), `.dc-custou` (com `b`), `.dc-parte`, `.dc-tempo` (com `.dc-barra` que tem `i` como preenchimento, e `.dc-n` com a contagem), `.dc-lic` (com `.dc-selo[data-leitura]` ou `b` "sem lição" ou o texto "—"), `.dc-seta` (`button` de 18 px, `aria-expanded`, com `svg` de 14 px dentro).
- `ul.dc-lista[data-detalhe="<causa>"]` (só quando aberta), com `li` que tem `a` (link), `i` e `span` (minutos).
- `[data-testid=causas-todas]`: o botão "Ver todas (n)" / "Ver menos", dentro de `.dc-pe`; `.dc-pe > span` é a nota, com `.dc-cel` ("Barras de 0 a {max}.", só a 390).
- `footer`: o `Rodape.tsx` da folha 2 (M15, M25).
- `.desempenho-vazio`: o bloco de vazio de hoje (sem mudança de texto).
- Cores: `.desempenho-caixa` (fundo `--color-subtle`), `.dc-cab`, `.dc-nome small`, `.dc-pe > span`, `.dc-n`, `.dc-parte` e `.dc-nome b` são medidos no contraste.

## Rótulos
Uma linha por rótulo que sai desta folha (o `conferencia.py` procura cada um nos e2e). O título "O que a Factory aprendeu" sai da visão Lições (folha 2); esta folha só tira o que a visão Causas deixa de mostrar.
- O que a Factory aprendeu
- Tempo perdido
- Exemplo
- Só as tarefas comparadas que passaram do previsto. Cada minuto a mais entra numa causa só.

## Laço e fechamento
- O laço (eval_2 com `-g "AC-|DC-2|DC-3|DC-A1|DC-A2"`) roda SEM a folha 2 e sem depender dela: só os casos AC- e DC- acima, e só medidas relativas à caixa (largura e altura da caixa, offsets das linhas e do pé a partir do topo da caixa, colunas e barra, sem rolagem lateral).
- No fechamento, depois da folha 2, rodam os casos PG-: PG-1 e PG-2 (y absolutos da caixa em 314, 420 e 720, o rodapé em y 600 e 689, a altura do rodapé em 390 e a página sem rolagem), PG-3 e PG-5 (a faixa `pesa-causa` abre a causa e foca a seta, e o link da tarefa), PG-4 (trilho, endereço e Lições como padrão) e PG-6 (a nota com `comparadas` e `base`).
- Dependências de elemento só da folha 2 nos casos AC- e DC-: nenhuma. `footer` (Rodape.tsx, no layout) e `?visao=causas` e `visao-<chave>` já existem hoje. `pesa-causa`, `licao-filtro-*` e `causas-todas` ficam só em PG- ou são desta folha.

## Goal
Quem abre Causas vê, em uma tela de 1272 × 649 sem rolagem, cada causa com o que custou, se já tem lição, se o erro voltou e as tarefas que a formam, nos três idiomas e nos dois temas.

## Onde mexer (arquivo e função)
1. `src/server/desempenho.ts`, função `tabelaDeLicoes`: o `.sort` das lições (hoje perto da linha 402) ordena por pior leitura, depois `b.depois.com - a.depois.com`, depois `b.depois.de - a.depois.de`, depois `desde` mais antigo (B-10). Sai o `custo` que só servia a esse sort (perto da linha 380).
2. `tests/unit/desempenho-aprendeu.spec.ts`: um caso novo no fim do arquivo, "ordem das lições: pior leitura, depois mais com, depois mais de, desde mais antigo (B-10, anexo B)". É um caso novo; nenhum teste existente muda.

## Bordas
- entrada: visão Causas sem nenhuma causa mostra o vazio de hoje; `?visao=causas` abre Causas (AC-9, eval_2).
- legado: causa com duas lições mostra a de pior leitura ("voltou em 2 de 14" em preparo, não a de 1 de 9); causa sem lição diz "sem lição" (AC-2, eval_2).
- colisao: duas causas com o mesmo tempo ficam na ordem recebida, sem reordenar (AC-8, eval_2).
- tempo: causa cedo (depois com 0 de 2) diz "cedo para dizer", sem percentual (AC-2, eval_2).
- falha: sem causa e com "Sem explicação" só, a visão mostra uma linha, com "—" e sem vazio (AC-9, eval_2).
- real: n/a — a prova usa a cena inventada; a conta do painel real é da conferência da Professora (`confere.py`), fora deste contrato, porque o repositório é público.

## Success Criteria

```bash
# eval_1: typecheck, a regra de cor e de número (static), a tabela de textos (idioma) e a ordem das lições (B-10, arquivo sozinho); até 2 min
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/desempenho-aprendeu.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a visão Causas no navegador (1272 com escala de 1,5, 984, 390, idiomas e os antigos que mudam); até 3 min de navegador
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/aprendeu-causas.spec.ts tests/e2e/desempenho-causas.spec.ts tests/e2e/desempenho-causas-acabamento.spec.ts -g "AC-|DC-2|DC-3|DC-A1|DC-A2" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a regra de cor e de número (static), a tabela de textos (idioma) e a ordem das lições da rota (unidade, arquivo sozinho)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-7, B-10]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a visão Causas a 1272 com escala de 1,5, a 984 e a 390, as contas da cena, a faixa que abre a causa, os textos nos três idiomas e os antigos que mudam (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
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
- supervisor: Isabel | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha (o caso novo de B-10 é acrescentado, não editado)
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes existentes (o caso novo de B-10 em `tests/unit/desempenho-aprendeu.spec.ts` é a exceção)

## Open Questions
(none)
