---
id: T-20261222-quadro-projeto
title: "Quadro de projeto na aba Agile, com o valor investido e o link entre os dois quadros"
titulo: "O Agile ganha um quadro de projeto, com prazo e valor investido"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-sigla-base-c2]
supersedes: (none)

touches_paths:
  - src/server/agile/trabalho.ts
  - src/server/desempenho.ts
  - src/components/QuadroAgile.tsx
  - src/components/quadro-epico.css
  - src/components/sprint-quadro.tsx
  - src/components/sprint-quadro.css
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/i18n/principal.json
  - tests/unit/projeto.spec.ts
  - tests/e2e/quadro-projeto.spec.ts
  - tests/e2e/agile-quadro.spec.ts
  - tests/integration/agile-trabalho.spec.ts
creates_paths:
  - src/lib/projeto.ts
source_note: "tarefa 333, folha quadro-de-projeto (R-4 a R-8)"
created: 2026-12-26T00:00:00Z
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
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/unit/projeto.spec.ts
    - tests/e2e/quadro-projeto.spec.ts
    - tests/e2e/agile-quadro.spec.ts
    - tests/integration/agile-trabalho.spec.ts
signed_off_by: supervisor:Clarice
signed_off_at: 2026-12-26T11:14:47Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6b2021a3f126304340e7a925253a790a1b9fa0d3ae3a96f6547878b4e5610e67
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T13:13:42Z
accepted_tier: 1
accepted_attempt_id: 75cee8d5-bc22-4d2e-bbe4-fd4636d3564a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6b2021a3f126304340e7a925253a790a1b9fa0d3ae3a96f6547878b4e5610e67
acceptance_record_digest: sha256:f0b130029c9f003978141617894586bbb71a349c6e52cea4c17a22d00d7e6e13
---

# O quadro da aba Agile mostra o projeto e liga com o quadro das tarefas

## Pedido do dono
Palavras da spec, copiadas:
- "O cartão do quadro de projeto **DEVE** dizer prazo previsto e real, pontos, há quantos dias está parado e valor investido"
- "prazo previsto e real"
- "Uma linha **DEVE** somar o valor investido das histórias à vista, por épico e no total"
- "Os dois quadros **DEVEM** mostrar as mesmas tarefas nas mesmas situações, ao vivo"
- "Cada história **DEVE** ter um link para ela no outro quadro"
- "nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px"

Spec 333, versão 2 (`~/.local/share/agent-observatory-specs/SPEC_333_SIGLA_E_DOIS_QUADROS.md`). Amostra do Designer (nota 9): `~/.local/share/agent-observatory-specs/333/amostra/amostra.html` (CSS, textos e fotos).

Decisões do coordenador: "parado" é o tempo em dias na coluna; o valor é a mesma soma do FinOps (`/api/agile/trabalho`) e a falta aparece como falta, nunca zero; a sprint aberta continua com o padrão de hoje e o link para uma história fora do filtro a revela; o cartão do projeto não fala de agente, modelo nem token; as somas são das histórias à vista.

Decisão do coordenador (26/12): "prazo previsto e real" é TEMPO, `previstoMin` e `realMin` da aba Desempenho (`src/server/desempenho.ts`), com o rótulo dizendo que é tempo ("Tempo previsto 2 h 30 · real 3 h") e "sem dado" onde faltar; datas só quando houver sprint.

Ajustes do Designer: "Em andamento" com o azul do token do painel nos dois temas; na linha da soma, o valor em 600 14px na cor ink e o resto muted; "Ver nas tarefas" e "Ver no projeto" com 44 px de alvo a 390; fotos es e en sem estouro a 390. A aba ativa no quadro das tarefas continua Dashboard.

