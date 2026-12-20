---
id: T-20261220-datas-rotulo
title: "FinOps: rótulos De e Até sem formato de data (F7b, item 5 do Designer)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Finops.tsx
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
signed_off_at: 2026-12-20T05:30:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:01e65eb9cd555e5dfd1ee309449c4219b75b98e70dd954ebe6e891a8edcf9e67
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T05:49:32Z
accepted_tier: 1
accepted_attempt_id: 64bcac67-a452-439f-808a-3c443fa03b6a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:01e65eb9cd555e5dfd1ee309449c4219b75b98e70dd954ebe6e891a8edcf9e67
acceptance_record_digest: sha256:be3395c14d986423415dd29fe7c0632b7c4bfd2c16a045d88e969f4f21f6249a
---

# "FinOps: rótulos De e Até sem formato de data (F7b, item 5 do Designer)"

> **Why:** Os campos de data do FinOps têm os rótulos "De (dd/mm/aaaa)" e "Até (dd/mm/aaaa)", que dizem o formato do navegador e poluem o filtro (item 5 de `REVISAO_DESIGNER_F7.md`). A correção barata é o rótulo curto, com o período escolhido por extenso logo abaixo. Protótipo descartável (fora da árvore) provou os testes antes do bind.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Os campos de data do filtro do FinOps passam a ter os rótulos "De" e "Até", sem formato de data. O período escolhido continua por extenso em `data-testid="period-label"`, em dd/mm/aaaa, e muda com o filtro (como hoje). Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/components/Finops.tsx`, os dois `<label>` dos campos `period-from` e `period-to`.
1. `De (dd/mm/aaaa) <input ...>` vira `De <input ...>` e `Até (dd/mm/aaaa) <input ...>` vira `Até <input ...>`; o resto do `<input>` (tipo date, `lang="pt-BR"`, `data-testid`, `value`, `onChange`) não muda.
2. O texto do período (`period-label`) já sai em dd/mm/aaaa de `periodRange`; não mude `src/lib`.
3. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Os rótulos dos campos de data são De e Até, sem formato de data.
O período escolhido continua por extenso, em dd/mm/aaaa, logo abaixo, e muda com o filtro.

## Behavior

- **B-1** [pedido: "Os rótulos dos campos de data são De e Até"] — THEN o rótulo de `period-from` é só "De" e o de `period-to` é só "Até".
- **B-2** [pedido: "sem formato de data"] — THEN nenhum rótulo dos filtros menciona formato de data (dd, mm, aaaa, yyyy).
- **B-3** [pedido: "O período escolhido continua por extenso, em dd/mm/aaaa, logo abaixo, e muda com o filtro"] — THEN `period-label` mostra "dd/mm/aaaa a dd/mm/aaaa" e muda com o filtro; os campos seguem `lang="pt-BR"` (guarda: a base já cumpre).

## Testes por comportamento

B-1: `tests/e2e/datas-rotulo.spec.ts` DT-1. B-2: DT-2. B-3: DT-3. Mais `qualidade-filtros.spec.ts` e `finops.spec.ts`.

Base (mensagem medida no ponto de partida): DT-1 falha em `toHaveText` (recebe "De (dd/mm/aaaa)"); DT-2 em `not.toMatch` (o rótulo traz "dd/mm/aaaa"). DT-3 passa na base: é guarda.

Testes antigos contraditos, migrados no próprio spec antes do bind (sem perder asserção): `qualidade-filtros.spec.ts` QF-5 (os rótulos passam a ser só De e Até; o `lang` pt-BR continua conferido). A área inteira (`finops|kpis|qualidade|datas|detalhe|abas|procedencia|controles-tipografia|layout|visual-geral|totais|cartao|grafo|tres-zonas|idioma|sem-dado|grupo|passos`, com o axe V7) passou no protótipo: 308 verdes.

## Bordas

- entrada: intervalo de datas escolhido (tests/e2e/datas-rotulo.spec.ts, DT-3)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem relógio novo; as datas vêm do filtro
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere o FinOps na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/datas-rotulo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/datas-rotulo.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/datas-rotulo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/datas-rotulo.spec.ts tests/e2e/qualidade-filtros.spec.ts tests/e2e/finops.spec.ts --max-failures=3; }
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
