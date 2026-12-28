# Lição didática 075

- **Falha:** o preflight reprovou a linha `- real:` das Bordas ("conferido no e2e do fim da tarefa", sem `eval_N`,
  arquivo de teste nem `n/a — motivo`); o script seguiu para o bind e o loop, o relógio não ligou e a folha
  verde saiu `accepted: false` no medidor.
- **Portão:** `folha.py fundo` recusa `cvg loop --issue` de folha sem relógio (exit 2; `--estimate` passa).
- **Spec:** `- real:` segue a mesma forma das outras bordas. `Do-Not-Touch` cita arquivo exato, nunca uma pasta
  que contenha arquivo de `touches_paths` (`lib/` barrou `lib/i18n.ts` e parou o c1).
- **Gate:** `cvg gate` sai 0 mesmo com `VERDICT: DO NOT DELEGATE`; script confere a linha `VERDICT`, não o exit.
- **Template novo** (`cvg tasks new`): troque os `{{TODO_*}}`, `supersedes` e `execution_backend: any  # ...`
  (o comentário entra no valor e o loop recusa o handoff: use `execution_backend: claude`).
- Máximo de 12 arquivos fora de `tests/` por folha (`max_changed_files` do `.cvg/gate.yaml`). O portão só fala depois do teste verde, então conte antes; o certo é o `preflight` recusar, e isso ainda não está feito (<data fictícia>).