## Behavior
- **B-1** — GIVEN uma história no quadro da aba Agile WHEN o cartão é desenhado THEN diz a sigla, o título, a situação (nome e sinal da coluna), o previsto e o real, os pontos, há quantos dias está parada e o valor investido; não mostra o responsável (`.agile-bot`), agente, modelo nem token, em nenhum papel [pedido: "O cartão do quadro de projeto **DEVE** dizer prazo previsto e real, pontos, há quantos dias está parado e valor investido"]
- **B-2** — GIVEN uma história WHEN o prazo é contado THEN o cartão diz sempre "Tempo previsto {p} · real {r}" com os minutos da aba Desempenho (formato de `minutos()`), "sem dado" no que faltar e "(em aberto)" no real de quem não terminou; só quando uma sprint tem a história há também "Data prevista dd/mm/aaaa · real dd/mm/aaaa" (ou "real em aberto"), e passada a data "⚠ atrasou N dias"; "parado há N dias" são os dias na coluna, com ⚠ a partir de 3, não aparece na concluída e sem a hora diz "parado há: sem dado" [pedido: "prazo previsto e real"]
- **B-3** — GIVEN histórias à vista (filtros da página, sprint, período e filtro da coluna; recolhidas e "Ver mais" contam; as em Revisão não) WHEN o quadro soma THEN há uma linha por épico (e "sem épico") e uma "Total" ("Total no filtro" com filtro) com histórias, valor e pontos; o valor é a soma de `custos` de `/api/agile/trabalho`; o que falta é dito ("(parcial: N sem dado)", "(parcial)", "valor: sem dado", "pontos: sem dado"), nunca zero [pedido: "Uma linha **DEVE** somar o valor investido das histórias à vista, por épico e no total"]
- **B-4** — GIVEN os dois quadros com a mesma resposta WHEN abertos, e quando chega um aviso THEN as mesmas tarefas estão nas mesmas situações (o da aba Agile mantém o recorte de sprint de hoje) [pedido: "Os dois quadros **DEVEM** mostrar as mesmas tarefas nas mesmas situações, ao vivo"]
- **B-5** — GIVEN um cartão de um quadro WHEN a pessoa segue "Ver nas tarefas" ou "Ver no projeto" THEN o outro quadro abre com `historia=<número>` (factory e período junto), e o cartão fica à vista e com o foco, mesmo recolhido, fora da sprint, em faixa fechada ou pronta, escondido por filtro de coluna guardado ou em outra coluna a 390; a aba ativa nas tarefas segue Dashboard [pedido: "Cada história **DEVE** ter um link para ela no outro quadro"]
- **B-6** — GIVEN três idiomas, dois temas, 1272 × 649, 984 e 390 px WHEN os quadros abrem THEN não há rolagem lateral nem texto passando do cartão, os links têm 44 px a 390, "Em andamento" é `--chart-1` no quadro da aba Agile e o valor da soma é 600 14px `--color-ink` com o resto em `--color-muted` [pedido: "nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px"]

## Context
O quadro da aba Agile é `src/components/QuadroAgile.tsx` (cinco colunas, faixa por épico, arrasto, tirar, sprint e papéis): tudo isso fica. O das tarefas é `Quadro.tsx`, no Dashboard. `/api/agile/trabalho` já dá `custos` por história; falta dizer quais são parciais e os tempos previsto e real, que são os de `monta()` em `desempenho.ts`. As sprints vêm de `/api/agile/sprints` (uma factory por resposta): história de outra factory fica "sem dado". A sigla vem de `h.chave` (Agile) e de `Sigla.tsx` (Dashboard).

A amostra desenha 3, 2 e 1 colunas dentro de cada épico. Esta folha NÃO troca a grade de cinco colunas: usa da amostra o cartão, as linhas de soma, o título, os links, os textos e as cores.

## Goal
Os testes declarados passam (já estão escritos; o WORKER não mexe em `tests/`).

## Onde mexer
- `src/lib/projeto.ts` (novo, puro): `somaDoProjeto(hs: { nanoUsd: number | null; pontos: number | null; parcial: boolean }[]): { historias, nanoUsd, semValor, parciais, pontos, semPontos }`; `previstosDasSprints(estado: Estado): Map<number, string>` (a data prevista: número para `AAAA-MM-DD`, com `sprintDoAno(...).fim`; a sprint alvo vence a fechada); `atrasoEmDias(previsto: string | null, real: string | null, hoje: string): number | null` (dias corridos, mínimo 0; `null` sem previsto).
- `trabalho.ts`: `Trabalho.parciais: number[]`, as histórias com preço que têm chamada sem preço com tokens.
- `trabalho.ts` e `desempenho.ts`: `Trabalho.tempos: Record<string, { previstoMin: number | null; realMin: number | null; aberta: boolean }>`, sem filtro de período, pela mesma conta da aba Desempenho (exporte de lá, não copie). Tarefa só com estimativa: `realMin: null, aberta: true`; sem estimativa nem relógio, fora do mapa. Resposta sem `tempos` não derruba o quadro.
- `QuadroAgile.tsx`: título visível "Quadro do projeto" (o `h2` de hoje), link `data-testid="ver-tarefas"` para `/`, a legenda da amostra (sem a frase de dados inventados). Cartão: saem `.agile-bot` e `.quadro-desde`; ficam título, chave, comentários, "espera você", botões, "entrou depois do começo" e o "Você N / seus pontos?" do Product Owner. Linha do tempo em `data-testid="cartao-tempo"` e a de data (só com sprint) em `data-testid="cartao-datas"`. Linha da situação em `data-testid="cartao-situacao"` com o sinal num `<i aria-hidden>`; os alertas levam `data-alerta`. Link `data-testid="link-tarefas"` para `/?historia=N`, fora do `<a>` do cartão, com nome "Ver nas tarefas: LAU-101".
- Somas: `data-testid="soma-epico"` com `data-epico="EP-1"` (ou `sem`), na faixa do épico; sem faixa de épico (até 900 px ou outro agrupamento), depois dos cartões. `data-testid="soma-total"` depois das faixas; até 900 px, antes dos cartões (só um visível). O valor em `data-testid="soma-valor"`.
- Revelar com `historia=`: o que já abre a sprint passa a abrir também a célula, a faixa, os épicos prontos e a coluna a 390, e ignora o filtro de coluna guardado.
- `sprint-quadro.tsx` e `.css`: saem a marca "parada" (SM) e o custo (PM) do cartão, que o cartão já diz; os sinais do topo ficam.
- `Quadro.tsx` e `quadro.css`: link `data-testid="ver-projeto"` para `/agile?visao=quadro` no cabeçalho; em cada cartão, `data-testid="link-projeto"` ("Ver no projeto: LAU-101") para `/agile?visao=quadro&historia=N`, fora do `<a>`. A 1200 px ou mais ele não cria linha nova (vai na linha da sigla) nem cobre sigla, título ou botão de tirar; a conta de altura (`useCabe`) mede o que o item ocupa de verdade. Os dois links usam `comFactory` e levam o período do endereço. `historia=` abre a coluna, a aba a 390 e ignora o filtro guardado.
- `principal.json`: os textos da amostra, em es e en, sem repetir chave de outro arquivo.

