---
id: T-20261222-execucoes-contagem-periodo
title: "Contagem de Execuções no período"
titulo: "Igualar o total de Execuções na aba e na lista para a factory e o período selecionados"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Caminho.tsx
  - src/app/api/caminho/route.ts
  - src/server/recorte.ts
creates_paths: []
source_note: "F18a execucoes-contagem-periodo"
created: 2026-12-26T22:49:50Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/caminho-dados.spec.ts
    - tests/e2e/listas-no-recorte.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Hugo | especialista-dados-ts.

## Goal

Igualar a contagem de Execuções na navegação à da lista para a factory e o período selecionados.

## Behavior

- B-1 [pedido: "número que não bate entre duas telas é defeito à vista"] Ao abrir Execuções pela navegação, o total exibido na aba corresponde ao total da lista para a factory e a Semana inicial. LR-6 verificou 27 na aba e 24 na lista.
- B-2 [pedido: "número que não bate entre duas telas é defeito à vista"] Ao selecionar um período, a aba usa o mesmo recorte temporal da lista. Com relógio fixado, a Semana inclui três execuções fictícias e o Dia inclui duas, pois 22/12 às 00:10Z é 21/12 às 21:10 em São Paulo.
- B-3 [pedido: "número que não bate entre duas telas é defeito à vista"] A API mantém a contagem histórica de Execuções quando um cliente omite o período. As contagens de Traces e Tarefas continuam com a semântica atual.

## Bordas

1. Entrada: use o filtro de período existente e a validação adotada na lista.
2. Legado: o contrato CD-10 sem período continua válido.
3. Colisão: a factory selecionada segue filtrando a mesma população em ambas as rotas.
4. Tempo: recortes explícitos e relativos seguem a interpretação usada pela lista.
5. Falha: preserve o tratamento de parâmetros inválidos e de alvos ausentes.
6. Real: LR-6 usa a lista e o caminho reais sobre registros sintéticos e conserva as guardas de Traces e factory.

```sh
eval_1() {
  set -o pipefail
  npx vitest run tests/unit/caminho-dados.spec.ts --maxWorkers=2 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/listas-no-recorte.spec.ts -g 'LR-6:' --workers=1 2>&1 | tail -40
}
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Hugo | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
