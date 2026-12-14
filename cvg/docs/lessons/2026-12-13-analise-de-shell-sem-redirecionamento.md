# Gramática de comando no spec sem os redirecionamentos

**O que houve:** o spec da trava listava os separadores de comando, mas não redirecionamentos nem palavras do shell; a implementação passou nos gates e deixava `codex exec< prompt.txt` passar aos 200k.
**Evidência:** `cvg loop` do `trava-contexto` de 2026-12-13, passe 1, `CHECK_VERIFY=REFUTED` pelo codex.
**Regra proposta:** eval de analisador de comando cobre redirecionamento colado e separado, heredoc, herestring, substituição e palavras do shell, nos dois sentidos (bloqueia e libera).

**Passe 2 (mesmo leaf):** `usage` parcial virava medida 0, redirecionamento sem alvo era bloqueado e `agent_id` vazio caía no transcript do pai.
**Regra proposta:** hook que falha aberto tem eval para cada entrada parcial (campo ausente, vazio, tipo errado) e o spec declara o que fica fora da gramática.

**Passe 3:** `$(...)` cortava o comando ao meio e a exceção `HANDOFF` aceitava texto depois de qualquer `=`.
**Regra proposta:** exceção a um bloqueio é descrita pela flag e pelo prefixo exatos, com eval dos quase-iguais; o scanner trata substituição como parte da palavra.

**Desfecho:** 4 reprovações em 2 ciclos; o leaf `trava-contexto` foi estacionado (testes de Bash no commit anterior a este; código não aceito na branch local `loop/T-20261213-trava-contexto-2061155`, commit f1e7e96).
**Proposta de desenho para o leaf 2:** cobrar o limite onde o worker nasce (no comando que abre worker) ou no gate de aceite, em vez de analisar texto de comando Bash.
