---
id: T-20261218-abas-detalhe
title: "As abas do detalhe sobem para logo abaixo da identidade; as métricas vão para o Resumo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Detail.tsx
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T22:00:00Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-19T06:02:26Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4a0abeaba1684299807ceab898bb66c60627e951a1249c102e83be1ef6600acc
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T06:47:13Z
accepted_tier: 1
accepted_attempt_id: 28878843-00aa-43c6-ad46-55b3837c2178
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4a0abeaba1684299807ceab898bb66c60627e951a1249c102e83be1ef6600acc
acceptance_record_digest: sha256:193d47c478f436600216002b5373182a680b1efd467bef88a4607000ec1ac311
---

# "As abas do detalhe ficam logo abaixo da identidade do agente; as métricas vão para a aba Resumo"

> **Why:** A revisão do Designer (F6, item 10) achou que as abas do detalhe (Contexto, Entrada e saída, Decisões, Tokens) ficam abaixo de dez linhas de métricas (a 1440, a 689 px do topo do painel na fixture): para chegar ao conteúdo é preciso rolar. Decisão do coordenador: as abas sobem para logo abaixo da identidade e as métricas passam para uma 1ª aba "Resumo", aberta por padrão. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No detalhe de um agente, a faixa de abas fica logo abaixo da identidade (papel, nome e Fechar), a no máximo 140 px do topo do painel a 1440; a 1ª aba é "Resumo" (selecionada ao abrir) e guarda o cartão de métricas de antes, seguida de Contexto, Entrada e saída, Decisões e Tokens; as setas, Home e End seguem trocando de aba. Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/components/Detail.tsx` (função `DetalheAgente` e a constante `ABAS`).

1. `ABAS` ganha `{ id: "resumo", label: "Resumo" }` na 1ª posição; o estado `aba` começa em `"resumo"`. As setas, Home e End já usam `ABAS`, então seguem valendo (circulares).
2. O `<AgentCard ... />` sai de antes da faixa de abas e entra num `panel("resumo", ...)` (o `panel` existente, com `role="tabpanel"`), logo depois da faixa de abas e antes do `!detail ? ... : ...`. Enquanto `node` ou `tree` não carregaram, o painel mostra `<Estado tipo="carregando" />`. O cartão não muda por dentro (mesmos campos, `data-testid="agent-card"`, `card-own`, `card-subtree`).
3. Nenhum outro componente, nem CSS, nem teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 10, e a tarefa F6e:
as abas ficam logo abaixo da identidade do agente (papel, nome, Fechar). As métricas passam para uma 1ª aba "Resumo", aberta por padrão, seguida de Contexto, Entrada e saída, Decisões e Tokens.
Toda legenda de campo (Início, Fim, Entrada...) tem ≥ 12 px.
a 1440, com o detalhe aberto num worker da 77, o topo das abas fica a ≤ 140 px do topo do painel
"Resumo" está selecionada ao abrir e mostra os mesmos números de antes
nenhum texto do painel tem menos de 12 px
as abas seguem o padrão de tablist (setas do teclado, aria-selected)

## Behavior

- **B-1** [pedido: "o topo das abas fica a ≤ 140 px do topo do painel"] — THEN a 1440, com o detalhe de um worker aberto, o topo da faixa de abas fica a no máximo 140 px do topo do painel e vem antes do cartão de métricas.
- **B-2** [pedido: "está selecionada ao abrir"] — THEN as abas são Resumo, Contexto, Entrada e saída, Decisões e Tokens, nessa ordem, com Resumo selecionada ao abrir.
- **B-3** [pedido: "mostra os mesmos números de antes"] — THEN o Resumo mostra o cartão com as métricas de antes (temperatura, esforço, "Só este agente", início, fim, duração, contexto máximo e custos) e as outras abas não o mostram.
- **B-4** [pedido: "nenhum texto do painel tem menos de 12 px"] — THEN nenhum texto do painel tem menos de 12 px, em nenhuma aba.
- **B-5** [pedido: "as abas seguem o padrão de tablist (setas do teclado, aria-selected)"] — THEN setas, Home e End trocam de aba (circular) e levam o foco, com `aria-selected` e `tabindex` roving.
- **B-6** [pedido: "mostra os mesmos números de antes"] — THEN `totais.spec.ts` e a procedência seguem verdes (conferência).

## Testes por comportamento

B-1: `tests/e2e/abas-detalhe.spec.ts` (AD-1). B-2: AD-2. B-3: AD-3. B-4: AD-4 (guarda). B-5: AD-5 e `tests/e2e/tres-zonas.spec.ts` (TZ-3, migrado). B-6: `tests/e2e/totais.spec.ts` e `tests/e2e/procedencia.spec.ts` na conferência. Conferência (fora do eval, por peso): `lista*`, `execucoes*`, `detalhe*`, `grupo*`, `juiz*`, `procedencia*`, `layout*`, `tres-zonas*`, `detalhe-libera-centro*`, `controles-tipografia`, `totais`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas, a 1440): AD-1 `topo das abas a 689 px do topo do painel` (esperava ≤ 140); AD-2 a lista de abas sem "Resumo"; AD-3 e AD-5 não acham a aba `detail-tab-resumo`. AD-4 passa na base, como guarda (na execução 77 real nenhum texto do painel está abaixo de 12 px).

Migração dos e2e antigos: a suíte da área (cerca de 70 arquivos) rodou contra um protótipo descartável fora da árvore com esta mudança, somada às outras folhas da F6e; contradisseram a decisão (o painel abre no Resumo, e o cartão só aparece nele) onze testes em sete arquivos, migrados no spec antes do bind, sem perder asserção de dado: `detalhe-b` B-1 (Resumo selecionado ao abrir; Contexto e Entrada e saída não) e B-4 (abre a aba Contexto antes de olhar o painel); `detalhe-c` C-1 (a lista de abas começa com "Resumo"); `detalhe-layout` L-1 (foco no título ao abrir, depois abre a aba Contexto), L-3, L-4 e L-5 (abrem a aba Contexto, `abrirContexto`); `tres-zonas` TZ-3 (as setas partem de Contexto e a volta circular passa por Resumo); `contexto-fonte` C2 (a prova do contexto máximo é aberta na aba Resumo); `acabamento-lista-detalhe` A-3 (sem contexto registrado: o texto fica no Resumo, aberto por padrão, sem abrir a aba Contexto) e A-2 (o texto "contexto máximo" aparece uma vez no Resumo e nenhuma nas outras abas, com um só `data-field="contexto"` no DOM).

## Bordas

- entrada: n/a — sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — as métricas são as mesmas de antes, só mudam de lugar
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere o grupo de juízes e o detalhe da execução 77 com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/abas-detalhe.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/abas-detalhe.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/abas-detalhe.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/abas-detalhe.spec.ts tests/e2e/detalhe-b.spec.ts tests/e2e/detalhe-c.spec.ts tests/e2e/detalhe-layout.spec.ts tests/e2e/tres-zonas.spec.ts tests/e2e/contexto-fonte.spec.ts tests/e2e/acabamento-lista-detalhe.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 100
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
