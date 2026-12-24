---
id: T-20261222-aprendeu-celular
title: "Desempenho no celular: folga nos números e frase inteira"
titulo: "Desempenho no celular"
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
  - src/components/DesempenhoCiclo.tsx
  - src/components/desempenho-ciclo.css
  - tests/e2e/aprendeu-acabamento.spec.ts
creates_paths: []
source_note: "F18a aprendeu-celular"
created: 2026-12-24T10:44:50Z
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
accepted_at: 2026-12-24T10:52:53Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/aprendeu-acabamento.spec.ts
signed_off: true
signed_off_by: supervisor:Isabel
signed_off_at: 2026-12-24T10:46:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8b36b028f66bdb989c044c5839bc839e63ce214283ccb9c382db487f0d31036c
accepted_tier: 1
accepted_attempt_id: 4c806f40-8e5a-46f7-a464-c5ce8fcf6107
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8b36b028f66bdb989c044c5839bc839e63ce214283ccb9c382db487f0d31036c
acceptance_record_digest: sha256:c60afcb87dc3af811c0ae4c4a8ab5d36053bea8061e6b278d05357d23f209b59
---
Papel: worker Davi | especialista-telas; leia a definição dela e atue como tal.

# Desempenho no celular e na janela média (folha 5, a última da tarefa 270)

## Pedido do dono
Trechos literais de `SPEC_F73_ABA_APRENDEU.md` (versão 5).

- **P1** · você, 24/12/2026 01:26, chat do Professor: "A aba Performance precisa ser mais útil [...], porque as lições serão aprendidas via loop da dark factory. Ali precisa estar o suprassumo das informações sobre essas melhorias, mais do que temos hoje"
- **R-9.** A aba **DEVE** ter a aparência da amostra que você viu, peça por peça, e não só o tamanho dela: o mesmo texto, o mesmo peso, os mesmos desenhos e a mesma ordem. [P1, D8, F3, F7] Prova: A-9.
- **A-9.** Cada peça da tabela do anexo I está na página como na coluna "Como fica", nas três larguras e nos três idiomas. A 1272 × 649 a faixa fica em uma linha e a página em 649 px, também com o nome de causa mais comprido e com horas de dois dígitos.
- **D9** · 24/12/2026: a seta do bloco Ganho desce, como na amostra. Nesta página, "para cima" já quer dizer que a tarefa passou do previsto; uma seta que sobe para dizer "ganho" contradiria isso na mesma tela (F8).

Visto na página de verdade, às 7h33 de 24/12, no Chrome do Windows: a 390 o "11 de 22" encosta em "tarefas passaram do previsto" (0 px) e a 984 sobram 6 px; "semana passada, 32 min" quebra e deixa "min" sozinho na linha de baixo; o link da causa, na faixa, tem 32 px de altura a 984, e os outros alvos têm 44.

## Behavior
- **B-1** — Abaixo de 1200 px, os textos dos blocos empilhados (rótulo, frase e apoio) começam todos no mesmo x, pelo menos 12 px depois do fim do maior número da coluna, tenha ele um, dois ou três dígitos. Com número curto, a frase fica onde está hoje: 84 px depois do começo do número a 984, 78 px a 390. [pedido: "nas três larguras e nos três idiomas"] Prova: AA-12, AA-11 (eval_2).
- **B-2** — Abaixo de 700 px, o bloco cujo texto quebra cresce, e nada transborda; sem quebra, cada bloco tem 72 px e o quadro 290, como hoje. [pedido: "peça por peça"] Prova: AA-12 (eval_2); as medidas antigas, na conferência (AT).
- **B-3** — Abaixo de 700 px, "Do pedido à entrega: {tempo}" e "semana passada, {tempo}" ficam cada um inteiro na sua linha, sem ponto no começo. De 700 px para cima ficam na mesma linha, com " · " entre os dois, como hoje. O `title` não muda. [pedido: "o mesmo texto, o mesmo peso"] Prova: AA-12, AA-5 (eval_2).
- **B-4** — Abaixo de 1200 px, o botão da causa (`pesa-causa`) tem 44 px de altura, e a faixa não cresce (52 px a 984, 104 a 390). [pedido: "nas três larguras e nos três idiomas"] Prova: AA-12 (eval_2); a altura da faixa, na conferência (AT).
- **B-5** — A seta do bloco Ganho desce: `d="M2 4l4 4 3-3 5 6M10 11h4V7"`, com o mesmo traço dos outros três. [pedido: "a seta do bloco Ganho desce, como na amostra"] Prova: AA-12 (eval_2).
- **B-6** — De 1200 px para cima, só a seta do Ganho muda. [pedido: "A 1272 × 649 a faixa fica em uma linha e a página em 649 px"] Prova: AA-5 (eval_2); o resto do arquivo, na conferência.

