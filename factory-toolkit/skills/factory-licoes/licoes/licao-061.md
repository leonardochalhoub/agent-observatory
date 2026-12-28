# Lição didática 061

- **Fixture estática não prova uma página integrada.** Hidratação pode substituir nós do formulário e apagar valores preenchidos. Use uma página de teste com dados fictícios, sem enviar formulários, espere o DOM estabilizar e confira os campos novamente.
- **`gate --stamp` não confere `## Bordas`; o preflight confere.** Campo sem evidência precisa de `n/a — motivo`. O gerador de specs já prefixa; rode o preflight antes de assinar vários specs.
- **Preflight "eval testa sem build"** era falso positivo para `playwright test` sem `webServer` (corrigido em `folha.py`: só exige build se o config tem `webServer`).
- **`DUAL_CREATE_COLLISION`:** diretório em `creates_paths` colide com folha que já o cria; use pasta nova (`app/app/extensao/`).
- **Trocar um stub exige atualizar o teste que o afirmava** (pareamento afirmava "Extensão sem resposta."): crie a folha de teste junto da folha que troca o stub.
- **Worktree mantido do loop:** copie os logs antes de removê-lo, senão a causa da parada se perde.
- **Chromium do Playwright no WSL** precisa de `LD_LIBRARY_PATH=$(dirname $(dirname $(which python)))/lib` (libasound do `dev-env`).
- **`progresso` mede só os commits do branch do PR:** aceite longo dá falso alarme de "sem commit".
- **Teste que fixa data de release** quebra no bump; derive a data da mesma constante.

