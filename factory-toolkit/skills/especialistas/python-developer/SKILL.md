---
name: python-developer
description: Lições de código em Python que o especialista python-developer já aprendeu com falhas reais da Factory. O brief de cada tentativa traz estas regras.
---

# python-developer: o que já aprendeu

- Antes da primeira rodada, revise de uma vez a entrada, a gravação e a saída: encoding, quebra final e código de saída, com um teste para cada um (lição 018)
- Achado de revisão é uma classe: teste os irmãos (bool e int, -0, NaN, chave repetida, ordem de lista) antes da próxima rodada (lição 018)
- Cada chamada que desfaz algo (rollback, apagar arquivo) tem teste próprio e não ignora o erro dela (lição 009)
- Teste de tempo: use a melhor de três medidas e deixe o tempo só como guarda; sozinho ele passa e na suíte paralela falha (lição 039)
- Teste que chama cvg ou taskspec: tire CVG_* e TASKSPEC_* do ambiente e aponte para uma pasta temporária (lição 079)
- Teste de caminho inválido: nunca use /proc, /sys ou /dev, que podem travar; use um arquivo comum como pasta-pai (lição 057)
- Valor que o código não conhece é erro: nunca caia num padrão em silêncio (lição 027)
