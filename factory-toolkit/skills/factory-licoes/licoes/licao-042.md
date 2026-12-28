# Lição didática 042

- **Eval do loop soma até cerca de 4 min no total:** ele roda 3 vezes (Exit Check do loop, liquidação e aceite) e a liquidação do loop ainda leva cerca de 10 min. Um eval de 7 min (9 arquivos e2e) estourou o teto de uma folha com o código verde na 1ª iteração. eval_1 = typecheck, build e o arquivo novo; eval_2 = o arquivo novo mais 2 ou 3 guardas curtas; guarda pesada (`visual-geral`, `totais`, `procedencia`) vai para a conferência.
- **O relógio da folha liga no preflight e não conta o protótipo nem os testes:** folha de CSS global com e2e completo no protótipo leva cerca de 1 h 30 antes do relógio; a estimativa S só cobre loop mais aceite. Ligue o preflight por último, logo antes do bind.
- **Teste que mede estilo sem hover tira o mouse da tela antes de medir** (`page.mouse.move(0, 0)` no helper comum): o ponteiro fica onde o clique da aba caiu e um número fica embaixo dele; o teste passa num eval e falha noutro (paralelismo muda o layout) e reprova o aceite.
- **Helper compartilhado de e2e vai em arquivo sem `test(...)`** (`tests/e2e/telas.ts`); importar de um `.spec.ts` noutro derruba o Playwright.
- **Spec copiado de outro já assinado leva `signed_off*`, `accepted*` e `acceptance_record_digest`:** o bind recusa com "HMAC mismatch". Tire esses campos ao copiar. A citação `[pedido: "..."]` com aspas internas escapadas também é recusada: ponha no pedido o trecho sem aspas.
- **`bash script.sh` nos scripts sem bit de execução** (`bind.sh`, `previa.sh`); `sleep` acima de 120 s no Bash vai para segundo plano (use até 115 s).
- Teste que conta algo no primeiro instante mede a página se arrumando: espere o estado estável. Um aviso de estado inicial com outra altura do normal mudou a conta de cartões por 100 ms (<data fictícia>).

