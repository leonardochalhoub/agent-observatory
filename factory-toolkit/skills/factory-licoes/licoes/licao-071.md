# Lição didática 071

- **Arquivos grandes:** quando a folha cria um módulo amplo do zero, escolha um modelo e esforço adequados ao tamanho e à complexidade do contrato. Se o executor exceder o limite de tempo sem produzir artefato, interrompa novas tentativas idênticas e reduza ou divida o escopo.
  `engine exited 124` (450 s) sem gravar o arquivo, e a folha passou 15 min sem commit. Com Sonnet low: verde em 131 s.
- **Regra:** quando a folha cria um arquivo grande do zero (contrato com mais de ~15 casos), não comece em Haiku.
  Comece em **Sonnet 5.6** `low` e anote o motivo. Ao ver o 124 na tentativa 1, pare na hora: as próximas repetem.
