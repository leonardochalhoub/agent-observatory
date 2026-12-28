# Lição didática 053
- Teste de foco por teclado: percorra o `Tab` (teto de 60 paradas por tela) e meça no navegador `outline`/`box-shadow` ≥ 2 px, contraste 3:1 contra o fundo do pai (se `outline-offset >= 0`) ou do próprio elemento (anel dentro), e elemento visível e na viewport. Medir contra o fundo do próprio botão `aria-pressed` dá contraste 1.00 (falso vermelho). A 1ª parada pode devolver `body` enquanto a tela monta: tente de novo antes de dar a tela por sem foco.
- Antes de "corrigir" um anel que falta, procure o teste antigo que o exige no lugar atual (aqui `contexto de exemplo` LD-5 e `visual-geral` V8: anel na linha inteira da lista). O protótipo que removia a exceção deixou 2 e2e vermelhos; o teste novo passou a medir o mesmo elemento que eles.
- `input[type="date"]` não casa `:focus-visible` (o foco cai nos segmentos internos): use `:focus-within` na regra global de foco.
- Axe geral sem baseline acusa violação que já existe na base (`aria-conditional-attr` nos Passos); use o color-contrast do V7 ou compare com a base.
- Critério de "0 s" vem do texto mostrado (`Math.round(ms / 1000)`): 1 a 499 ms viram "0 s". Teste antigo que usava 1 ms para provar mínimo de 2 px migra para 500 ms entre irmãos grandes.
- `[pedido: "..."]` do spec tem de ser substring literal do Pedido, sem aspas internas (`\"0 s\"` quebra o preflight com `B-n sem [pedido: ...]`).
- Espera: uma chamada de `sleep` por vez (em paralelo não espera) e `timeout` < 120 s; `folha.py aceite` fora do `fundo` também sai 75 e se repete. Loop e aceite: `PARADO` na liquidação foi falso alarme de novo.
- **Estimativa:** modele separadamente a execução da folha e a conferência da área; não generalize durações de uma rodada específica.

