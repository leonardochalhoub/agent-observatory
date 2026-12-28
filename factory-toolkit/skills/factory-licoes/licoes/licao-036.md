# Lição didática 036

- O c1 do e-mail de convite saiu `ACCEPTED=1` em 1 iteração, mas a captura no Chromium mostrou o botão com
  `min-height:44px` somado ao padding (68 px, texto no topo) e faltavam título e rodapé do wireframe. O contrato só
  tinha regex sobre o HTML (cores, metas, escape) e não via altura nem item do wireframe que ninguém listou.
- **Regra:** folha que gera HTML para gente ver (e-mail, tela) tem a implementação honesta renderizada pelo
  supervisor no Chromium do dev-env **antes de assinar**, conferida item a item contra o wireframe; o que a captura
  mostra vira Behavior e teste (ex.: botão sem `min-height` somado a padding, título, rodapé). Depois do loop, a
  captura da saída do executor é conferida **antes** do `aceite`; defeito visto ali abre o `-c2`, nunca merge.
- Captura ou medida só vale depois que o servidor novo subiu: o servidor de prévia troca de versão até 90 s depois do merge, e uma foto antes mostra a versão velha. Confira a hora em que o processo nasceu (`ps -eo lstart,args | grep next-server`) (<data>).

