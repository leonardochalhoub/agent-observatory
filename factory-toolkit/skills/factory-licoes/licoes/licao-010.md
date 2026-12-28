# Lição didática 010

- Antes de assinar, confira `touches_paths` contra `protected_paths` do
  `.cvg/gate.yaml`. Migração: o supervisor commita antes do loop (aditiva,
  declarada no PR); o leaf leva só o código.
- `**/auth/**` também é cercado (ex.: callback de login): lógica em `lib/`, a
  linha na rota é commit do supervisor, com `cvg verify --base origin/main`.
- Do-Not-Touch não cita entre crases o arquivo que o leaf cria: o aceite recusa
  com `BLAST_RADIUS`.

