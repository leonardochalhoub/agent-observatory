---
id: T-20261220-trilho-zero
title: "Passos: nenhum trilho quando a duração mostrada é 0 s (F7c, sobra da F7a)"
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
created: 2026-12-20T00:10:00Z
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
signed_off_at: 2026-12-20T07:42:58Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5ff664a4bcfc437c1862df9d43c4dc6dd43f849a0b1de71af049d7c72f31fc15
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T08:18:22Z
accepted_tier: 1
accepted_attempt_id: 41cfa5d4-15ea-4922-b016-a307fc029d5d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5ff664a4bcfc437c1862df9d43c4dc6dd43f849a0b1de71af049d7c72f31fc15
acceptance_record_digest: sha256:d26bd43fb7f6d08861e9ed70cd42c52f3554c70fc4a49b295329cbe4338dcd3f
---

# "Passos: nenhum trilho quando a duração mostrada é 0 s (F7c, sobra da F7a)"

> **Why:** A F7a tirou o trilho só da duração 0 exata; um passo de 1 a 499 ms mostra "0 s" na tela e ainda ganha o traço mínimo de 2 px (pendência 1 de `RELATORIO_F7a.md`). O critério passa a ser o texto mostrado. Protótipo descartável (fora da árvore) provou os testes antes do bind.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na tabela de Passos, nenhuma linha cujo texto de duração é "0 s" (inclusive um valor arredondado para 0, de 1 a 499 ms) tem trilho no DOM; as linhas com duração de "1 s" ou mais mantêm o trilho de 4 px. Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/components/Spans.tsx`, o `<span className="trilho">` da célula Duração (linha ~220, comentário "F7a: duração 0 s não tem trilho").
1. A condição `s.durationMs > 0` passa a depender do que a tela mostra: o texto vem de `duration(s.durationMs)` (`formatDuration` arredonda para segundos inteiros com `Math.round`); o trilho só aparece quando esse arredondamento é maior que 0, ou seja, `Math.round(s.durationMs / 1000) > 0`. Atualize o comentário da linha.
2. A largura do trilho (`pct`) e o resto da célula não mudam.
3. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Nenhuma barra aparece quando a duração exibida é "0 s", inclusive quando o valor foi arredondado para 0.
O critério vem do texto mostrado, não do valor bruto.
As linhas com duração de 1 s ou mais mantêm o trilho de 4 px.

## Behavior

- **B-1** [pedido: "Nenhuma barra aparece quando a duração exibida é"] — THEN uma linha cuja célula de duração mostra "0 s" não tem `.trilho` no DOM, para 0 ms, 1 ms e 499 ms.
- **B-2** [pedido: "As linhas com duração de 1 s ou mais mantêm o trilho de 4 px"] — THEN uma linha de 500 ms (que a tela mostra como "1 s"), de 3 s e de 4 s tem exatamente 1 trilho de 4 px de altura (guarda: a base já cumpre).
- **B-3** [pedido: "O critério vem do texto mostrado, não do valor bruto"] — THEN na execução da fixture nenhuma linha com texto "0 s" tem trilho e toda linha com outro texto de duração tem um (guarda: a base já cumpre).

## Testes por comportamento

B-1: `tests/e2e/trilho-zero.spec.ts` TZ-1. B-2: TZ-2. B-3: TZ-3. Mais `passos-trilho-controles.spec.ts` e `passos-linha-grupo-trilho.spec.ts`.

Base (mensagem medida no ponto de partida): TZ-1 falha em `toHaveCount` ("trilho de z1", esperado 0, recebido 1). TZ-2 e TZ-3 passam na base: são guardas.

Testes antigos contraditos, migrados no próprio spec antes do bind (sem perder asserção): `passos-trilho-controles.spec.ts` TC-1 usava um passo de 1 ms para provar o mínimo de 2 px; agora o passo `c` tem 500 ms ("1 s" na tela) entre irmãos de 400 s e 200 s, e a razão 2:1 de `b` com `a` continua. A suíte da área (`passos|controles-tipografia|numeros|detalhe|finops|ingest|layout|visual-geral|totais|foco|casca|grupo|tabela|lista|exec|tema|cabecalho|tres-zonas|arvore|menu|grafo`, com o axe V7) passou no protótipo.

## Bordas

- entrada: durações de 0, 1, 499, 500, 3000 e 4000 ms (tests/e2e/trilho-zero.spec.ts, TZ-1 e TZ-2)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — a duração vem do dado, sem relógio novo
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor mede a execução 77 na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/trilho-zero.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trilho-zero.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/trilho-zero.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trilho-zero.spec.ts tests/e2e/passos-trilho-controles.spec.ts tests/e2e/passos-linha-grupo-trilho.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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
