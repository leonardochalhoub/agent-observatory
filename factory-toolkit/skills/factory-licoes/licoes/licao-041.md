# Lição didática 041

- **Eval do loop não pode depender de `.next`.** Se um teste de integração sobe `next start`, garanta que o eval execute `npm run build` antes ou exclua esse teste. Antes de assinar, rode cada arquivo do eval em checkout limpo ou confira seus imports.
- **O eval terminal tem de conter o teste que falha na base.** `cvg tasks gate` recusa eval terminal que já passa no ponto de partida: coloque o teste-alvo também no eval_2, não só no eval_1.
- **Teste de tempo que já passa na base não prova a folha.** Some uma medida estrutural que falha na base (linhas lidas do banco por um proxy de `db.raw`, número de chamadas de uma função mockada). Guardas que passam na base (hash dos números, "tudo igual") ficam no mesmo arquivo do teste-alvo.
- **Perfil antes de otimizar.** Use `node --cpu-prof` e atribua o tempo de `rows` ao chamador para distinguir SQL por execução de custo de serialização. Perfis da prévia também ajudam a separar o custo de derivação do de ingestão. Meça em uma cópia com sessões sintéticas e compare com uma fixture parada.
- **Cache em memória do ingest** (por banco) precisa de invalidação por assinatura do cursor (`count`, `sum(offset)`, `sum(size)`): testes antigos apagam o cursor e reingerem com o mesmo `Db`. O stamp do arquivo se tira ANTES da leitura.
- **CPU da prévia:** pegue só o `next-server` cujo `/proc/<pid>/cwd` é `obs-previa` (o `pgrep next-server` pega os dos evals dos loops). `pkill -f` num comando Bash casa o próprio comando e mata o shell (rc 144): mate por PID.

