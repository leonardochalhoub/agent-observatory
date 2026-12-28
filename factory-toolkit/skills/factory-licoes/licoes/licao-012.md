# Lição didática 012

- Comando longo vai por `folha.py fundo` (ou `aceite`): repita o mesmo comando até sair de 75.
  Nunca `nohup` ou `&` soltos: o worker encerra o turno e
  nada o acorda (parou 26 min com o leaf já aceito).
- Se o processo tiver de ficar solto (reinício do app), não encerre o turno:
  repita o comando até o resultado, ou reporte `worker_done` com o caminho do log.

