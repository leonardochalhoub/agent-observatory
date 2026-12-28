# Lição didática 035

- `creates_paths` tinha `docs/img/automate-*.jpg`. O aceite compara caminho literal: as três imagens que a
  folha criou viraram `BLAST_RADIUS` e o ciclo se perdeu. `creates_paths` e `touches_paths` levam caminhos
  exatos, um por linha, nunca curinga (`*`, `?`, `[a-z]`). `ciclo_preflight.py <spec> .` recusa com
  `CURINGA_EM_PATHS`; segmento dinâmico do Next.js inteiro (`[id]`, `[...slug]`) é caminho literal e passa.
- O dono mudou o pedido no meio da folha: abra um id novo de folha, no c1. O spec cita em `supersedes` a
  folha que substitui e traz, entre aspas, a mudança do dono. O contador de ciclo (c2, ESTACIONAR no c3)
  conta falhas do mesmo pedido, não mudanças do dono.
- O mesmo trabalho se reconhece pelo contrato, não pelo título, que muda de um ciclo para o outro: pelo nome, uma tela mostraria 6 cartões vermelhos; pelo contrato, 1. Meça a regra nos dados reais antes de construir a tela (<data>).