## Bordas
- entrada: história sem pontos, sem hora na coluna, sem valor e sem épico (eval_2, QP-1 e QP-2); `historia=` de número inexistente não muda nada
- legado: sem `sprints.jsonl` nenhuma sprint tem membros, e nenhum cartão tem linha de data (eval_1, PJ-3 e PJ-4; eval_2, QP-1)
- colisao: link novo e botão de tirar, sigla e altura do cartão no Dashboard (eval_2, QP-5, CB-1, CB-2 e CB-4)
- tempo: dia em São Paulo, previsto igual a hoje não é atraso (eval_1, PJ-5); relógio fixo nos testes de tela
- falha: sem a resposta de sprints ou de trabalho, tempo e valor dizem "sem dado", a linha de data some e o quadro segue (eval_2, QP-1)
- real: 1272 e 390 px, claro e escuro, pt, es e en (eval_2, QP-3 e QP-4); a conferência da soma com o FinOps nos dados reais (A-4) fica para a entrega

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/projeto.spec.ts && ( set -o pipefail; { npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/projeto.spec.ts tests/unit/agile-trabalho.spec.ts tests/unit/desempenho-rota.spec.ts tests/unit/quadro-agile-faixas.spec.ts tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/quadro-projeto.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; timeout 120 npx vitest run tests/integration/agile-trabalho.spec.ts 2>&1 | tail -20 ) || return 1
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "QP-|A-5 \(R-6|A-13 \(R|AQ-3 |AQ-9 |SQ-3 |SQ-8 |QT-1:|CB-1:|CB-2: a 1440|CB-4:" tests/e2e/quadro-projeto.spec.ts tests/e2e/agile-quadro.spec.ts tests/e2e/agile-quadro-sprint.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/quadro-tela.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, contas puras do quadro de projeto, custo parcial, tempos iguais aos da aba Desempenho, idioma e varredura de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "cartão, somas, links, revelar, cores e 390 px, com os casos antigos dos dois quadros que passam na base"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
eval_1 && eval_2
```

## Vermelho na base
Medido em `task/sigla-base-c2` (af3d2a0a):
- `tests/unit/projeto.spec.ts`: `src/lib/projeto.ts` não existe. `npm run build` também falha na base por causa dele (o Next confere os tipos de `tests/`).
- `tests/e2e/quadro-projeto.spec.ts`: QP-1 a QP-7 vermelhos.
- `agile-quadro.spec.ts` A-5 (alterado: sem responsável, "Pontos: sem dado", "parado há") e `agile-trabalho.spec.ts` AT-1 (`parciais` e `tempos`).
- Fora do eval por já estarem vermelhos na base: AQ-2, AQ-4, AQ-10, AQ-13, A-2, CB-3, QT-2, QT-5, QT-7, QT-9, QT-11.
- Os casos antigos do eval passaram na base.

## Papéis
- supervisor: Clarice | claude-best-practices-specialist
- worker: Lia | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` e apagar `src/lib/projeto.ts`. Nenhum dado é gravado.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- inventar data prevista sem sprint, ou tempo por outra conta que não a da aba Desempenho
- mostrar zero onde falta valor ou ponto
- tirar arrasto, tirar do quadro, sprint ou papéis do quadro da aba Agile

## Do-Not-Touch
- `src/server/quadro.ts`, `src/server/agile/arvore.ts`, `src/server/agile/sprints.ts`, `src/server/sigla.ts`, `src/components/Agile.tsx`, `package.json`

## Open Questions
(none)
