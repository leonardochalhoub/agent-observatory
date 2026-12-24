---
id: T-20261222-como-copia
title: "Como trabalhamos: conserto de link, números e letra do cabeçalho"
titulo: "Como trabalhamos (conserto)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-como-trabalhamos]
supersedes: (none)

touches_paths:
  - src/components/ComoTrabalhamos.tsx
  - src/app/layout.tsx
  - src/components/como-trabalhamos.css
  - tests/e2e/como-trabalhamos.spec.ts
creates_paths: []
source_note: "Conserto pequeno sobre a folha T-20261222-como-trabalhamos (já na base, PR 406)"
created: 2026-12-24T17:00:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: "folha T-20261222-como-trabalhamos na base (PR 406)"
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
signed_off_at: 2026-12-24T17:29:18Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c196c1dbb27ef95029b33ec45f6c7d1c25d7ca1c35847039277e77f14d22d159
accepted_by: leochalhoub
accepted_at: 2026-12-24T17:39:13Z
accepted_tier: 1
accepted_attempt_id: ede1338e-cadc-4e83-875c-a0d7e0d3b6a4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c196c1dbb27ef95029b33ec45f6c7d1c25d7ca1c35847039277e77f14d22d159
acceptance_record_digest: sha256:a74e83abacc82e30348b39275fb8a140afaca9a3c5e7f7324541dacc27e7ec3f
---
Papel: worker Hugo | task-architect; a folha é lida pelo executor de tela (`especialista-telas`).

# Como trabalhamos: conserto de link, números e letra do cabeçalho

## Pedido do dono
"ser muito bonito é fundamental".

## Behavior
- **B-1** — A sigla CALMS é link para `https://www.atlassian.com/devops/frameworks/calms-framework`, e "costuma custar estabilidade" é link para `https://dora.dev/insights/dora-2025-year-in-review/`. Os dois links do DORA, no texto e nas fontes, apontam para `https://dora.dev/guides/dora-metrics/` [pedido: "ser muito bonito é fundamental"]
- **B-2** — Os números saem como no `monta` do ensaio: princípio 1 mostra `${int(medianaMin)} min` (ex.: "1.200 min"); princípio 3 mostra `int(Math.round(entregas/dias))`; DORA mudança mostra "Aurora 900 min, Boreal 1.300 min" (vírgula no span, como a função `junta` do `monta`, sem "·"); frequência usa `Math.round`; recuperação mostra `${um(horas)} h` com uma casa (ex.: "6 h"). Não usar `duration()` [pedido: "ser muito bonito é fundamental"]
- **B-3** — A letra Fraunces é carregada variável com o eixo óptico: `Fraunces({ subsets: ["latin"], axes: ["opsz"], variable: "--font-fraunces" })`, sem `weight`. A 1272 px o h3 "Compartilhamento" cabe em uma linha (altura 24 px). Só a letra não basta: em `src/components/como-trabalhamos.css`, `.ct-calms h3` passa de `font-size: 18px` para `17px` (medido: a 18 px a palavra tem 171 px e a coluna, 170 a 1272 e 165 a 984) [pedido: "ser muito bonito é fundamental"]
- **B-4** — A linha "Em parte:" (e "Ainda não:") é um `<p class="ct-quais">`, como no `monta`, com letra de 16 px; a 1272 px os quatro botões ficam na mesma linha (mesmo `top`). Cada grupo de sinais do placar tem `role="group"` com `aria-label` `t("Os 4 valores")` e `t("Os 12 princípios")`, e o `small` leva `aria-hidden` [pedido: "ser muito bonito é fundamental"]

