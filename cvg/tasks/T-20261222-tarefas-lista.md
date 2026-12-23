---
id: T-20261222-tarefas-lista
title: "A lista de tarefas fica curta, com o que pede atenção primeiro"
titulo: "Lista de tarefas curta e em ordem"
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
  - src/components/Tarefas.tsx
  - src/app/globals.css
  - tests/e2e/lista-de-tarefas.spec.ts
  - tests/e2e/alvos-390-tarefas.spec.ts
creates_paths:
  - src/lib/tarefas-lista.ts
  - src/components/tarefas.css
  - tests/unit/tarefas-lista.spec.ts
source_note: "F18a tarefas-lista"
created: 2026-12-23T02:07:41Z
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
accepted_at: 2026-12-23T02:30:27Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tarefas-lista.spec.ts
    - tests/e2e/lista-de-tarefas.spec.ts
    - tests/e2e/alvos-390-tarefas.spec.ts
signed_off: true
signed_off_by: supervisor:Tereza
signed_off_at: 2026-12-23T02:08:53Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1abd7a8d794bd670c63cdf04dcb4d202dd89a12a42ac4d454bbfed7c9201bada
accepted_tier: 1
accepted_attempt_id: adb6da1b-1917-4a7d-9b9b-7845dc0b8590
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1abd7a8d794bd670c63cdf04dcb4d202dd89a12a42ac4d454bbfed7c9201bada
acceptance_record_digest: sha256:351fa1cb851c4a0ace1b8a5c6dacc80954c27d2cfa4e3d5e02eddc419ca238c9
---
Papel: worker Luana | especialista-telas; leia a definição dela e atue como tal.

# A lista de tarefas fica curta, com o que pede atenção primeiro

## Pedido do dono
"Precisa de ajuste" (22/12, 21h, sobre a página da tarefa e a lista que leva a ela). E: "quero acesso fácil a esses caminhos" (22/12, 21h05: da tarefa às execuções).

## Behavior
- **B-1** — Cada cartão tem cerca de 64 px: o título inteiro (14/19 px, peso 600, nunca cortado) e, embaixo, uma linha com a pílula do estado e "bot · período · tempo". À direita, "N execuções" e o custo. O resumo sai do cartão [pedido: "Precisa de ajuste"]
- **B-2** — A pílula, `data-testid="tarefa-estado"`: ◌ Planejada, ● Em andamento, ◐ Esperando você, ◐ Esperando, ✓ Concluída, – Cancelada, ? Estado desconhecido. O ícone é `aria-hidden`; nunca aparece o código em inglês [pedido: "Precisa de ajuste"]
- **B-3** — O cartão inteiro abre a tarefa: o título é o link (`data-testid="tarefa-link"`, `/tarefas/<n>`) e o `::after` dele cobre o cartão. "N execuções" é outro link, por cima, para `/?tarefa=<n>` [pedido: "quero acesso fácil a esses caminhos"]
- **B-4** — O que não tem valor não aparece: nada de "0 execuções", "≈ US$ 0,00" nem "Sem resumo". Sem execução, a linha diz "Na fila" (planejada) ou "Esperando a primeira execução" (em andamento). Com chamadas e sem preço: "custo não calculado" [pedido: "Precisa de ajuste"]
- **B-5** — Ordem de saída, "Por situação": espera você, em andamento, esperando, planejada, concluída, cancelada; dentro de cada uma, a mexida por último primeiro. O seletor novo "Ordem" troca para "Mais recentes" [pedido: "Precisa de ajuste"]
- **B-6** — 10 cartões de saída. Embaixo, um grupo de botões `data-testid="tarefa-quantas"`: "10", "25", "50" e "Tudo (N)", só os que mudam alguma coisa, com `aria-pressed` no que vale agora. Com 10 tarefas ou menos, nenhum botão. Mudar um filtro volta a 10 [pedido: "Precisa de ajuste"]
- **B-7** — A 390 px os filtros ficam em 2 colunas (até 140 px de altura, alvos de 44 px), com os rótulos só para o leitor de tela; nada rola de lado. O contraste passa nos dois temas [pedido: "Precisa de ajuste"]

## Onde mexer (arquivo e função)
- `src/lib/tarefas-lista.ts` (novo, funções puras; `tests/unit/tarefas-lista.spec.ts` fixa nomes e resultados): `ordena(tarefas, ordem)`, com `Ordem = "situacao" | "recentes"`, sem mudar a lista recebida; `semExecucao(estado)`; `opcoes(total)`
- `src/components/Tarefas.tsx`: `Cartao`, o seletor de ordem (`id="filtro-ordem"`, rótulo "Ordem") e os botões de quantidade. Os filtros de estado, bot e período, o contador e os estados vazios ficam como estão
- `src/components/tarefas.css` (novo, importado por `Tarefas.tsx`): todo o estilo da aba
- `src/app/globals.css`: saem as 14 linhas da aba Tarefas (do comentário "aba Tarefas: um cartão por pedido" até `.tarefa-numeros`). As linhas da página da tarefa, logo abaixo (do comentário "página da tarefa (/tarefas/<n>)" em diante), são de outra folha: não mexa nelas

