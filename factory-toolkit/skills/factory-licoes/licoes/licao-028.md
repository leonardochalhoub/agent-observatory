# Lição didática 028

- **Proibido** reordenar, rebasear, emendar ou fazer squash de commit depois do bind ou de um veredito. Um
  worker moveu testes nascidos de achados do juiz para antes do bind, como se fossem eval original.
  Teste de achado é commit novo, por cima. `folha.py juiz`/`aceite` recusam se um commit julgado saiu do
  HEAD ou se há commit local com data de autor mais nova que o bind antes dele. Recusou: `git reflog` e
  `git reset --keep <commit julgado>`; não apague o estado da folha.
- A mediana de folhas curtas deu 9,8 min e parou no limite uma folha de 24 min. Agora 10 (XS) e 20 (S)
  são piso: a mediana só sobe a estimativa. Não edite o estado para ganhar tempo.
- Gerador de specs não reescreve pasta de spec já publicada: um programa reescreveu dois arquivos da folha anterior, e só o sha256 mostrou (<data>). Confira o sha256 antes e depois de gerar.

