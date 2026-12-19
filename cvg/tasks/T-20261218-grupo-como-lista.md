---
id: T-20261218-grupo-como-lista
title: "As linhas do grupo de juízes são linhas de lista"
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
signed_off_at: 2026-12-19T05:08:23Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f64bcc9e38224a5efb3cf0ad3bdb071a86a58bac0e235c076144298f36a999bd
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T05:49:53Z
accepted_tier: 1
accepted_attempt_id: 9cd7b550-0586-4241-8c3a-fba5fd0291fa
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f64bcc9e38224a5efb3cf0ad3bdb071a86a58bac0e235c076144298f36a999bd
acceptance_record_digest: sha256:c9eedcb10e56a98c92c1d93143d7c9062709a09545de47b433fd968dac002948
---

# "As linhas do grupo de juízes são linhas de lista, não botões cinza"

> **Why:** A revisão do Designer (F6, item 10) achou que as linhas do grupo de juízes são botões cinza com texto centralizado. Elas devem ser linhas de lista: ícone do veredito, texto, hora, custo e chevron, alinhados à esquerda, sem fundo de botão. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Cada linha do grupo (juízes e workers) no painel de detalhe mostra, alinhados à esquerda e em uma linha: o ícone do veredito, o texto (veredito ou estado · modelo), a hora, o custo e um chevron; sem fundo de botão em repouso, com fundo no hover e anel de 2 px no foco, e com no máximo 44 px de altura. Enter abre o juiz. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Detail.tsx` (função `Grupo`, a `linha`) e `src/app/globals.css` (bloco novo no fim do arquivo).

1. `Detail.tsx`: a linha continua `<li data-testid="grupo-linha" data-external-id>` com um `<button type="button">` dentro (Enter e Espaço já abrem o agente; o nome acessível traz o veredito). O botão passa a ter 5 filhos, nesta ordem: `<span aria-hidden="true" data-testid="grupo-icone">` com o ícone (como hoje); `<span className="grupo-texto">` com `{veredito ou estado} · {modelo}`; `<span className="grupo-hora muted" data-testid="grupo-hora">` com `dateTime(n.own.startedAt)`; `<span className="grupo-custo" data-testid="grupo-custo">` com `usd(n.own.nanoUsd, n.own.missing)`; `<span aria-hidden="true" data-testid="grupo-chevron">›</span>`. As duas `<ul>` do grupo (a principal, `data-testid="grupo-lista"`, e a de dentro do "Mais N itens") ganham `className="grupo-lista"`.
2. `globals.css`, no fim: `.grupo-lista { list-style: none; margin: 0; padding: 0; }`; `.grupo-lista button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 36px; padding: 4px 8px; text-align: left; background: transparent; border: 0; border-radius: var(--radius-md); }`; `.grupo-lista button:hover { background: var(--panel); }`; `.grupo-lista button:focus-visible { outline-offset: -2px; }` (o anel de 2 px vem da regra global de `:focus-visible`); `.grupo-texto { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }`; `.grupo-hora, .grupo-custo { flex: none; white-space: nowrap; font-variant-numeric: tabular-nums; }`; `.grupo-custo { text-align: right; }`.
3. Nenhuma cor nova: só tokens. Nenhum outro componente nem teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 10, e a tarefa F6e:
As linhas do grupo deixam de ser botões cinza com texto centralizado. Cada linha: ícone do veredito, texto, hora, custo e chevron, alinhados à esquerda, sem fundo de botão, com hover e foco visíveis.
Continua acessível pelo teclado (Enter abre o juiz) e com o nome acessível do veredito.
toda linha do grupo tem text-align à esquerda, fundo transparente fora de hover e foco e altura ≤ 44 px
cada linha tem ícone de veredito, hora, custo e chevron
Enter numa linha abre o detalhe do juiz
axe sem violação nova

## Behavior

- **B-1** [pedido: "toda linha do grupo tem text-align à esquerda"] — THEN toda linha do grupo tem `text-align` à esquerda, fundo transparente em repouso e no máximo 44 px de altura.
- **B-2** [pedido: "cada linha tem ícone de veredito, hora, custo e chevron"] — THEN cada linha tem ícone (✕ para REFUTED, ✓ para UPHELD), hora, custo e chevron decorativo (`aria-hidden`).
- **B-3** [pedido: "Enter numa linha abre o detalhe do juiz"] — THEN Enter numa linha abre o detalhe do juiz e o nome acessível da linha traz o veredito.
- **B-4** [pedido: "com hover e foco visíveis"] — THEN a linha ganha fundo no hover e anel de 2 px no foco do teclado.
- **B-5** [pedido: "axe sem violação nova"] — THEN `visual-geral` (V7, axe) segue verde.

## Testes por comportamento

B-1: `tests/e2e/grupo-como-lista.spec.ts` (GL-1). B-2: GL-2. B-3: GL-3 (guarda). B-4: GL-4 (guarda). B-5: `tests/e2e/visual-geral.spec.ts` na conferência. Conferência (fora do eval, por peso): `lista*`, `execucoes*`, `detalhe*`, `grupo*`, `juiz*`, `procedencia*`, `layout*`, `tres-zonas*`, `detalhe-libera-centro*`, `controles-tipografia`, `totais`, `visual-geral`.

Base (mensagens medidas): GL-1 `text-align center` (esperava left ou start); GL-2 `hora 0` (não há elemento de hora na linha). GL-3 e GL-4 passam na base, como guardas (o botão já abre com Enter, tem veredito no nome e tem fundo no hover e anel de foco).

Migração dos e2e antigos: a suíte da área (cerca de 70 arquivos) rodou contra um protótipo descartável fora da árvore com esta mudança, somada às outras folhas da F6e; nenhum teste do grupo (`grupo-lista` G-1 a G-8, `juiz-tela`, `cartao*`) contradisse a decisão: os textos de veredito, modelo, hora e custo seguem no botão. Sem migração nesta folha.

## Bordas

- entrada: n/a — sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — a hora usa o `dateTime` que a linha já usava
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere o grupo de juízes e o detalhe da execução 77 com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/grupo-como-lista.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grupo-como-lista.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/grupo-como-lista.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grupo-como-lista.spec.ts tests/e2e/grupo-lista.spec.ts tests/e2e/juiz-tela.spec.ts --max-failures=3; }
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

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
