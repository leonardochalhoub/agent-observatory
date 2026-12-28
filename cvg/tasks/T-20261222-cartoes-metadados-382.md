---
id: T-20261222-cartoes-metadados-382
title: "Metadados e fontes nos indicadores da página inicial"
titulo: "Indicadores com metadados e fontes"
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
  - src/components/Dashboard.tsx
  - src/components/Provenance.tsx
  - src/components/TempoDosAgentes.tsx
  - src/components/dashboard.css
  - src/i18n/fonte.json
  - tests/e2e/idioma-principal.spec.ts
  - tests/e2e/pagina-inicial.spec.ts
  - tests/e2e/listas.spec.ts
  - tests/e2e/dashboard-tres-tempos.spec.ts
creates_paths:
  - tests/e2e/cartoes-metadados.spec.ts
source_note: "F18a cartoes-metadados-382"
created: 2026-12-28T12:16:55Z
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
accepted_at: 2026-12-28T14:05:50Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/cartoes-metadados.spec.ts
    - tests/e2e/idioma-principal.spec.ts
    - tests/e2e/pagina-inicial.spec.ts
    - tests/e2e/listas.spec.ts
    - tests/e2e/dashboard-tres-tempos.spec.ts
signed_off: true
signed_off_by: supervisor:Clara
signed_off_at: 2026-12-28T13:11:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6261a58a35323d6fde6a5a127948e43bea035be5645d8ac524892a0b82d73353
accepted_tier: 1
accepted_attempt_id: 09d79c88-b42d-49b8-adc2-5d75dc97b9d5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6261a58a35323d6fde6a5a127948e43bea035be5645d8ac524892a0b82d73353
acceptance_record_digest: sha256:62f3af6d75f4e656a45e1a9a245c00301144fa2c0b4d2382683e677d0e9f9ea1
---
Papel: worker Fio | especialista-telas.

## Pedido do dono
"aqui tem o botão ver a fonte em todos os cards. é feio. retire, e coloque o link num card que deve aparecer com metadados importantes de cada card, e um link para Fontes dos Dados pequeno embaixo centralizado" Atender R-11 da revisão 2.

## Goal
Nos cinco indicadores do Dashboard, remover o botão individual “Ver a fonte” e disponibilizar em cada indicador um cartão compacto de metadados com o link correspondente para sua fonte. O link “Fontes dos Dados” fica pequeno e centralizado embaixo, dentro do cartão aberto; só fica fora dele se couber até 649 px com dado real usando o espaço liberado na linha do número de 28 px, sem encolher texto ou quadro; se não couber, fica só dentro do cartão e permanece o rodapé existente.

## Context
Usar exclusivamente a parte dos cinco indicadores e o conteúdo que abre sobre eles na amostra aprovada `revisao-2-vigia.html`. Usar os metadados e fontes já disponíveis em `Provenance.tsx`. O cartão abre por hover e foco, fecha com Esc retornando foco ao acionador e abre por toque sem navegação acidental. O link do número mantém destino, área e comportamento atuais. Dado ausente aparece como “não registrado”. Preservar listas e tempo dos agentes que usam “Ver a fonte”. “Tempo” é o quinto cartão, sem atalho na página inicial; sua fonte fica no mesmo recorte visual, parte=agentes. O botão da lista de horas permanece. “Fontes dos Dados” fica pequeno e centralizado embaixo, dentro do cartão aberto; pode aparecer também fora somente se couber até 649 px usando o espaço liberado na linha do número de 28 px com dado real, sem encolher texto ou quadro; caso contrário, fica só dentro e permanece o rodapé existente.

## Behavior
- **B-1** [pedido: "retire"] Cada um dos cinco cartões deixa de exibir o botão individual “Ver a fonte”.
- **B-2** [pedido: "coloque o link num card que deve aparecer com metadados importantes de cada card"] Cada indicador expõe o cartão compacto com o que o número conta, período, factory, fonte, regra e hora da leitura, conforme os dados disponíveis; o link correspondente fica no mesmo recorte visual.
- **B-3** [pedido: "um link para Fontes dos Dados pequeno embaixo centralizado"] O link “Fontes dos Dados” é pequeno e centralizado embaixo, dentro do cartão aberto. Só aparece também fora do cartão se couber até 649 px com dado real usando o espaço liberado na linha do número de 28 px, sem encolher texto ou quadro; caso contrário, permanece apenas dentro e mantém-se o rodapé existente.
- **B-4** [pedido: "aqui tem o botão ver a fonte em todos os cards. é feio. retire"] O cartão abre por hover e foco, fecha por Esc devolvendo foco ao acionador e abre por toque sem navegação acidental; no celular, o painel rola por dentro ou abre para cima, e o link tem alvo acessível de 44 px; o link do número mantém destino, área e comportamento atuais.
- **B-5** [pedido: "um card que deve aparecer com metadados importantes de cada card"] Ausências aparecem como “não registrado”, nunca vazias nem como zero. Manter PT/EN/ES e temas claro/escuro; em 390 × 844, alvos de toque têm pelo menos 44 px. Dashboard fica até 649 px de altura real em 1272 × 649 sem zoom ou aumento; cartão aberto não empurra o conteúdo. Preservar acesso às fontes nas listas e no tempo dos agentes.

