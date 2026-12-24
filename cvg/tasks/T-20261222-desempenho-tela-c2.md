---
id: T-20261222-desempenho-tela-c2
title: "A aba Desempenho com o desenho aprovado"
titulo: "A aba Desempenho com o desenho aprovado"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Caminho.tsx
  - src/components/ThemeButton.tsx
  - src/lib/idioma.ts
  - tests/e2e/casca.spec.ts
  - tests/e2e/menu-390.spec.ts
  - tests/e2e/idioma-seletor.spec.ts
  - tests/e2e/factories.spec.ts
  - tests/e2e/pagina-inicial.spec.ts
  - tests/e2e/traces-tabela.spec.ts
  - tests/e2e/visual-geral.spec.ts
  - tests/e2e/caminho-no-topo.spec.ts
  - tests/e2e/lista-de-tarefas.spec.ts
  - tests/e2e/idioma-do-pais.spec.ts
  - src/app/desempenho/page.tsx
  - src/components/Desempenho.tsx
  - src/components/desempenho.css
  - src/i18n/desempenho.json
  - tests/e2e/desempenho-tela.spec.ts
  - tests/e2e/desempenho-tela-cena.ts
creates_paths:
  - tests/e2e/desempenho-acabamento.spec.ts
source_note: "F18a desempenho-tela-c2"
created: 2026-12-24T01:11:45Z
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T02:00:32Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/desempenho-acabamento.spec.ts
    - tests/e2e/desempenho-tela.spec.ts
    - tests/e2e/casca.spec.ts
    - tests/e2e/menu-390.spec.ts
    - tests/e2e/idioma-seletor.spec.ts
    - tests/e2e/factories.spec.ts
    - tests/e2e/pagina-inicial.spec.ts
    - tests/e2e/traces-tabela.spec.ts
    - tests/e2e/visual-geral.spec.ts
    - tests/e2e/caminho-no-topo.spec.ts
    - tests/e2e/lista-de-tarefas.spec.ts
    - tests/e2e/idioma-do-pais.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-24T01:33:25Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1b75861f8efce68292d9f10946e52d0c82d0e51fec8d4b55d67182a6ebd19aca
accepted_tier: 1
accepted_attempt_id: fd97495b-dffc-45a2-9190-7893dd714276
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1b75861f8efce68292d9f10946e52d0c82d0e51fec8d4b55d67182a6ebd19aca
acceptance_record_digest: sha256:e433e22c61d4be356d8911e93b2d39897268a5e748c12322e448588370aa6984
---
Papel: worker Lia | especialista-telas.

# A página /desempenho: acabamento com o desenho aprovado

## Pedido do dono
"Nova spec para nova aba: performance/desempenho/disempeño [...] precisamos aprender lições com tarefas que demoraram demais em relação à complexidade que você vai mensurar. Isso deve ficar escrito em tabelas. para cada tarefa, uma estimativa de esforço e tempo, data e time início e fim, tempo ocioso, testes demais desnecessários, juízes desnecessários para certos processos ou pressa. daí o fluxo é: você compara a sua estimativa com a realidade, e vamos analisar todas as tarefas e as causas das demoras. [...] Uma tarefa que a estimativa é complexa 4 horas, e na realidade foi complexa e 3:45 , faz sentido. Agora uma tarefa que a estimativa seria 5 minutos demorar 2 horas, é estranho" (23/12). O desenho é o da amostra que ele aprovou.

## Ciclo anterior
- causa: o contrato encurtado perdeu as medidas da amostra aprovada; a página seguiu o contrato e saiu diferente do que o dono viu.
- correcao: cada medida escrita abaixo, e `desempenho-acabamento.spec.ts` (DA-1, DA-2) lendo-as no navegador.
- skill: lição 073, portar tela aprovada: o teste cobra a estrutura que o dono viu.

