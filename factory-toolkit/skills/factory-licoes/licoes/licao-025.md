# Lição didática 025

- **Recibos de aceite:** mantenha o recibo novo fora da branch de produto quando o fluxo assim exigir. Se um recibo antigo foi comitado, substitua-o por um commit posterior em vez de reescrever histórico compartilhado.
- **Falha fechada:** quando o recibo ou o estado da árvore não corresponde ao esperado, interrompa o aceite com instrução para repetir a validação. Não tente compensar removendo recibos automaticamente.
- **Reversões:** evite reverter recibos em sequência sobre uma branch que continua mudando. Modele a reconciliação como operação explícita, testada para conflitos e falhas intermediárias.
