---
id: T-20261222-como-numero-certo-c2
title: "Como trabalhamos: número certo, links, pontuação e a quinta lente"
titulo: "Como trabalhamos (número certo)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-como-copia]
supersedes: (none)

touches_paths:
  - src/components/ComoTrabalhamos.tsx
  - src/components/como-trabalhamos.css
  - tests/e2e/como-trabalhamos.spec.ts
creates_paths: []
source_note: "Cinco diferenças achadas pelo coordenador entre a página entregue e o ensaio"
created: 2026-12-24T18:03:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: "folha T-20261222-como-copia na base (PR 411)"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
accepted: true
evidence_refs: []

tests:
  paths:
    - tests/e2e/como-trabalhamos.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-24T18:38:20Z
signed_off_sig: hmac-sha256-v3:705d1b9b:577784cc02a9fcce8b97ed67c35a890f913278ff5addeef566066eaa07d84c83
accepted_by: leochalhoub
accepted_at: 2026-12-24T18:46:26Z
accepted_tier: 1
accepted_attempt_id: ecad85ff-e138-4a65-9961-14044e611760
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:577784cc02a9fcce8b97ed67c35a890f913278ff5addeef566066eaa07d84c83
acceptance_record_digest: sha256:ad19e97de8bc16d2540c67e3f142d206c7aab0b9146f8c55ca2cd0ddfdd7a5d5
---
Papel: worker Nina | especialista-telas.

# Como trabalhamos: número certo, links, pontuação e a quinta lente

## Pedido do dono
"ser muito bonito é fundamental".

## Ciclo anterior
- causa: o limite de 960 px do CSS pedido deixava o título quebrar de 961 a 975 px
- correcao: limite em 975 px e o teste mede 961, 968, 975 e 976
- skill: skills/factory-licoes/licoes/095-a-aparencia-da-amostra.md

## Behavior
- **B-1** — A prova de "Gente conversando" diz em quantas histórias as perguntas foram feitas usando as que pararam (`pararam`), e não o total (`historias`) [pedido: "ser muito bonito é fundamental"]
- **B-2** — Os links da CALMS e de "costuma custar estabilidade" não saem em negrito [pedido: "ser muito bonito é fundamental"]
- **B-3** — Depois do link "Abrir essa história, com a conversa inteira" há um ponto final [pedido: "ser muito bonito é fundamental"]
- **B-4** — No pé, as fontes terminam em ". " e a frase da medida segue na mesma linha, sem quebra forçada [pedido: "ser muito bonito é fundamental"]
- **B-5** — De 701 a 975 px as lentes ficam em três colunas, e o título "Compartilhamento" cabe em uma linha [pedido: "ser muito bonito é fundamental"]

## Onde mexer (arquivo e função)
- `src/components/ComoTrabalhamos.tsx`, ideia "Gente conversando" (perto da linha 102): em `usa`, trocar `"historias"` por `"pararam"`; na frase, `n: int(n.pararam)`.
- `src/components/ComoTrabalhamos.tsx` (perto das linhas 320 e 339): tirar o `<b>` de dentro dos dois links.
- `src/components/ComoTrabalhamos.tsx` (perto da linha 273): `</a>.` depois do link da conversa.
- `src/components/ComoTrabalhamos.tsx`, função `Fontes`: trocar o `<br />` por `. ` (ponto e espaço).
- `src/components/como-trabalhamos.css`, logo depois do bloco `@media (max-width: 899px)`:
```css
@media (min-width: 701px) and (max-width: 975px) {
  .ct-calms { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ct-calms article:nth-child(n + 4) { margin-top: 28px; }
}
```
- Nenhuma frase nova. Não tocar em `VisoesDaAgile`: outra tarefa vai mexer nela.
- Os testes já estão escritos em `tests/e2e/como-trabalhamos.spec.ts` (CT-3); o executor não muda `tests/`.

## Context
- O limite é 975, e não 960: "Compartilhamento" mede 163 px a 17 px, e a coluna de cinco só chega a isso a partir de 976 px.
- A medida de teste é inventada; nela 6 histórias pararam, de 20.

## Goal
A página mostra o número certo e bate com o desenho aprovado nos cinco pontos.

## Behavior (testes que provam)
- B-1 a B-5: `tests/e2e/como-trabalhamos.spec.ts`, CT-3.

## Bordas
- entrada: `pararam` diferente de `historias` na medida (6 e 20). (eval_2)
- legado: a árvore e o endereço da Agile continuam como estão. (eval_2)
- colisao: n/a — nenhum nome ou chave nova
- tempo: o pé continua com as duas horas da medida. (eval_2)
- falha: sem a medida, o pé leva só as fontes, sem ponto solto extra além do que fecha a lista. (eval_2)
- real: foto da prévia a 1272 e a 800 px, fora da suíte. (eval_2)

## Success Criteria

```bash
# eval_1: tipos e unidade, cada arquivo sozinho.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/static.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -40
}
# eval_2: a página no servidor compilado. Build antes e fora da trava.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && npm run build 2>&1 | tail -40 && git checkout -q -- next-env.d.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/como-trabalhamos.spec.ts -g "CT-3 |CT-7 |CT-8 " 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (typecheck), guardas de src (static) e idioma completo, cada um sozinho"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "CT-3, CT-7 e CT-8 no servidor compilado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
  timeout_minutes: 60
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

- `npm run typecheck` verde e `npm run build` verde, com `next-env.d.ts` restaurado.
- CT-3, CT-7 e CT-8 verdes no servidor compilado.

## Papéis
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter é voltar os dois arquivos de `src` ao estado da base.

## Observability Hooks
Nenhum log novo.

## Anti-Patterns
- Número copiado da tela para o teste, sem conta a partir de `MEDIDA`.
- Cor fixa em `.ts` ou `.tsx`.
- Mudar um teste para passar: as expectativas são o contrato.

## Do-Not-Touch
- `VisoesDaAgile`, `src/app/layout.tsx`, `src/components/Agile.tsx`, `src/app/agile/page.tsx` e `src/components/agile.css`.
- `src/components/data.ts`, `src/components/Desempenho.tsx` e `src/i18n/*.json`.
- `src/app/api/**`, `src/server/**`, `src/lib/como.ts` e `src/lib/manifesto.json`.
- `README*.md` e `docs/**`.

## Open Questions
1. São três caminhos de escrita, dois de `src` e o teste, que já vem pronto: a folha segue como S.
