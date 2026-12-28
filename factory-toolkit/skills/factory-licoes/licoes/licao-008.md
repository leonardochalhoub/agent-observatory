# Lição didática 008

- Gate que protege processo declara no spec o modelo de ameaça e a política de histórico antes do bind;
  o recibo vale pelo SHA selado, não por um marcador.
- O juiz lê só `## Behavior` (`verify-work.py`): não-objetivo e política que ficam em outra seção não chegam
  a ele, e ele reprova o que foi declarado fora de escopo. Escreva os dois também como `- **B-N**`.
- Validador externo real nas fixtures falha às vezes sob carga (o do task-spec acusa campo ausente que existe):
  o eval imprime o nome do teste que falhou, porque o aceite só mostra o fim.
- Guarda sobre registro de verdade procura a própria marca no conteúdo, nunca tamanho nem hora do arquivo (<data>).