## Onde mexer (arquivo e função)
- `src/components/como-trabalhamos.css`: só o `font-size` de `.ct-calms h3` (B-3).
- `src/components/ComoTrabalhamos.tsx`: os links de B-1 (CALMS, "costuma custar estabilidade", as duas fontes do DORA) e a formatação de B-2, como no `monta` do ensaio.
- `src/app/layout.tsx`: a chamada `Fraunces(...)` de B-3, trocando `weight: ["600"]` por `axes: ["opsz"]`. Sem outra mudança.
- `tests/e2e/como-trabalhamos.spec.ts`: no teste existente CT-3, acrescentar as asserções de B-1, B-2 e B-3. Não criar teste novo.
- Referência: função `monta` de `~/.local/share/agent-observatory-specs/F81/ensaio.mjs`. Fora do repo; só leitura.
- Nos textos dos números do CT-3, a conta vai em comentário, calculada a partir da constante `MEDIDA` do próprio arquivo de teste, nunca a partir de número copiado da tela.
- A altura do h3 "Compartilhamento" a 1272 px é asserida `<= 26`.

## Context
- A folha-mãe `T-20261222-como-trabalhamos` já está na base (PR 406). Este conserto só corrige o que ela entregou.
- Medida de teste é inventada (projetos "Aurora" e "Boreal"). Nada real entra em commit, teste ou PR.

## Goal
A página `/agile?visao=como` leva os links certos, mostra os números no formato do `monta` e carrega a letra Fraunces com o eixo óptico, sem mudar a árvore de épicos.

## Behavior (testes que provam)
- B-1, B-2 e B-3: `tests/e2e/como-trabalhamos.spec.ts`, CT-3 (asserções acrescentadas).

Cobertura por eval (cada B-n tem pelo menos um `verifies`):
- B-4 → eval_2. B-1 → eval_2. B-2 → eval_2. B-3 → eval_2 e eval_1 (tipos de `layout.tsx`).

## Bordas
- entrada: medida com `medianaMin` e `entregas/dias` que arredondam para cima e para baixo; `horas` com uma casa decimal. (eval_2)
- legado: `/agile?aberto=…&medida=…&q=…` abre como hoje, sem mudança de rota. (eval_2)
- colisao: link do DORA com `target` ou `rel` diferente dos outros links da página. (eval_2)
- tempo: medida de ontem continua com a data de ontem, sem mudar o período. (eval_2)
- falha: a fonte "costuma custar estabilidade" sem o link vira texto, não vazio. (eval_2)
- real: a página a 1272 px com a letra nova, nos dois temas, sem prévia fora da suíte. (eval_2)

## Success Criteria

```bash
# eval_1: tipos e guardas de src. Cada arquivo sozinho, porque vitest com vários arquivos sai 0 se um existir.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/static.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -40
}
# eval_2: a página no servidor compilado. Build antes e fora da trava; flock só em volta do playwright.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && npm run build 2>&1 | tail -40 && git checkout -q -- next-env.d.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/como-trabalhamos.spec.ts -g "CT-" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (typecheck), guardas de src (static) e idioma completo, cada um sozinho"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "CT-3 no servidor compilado: hrefs de CALMS, 'costuma custar estabilidade' e DORA; textos dos números; h3 Compartilhamento com altura <= 26 a 1272 px"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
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
- CT-3 verde no servidor compilado, com as asserções novas.

## Papéis
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter é voltar `ComoTrabalhamos.tsx` e `layout.tsx` ao estado da base e tirar as asserções acrescentadas no CT-3. Nenhum dado muda.

## Observability Hooks
Nenhum log novo.

## Anti-Patterns
- Número copiado da tela para o teste, sem conta a partir de `MEDIDA`.
- Cor fixa em `.ts` ou `.tsx`.
- Mudar um teste para passar: as expectativas são o contrato.

## Do-Not-Touch
- `src/components/Agile.tsx`, `src/app/agile/page.tsx` e `src/components/agile.css`.
- `src/components/data.ts`, `src/components/Desempenho.tsx` e `src/i18n/*.json`.
- `src/app/api/**`, `src/server/**`, `src/lib/como.ts` e `src/lib/manifesto.json`.
- `README*.md` e `docs/**`.

## Open Questions
1. **Tamanho.** São três caminhos de escrita (dois de `src` e o e2e), acima do teto de S (dois). Por isso o `effort` é M, que aceita três. Se o supervisor quiser S, é preciso tirar um caminho da lista de escrita.
