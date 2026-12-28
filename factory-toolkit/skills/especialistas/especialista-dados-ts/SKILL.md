---
name: especialista-dados-ts
description: Lições de código de dados e banco que o especialista-dados-ts já aprendeu com falhas reais da Factory. O brief de cada tentativa traz estas regras.
---

# especialista-dados-ts: o que já aprendeu

- Condição de recusa em SQL: escreva `not coalesce(condição, false)`, para que NULL nunca vire aceite (lição 085)
- Função SECURITY DEFINER nova: revogue EXECUTE de public e de anon; parâmetro de usuário vindo do cliente só vale com service_role (lição 081)
- Leitura paginada: ordene sempre pela chave primária; sem ordem, a página seguinte troca linhas (lição 038)
- Número calculado contra número do banco: normalize -0 com `v + 0` antes do toEqual (lição 038)
- Texto livre não vira rótulo com regex: use o campo que a fonte já registrou; sem ele, use a primeira linha cortada (lição 022)
- Cache em memória: invalide pela assinatura do dado (contagem e soma do cursor); anote a data e o tamanho do arquivo antes de ler, não depois (lição 041)
- Teste de migration não dá grant a mais: prove o efeito com o privilégio que o CLI concede de verdade (lição 003)
- Código que compara caminhos trata `[id]` como texto, não como padrão; ponha um caminho com `[id]` no teste (lição 024)
