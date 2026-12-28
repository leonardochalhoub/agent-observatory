# Lição didática 080

- **Atualização do motor:** um laço que copia ferramentas no início pode continuar usando a versão anterior após uma atualização. Atualize os clones de uso antes de iniciar novos laços e remova a cópia temporária no encerramento.
  direto do clone, então ele só podia avançar sem laço nenhum em projeto nenhum, e sempre havia um.
- **Conserto:** `folha.py fundo … cvg loop` copia `.agents`, `agentes`, `bin` e `skills` para a pasta do laço ao começar
  (14 MB, 0,1 s) e apaga a cópia no fim. Atualize `<clone isolado>` e `<clone isolado>` logo depois de cada merge.
- **Quem não tem cópia:** o aceite e a entrega leem do clone e levam de 1 a 3 minutos. Espere por eles.
- **Todo projeto parte da principal:** o `preflight` recusa projeto com skill da Factory copiada, com `engines:` ou
  `subagent_defaults:` no catálogo, sem `.claude/rules/limites.md` com a base comum, ou com um dos dois clones atrasado.
- **Ao escrever uma regra nova de `preflight`:** rode-a antes na versão publicada de cada projeto. Aqui, cinco passaram, e
  o único recusado tinha mesmo motores próprios no catálogo.
- **Prova isolada:** confirme em clone descartável que o laço usa a cópia do motor e remove a cópia temporária ao terminar.
