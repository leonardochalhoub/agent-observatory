---
id: T-20261222-agile-css
title: "Corrigir a navegação e o seletor de épico"
titulo: "Geometria da barra e do seletor de épico"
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
  - src/app/globals.css
  - src/components/backlog.css
  - tests/e2e/agile-epicos.spec.ts
  - tests/e2e/agile-backlog.spec.ts
creates_paths: []
source_note: "F18a agile-css"
created: 2026-12-26T19:55:08Z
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
accepted_at: 2026-12-26T20:28:37Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-epicos.spec.ts
    - tests/e2e/agile-backlog.spec.ts
  signed_off: false
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T20:00:37Z
signed_off: true
signed_off_sig: hmac-sha256-v3:705d1b9b:9b405424171f20561f80ec520c4bd00e69f8b2b06aef618ff6c40405eae730d7
accepted_tier: 1
accepted_attempt_id: 71767c05-2198-4a32-9f18-9d985315d8a5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9b405424171f20561f80ec520c4bd00e69f8b2b06aef618ff6c40405eae730d7
acceptance_record_digest: sha256:e737b6439424f894c882458c9dd1215a603487eb437482c1f1f279d863aa7a5e
---
Papel: worker Nina | especialista-telas.

# Separar as abas no ponto de quebra e dar largura ao seletor de épico do Backlog

## Pedido do dono
R-1: "Agile depois de Factories, sem rolar para o lado"; A-10: "no computador, a lista ao lado soma as planejadas por épico e o clique mostra só aquele épico; no celular, a lista de épicos aparece". A folha aplica os dois requisitos de CSS reproduzidos no navegador.

O pedido de conferência diz "Achado não é defeito até alguém repetir." e "Conserto sem teste que ficava vermelho não entra."

## Context
O log `~/.local/state/obs-279/ct1-agile.log` registra falha em `a3f6f356`. AG-1 mede todos os 27 tamanhos e falha em 480 px porque os itens da barra se tocam. BL-3 em 390 px mede o select Épico em 18 px, embora exija largura mínima 120 px. O `select` de épico é desenhado por `QuadroAgile.tsx` dentro da barra do Backlog; `backlog.css` apenas alterna a versão desktop (`aside.bl-lado`) e a versão mobile (`.bl-barra select`), sem declarar dimensão para o select.

## Goal
AG-1 mantém ao menos 4 px de separação até 720 px e impede sobreposição acima desse tamanho nas 27 larguras, duas linhas no máximo até 720 px e nenhum overflow. BL-3 mantém a lista lateral no computador e, no celular, apresenta o select Épico com largura mínima de 120 px, permitindo ler/utilizar nomes longos sem reduzir a caixa ao tamanho do texto selecionado. O select Visão segue com o mínimo já exigido pelo teste.

## Behavior
- **B-1** — Na navegação principal, em 480 px Dashboard e Factories têm ao menos 4 px entre os limites das caixas; todos os itens continuam em ordem, dentro da janela e sem rolagem horizontal [pedido: "Agile depois de Factories, sem rolar para o lado"].
- **B-2** — Até 720 px nas larguras da prova, a barra usa no máximo duas linhas e há ao menos 4 px de separação horizontal ou vertical entre cada par de itens; os alvos continuam com pelo menos 44 px [pedido: "sem rolar para o lado"].
- **B-3** — No Backlog desktop, Todos os épicos e cada épico mantêm contagens corretas; escolher épico limita a lista às histórias correspondentes. O CSS da nova regra não altera esses comportamentos. [pedido: "Conserto sem teste que ficava vermelho não entra."]
- **B-4** — Na janela de 390 px, o select Épico do Backlog aparece em lugar da lista lateral; no viewport 390 px sua caixa tem largura >=120 px mesmo após selecionar EP-4, cujo nome é longo [pedido: "no celular, a lista de épicos aparece"].
- **B-5** — A correção do select deve ser local a `.agile .bl-barra select`, respeitar o limite do contêiner e não criar overflow no Backlog em 390 px. O select Visão continua com largura >=120 px. [pedido: "Conserto sem teste que ficava vermelho não entra."]
- **B-6** — Preservar layout e interações de outras abas e manter verdes os testes de guarda indicados abaixo. [pedido: "Conserto sem teste que ficava vermelho não entra."]

## Bordas
- entrada: Viewports já usados: 27 larguras do AG-1; Backlog a 1272 px e 390 px; cena sintética e nomes longos existentes nos testes. Não introduzir dados ou rotas. (eval_2)
- legado: Não mudar o DOM, a ordem das abas, o modo de navegação, filtro/querystring, seleções ou ordenação; o contrato é de CSS. (eval_2)
- colisao: Mínimo de 120 px não pode fazer o seletor sair do viewport, colidir com a busca/Visão ou provocar rolagem horizontal; usar largura fluida/capada pelo contêiner. (eval_2)
- tempo: Sem relógio, animação, polling ou espera adicional. A geometria deve ser estável ao terminar layout. (eval_2)
- falha: Manter AG-1 e BL-3 como prova vermelha antes da correção; depois, devem passar. Testes de guarda de barra e Backlog não podem regredir. (eval_2)
- real: Nenhum dado real ou serviço externo; Playwright usa fixtures existentes. Conferir em navegador real do dono permanece fora da prova automatizada. (eval_2)


## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return
  npx vitest run --maxWorkers=2 tests/unit/idioma.spec.ts 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-epicos.spec.ts tests/e2e/agile-backlog.spec.ts -g 'AG-1 \(|BL-[34] \(' --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos e regressão de unidade
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: Prova direcionada de navegador
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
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

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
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
