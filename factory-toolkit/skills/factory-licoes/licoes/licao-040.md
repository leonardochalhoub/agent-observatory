# Lição didática 040

Toda alteração de produto, inclusive uma mudança somente de banco de dados, precisa de Task-Spec assinado antes da implementação. Cercas de arquivos ou proteções do executor não substituem o contrato.

Para uma mudança de banco, declare a migration e os testes de integração no escopo. Valide em banco local recriado a partir das migrations do checkout, para que o resultado não dependa do estado incremental da máquina. O teste precisa confirmar que os casos esperados foram executados e aprovados.

Se uma mudança já ocorreu sem contrato, trate-a como retroativa de forma explícita e siga o fluxo de aceite documentado. Avalie uma unidade por vez em branch descartável; integre somente os commits aceitos e resolva conflitos preservando registros que são append-only.