## O desenho (só em `tarefas.css`)
| Peça | Medidas |
|---|---|
| Cartão | `position: relative`, grade `minmax(0, 1fr) auto`, `min-height: 64px`, `margin-top: 8px`, `padding: 8px 12px`, borda de 1 px e `--radius-md`; no hover, borda `--color-muted` |
| Link do título | foco visível no cartão inteiro: `outline` de 2 px `--color-strong` no `::after`, 2 px para fora |
| Pílula | `padding: 0 8px`, borda de 1 px, raio 999 px, 12/20 px; `data-cor` com `criado`, `andamento`, `esperando`, `concluido`, `sem-resultado` ou `sem-sinal`; borda no tom do estado e texto no tom `-t` (`--criado`/`--criado-t`, `--run-t`, `--espera`/`--espera-t`, `--ok`/`--ok-t`, `--semres`/`--semres-t`, `--semsin`/`--semsin-t`): são variáveis que já existem |
| Números à direita | `position: relative; z-index: 1`, etiquetas de 28 px (13 px, raio 999 px, fundo `--color-canvas`). O bloco não recebe clique (`pointer-events: none`), só o link dentro dele |
| Filtros | uma linha, `min-height: 44px`; contador encostado à direita; seletores de 28 px, ou 44 px abaixo de 900 px |
| Botões de quantidade | centralizados, 12 px acima; 44 px de largura mínima e 32 px de altura (44 px abaixo de 900 px) |
| Abaixo de 600 px | cartão numa coluna só, com os números embaixo e o link com 44 px; filtros em duas colunas iguais, com o contador nas duas |

Nenhuma cor fixa em `.tsx`, nenhuma animação nem transição.

## Context
Os testes já estão no repositório: `tests/unit/tarefas-lista.spec.ts` (TL-1 a TL-4) e os migrados `tests/e2e/lista-de-tarefas.spec.ts` (LT-1 a LT-8) e `tests/e2e/alvos-390-tarefas.spec.ts` (AL-390 e AL-1440). Nenhum dado nem rota de API muda.

## Goal
Quem abre a aba Tarefas vê primeiro o que espera por ele e o que está rodando, em cartões curtos, e chega às execuções com um clique.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/tarefas-lista.spec.ts`: `Failed to resolve import` ou `Cannot find module` de `src/lib/tarefas-lista` (arquivo novo)
- `tests/e2e/lista-de-tarefas.spec.ts`, 4 falham: LT-2 recebe `bot-a · 22/12/2026 · 3 execuções` na linha; LT-3 `toHaveCount` 10, recebido 30; LT-6 `1248: maior cartão`, `Expected: <= 104`, `Received: 129`; LT-7 recebe a ordem da API. LT-1, LT-4, LT-5 e LT-8 já passam
- `tests/e2e/alvos-390-tarefas.spec.ts`: os 2 já passam e são guardas

## Rótulos
- texto novo: `Ordem`, `Por situação`, `Mais recentes`, `Tudo (N)`, `Na fila`, `Esperando a primeira execução`, `custo não calculado`
- texto que sai: `Mostrar mais N`, `Sem resumo`

## Bordas
- entrada: tarefa sem execução, sem preço, sem data ou com estado desconhecido (tests/unit/tarefas-lista.spec.ts, eval_1)
- legado: filtros, contador e estados vazios continuam iguais (tests/e2e/lista-de-tarefas.spec.ts, eval_2)
- colisao: duas tarefas mexidas no mesmo instante saem pelo maior número (tests/unit/tarefas-lista.spec.ts, eval_1)
- tempo: n/a — a lista é lida ao abrir, como hoje
- falha: a API que falha mostra "Tentar de novo", como hoje (tests/e2e/lista-de-tarefas.spec.ts, eval_2)
- real: `/tarefas` na prévia a 1248×790 e a 390 depois do merge (tests/e2e/lista-de-tarefas.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, a ordem e as opções de quantidade
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/tarefas-lista.spec.ts && npm run typecheck && npx vitest run tests/unit/tarefas-lista.spec.ts; }
# eval_2: só os casos de tela que a folha cria ou muda
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/lista-de-tarefas.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-de-tarefas.spec.ts tests/e2e/alvos-390-tarefas.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "ordem por situação, o que dizer sem execução e quantas mostrar (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "cartões curtos, clique, ordem, quantidade, celular e contraste (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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

## Papéis
- supervisor: Tereza | agentspec:architect:genai-architect
- worker: Luana | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
