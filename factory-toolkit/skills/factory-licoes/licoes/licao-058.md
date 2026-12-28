# Lição didática 058

- **Fonte literal:** exija um trecho contíguo no arquivo da fonte e verifique a substring após normalizar espaços. Em uma fixture fictícia, cubra também fatos que aparecem em células de tabela.
- **Transcrição de vídeo fica fora do git:** mantenha apenas os trechos necessários e compare após normalizar marcas de tempo que cortem frases. Use conteúdo fictício e não inclua cookies ou material privado.
- **Roteiro do supervisor (`leaf.sh`):** a pasta do contrato tem o MESMO nome do slug (diferença = loop sem teste, 1 ciclo perdido); a lista de remoções (`DELETE`) não pode vir de dentro do repo nem apagar arquivo fora de `touches_paths` (BLAST_RADIUS); a limpeza de código obsoleto é um commit do supervisor depois da folha. Teste que se contradiz com a remoção adiada é ajustado no branch da folha antes do aceite.
- **Teto por lição some quando o sorteio assume:** `tests/idioma.test.ts` limitava o quiz da lição a 30; com banco sorteado o teto é do sorteio (`lib/quiz-sorteio.ts`). Procure por `toBeLessThanOrEqual` em testes de conteúdo antes de crescer um banco.
- **Playwright e campo escondido:** `locator('input[type=hidden]').waitFor()` espera "visível" para sempre; use `{ state: "attached" }`.

