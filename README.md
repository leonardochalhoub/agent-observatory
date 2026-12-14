# agent-observatory

Painel local das arquiteturas e execuções de agentes.

## Trava de contexto (Claude Code)

`hooks/context_guard.py` (só stdlib) mede o contexto pelo transcript
(`input + cache read + cache write` da última chamada) e serve de hook.

Vale só para supervisores e workers; sessão interativa (inclusive chat de bot)
não recebe nada. Reconhecimento:

- subagente: `agent_id` no payload do hook;
- worker ou supervisor despachado: a primeira mensagem do transcript começa com
  `You are working inside Orca` e contém `You are a dispatched worker`;
- executor do `cvg loop`: começa com `You are executing ONE Converge task`.

Na dúvida é sessão. Ficam sem cobertura: chat interativo que atua como
supervisor de fábrica; worker iniciado fora desses caminhos; transcript novo sem
o preâmbulo; juiz `codex`.

- A partir de 160k avisa (a cada faixa de 10k; e em todo prompt novo).
- A partir de 200k avisa que o contexto pode crescer quando necessário e nada é
  bloqueado; diz para grave HANDOFF como segurança e siga a folha.
- Nunca bloqueia agente nem ferramenta: nenhuma saída tem `permissionDecision`.
- Falha aberto.

**Não cobre:** sessões do Codex não são medidas.

Instalar: copie o script para `~/.claude/hooks/` e, em `~/.claude/settings.json`,
acrescente em `hooks.PreToolUse` (com `"matcher": "*"`) e `hooks.UserPromptSubmit`
um comando:

    "$HOME/miniconda3/envs/dev-env/bin/python" -I "$HOME/.claude/hooks/context_guard.py" --hook 2>/dev/null || true

Testes: `python -m unittest discover -s tests`
