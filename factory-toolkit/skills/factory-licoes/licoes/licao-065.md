# Lição didática 065

- **`## Do-Not-Touch` nunca cita arquivo de `touches_paths`** (nem o teste do eval): o gate de blast radius lê todo caminho da seção como proibido e barra um eval verde (`changed do-not-touch path`). Escreva "os testes existentes" sem caminho.
- **Meça a cobertura da regra de ligação** com contagens agregadas e sem expor registros. Compare critérios de associação e considere a janela entre iniciar o loop e o nascimento do executor; lançamentos por scripts auxiliares precisam da mesma associação explícita.
- **Tirar uma linha sintética da lista sobe a contagem de soltos no mesmo recorte** (300 mais recentes: 167 → 281): o denominador é fixo. Diga isso no relatório; não prometa "menos de 10%" sem medir por causa.
- **E2E contradito só aparece no protótipo com build** (`cp -al node_modules`; link simbólico o Turbopack recusa): a unidade passou 459/459 e o `grafo-tela` quebrou. Rode a área no protótipo antes de assinar e migre a asserção no spec.
- **Folha S aceita no máximo 2 caminhos de escrita, o teste novo conta:** função nova entra no arquivo existente. `- tempo: n/a` precisa de ` — motivo`. `cvg tasks dod` com `DOD=GAPS` não carimba e o commit/preflight ainda passam: confira `DOD=COMPLETE` e `TIER=1` antes de commitar.
- **`bind` e `fundo` na mesma chamada estouram o timeout externo** (o `fundo` sai com 143, o loop segue): bind numa chamada, `fundo` noutra, e repita o `fundo` para esperar.
- **A prévia reinicia devagar com SSE aberto:** o `systemctl stop` espera o SIGKILL (~90 s); o `previa.sh` só termina depois. Não rode o e2e junto com o build da prévia.
- **Anote o pai do executor no nascimento, no ponto único por onde todo agente passa** (`eng_parse_args` do `_engine_lib.sh`; linha em `<clone isolado>`), nunca no fim e por um caminho: scripts auxiliares que chamam o `cvg loop` deixaram 261 executores soltos. O ambiente do supervisor é herdado. Pai = `CLAUDE_CODE_SESSION_ID` (id do transcript) antes do `ORCA_AGENT_SESSION_ID`.
- **Script auxiliar chama `folha.py`, nunca o `cvg loop` direto.** A derivação do painel só roda com dado novo: registro novo entra no hash `derived_config` (`ingest.ts`); campo novo na página da lista exige tirar o campo antes do hash golden e tolerar a ausência nos e2e que interceptam `/api/runs`.

