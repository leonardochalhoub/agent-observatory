# Lição didática 043

- **Reinício do ambiente de execução:** ele pode interromper `cvg loop` e liquidação, deixando estado `RODANDO` sem processo. Se há código verde, retome o aceite no branch da tarefa; caso contrário, restaure o estado do ciclo e limpe apenas worktrees obsoletos antes de reiniciar.
- **Concorrência de e2e:** uma suíte completa do protótipo pode disputar `flock` com evals do loop e alongar a liquidação. Execute a suíte antes do bind ou quando o loop estiver ocioso. Não use `pgrep -f` para encerrar processos; localize o PID exato.
- **Link esticado (`::after` inset 0) muda onde o anel de foco aparece**: teste que mede o `outline` do controle (V8) precisa medir o item. Densidade também muda a ordem das linhas do cartão (L-1) e mover componente de área de grid quebra o teste da linha (K-1): ache pelo e2e do protótipo e migre no spec.
- Mock com `route.fetch` captura o erro do pedido ainda no ar no fim do teste; foco por script que precisa de `:focus-visible` leva um `Tab` antes. Preflight: `[pedido: "..."]` literal e contíguo; `- tempo:` com `n/a — motivo` ou arquivo.
- Teste que segura uma rota com `route.fetch` numa tela ao vivo termina com `page.unrouteAll({ behavior: "ignoreErrors" })`: o pedido em voo, quando o servidor fecha, reprovava um laço com o código certo (<data fictícia>).

- **Sinal de loop interrompido:** ausência do arquivo `rc` e processo encerrado indicam que o ciclo não terminou. Confira o código verde e os resíduos antes de repetir `folha.py fundo`.
  o processo do `pid` morto. Rode de novo o MESMO comando `folha.py fundo`: ele relança sozinho (antes, confira o código
  verde no `task/<slug>` e os restos do loop, como acima).
