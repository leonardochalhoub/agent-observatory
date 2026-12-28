# Lição didática 112

Compare caminhos de escrita de folhas ativas antes de admitir trabalho concorrente. Caminhos conflitantes aguardam a liberação registrada; caminhos disjuntos podem avançar dentro dos limites de recursos. Ao pausar para aprovação, confirme que o executor parou e só retome o mesmo processo após readquirir os caminhos. Faça reserva e início sob a mesma trava, libere reservas em falhas de abertura e teste recusa, cancelamento e retomada em worktrees isolados.