## Onde mexer
1. `src/components/desempenho-ciclo.css`
   - Em `@media (max-width: 1199.9px)`: a coluna do número passa a ser do quadro, e não de cada bloco. `.desempenho-ciclo` ganha quatro trilhas, `repeat(2, minmax(96px, max-content) minmax(0, 1fr))`; cada `.al-bloco` ocupa duas (`grid-column: span 2`) com `grid-template-columns: subgrid` e `column-gap: 12px`. As áreas `num`, `rot`, `fra` e `apo`, o recuo de 9px 18px e a altura de 146 px ficam.
   - Em `@media (max-width: 699.9px)`: `.desempenho-ciclo` com duas trilhas, `minmax(86px, max-content) minmax(0, 1fr)`, `grid-auto-rows: minmax(72px, auto)` e `height: auto`; no `.al-bloco` fica só o recuo de 10px 14px.
   - O mínimo da trilha conta o recuo do bloco (18 ou 14) e metade do vão (6): 18 + 72 + 6 = 96 e 14 + 66 + 6 = 86. É isso que deixa a frase no lugar de hoje com número curto.
   - `.al-prazo`: o " · " vem de `.al-prazo > span + span::before`, para todas as larguras; abaixo de 700 px, `content: none`, e cada `span` filho é `display: block; white-space: nowrap`.
   - `.desempenho .desempenho-pesa button`: abaixo de 1200 px, `min-height: 44px` com `margin: -6px 0`, para a faixa não crescer; abaixo de 700 px continua `margin: -10px 0`.
2. `src/components/DesempenhoCiclo.tsx`
   - `DESENHO.ganho`: o caminho do B-5.
   - `DesempenhoPesa`: `semana` perde o "· " do começo (agora vem do CSS); o `title` junta as duas partes com " · ".

## Armadilhas
- Num subgrid, `getComputedStyle(...).gridTemplateColumns` devolve "subgrid …", e não uma medida: por isso o AA-11 mudou e agora mede a posição da frase.
- `.al-bloco .esqueleto` ocupa `grid-column: 1 / -1`: continua valendo dentro do subgrid.
- Nenhum texto novo: não mexa em `src/i18n/`.
- `next build` confere os tipos dos testes.

## Context
Testes desta folha: `tests/e2e/aprendeu-acabamento.spec.ts`, com o AA-12 novo e uma linha do AA-11 trocada (media a trilha do bloco, que passa a ser do quadro). Provados em 24/12 (`~/.local/state/obs-270/prova-cel.txt`) sobre o `painel-v1` com a folha 4, com protótipo descartável, nunca commitado.

## Sem prova
- O celular de verdade e o Chrome do Windows, com os números do dia: o Professor confere na prévia depois do merge.

## Goal
No celular e na janela média, cada número tem folga, cada frase fica inteira e os quatro desenhos dizem a mesma coisa que o resto da página.

## Mensagens esperadas na base
- eval_1: verde na base (nenhum tipo novo).
- eval_2: o AA-12 para em "folga depois do número"; o AA-5 e o AA-11 já passam.

## Rótulos
- nenhum texto novo nem retirado.

## Bordas
- entrada: números de um, dois e três dígitos no bloco Erro (tests/e2e/aprendeu-acabamento.spec.ts)
- legado: as medidas da amostra a 984 e a 390 não mudam com número curto (tests/e2e/aprendeu-tela.spec.ts)
- colisao: bloco com o maior número empurra a frase dos outros da coluna, para ficarem alinhadas (tests/e2e/aprendeu-acabamento.spec.ts)
- tempo: sem semana passada, a comparação não aparece nem deixa ponto (tests/e2e/aprendeu-tela.spec.ts)
- falha: n/a — só aparência; os estados de carga e de erro não mudam
- real: n/a — conferência manual do Professor na prévia, no Chrome do Windows

## Success Criteria

```bash
# eval_1: tipos, as proibições de cor e a tabela de textos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/desempenho-aprendeu.spec.ts --maxWorkers=2
}
# eval_2: a coluna do número, a faixa e a seta no navegador, com o build e a trava do e2e
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build >/dev/null 2>&1 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/aprendeu-acabamento.spec.ts -g "número"
}
```

O resto do `aprendeu-acabamento` e o `aprendeu-tela` inteiro (as medidas a 1272, 984 e 390) rodam na conferência final.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, proibições de cor e tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-6]
    terminal: false
    expected_duration_sec: 45
  - id: eval_2
    description: "a coluna do número, a faixa e a seta do Ganho no navegador (e2e, com build e trava)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 90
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
- supervisor: Isabel | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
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
