# Lição didática 027

- **Sintoma:** o `cvg loop` ignorava em silêncio um `--model` que não reconhecia (ex.: `claude-haiku-5-5`) e
  rodava o executor no padrão do CLI (Sonnet). Vários executores que deviam ser Haiku rodaram em Sonnet.
- **Desenho:** modelo e esforço são conjunto fechado, validado no kernel antes de qualquer tentativa. Aceita o
  apelido (`haiku|sonnet|opus`) e o id completo (`claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`),
  que vira o apelido; `--effort` aceita `low|medium|high|xhigh|max`. Outro valor sai com exit 2 e mensagem no stderr.
- **Adaptador valida cada ocorrência quando a lê:** o adaptador só aceita tier. Em
  `--model claude-haiku-5-5 --model haiku`, a primeira ocorrência sai com exit 2, porque o id é convertido pelo
  kernel antes de chegar ao adaptador. Sem checar cada ocorrência, a última valia e o valor ruim sumia.
- **Vazio:** o kernel recusa `--model ""` e `--effort ""` (erro de uso). O adaptador aceita vazio como "sem
  preferência" e não repassa argumento; o kernel nunca manda vazio. A ausência da flag é o padrão do lane.
- **codex recusa o que não tem:** só `low|medium|high`; `xhigh` e `max` saem com exit 2 em vez de rodar no padrão.
- **kimi avisa e segue:** não tem controle de esforço; imprime `NOTE` no stderr e roda. Nunca diz que o esforço foi aplicado.
- **Regra:** nunca cair no padrão em silêncio. Valor que o kernel não conhece é erro, não default.
- **Processo desta correção:**
  - Escopo com mais de dois caminhos de escrita não é S: o validador bloqueia o bind; divida em folhas.
  - Bind Tier 1 exige a chave do repo (`taskspec setup signing`); `--supervised` não é atalho.
  - O índice `tasks/_metrics.jsonl` é commitado antes do bind da próxima folha.
  - `depends_on` aponta para o id do ciclo aceito (ex.: `T-20261214-loop-modelo-codex-kimi`).

