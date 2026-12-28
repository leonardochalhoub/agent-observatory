Ninguém responde a pedido de aprovação durante a tentativa: comando recusado não passa na segunda vez. Exemplos tirados de 241 conversas de executor (23/12/2026).

1. Testar. Certo: o comando de teste que este pedido mostra, sem mudar nada. Se ele não mostra nenhum, não rode teste. Errado: `npm run typecheck` ou `npx vitest run`, sempre recusados.
2. Ver o que mudou. Certo: `git status --short`, direto na pasta em que você já está. Errado: `git -C /caminho status`, sempre recusado.
3. Procurar. Certo: `grep -n "texto" src/arquivo.ts`, um comando por chamada. Errado: `F=src/arquivo.ts; grep -n texto "$F"`. Com variável, 9 em cada 10 são recusados.
4. Criar arquivo. Certo: a ferramenta Write. Errado: `cat <<'EOF' > arquivo`, recusado em 7 de cada 10.
5. Mudar um trecho. Certo: Read do arquivo e depois Edit, com o trecho copiado igual e uma linha vizinha se ele se repete. Errado: trecho escrito de memória, que não é achado ou aparece mais de uma vez.
6. Ler. Certo: Read de arquivo da pasta de trabalho. Errado: Read de arquivo de fora dela, recusado. Se faltar algo de lá, diga na saída.
