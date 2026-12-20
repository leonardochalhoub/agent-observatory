---
id: T-20261219-passos-raiz-grupo
title: "Passos: a raiz com mais de 10 filhos diretos vira grupo recolhido (F7a, item 2 do Designer)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Spans.tsx
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-19T19:28:28Z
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
execution_backend: claude
acceptance_record_digest: sha256:21ecd591a584c47f408fc80bbd4cd4f7a4f2d745afb542acc5b5b405a4821256
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-19T23:34:53Z
signed_off_sig: hmac-sha256-v3:705d1b9b:946e0c53b96dcfefdbba2a5323e26549310fed0913fb4cae58409727142a498a
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T00:24:21Z
accepted_tier: 1
accepted_attempt_id: f0c0b7d0-cdb3-422e-b8e9-7a93455e0a71
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:946e0c53b96dcfefdbba2a5323e26549310fed0913fb4cae58409727142a498a
---

# "Passos: a raiz com mais de 10 filhos diretos vira grupo recolhido (F7a, item 2 do Designer)"

> **Why:** Na execução 77 a raiz dos Passos tem 43 filhos diretos e a lista recolhida mede ~1.390 px a 1440 e ~1.750 px a 390 (pendência 1 da F6h). O Designer pediu que a raiz com mais de 10 filhos diretos seja um grupo recolhido, com o resumo na linha (N passos, duração e equivalente). Protótipo descartável (fora da árvore) provou os testes antes do bind.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Em `Spans.tsx`, `grupos()` passa a tratar a raiz (agente de `depth` 0) como grupo quando ela tem mais de 10 filhos diretos (passos de `depth` 1 abaixo dela). Tudo o mais fica como na F6h: grupo recolhido por padrão, o filtro ("Tipo de passo" ou "Só erros") força os grupos abertos, 30 linhas por vez com "Mostrar mais N". Com 10 filhos diretos ou menos nada muda. Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/components/Spans.tsx`.
1. Uma constante `RAIZ_MAX = 10` perto de `LOTE`, com comentário: "raiz com mais filhos diretos que isso vira grupo recolhido".
2. Em `grupos()`: a guarda `s.kind !== "agente" || s.depth < 1` perde o `s.depth < 1` (só agente); depois de calcular `below`, se `s.depth < 1` e o número de passos de `below` com `depth === s.depth + 1` for `<= RAIZ_MAX`, não é grupo (`return`). Agente com `depth >= 1` segue como hoje.
3. O resumo (contagem no botão "N passos", duração e equivalente somado dos modelos de baixo) já sai do `Grupo` e da `Linha`; não crie mais nada.
4. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

A raiz com mais de 10 filhos diretos vira um grupo recolhido, com o resumo na linha (N passos, duração, custo).
Aberta, mostra 30 por vez.
Com tudo recolhido, a lista a 1440 mede ≤ 30 × 40 px + controles (≈ 1.300 px), e o primeiro grupo-raiz tem aria-expanded=false.
O limite de 700 px vale como meta para execuções com ≤ 15 passos diretos.

## Behavior

- **B-1** [pedido: "A raiz com mais de 10 filhos diretos vira um grupo recolhido"] — THEN com mais de 10 filhos diretos a raiz é uma linha de grupo recolhida (`aria-expanded=false`, botão "N passos" com todos os passos de baixo) e é a única linha da tabela.
- **B-2** [pedido: "com o resumo na linha (N passos, duração, custo)"] — THEN a linha da raiz mostra a duração dela e o equivalente somado dos modelos de baixo, igual à soma dos filhos.
- **B-3** [pedido: "Aberta, mostra 30 por vez"] — THEN aberta, a raiz mostra 30 linhas, "Mostrar mais N" soma o resto e o contador acompanha; o filtro força a raiz aberta, como nos outros grupos; com 10 filhos diretos ou menos a raiz não é grupo.
- **B-4** [pedido: "O limite de 700 px vale como meta para execuções com ≤ 15 passos diretos"] — THEN com 15 filhos diretos a tabela recolhida mede até 700 px a 1440 e a 390, sem rolagem horizontal.

## Testes por comportamento

B-1 e B-2: `tests/e2e/passos-raiz-grupo.spec.ts` RG-1 e RG-2. B-3: RG-3, RG-4 (guarda) e RG-5. B-4: RG-7. Nenhum passo some: RG-6 (guarda).

Base (mensagem medida no ponto de partida): RG-1 falha em `toHaveCount` (`Expected: 1`, `Received: 30`); RG-2 em `toHaveText` (`Expected: "≈ US$ 16,00"`, `Received: ""`); RG-3 em `locator.click` (Timeout: não há botão na raiz); RG-5 em `toBeDisabled` (`element(s) not found`); RG-7 em `toHaveAttribute` (`Expected: "false"`, `element(s) not found`). RG-4 e RG-6 passam na base: são guardas.

Testes antigos contraditos, migrados no próprio spec antes do bind (nenhuma asserção de dado perdida; só abrem a raiz): o helper novo `abrirRaiz` em `tests/e2e/grupos.ts` (também chamado por `mostrarTudo`); `passos-390.spec.ts`, `passos-390-cabecalho.spec.ts`, `passos-tabela.spec.ts` e `passos-trilho-controles.spec.ts` (o `abre` abre a raiz); `spans.spec.ts` (confere a raiz recolhida com 1 linha e a abre antes das 30); `procedencia.spec.ts` E-PROV (a linha de grupo dos Passos tem o equivalente somado de vários agentes: o teste aceita refs de mais de uma execução da árvore, do mesmo escopo). A área inteira (`passos|arvore|spans|traces|detalhe|procedencia|total-handoff|layout|visual-geral|totais|cartao|grafo|tres-zonas`, 201 testes, com o axe V2 e V7) passou no protótipo.

## Bordas

- entrada: raiz com 10 e com 11 filhos diretos (tests/e2e/passos-raiz-grupo.spec.ts, RG-4 e RG-1)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere os Passos da execução 77 antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/passos-raiz-grupo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-raiz-grupo.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/passos-raiz-grupo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-raiz-grupo.spec.ts tests/e2e/passos-tabela.spec.ts tests/e2e/passos-trilho-controles.spec.ts tests/e2e/spans.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
