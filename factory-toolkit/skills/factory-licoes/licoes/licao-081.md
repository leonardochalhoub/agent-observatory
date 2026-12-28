# Lição didática 081

Em funções privilegiadas do banco, conceda execução somente aos papéis que precisam dela. Revogue os privilégios padrão nos escopos corretos e teste separadamente as barreiras internas com identidade ausente e com o papel autorizado. Toda nova verificação SQL deve ter um teste de sabotagem que falhe pela mensagem esperada, para provar que o portão detecta a regressão.
