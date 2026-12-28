# Lição didática 063

- **Evidência:** registre a relação entre executor e supervisor no momento da criação. Se o vínculo não puder ser provado por uma fonte determinística, deixe o campo ausente; modelo não declarado também deve permanecer explícito como desconhecido.
- **Regra do dono:** o supervisor recebe a tarefa → workers especialistas → sub-workers especialistas (que podem chamar outros especialistas). Nenhum agente solto, nenhum worker sem especialista declarado.
- **Determinístico:** `folha.py fundo` recusa `cvg loop` sem `CVG_CLAUDE_AGENT` no ambiente (exit 2, nada começa). `fim` grava `supervisor_sessao` só com as variáveis que existem (`CLAUDE_CODE_SESSION_ID`, `ORCA_AGENT_SESSION_ID`); `fundo` grava em cada folha aberta a entrada do executor (`pasta`, `branch`, `modelo`, `esforco`, `especialista`, `sessao`), com a chave `pasta`: repetir o comando não duplica.
- **Prova, não suposição:** o executor só entra com a linha `isolation: worktree <pasta> (branch <branch>)` do log do loop. `sessao` é o `.jsonl` mais recente em `<clone isolado><pasta codificada>/`. Sem prova, o campo fica ausente ou `null`; segredo e texto de mensagem nunca entram no registro.
- **Teste:** `bin/test_registro_liga.py` (classe `Registro`) e o restante de `bin/test_folha.py` seguem verdes.

