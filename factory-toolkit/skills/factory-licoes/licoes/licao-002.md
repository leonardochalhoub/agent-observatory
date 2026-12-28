# Lição didática 002

- Worker novo por leaf; o supervisor delega e não acumula. Confira o tamanho do
  contexto antes de dar trabalho novo a uma sessão.
- Medir: `python3 -I <caminho-local> <transcript.jsonl>`.
- O limite vale só para **supervisores e workers** (dono). Sessão interativa,
  inclusive chat de bot da Orca, não tem aviso nem bloqueio; na dúvida, é sessão.
  O hook reconhece: subagente (`agent_id`), worker despachado (primeira mensagem
  é o preâmbulo da Orca) e executor do `cvg loop`. Chat que atua como supervisor
  não é reconhecido.
- A referência é 500 mil tokens (dono, <data>: "aumente os contextos"); antes era 200 mil. Worker não para nem
  reporta só por contexto: ao aviso do hook, grave o HANDOFF como segurança e siga até terminar a folha ou o teto.
- Não cobre sessões do Codex. Salvar, commitar e reportar nunca são bloqueados.
- Leaf 2 (estacionado), proposta: cobrar o limite onde o worker nasce ou no gate
  de aceite, em vez de analisar o texto do comando Bash.
- Antes de instalar ou mergear, exija `ACCEPTED=1` do `folha.py aceite` (eval em checkout limpo):
  `ACCEPTED=1` do loop sozinho não bastou uma vez. Com juiz pedido, também `CHECK_VERIFY=UPHELD`
  sobre o diff inteiro do código.

