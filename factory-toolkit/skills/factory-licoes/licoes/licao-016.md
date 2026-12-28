# Lição didática 016

- Juiz que só reprova é sinal para calibrar o juiz e o spec, não só o código.
- Bloqueia: duplicar, perder ou alterar dado/valor/data, segurança, pedido do dono não atendido.
  Redação do spec, estilo e caso fora do pedido viram `obs`.
- Na 1ª reprovação, chame um 2º juiz de outra família (`/gemini` ou `/grok`) no mesmo diff e spec.
  O achado bloqueia se um teste o reproduz ou se os dois juízes o confirmam; senão vira `obs`,
  registrado no PR com o motivo. Achado reproduzido nunca é descartado por voto.
- Cada falso bloqueio vira lição e ajuste do critério.

