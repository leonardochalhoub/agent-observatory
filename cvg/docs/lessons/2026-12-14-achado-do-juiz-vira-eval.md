# Achado do juiz vira eval antes do ciclo novo

**O que houve:** o ciclo 1 (`T-20261214-trava-so-aviso`) fechou com o eval verde, e o juiz Codex reprovou: acima de 200k, chamadas seguidas na mesma faixa de 10k perdiam o aviso. O ciclo 2 foi aberto só com a correção, sem eval que falhasse no código atual; o loop saiu `NO_OP` ("already green on arrival — nothing to do") e nada foi alterado.
**Evidência:** commits `6abb620` (spec c2 sem eval novo) e `ca65e93` (bind); a linha `NO_OP` está no log do `fundo`. Depois, `3f8762a` acrescentou `eval_4`, caixa-preta que falha no código atual, e o loop assentou com `ACCEPTED=1` (`4746bb9`).
**Regra:** todo achado confirmado do juiz vira um eval que falha no código atual, antes de reabrir o loop. Se o loop sai `NO_OP` com "already green on arrival", o eval não cobre o achado: conserte o eval, não aceite. Eval caixa-preta (roda o script de fora) pega o achado mesmo sem tocar na suíte de testes.
