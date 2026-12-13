# Lições da fábrica

## 1. Limite de contexto é de supervisor e worker, não de sessão
**O que houve:** a primeira trava avisava e bloqueava qualquer sessão; o dono corrigiu: o chat em que ele conversa (inclusive o de um bot) não tem limite.
**Evidência:** pedido do dono de 2026-12-13, sobre o PR 1.
**Regra:** toda trava de agente diz a quais papéis se aplica, reconhece o papel por evidência verificável e, na dúvida, trata como sessão.

## 2. `ACCEPTED=1` do loop não basta para instalar
**O que houve:** o `cvg verify` direto reprovou um código que o loop tinha aceitado.
**Evidência:** `cvg/docs/lessons/2026-12-13-aceite-do-loop-e-juiz-direto.md`.
**Regra:** exigir `CHECK_VERIFY=UPHELD` sobre o script inteiro.
