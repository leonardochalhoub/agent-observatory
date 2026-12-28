# Lição didática 030

- Use apenas estados de tarefa definidos pelo contrato. Uma unidade substituída deve ser estacionada com o estado válido correspondente.
- Ao continuar trabalho baseado em commits anteriores, declare arquivos já existentes como tocados; reserve criação para caminhos novos.
- Rode o preflight antes de assinar para detectar estados inválidos e caminhos duplicados. Não altere o validador global para contornar uma recusa correta.
- Identificadores de ciclos devem ser únicos e previsíveis para que esperas e recibos apontem para a execução pretendida.
- Um ciclo de correção é uma tarefa própria, com escopo, base e relógio consistentes; valide a medição do fluxo antes de confiar nela.