## Behavior
- **B-1** Topo e cartões. `h1` e períodos num `div.desempenho-cab` (flex, wrap, min 36): na mesma linha a partir de 700, períodos à direita. Frase `p.desempenho-frase` em `--color-muted`. Avisos `ul.desempenho-avisos`: sem bolinha, sem recuo, 12/16 muted. 3º número: texto "8h5min" sem espaços, `<small>` nas unidades (.55em, 600, margem `0 .22em 0 .06em`). `.faixa`: 6 de alto, vão 2, raio 3, min 3, ordem abaixo, dentro, passou, muito-acima (sem fatia para zero); cores tom-3, grafite, passou, acima. `.contas`: `grid auto auto`, vão `0 24px`, `<b>` no número (ink 600), sem quadradinho, ordem de hoje. `p.ir` `--color-ink` 500. [pedido: "escrito em tabelas"]
- **B-2** Cabeçalho e linha. Legenda vira `span.desempenho-legenda` (hoje `.legenda` herda `globals.css:114`): sem borda nem respiro, 12/16 peso 400, `<i>` 2×12 em ink, opaco. `thead tr`: `align-items: end`, respiro embaixo 6, borda só embaixo (`--fio`). Colunas todas à esquerda. Sem ordem escolhida, `th.c-s` tem `aria-sort="descending"` e "↓" (`aria-hidden`). Pontos em `.c-e`: `span.desempenho-chip` 28×28, raio 50%, `1.5px dashed --color-muted`, 14 peso 600; no `.sub`, `span.pts` com o mesmo chip a 22×22, 12, e "ponto(s) ·", só ≤1199,9. Estimativa (14/18), Tempo real, "+N" e juízes em 600; zeros e "–" em muted. `.fac` em linha própria a ≥1200 e 700–960; nas outras, na linha com " · ". `.c-c`: nome e `<small>` com os minutos da causa (12/16 muted, por extenso). `.c-l`: svg `0 0 16 16` de 14, traço 1.8 redondo sem preenchimento, e a palavra (12/16, 600): escrita `M3 8.5 6.5 12 13 4.5`, falta `M10.8 2.6 13.4 5.2 5.4 13.2 2.4 13.6 2.8 10.6Z`; "não precisa" muted. Seta: sem borda nem fundo, raio 8, svg `0 0 12 12` de 14, ink 1.8, `M2.5 4.5 6 8l3.5-3.5`, gira 180° aberta. Interruptor: `<i>` antes do texto, vão 10. [pedido: "para cada tarefa"]
- **B-3** Barra. `.r1` raio `5 0 0 5` (sozinha, classe `so`: 5); `.r2` `left: 40%`, raio `0 5 5 0`. `.traco` 2×18 `--color-ink`, sem opacidade, sombra `0 0 0 1px --color-subtle`. Fechada acima de 2,5×: classe `fora`, trilha `100% - 15px`, `.r2` `60% - 15px` sem raio, e `svg.fim` 12×12 à direita, topo 3, `M2 2.5 5.5 6 2 9.5M6.5 2.5 10 6 6.5 9.5`, traço 2.4 na cor do resultado. `.desempenho-razao` à esquerda, ink 600. [pedido: "você compara a sua estimativa com a realidade"]
- **B-4** Selo: 24 de alto, raio 12, respiro `0 9 0 7`, vão 5; contornos viram `inset 0 0 0 1.5px`; svg 12×12 `0 0 12 12`, `fill: currentColor`, o `d` direto no JSX (`<path d="…" />`, nunca em objeto de textos: a ID-4 o lê como texto solto). dentro `M2 3.6h8v1.7H2zM2 6.9h8v1.7H2z`; abaixo `M1.5 3.5h9L6 9.5z`; passou `M1.5 8.5h9L6 2.5z`; muito acima `M1.5 6h9L6 1zM1.5 11h9L6 6z`; sem `M2 5.2h8v1.7H2z`; andamento segue o anel. [pedido: "é estranho"]
- **B-5** Linha aberta e idiomas. `h3` ink 600. `ul.desempenho-causas li`: grid `1fr auto`, minutos à direita do nome, `.nota` na largura toda, borda em cima `--fio`, respiro 5. Partes: barra e trilho raio 4; conferindo tom-1, escrevendo `#62626c,#a1a1aa`, preparando tom-3, esperando `--espera`, parada `--ocioso`. Inglês "of {n} done" nas duas chaves "de {n} concluída(s)" (espanhol "de {n} completada(s)"); "Para onde foi o tempo" em espanhol: "En qué se fue el tiempo". [pedido: "performance/desempenho/disempeño"]

Regra de nomes: classe nova usa `desempenho-` ou é escrita sob seletor `desempenho-*`, e passa por `grep` em `src/app/globals.css` e `src/components/*.css` sem regra de fora que a pegue (conferido hoje para `zero`, `forte`, `pts`, `fim`, `so`, `fora`: nenhuma pega).

## Onde mexer (arquivo e função)
- `src/components/Desempenho.tsx`, `src/components/desempenho.css`, `src/i18n/desempenho.json`. Nada mais: comportamento, nomes, chamadas e o que DT-1 a DT-8 leem ficam. `.junto` e as cinco partes seguem em `estreito` ("2 h 04"). Os `span` de `.contas` mantêm `data-resultado`.

## Context
A página já existe e funciona nas três larguras; só o acabamento muda. Onde este texto não fala, fica como está. O teste novo usa a cena de `desempenho-tela-cena.ts`.

## Goal
A aba Desempenho com o desenho que o dono aprovou.

## Mensagens esperadas na base
- DA-1: h1 e períodos em linhas diferentes (distância acima de 8).
- DA-2: a 984, o mesmo; o chip de `.sub` não existe.

## Bordas
- entrada: nenhuma entrada nova (tests/e2e/desempenho-acabamento.spec.ts, eval_2)
- legado: espera não registrada segue "não registrado" (tests/e2e/desempenho-tela.spec.ts, eval_2)
- colisao: classe nova não herda regra global (tests/e2e/desempenho-acabamento.spec.ts, eval_2)
- tempo: aberta segue sem "»" (tests/e2e/desempenho-tela.spec.ts, eval_2)
- falha: comportamento de erro não muda (tests/e2e/desempenho-tela.spec.ts, eval_2)
- real: 1248, 984 e 390 sem rolagem lateral, três idiomas (tests/e2e/desempenho-acabamento.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e a tabela de idiomas
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/desempenho-acabamento.spec.ts && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts
}
# eval_2: o acabamento e a página de antes
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/desempenho-acabamento.spec.ts tests/e2e/desempenho-tela.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o acabamento compila e a tabela de idiomas fecha"
    runnable: bash
    check_type: deterministic
    verifies: [B-5]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "desenho aprovado medido em três larguras, e a página de antes (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Não faça nesta folha
- editar qualquer teste; mudar comportamento, nome ou chamada; biblioteca de ícones
- tocar em `src/lib/*`, `src/server/*`, `src/app/*`, os outros componentes, os testes

## Papéis
- supervisor: Olívia | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
