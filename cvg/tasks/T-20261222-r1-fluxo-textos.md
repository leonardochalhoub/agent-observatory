---
id: T-20261222-r1-fluxo-textos
title: "Acertar quatro textos do fluxo da Factory com a imagem"
titulo: "Fluxo da Factory: textos da imagem"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Fluxo.tsx
  - src/components/fluxo.css
  - src/i18n/fluxo.json
  - tests/e2e/fluxo.spec.ts
creates_paths: []
source_note: "tarefa 329, R-1: textos que faltaram no PR 539"
created: 2026-12-26T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: bug
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/e2e/fluxo.spec.ts
signed_off_by: supervisor:Otto
signed_off_at: 2026-12-26T05:16:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a357adaff41eb2166b11ac84902cee6c0f6faa0d221032e23d2fc86890e0a011
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T05:24:29Z
accepted_tier: 1
accepted_attempt_id: 82aa027b-53f9-4b64-9316-d98a6888d7cf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a357adaff41eb2166b11ac84902cee6c0f6faa0d221032e23d2fc86890e0a011
acceptance_record_digest: sha256:20de3c7d0e37c8e612c91a6b79000a5065e726f71aeec1c23905e7f7ce777738
---

# Fluxo da Factory: textos da imagem

Papel: worker Caio | especialista-telas.

## Pedido do dono
- "não estava desenhado exatamente igual à fonte oficial da Verdade, que é a imagem do Luan"

## Context
Base `origin/painel-v1` (629b694d, PR 539). Em `Fluxo.tsx` a ficha `pr` diz "Aprova o PR", não há o olho e o pé só tem "Com ele, é uma fábrica." e "Nenhum chega no merge sem evidência.". Referência: `04-fluxo-do-luan.png`; es e en da amostra do Designer.

## Behavior
- **B-1** — GIVEN o fluxo THEN acima do título há o olho "A fábrica · o fluxo, em alto nível" [pedido: "exatamente igual à fonte oficial da Verdade"]
- **B-2** — GIVEN a ficha `pr` e o título da lista dela THEN dizem "Pull request" [pedido: "não estava desenhado exatamente igual"]
- **B-3** — GIVEN o pé THEN à esquerda "Sem o retorno, é só um pipeline. Com ele, é uma fábrica." (a primeira frase apagada, a segunda em destaque); à direita "O fluxo · spec → plano → execução → gate → evidência" sobre "Vários pedidos rodam em paralelo. Nenhum chega no merge sem evidência." [pedido: "que é a imagem do Luan"]
- **B-4** — GIVEN 1248x790 e 984x662 em pt, es e en THEN os textos são os da tabela, sem corte, sem rolagem lateral e com 12 px no mínimo [pedido: "exatamente igual à fonte oficial da Verdade"]

## Contrato
| pt (chave) | es | en |
|---|---|---|
| A fábrica · o fluxo, em alto nível | La fábrica · el flujo, a alto nivel | The factory · the flow, high level |
| Pull request | Pull request | Pull request |
| Sem o retorno, é só um pipeline. | Sin el retorno, es solo un pipeline. | Without the loop, it is just a pipeline. |
| Com ele, é uma fábrica. | Con él, es una fábrica. | With it, it is a factory. |
| O fluxo · spec → plano → execução → gate → evidência | El flujo · spec → plan → ejecución → gate → evidencia | The flow · spec → plan → execution → gate → evidence |
| Vários pedidos rodam em paralelo. | Varios pedidos corren en paralelo. | Many requests run in parallel. |
| Nenhum chega no merge sem evidência. | Ninguno llega al merge sin evidencia. | None reaches merge without evidence. |

- A chave "Aprova o PR" sai. O en de "Nenhum chega..." passa de "Nothing" para "None".
- Marcação: `p[data-testid="fluxo-olho"]` antes do `h2` (fica também com o fluxo recolhido); `p[data-testid="fluxo-frase"]` com `<s>` (sem riscado) e `<em>`, um espaço entre os dois; `div[data-testid="fluxo-resumo"]` com `<small>` e `<span>` (as duas frases, um espaço entre elas).
- O `.fluxo-cab` continua com o título e o botão na mesma linha; o olho fica acima, fora ou dentro do bloco do título.
- CSS (da amostra, com 12 px no mínimo):

```css
.fluxo .fluxo-olho{margin:0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--fluxo-humano)}
.fluxo .fluxo-pe .fluxo-frase s{text-decoration:none;color:var(--color-muted)}
.fluxo .fluxo-pe small{display:block;font-size:12px;color:var(--color-muted);letter-spacing:.06em;text-transform:uppercase}
```
Em 984 as duas colunas seguem lado a lado: a direita leva `flex:1;min-width:0`. A regra de tela estreita (abaixo de 900 px) pode empilhar.

## Goal
Os quatro textos ficam como na imagem, nos três idiomas.

## Bordas
- entrada: n/a — sem entrada nova
- legado: o resto do fluxo não muda (eval_2, FL-1 a FL-7)
- colisao: n/a — sem dado novo
- tempo: n/a — sem data
- falha: olho e título seguem na tela com erro ou carregando (eval_2, FL-5)
- real: n/a — sem serviço externo

## Success Criteria

```bash
# eval_1: tipos e tabelas de idioma
eval_1() {
  set -o pipefail
  timeout 110 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 110 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}

# eval_2: a tela; o build fora da trava
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/fluxo.spec.ts tests/e2e/factories.spec.ts -g "FL-|FT-(1|9):" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e tabelas de idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 100
  - id: eval_2
    description: "textos nos três idiomas, duas larguras, letra e acessibilidade"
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
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o merge da folha; não há dado nem esquema.

## Papéis
- supervisor: Otto | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- mudar número, fonte, posição de ficha ou linha
- editar teste para passar

## Do-Not-Touch
- `cvg/`
- `src/server/`
- `src/app/`
- `src/lib/`
- `config/`

## Open Questions
(none)
