---
id: T-20261217-ao-vivo-titulo
title: "Estado ao vivo na linha do título da execução"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/RunTabs.tsx
  - src/app/globals.css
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
signed_off_at: 2026-12-18T18:13:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d9850d15045c1025d221e2552098e926504e5af5782291d0cc1405333f017bce
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-18T18:48:11Z
accepted_tier: 1
accepted_attempt_id: 1c532a18-8754-49b7-911d-662c71f5a7f5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d9850d15045c1025d221e2552098e926504e5af5782291d0cc1405333f017bce
acceptance_record_digest: sha256:95155051cc187952cd1d0906d1f8254b32d7816d3295d1f585721136cb977e64
---

# "O estado 'ao vivo' sobe para a linha do título da execução"

> **Why:** A revisão do Designer (F6, item 11) achou que a 1280 o "ao vivo" desce para a 3ª linha do cabeçalho da execução. Hoje o `LiveStatus` fica dentro da linha de dados (`.cab-linha`), com `margin-left: auto`, e cai numa linha própria quando os dados ocupam a largura. Protótipo descartável provou que tirá-lo de `.cab-linha` e dar-lhe uma área própria na linha do título resolve.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O estado ("ao vivo" ou "dados de hh:mm:ss") fica na linha do título do cabeçalho da execução, a 1280 e a 1440, que continua com até 3 linhas e até 120 px a 1280x720. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/RunTabs.tsx` e `src/app/globals.css`.

1. Em `RunTabs.tsx`, na função `Cabecalho`, o `<LiveStatus />` que fecha o `<div className="cab-linha">` passa para depois dele: fica filho direto do fragmento (portanto filho direto de `.run-cabecalho`), logo abaixo do `</div>` de `cab-linha`. Nada mais muda no arquivo.
2. Em `globals.css`, no `@media (min-width: 900px)` do cabeçalho: a regra `.run-cabecalho.card` passa a `grid-template-columns: auto minmax(0, 1fr) auto auto; grid-template-areas: "voltar titulo aviso abas" "linha linha linha linha";` (o resto da regra não muda); a regra `.run-cabecalho > .cab-linha, .run-cabecalho > .aviso-conexao { grid-area: linha; }` vira duas: `.run-cabecalho > .cab-linha { grid-area: linha; }` e `.run-cabecalho > .aviso-conexao { grid-area: aviso; align-self: start; padding-top: 4px; }`. Abaixo de 900 px a coluna única não muda (o estado desce para depois da linha de dados).
3. Nenhuma cor nova: só tokens. Nada mais muda: nenhum outro componente, nenhum teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 11, e a tarefa F6b:
O estado ("ao vivo" e "dados de hh:mm:ss") fica na linha do título, e não numa 3ª linha.
a 1280 e a 1440, o cabeçalho tem ≤ 3 linhas, e o estado está na mesma linha visual do título (mesmo top, ±4 px)
o cabeçalho continua com ≤ 120 px a 1280x720

## Behavior

- **B-1** [pedido: "o estado está na mesma linha visual do título (mesmo top, ±4 px)"] — THEN a 1280 e a 1440 o topo do estado difere do topo do título em até 4 px, e o texto é "ao vivo" ou "dados de hh:mm:ss".
- **B-2** [pedido: "a 1280 e a 1440, o cabeçalho tem ≤ 3 linhas"] — THEN a 1280 e a 1440 os elementos do cabeçalho ocupam no máximo 3 linhas visuais.
- **B-3** [pedido: "o cabeçalho continua com ≤ 120 px a 1280x720"] — THEN a 1280x720 o cabeçalho tem até 120 px e o estado fica inteiro dentro dele.
- **B-4** [pedido: "fica na linha do título"] — THEN o estado fica à direita do título e termina antes das abas, sem cobri-las.
- **B-5** [pedido: "e não numa 3ª linha"] — THEN o `cabecalho-compacto` K-1 (migrado) vale: o estado está dentro do cabeçalho, na linha 1 (a do título), e a linha 2 segue com projeto, data, duração, contagens e total.

## Testes por comportamento

B-1: `tests/e2e/ao-vivo-titulo.spec.ts` (AT-1). B-2: AT-2. B-3: AT-3 e `tests/e2e/cabecalho-compacto.spec.ts` K-1. B-4: AT-4. B-5: K-1 (migrado); `ao-vivo*`, `execucao*`, `grafo-tela*` e `layout*` na conferência (fora do eval, por peso).

Base (mensagens medidas): AT-1 `1280: topo do estado 105 x topo do título 73` (diferença de 32 px); AT-4 `estado termina antes das abas` (recebeu 1239, esperava ≤ 956,5); AT-2 e AT-3 passam na base com os dados da fixture (guardas: o cabeçalho já tinha 3 linhas e menos de 120 px; o `ao vivo` descia para a 3ª linha só com dados mais largos); `cabecalho-compacto` K-1 migrado falha na base (`aviso-conexao` dentro de `linha 1`).

Migração dos e2e antigos: a suíte completa rodou contra um protótipo descartável fora da árvore com esta mudança e só o `cabecalho-compacto` K-1 contradisse ("o ao vivo na linha 2"). Foi migrado no spec antes do bind: K-1 agora exige o estado dentro do cabeçalho e na linha do título (linha 1), e a linha 2 sem ele; nenhuma asserção de dado se perdeu. Resultado no protótipo (com as três folhas da F6b): 444 e2e passaram, um arquivo por vez sob o cadeado.

## Bordas

- entrada: n/a — sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio novos; o estado desconectado ("dados de hh:mm:ss" com o botão "Reconectar agora") usa o mesmo componente e a mesma área; coberto por `tests/e2e/reconexao.spec.ts` e `tests/e2e/ao-vivo.spec.ts` na conferência (sem mudança de lógica)
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere a execução 77 no navegador com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/ao-vivo-titulo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo-titulo.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/ao-vivo-titulo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ao-vivo-titulo.spec.ts tests/e2e/cabecalho-compacto.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
- Não mude a lógica do `LiveStatus` (`data.ts`) nem o texto do estado; só o lugar dele no cabeçalho.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
