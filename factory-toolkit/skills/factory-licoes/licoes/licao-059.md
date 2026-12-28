# Lição didática 059

- **Folha estacionada por teto vira folhas novas e menores, não `-c3`**: o `folha.py preflight` recusa o terceiro ciclo (`ESTACIONAR`). Escopo que não coube em S (migrar + banco + catálogo + isolamento) virou duas XS com pasta única em `creates_paths` (`lib/db/base/`, `lib/db/catalogo/`), cada uma com `## Ciclo anterior` apontando a estacionada; o c1 estacionado sai de `cvg/tasks/parked/` para `factory/substituidas/` (senão `DUAL_CREATE_COLLISION`).
- **Borda tem de bater com o fixture cercado:** confira cada borda contra o fixture e suas restrições de chave antes de assinar.
- **SQL de contraexemplo em teste precisa ser sintaticamente válido:** caso contrário, um erro de sintaxe mascara o comportamento que a checagem deveria detectar.
- **Dependência nova (`npm install`) é commit do supervisor ANTES do bind**: `pdfjs-dist` instalado depois do bind deu `BLAST_RADIUS` em `package.json` e `package-lock.json` com o c1 verde. Antes de ligar uma folha, `grep` os imports que ela exige e instale o que faltar.
- **Spec que muda de id (`-c2`) obriga atualizar o `depends_on` de todo dependente e reassinar**: o `cvg loop` da etapa de exemploc2 deu `HANDOFF=INVALID` (`DANGLING_DEPENDENCY`) porque a etapa de exemplo ainda apontava para o c1. Depois de mover um c1, `grep -l "<id antigo>" cvg/tasks/*.md`. Como a correção veio depois do bind, foi preciso `git rm` do `cvg/execution/<id>` e religar.
- **Dois `roda.sh` no mesmo slug deixaram duas branches `loop/*` e um worktree velho**: antes de repetir o loop, confira `git worktree list` e `ps` por `loop-kernel`; remova worktree e branches `loop/*` do slug. Um `claude` órfão de loop morto por PID (filho do `orca-provider-exec`) continuou vivo por 1 h: mate o grupo todo.

