# Lição didática 070

- **Agente Auroraptador de protocolo tem teste contra um servidor falso do protocolo**, não só contra a interface falsa: um IMAP falso
  em TCP com o `imapflow` real mostrou que e-mail de parte única vinha com corpo vazio desde a fase 1 (testes verdes).
- **Borda de retenção cita um teste com a integração opcional desligada:** o expurgo de 90 dias morava na leitura do Gmail;
  sem credenciais, o texto colado ficaria para sempre. Só a revisão do diff achou.
- **`catch` que não loga por privacidade ainda conta o erro** no resumo (número, sem texto).
- **`creates_paths` de spec concluída com pasta** dá `DUAL_CREATE_COLLISION` em qualquer mudança futura ali; `depends_on`
  não resolve. Sem dependentes, `git mv` para `factory/substituidas/` e tire o id do `_state.yaml`.
- **Não edite um script de ciclo enquanto ele roda** (bash lê aos poucos: exit 127 no meio), nem ponha `timeout` curto por
  fora de um ciclo em segundo plano.
- **Contrato de teste do supervisor (API, bordas, textos) commitado antes do bind**, um por folha, com o spec gerado por
script: mantenha o contrato de teste do supervisor commitado antes do bind e registre resultados agregados sem narrar execuções específicas.
