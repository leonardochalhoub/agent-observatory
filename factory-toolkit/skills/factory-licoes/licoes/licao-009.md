# Lição didática 009

- Spec de "falha não vira sucesso" cobre também o erro da compensação (rollback,
  apagar o arquivo novo, apagar o antigo): o que o sistema faz e registra quando
  ela mesma falha, com teste. O juiz reprova `await` que ignora `error`.
- Vale para **cada** chamada que compensa, não só a primeira que o spec cita: antes de assinar, `grep -n`
  por desfazer, rollback e apagar no stub, e um Behavior com teste por chamada (destino da resposta e
  registro só com ids). contexto de exemplo, aceite do convite (<data>): o spec cobria a compensação do `used_by`;
  o executor ignorou o retorno do desfazer depois de o `createUser` falhar (convite preso como usado, sem
  registro). A revisão antes do aceite achou, e virou o `-c2`.
- Worker despachado não encerra o turno com o `cvg loop` rodando: o processo do
  worker sai e ninguém vê o fim. Espere em chamadas bloqueantes repetidas.

