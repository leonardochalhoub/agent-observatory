---
id: T-20261222-tipos-nota
title: "Melhorar a tela de tipos com os pontos do Designer"
titulo: "Tipos de Tarefas com nota 9"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/TiposDeTarefas.tsx
  - src/components/tipos-de-tarefas.css
  - src/app/api/tipos/route.ts
  - src/server/tipos.ts
  - src/i18n/casca.json
  - tests/e2e/tipos-tela.spec.ts
  - tests/unit/tipos.spec.ts
creates_paths: []
source_note: "F18a tipos-nota"
created: 2026-12-25T18:04:05Z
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
accepted_at: 2026-12-25T18:36:44Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tipos-tela.spec.ts
    - tests/unit/tipos.spec.ts
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-25T18:05:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e1d1d182ea3335e918c05d85847b53427826955437454f1e1e9504aabc1a6ef3
accepted_tier: 1
accepted_attempt_id: bfea4663-95ce-44a0-bb85-1bc88f5c5bdf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e1d1d182ea3335e918c05d85847b53427826955437454f1e1e9504aabc1a6ef3
acceptance_record_digest: sha256:f41a735bcb48a125b1f2c510792e76fc2ca5a5387a54cc2241a3d4e5fe06cbdd
---
Papel: worker Davi | especialista-telas.

# Tipos de Tarefas: os nove pontos do Designer

## Pedido do dono
- "você fala sobre tipo de tarefa. não temos uma tabela para isso. Crie, já com metadados completos, e adicione uma opção Tipos de Tarefas dentro do menu"

## Contrato
- `src/components/TiposDeTarefas.tsx`, `tipos-de-tarefas.css`, `src/app/api/tipos/route.ts`, `src/server/tipos.ts` e os textos em `src/i18n/*.json` (três idiomas). Testes já escritos; não mexa em `tests/`.

## Context
- Nota do Designer 8,2; a régua é 9. Padrão de período com datas: `src/components/Agentes.tsx` (`periodo=intervalo` com `from` e `to`); `periodRange` em `src/lib/period.ts` já aceita intervalo (`to` exclusivo).

## Behavior
- **B-1** — Abre já no primeiro tipo com casos da lista; sob o título, frase `data-testid="tipos-frase"` de 14 px: cada tarefa e cada etapa tem um tipo, e um caso é uma tarefa ou etapa feita no período [pedido: "você fala sobre tipo de tarefa"]
- **B-2** — Nenhuma linha da lista aparece cortada ao meio a 1272 × 649: a lista rola por dentro em passos de linha inteira (por exemplo `max-height` com `round(down, ...)`) [pedido: "Tipos de Tarefas dentro do menu"]
- **B-3** — Período: Hoje, Semana, Mês, 6 meses e o botão "Personalizado", que mostra os campos "De" e "Até"; 44 px de altura abaixo de 1200; `data-testid="intervalo"` mostra as datas (dd/mm) que a rota devolve em `intervalo: {de, ate}` (dias inclusivos). A 984, período e Ao vivo na mesma linha [pedido: "Tipos de Tarefas dentro do menu"]
- **B-4** — Ordem inicial por casos; os de 0 casos ficam recolhidos num botão `data-testid="sem-casos"` "Sem casos neste período (n)" com `aria-expanded` (na busca, aparecem todos os achados); "Ordem da tabela" passa a "Ordem da spec" [pedido: "já com metadados completos"]
- **B-5** — Cada linha tem `[data-barra]` de 6 px de altura, largura proporcional aos casos (o maior enche a trilha) [pedido: "já com metadados completos"]
- **B-6** — O aviso "sem contrato" tem ícone svg e a linha "Sem tipo" fica dentro dele (sem o aviso, a linha continua visível); "0 casos" usa `--color-muted` [pedido: "não temos uma tabela para isso"]
- **B-7** — A rota aceita `periodo=intervalo` com `from` e `to` (AAAA-MM-DD válidos; falta ou dia inválido dá 400) e devolve `intervalo` em todo período [pedido: "Tipos de Tarefas dentro do menu"]

## Bordas
- entrada: intervalo sem datas ou com mês 13 dá 400 (eval_1)
- legado: os casos TT-1 a TT-10 seguem passando (eval_2)
- colisao: empate de casos fica na ordem da tabela (eval_1)
- tempo: `ate` é o último dia incluído, no calendário de São Paulo (eval_1)
- falha: sem tabela a lista fica vazia e o aviso aparece (eval_2, TT-5)
- real: n/a — conferido na prévia a 1272 × 649, claro e escuro

## Goal
A tela atende os nove pontos da revisão do Designer.

## Success Criteria

```bash
# eval_1: unidade e tipos (B-7)
eval_1() {
  set -o pipefail
  timeout 120 npx vitest run tests/unit/tipos.spec.ts tests/unit/tipos-tela.spec.ts tests/unit/idioma.spec.ts 2>&1 | tail -30 || return 1
  npm run typecheck 2>&1 | tail -15 || return 1
}
# eval_2: tela (B-1 a B-6)
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tipos-tela.spec.ts 2>&1 | grep -vE "^\s+at " | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "rota com intervalo, unidade e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-7]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "os nove pontos no navegador, sobre dados inventados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [bash]
  timeout_minutes: 30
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

## Rollback Plan
- Reverter os arquivos da folha. Nada grava.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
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
