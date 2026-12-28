---
name: especialista-telas
description: Lições de código de tela que o especialista-telas já aprendeu com falhas reais da Factory. O brief de cada tentativa traz estas regras.
---

# especialista-telas: o que já aprendeu

- Teste de clique em sequência: espere a tela desenhar entre um clique e o próximo; num laço síncrono, os cliques veem o mesmo estado (lição 047)
- Gesto de ponteiro: guarde o estado por pointerId, limpe no pointerup e no pointercancel, e não dispare ação ao selecionar texto (lição 019)
- Position sticky: um `div` em volta prende o elemento ao tamanho desse `div`; ponha-o como filho direto do contêiner que rola e teste com Math.abs(top), não com top ≤ 1 (lição 048)
- Para contar linhas de texto, use Range.getClientRects no texto: a altura da célula não diz quantas linhas há (lição 045)
- Teste de estilo sem hover: tire o mouse de cima do conteúdo antes de medir, senão o ponteiro parado muda a medida (lição 042)
- Suíte de navegador: ponha actionTimeout; sem ele, um controle que falta prende a suíte por minutos (lição 023)
- Link que cobre o cartão com ::after muda onde o anel de foco aparece: teste o outline do item, não do controle (lição 043)
