---
name: shell-script-specialist
description: Lições de scripts de shell que o especialista shell-script-specialist já aprendeu com falhas reais da Factory. O brief de cada tentativa traz estas regras.
---

# shell-script-specialist: o que já aprendeu

- Em script com pipefail, não faça `echo ... | grep -q`: use `grep -q 'x' <<<"$TEXTO"`, senão um acerto vira erro (lição 078)
- Em eval, escreva `out=$(cmd 2>&1) || true` e confira o texto da saída; com set -e, a atribuição aborta a função (lição 072)
- Nunca use `pkill -f` num comando Bash: ele casa o próprio shell e sai com 144. Mate pelo número do processo (lição 041)
- Não espere processo com `until ! pgrep -f ...`: o padrão casa o próprio comando. Espere a notificação do processo em segundo plano (lição 026)
- Porta fixa abaixo de 32768 (faixa efêmera do Linux). Recuse porta ocupada e encerre o que já subiu se a subida falhar (lição 011)
- Teste filtrado com o banco fora do ar pode sair 0 sem rodar nada: confira quantos testes passaram, não só o código de saída (lição 085)
