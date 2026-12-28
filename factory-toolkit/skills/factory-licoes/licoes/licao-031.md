# Lição didática 031

- O c1 parou em `STALLED` (2 falhas iguais): o README estava certo, mas o PNG do QR code não existia. O shell
  do executor no `cvg loop` pedia aprovação para quase todo comando, então o `python` que gera a imagem não
  rodou, e o `Write` não grava binário.
- **Regra:** arquivo binário (imagem, PNG, JPG, PDF, fonte) é feito pelo supervisor antes do bind, conferido
  (ex.: QR decodificado na URL exata) e commitado junto do spec como fixture (`git add -f` se o padrão for
  ignorado). Ele entra em `touches_paths`, nunca em `creates_paths`. O executor do loop só edita texto.
- O eval continua conferindo o binário (existe, formato, conteúdo), para o aceite em checkout limpo.

