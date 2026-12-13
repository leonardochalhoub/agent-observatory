# Gramática de comando no spec sem os redirecionamentos

**O que houve:** o spec da trava listava os separadores de comando, mas não redirecionamentos nem palavras do shell; a implementação passou nos gates e deixava `codex exec< prompt.txt` passar aos 200k.
**Evidência:** `cvg loop` do `trava-contexto` de 2026-12-13, passe 1, `CHECK_VERIFY=REFUTED` pelo codex.
**Regra proposta:** eval de analisador de comando cobre redirecionamento colado e separado, heredoc, herestring, substituição e palavras do shell, nos dois sentidos (bloqueia e libera).
