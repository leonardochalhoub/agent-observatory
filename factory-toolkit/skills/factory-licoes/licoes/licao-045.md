# Lição didática 045

- **Argumento do `playwright test` é regex, não glob:** `'tests/e2e/grafo*.spec.ts'` rodou só 36 testes e parecia verde. Use `"tests/e2e/(grafo|cartao|balao)"`.
- **A suíte da área vale um comando, não um arquivo por vez:** agrupe os testes com um padrão de seleção para reduzir esperas sob `flock`. A suíte completa do protótipo disputa o cadeado com evals; rode-a quando nenhum loop estiver ativo.
- **Eval do loop:** ele pode rodar em mais de uma etapa do ciclo. Mantenha evals curtos e deixe guardas pesadas para a conferência final.
- **Caminho principal do pedido pode estar errado:** leia o código antes de declarar `touches_paths` (as zonas da execução estavam em `RunTabs.tsx` e `globals.css`, não em `Runs.tsx`). O aviso "S com 3 caminhos de escrita" é só aviso: o veredito foi DELEGATE nas 5 folhas que o tiveram.
- **Fixture do repositório não exercita o limite do defeito:** reproduza com fixture "porte da 77" por `page.route` (clones do último nó) e deixe a fixture grande de guarda. Fixture com mais de 30 linhas vira duas tabelas (`Capped`/`<details>`): use até 27 clones nos testes de cabeçalho e rolagem.
- **Critério que a base já cumpre não é alvo:** o `bottom ≤ innerHeight` da Tabela já passava (`max-height: 70vh`); o alvo foi a sobra abaixo do contêiner (≤ 40 px) e o resto virou guarda no mesmo arquivo. Meça a base antes de escrever o critério.
- **Medir linha de texto:** a altura do `td` é a da linha. Use `Range.selectNodeContents(td).getClientRects()` (tops distintos) para "1 linha" e, para `line-clamp`, deixe o resto da linha em `nowrap`.
- **Dado exibido que muda de formato conflita com as varreduras de proveniência:** `procedencia.spec.ts` tem varreduras próprias (regex `VALUE`, `[title]` inline) além do `screenText` do `app.ts`, e o NS-2 exige `title="Fonte"` no número. `git grep` de `dateTime(` e `[title]` em `tests/` antes de assinar; migre no spec.
- **Spec novo entra no `npm run build` (typecheck inclui `tests/`):** rode `npm run typecheck` com o teste copiado no worktree da folha antes do bind (o protótipo, construído antes do spec, não pegou `offsetHeight` em `SVGElement`).
- **`bind.sh` já faz o contrato** (spec, assina, `ciclo_preflight`, `cvg bind`, guarda) e leva cerca de 4 min: rode em segundo plano e não encadeie um segundo `bind` (duplica o contrato). Preflight recusa com "fabrica-uso fora do origin/main": `git -C <clone isolado> checkout --detach origin/main`.
- **Várias chamadas `sleep` na mesma resposta rodam em paralelo** e voltam juntas, sem esperar: espere com uma chamada por vez, até 119 s (acima de 120 s o comando vai para segundo plano).
- **Parâmetro novo com default igual ao limite antigo muda toda largura:** `porFileira = PER_ROW` cortou os juízes de 12 para 6 por fileira em 1600 e 1920 px. Opcional `undefined` = comportamento de hoje, com guarda no eval_2.
- **Altura igual por fileira no grafo:** meça a altura natural (conteúdo + moldura), nunca o `offsetHeight` do invólucro, e refaça a medida da moldura quando o grafo abre; o `firstElementChild` do invólucro do React Flow é o `Handle`.
- **Reinício da Orca mata o `cvg loop` e a liquidação:** o código verde sobrevive em `task/<slug>`; rode só o aceite (remova o worktree do loop, `git switch task/<slug>`, `folha.py aceite`). `PARADO` durante a espera do cadeado ou da conferência é falso alarme (regra 10).
- **`contexto de exemplo` VB-1 (CPU < 5%) falha sob carga de build e e2e:** rode sozinho; passando, registre no relatório.

