# Lição didática 060

- **A prova com fixtures sintéticas complementa os testes unitários.** Para integrações, cubra resolução de aliases e imports no runtime, tipos de buffers, resolução de URLs, execução dos passos intermediários e nomes de variáveis de ambiente. Use banco temporário e credenciais fictícias; inclua `npm run build` no eval de módulos importados pela interface.
- **Eval com pasta nova leva `test -f <arquivo>` na frente**, senão `vitest run` de pasta inexistente mais testes antigos passa na base e o loop sai `NO_OP`. O marcador de grep do eval não pode já existir no arquivo (`grep -q dono` casava um comentário): use um nome que só a mudança cria (`VAGAS_USER_ID`, `passou_filtros: 0`). Aspas dentro do eval quebram o JSON do Validation Card: evite `"` no comando.
- **`folha.py fundo` com `--de-novo` só na primeira chamada do ciclo.** Repetir `--de-novo` ao esperar reinicia o loop e cria duas branches `loop/*`; a segunda dá `branch task/... already exists` e `BLOCKED` com o código verde. Se acontecer, remova worktree e branches `loop/*` e rode `aceite` na `task/<slug>`.
- **`touches_paths` tem de existir na assinatura:** folha que edita um arquivo criado por outra (`app/app/page.tsx`) só é assinada depois da outra aceita.
- **Regra de produto que o executor pode errar vai com teste de contrato do supervisor**, commitado antes do bind, em `touches_paths`, com "NÃO edite" no Context (etapa de exemplo09c: modalidade de vaga de ATS). Falha na base pelo motivo certo é a prova.
- **Dependência de pacote entra antes do bind** (`pdfjs-dist`, `@anthropic-ai/sdk`, `imapflow`), e `AGENTS.md` gerado pelo `next dev` vai para o `.gitignore` do fixture.
- **Passos de coleta rodam em ordem alfabética:** o nome do arquivo é contrato (`nota-triagem.ts` entre `curriculo.ts` e `pacote.ts`); o teste confere a ordem.