## Bordas
- entrada: [pedido: "metadados importantes de cada card"] (eval_1) conferir os tipos e as unidades dos dados e metadados usados pelos cinco indicadores.
- legado: [pedido: "o link num card"] (eval_1) conferir que o link correspondente é mantido junto dos metadados sem alterar destinos dos números.
- colisao: [pedido: "cada card"] (eval_2) conferir associação correta entre cada indicador, metadados e fonte.
- tempo: [pedido: "pequeno embaixo centralizado"] (eval_2) conferir link único centralizado, altura e alvos de toque nas dimensões pedidas.
- falha: [pedido: "aqui tem o botão ver a fonte em todos os cards. é feio. retire"] (eval_2) conferir remoção dos botões, estados de dados ausentes e interações hover/foco/Esc/toque.
- real: [pedido: "um card que deve aparecer com metadados importantes de cada card"] (eval_2) conferir cartões compactos e conteúdo na amostra aprovada dos cinco indicadores.

## eval_1
```bash
eval_1() {
  npm run typecheck && npx vitest run tests/unit/dashboard.spec.ts --maxWorkers=1
}

eval_2() {
  set -o pipefail
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  local log
  log=$(mktemp)
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartoes-metadados.spec.ts tests/e2e/idioma-principal.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/listas.spec.ts tests/e2e/dashboard-tres-tempos.spec.ts -g "A-[1-5]:|IP-[26]:|PI-[46]:|LT-[49]:|TD-[145] A-" 2>&1 | tee "$log"
  local status=${PIPESTATUS[0]}
  tail -n 80 "$log"
  rm -f "$log"
  return "$status"
}
```
`eval_1` é seletivo, cobre tipos e unidade sem integração, e deve terminar em até 2 min. Em `eval_2`, build vem antes do lock e do Playwright; `pipefail` e `tail` deixam o resultado e erros visíveis. O `-g` seleciona casos de metadados, fontes, idioma, altura e página inicial nos três arquivos confirmados.

## Success Criteria
A-1. Os cinco cartões não exibem botão individual “Ver a fonte”; cada um expõe seus metadados e link correto no mesmo cartão.
A-2. Hover, foco, Esc com retorno de foco e toque funcionam conforme a seção 3, sem quebrar o link do número.
A-3. Ausências aparecem como “não registrado”. O link “Fontes dos Dados” fica pequeno e centralizado embaixo, dentro do cartão aberto; só aparece também fora se couber até 649 px com dado real usando o espaço liberado na linha do número de 28 px, sem encolher texto ou quadro; caso contrário, fica só dentro e permanece o rodapé existente.
A-4. PT/EN/ES e claro/escuro estão corretos; alvos móveis medem ao menos 44 px.
A-5. Página inicial permanece com até 649 px de altura real em 1272 × 649, sem ampliação; listas e tempo dos agentes preservam o acesso às fontes.

```bash
eval_1() {
  npm run typecheck && npx vitest run tests/unit/dashboard.spec.ts --maxWorkers=1
}

eval_2() {
  set -o pipefail
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  local log
  log=$(mktemp)
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartoes-metadados.spec.ts tests/e2e/idioma-principal.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/listas.spec.ts tests/e2e/dashboard-tres-tempos.spec.ts -g "A-[1-5]:|IP-[26]:|PI-[46]:|LT-[49]:|TD-[145] A-" 2>&1 | tee "$log"
  local status=${PIPESTATUS[0]}
  tail -n 80 "$log"
  rm -f "$log"
  return "$status"
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos e teste unitário seletivo dos dados do Dashboard"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "Build e casos E2E selecionados dos cartões, idiomas e página inicial"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: [tests/e2e/cartoes-metadados.spec.ts, tests/e2e/idioma-principal.spec.ts, tests/e2e/pagina-inicial.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Clara | agentspec:architect:genai-architect
- worker: Fio | especialista-telas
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
