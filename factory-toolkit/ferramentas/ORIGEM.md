# Origem das ferramentas

Cópia do que a Fábrica usa (2026-12-22). Os dois são MIT. Cinco arquivos do `task-spec/3.8.0` foram editados pela Fábrica depois da cópia; ver "Edições da Factory" abaixo.

| Ferramenta | Versão | Origem | Licença |
|---|---|---|---|
| `cvg/cvg` e `cvg/.cvg-ui.sh` (Converge CLI) | 0.2.0 | `leonardochalhoub/converge` (fork; o `cvg` em uso difere do fork em 13 linhas, e esta é a cópia em uso) | MIT, `cvg/LICENSE` |
| `task-spec/3.8.0/` (motor `taskspec`) | 3.8.0 | `luanmorenomaciel/task-spec`, versão 3.8.0, hoje só existe como instalação local (os forks `task-spec` e `task-spec-2026-08-25` estão em 3.7.0 e 3.9.0) | MIT, `task-spec/3.8.0/LICENSE` |

O launcher `~/.local/bin/taskspec` **não** está aqui: ele guarda o HOME de quem instalou. A instalação o recria (README, "Instalar numa máquina nova").

## Edições da Factory

Em 2026-12-23, na tarefa `T-20261223-validador-nao-recusa-pedido-bom`, a Factory trocou `| grep -q` por `grep -q ... <<<"..."` nestes três arquivos (o mesmo sentido e as mesmas opções). Motivo: com `pipefail`, o `grep -q` fechava o cano antes do fim do texto e o acerto era lido como "não tem", recusando pedido certo com texto grande ou máquina cheia. As regras e as mensagens não mudaram.

- `task-spec/3.8.0/src/gate/validate-task-spec.sh`
- `task-spec/3.8.0/src/gate/safe-to-delegate.sh`
- `task-spec/3.8.0/src/gate/run-task-spec.sh`

Em 2026-12-23, na tarefa `T-20261223-cada-eval-uma-vez`, a Factory mudou estes dois arquivos para que cada verificação rode o teste uma vez, não quatro: `task-spec/3.8.0/src/gate/run-task-spec.sh` (um Exit Check que só cita evals já rodados usa o veredito deles, sem rodar de novo) e `task-spec/3.8.0/src/gate/safe-to-delegate.sh` (o resultado dos evals fica guardado para a assinatura e o código atuais, e o `bind` o reaproveita). Motivo: o Exit Check repetia os evals que acabaram de rodar, e a assinatura e o `bind` os rodavam de novo, minutos depois; medido em 23/12 nos registros dos cinco projetos, 1.034 verificações gastaram 12 h 38 min nessa repetição, e 1.018 deram o mesmo resultado.

Em 2026-12-24, na tarefa `T-20261223-aceite-reusa-eval1`, a Factory mudou `task-spec/3.8.0/src/accept/accept-task.sh`: o descritor 9 aceita também a linha `telas <spec> <árvore> <N>`, que diz que as telas (eval_2) já rodaram sobre esta spec e esta árvore; com ela, o aceite roda só o eval_1 (tipos e unidade). Sem linha, com outra spec ou outra árvore, roda o Exit Check inteiro, como antes. Motivo: "no máximo duas rodadas de navegador por entrega" (dono, 23/12).

Em 2026-12-23, na tarefa `T-20261223-laco-sem-repetir`, a Factory mudou estes dois arquivos para que o laço não repita o eval que já rodou no mesmo código: `task-spec/3.8.0/src/gate/safe-to-delegate.sh` (a assinatura também guarda o resultado para a largada do laço, com o código que o eval viu) e `task-spec/3.8.0/src/accept/accept-task.sh` (o aceite vale o verde que o laço entrega no descritor 9, só com a mesma spec, o mesmo código e nada fora do commit; sem descritor ou na dúvida, o eval roda). Motivo: na largada e no aceite do laço o código não tinha mudado.

Em 2026-12-24, a Factory mudou `task-spec/3.8.0/src/author/taskplan.py`, que passou a escrever `circuit_breaker_no_progress: 2`.

## Conferência (sha256)

```
3b9a8cc2ab974fa8227de4a06464da556f7d829046bab7ddb46105df4bc2bac4  cvg/cvg
d163167f5dd329d877d098e65a10a04a89c57e399159e4f80297e87a7af38a1d  cvg/.cvg-ui.sh
e3a9491b362b6883c5cb3e7da5857c143daa74d824ce92e13328583206b660ab  task-spec/3.8.0 (sha256 da lista "sha256sum" de todos os arquivos, ordenada)
```

Refazer o segundo: `cd ferramentas/task-spec/3.8.0 && find . -type f | sort | xargs sha256sum | sha256sum`. Varredura de credenciais (gitleaks, 2026-12-22): sem achados.
