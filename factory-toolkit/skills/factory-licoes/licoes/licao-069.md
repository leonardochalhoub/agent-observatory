# Lição didática 069

- **Diagnóstico:** se o eval passa e o Exit Check falha com estado ausente, não atribua causa sem evidência. Preserve logs do worktree e investigue isolamento e execução concorrente antes de repetir o ciclo.
- **Contorno:** só tente outro modo de isolamento quando a hipótese estiver registrada e o teste puder ser repetido em fixture descartável.
