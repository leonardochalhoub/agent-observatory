# Lição didática 037

Cada folha levava cerca de 1 h; metade era conferência. Gates em `bin/`: `bind_guard.py`, `conferencia.py`,
`folha.py` (piso, uso limpo, previa pelo DOM). O que não é gate:

- **Todo B-n tem teste citado** no Validation Card, e a lista B-n → teste vai no spec antes do bind.
- **Eval:** falha na base antes do bind (rc != 0; "ALL evals already pass" é parada: `bind_guard.py`).
  Arquivo de teste novo roda sozinho, `test -f <arq> &&` (vitest/playwright com vários arquivos sai 0 se
  um existir). Teste vermelho na base nunca entra no eval, exceto o alvo da folha.
- **Eval de versão compara com a base da folha, não com a `origin/main` móvel** (contexto de exemplo etapa de exemplodoc-cnpj-cpf,
  <data>): o eval de lock e rodapé usava `git diff origin/main`; outro worker mergeou uma dependência nova
  entre o bind e o aceite e o aceite deu `EVAL_FAILED` (25 linhas no lock). Diff contra
  `git merge-base HEAD origin/main`; da `origin/main` só se exige a versão acima, sem fixar o número.
- **Mergeou a `main` com dependência nova: `npm ci` antes do loop.** O loop copia o `node_modules` do
  checkout; velho, o typecheck parou `STALLED` (mesma folha, c2). Confira `npm ls --depth=0` limpo.
- **Eval com `next build`** (contexto de exemplo etapa de exemplotipos-banco, <data>): o `gate --stamp` recusou por shellcheck
  (SC2015, `A && B || C`; use `if ! A || ! B; then ...; fi`) e o build regravou `next-env.d.ts`, rastreado.
  Rode `shellcheck -s bash` no Success Criteria antes de assinar; o eval restaura o arquivo
  (`npm run build; rc=$?; git checkout -q -- next-env.d.ts; exit "$rc"`). Lição nova depois do aceite
  entra só depois do `fim` (ele recusa arquivo fora do commit aceito).
  Onde `next-env.d.ts` **não é versionado** (confira com `git ls-files next-env.d.ts`), o checkout falha e, sob
  `set -e`, derruba o eval com os testes verdes: escreva `git checkout -q -- next-env.d.ts 2>/dev/null || true`
  (contexto de exemplo catalogo-banco, <data>: 237 testes verdes, `EVAL_FAILED` e um ciclo `-c2`).
- **Não fixe SHA no eval** (envelhece): use `git merge-base HEAD origin/<base>`. Spec de folha só de teste:
  faça o merge da base ANTES do bind (depois dá `BLAST_RADIUS` no aceite); não liste `tests/` em Do-Not-Touch
  se os testes entram depois do bind. O spec exige `- juiz:` em Papéis mesmo sem juiz.
- **Rótulo ou foco que a folha muda:** o spec lista os testes que fixam forma exata e os e2e que citam o
  rótulo (`## Rótulos`, lido por `conferencia.py`); o eval os inclui. Dois contratos que se contradizem
  (ex.: "nada de custo" x coluna "Custo") são decisão de rótulo, não de código: reporte e peça re-bind.
- **Teste:** espere o elemento antes de ler o DOM; mock leva todos os campos que a regra lê; confira os valores
  da fixture antes da expectativa; instável de relógio espera evento (contador), nunca tempo, e se prova com
  carga e `--repeat-each=20`. Rode o teste no worktree mantido antes de relançar o loop.
- **Fonte de um número** é o mesmo conjunto que o número soma (handoff, `message.id` repetido).
- **Conferência por folha:** typecheck, unidade, evals e só os e2e de `conferencia.py` (+ `visual-geral`).
  O e2e completo roda uma vez no fim da tarefa, contra a base dela; regressão achada ali vira folha de
  correção. **Desde <data> a rodada completa só segura a entrega em mudança larga ou de risco (lições 086 e 088).** e2e e vitest completos sob `flock /tmp/<projeto>-e2e.lock`; o e2e da base roda uma vez por SHA
  (`/tmp/<projeto>-e2e-base/<sha>.txt`, um vermelho por linha, gravação atômica). Três rodadas completas não
  cabem numa folha S: estresse só o teste suspeito. `npm run build` num worktree novo antes do e2e.
- **Relógio:** `progresso` PARADO durante a espera do cadeado ou da conferência é falso alarme: compare com o
  limite duro. Erro do supervisor (teste meu) infla o ciclo: feche sem `--aceita` e abra folha nova com o
  código verde como base; ciclo parado não fica aberto (um relógio de 9 h foi achado). `--ha` só se preciso.
  Passe `--conferencia <min>` no `fim`: é o piso da próxima estimativa.
- **Loop:** rode em branch diferente de `task/<slug>` (em checkout, a liquidação sai BLOCKED); o aceite roda na
  task branch do ciclo (`-c2` tem sufixo) e antes remova o worktree do loop. Comentário inline na linha
  `execution_backend` do spec faz o handoff recusar. O erro do eval some do log do aceite: rode o eval num
  worktree limpo. Script de várias etapas leva `set -e`; `pkill -f`/`pgrep -f` casam com o próprio shell.
- **Git compartilhado:** `git stash apply "$sha"` com variável vazia aplica o stash do topo (de outra sessão):
  só com o SHA conferido. Spec substituído sai de `cvg/tasks` para `factory/substituidas/`.
- **Prévia:** reinício com SIGTERM não mata servidor com SSE aberto (use `systemd-run --user`); o dado conferido
  é o do DOM renderizado. Dado real tem conteúdo pessoal: nunca em PR, commit, relatório ou fixture.
- **Layout fixo:** linha nova na face de um nó estoura a altura; dado novo vai no cartão.

