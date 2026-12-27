---
id: T-20261222-trace-escala
title: "Escala temporal e detalhe do span"
titulo: "página do trace com escala temporal e detalhe navegável"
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
  - src/components/TraceNaOrdem.tsx
  - src/components/TraceDetalhe.tsx
  - src/components/PassoLinha.tsx
  - src/components/Spans.tsx
  - src/i18n/traces.json
  - tests/unit/traces-detalhe.spec.ts
  - tests/unit/trace-passos.spec.ts
  - tests/e2e/trace-na-ordem.spec.ts
  - tests/e2e/trace-acabamento.spec.ts
  - tests/e2e/ate-o-span.spec.ts
  - tests/e2e/trace-escala.spec.ts
creates_paths:
  - src/components/trace-escala.css
source_note: "F18a trace-escala"
created: 2026-12-27T20:51:20Z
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
accepted_at: 2026-12-27T23:50:01Z
evidence_refs: []

tests:
  paths:
    - tests/unit/traces-detalhe.spec.ts
    - tests/unit/trace-passos.spec.ts
    - tests/e2e/trace-na-ordem.spec.ts
    - tests/e2e/trace-acabamento.spec.ts
    - tests/e2e/ate-o-span.spec.ts
    - tests/e2e/trace-escala.spec.ts
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-27T22:52:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f7d0d343180330b94bddec3066a8a9b8f7d3874dbb60eedafae19f5b5cdfac6e
accepted_tier: 1
accepted_attempt_id: b50425c9-8ea1-4c93-a5cb-883731514d3c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f7d0d343180330b94bddec3066a8a9b8f7d3874dbb60eedafae19f5b5cdfac6e
acceptance_record_digest: sha256:4482002de4ba4ae4a28d0eb6227beb630599f26d1f4f4c5a751e0204fd2bc60d
---
Papel: worker trace-escala | task-architect.

## Pedido do dono
O pedido da folha diz: “Primeira folha trace-escala, página do trace e detalhe do span, preservando o restante; use a base painel-v1 atual.” A spec 386 v1 complementa: “Quem abre um trace vê, sem ler código, o que veio antes, quanto cada etapa durou e quem chamou quem.” Esta é a primeira folha: página do trace e detalhe do span, mantendo os recursos existentes e tomando como referência a amostra aprovada pelo Designer, nota 9,1.

## Goal
Na página de um trace, apresentar os spans em escala temporal única, com hierarquia, sequência, duração e grupos recolhíveis; em `src/components/PassoLinha.tsx`, implementar a linha onde ficam barra, seleção e foco; no detalhe, mostrar relações e tempos e permitir navegar entre span, pai, filho e linha. Manter filtros, estatísticas, entrada/saída, metadados e idiomas da base `painel-v1`.

## Context
Base de trabalho: `painel-v1` atual. Referências de implementação: `src/components/TraceNaOrdem.tsx`, `TraceDetalhe.tsx`, `PassoLinha.tsx`, `Spans.tsx` e `Traces.tsx`; o desenho novo fica em `src/components/trace-escala.css`, sem CSS global. Novas legendas acessíveis entram em `src/i18n/traces.json` nos idiomas pt, es e en. Referência visual aprovada: `~/.local/share/agent-observatory-specs/amostras/revisao-2-traces-e-spans.html`, com dados inventados. Escopo desta folha: página do trace e detalhe do span; lista geral de Traces é da folha seguinte. Sem mudança de coleta ou dados.

## Behavior
- **B-1** [pedido: "Primeira folha trace-escala, página do trace e detalhe do span, preservando o restante; use a base painel-v1 atual."] [spec 386 R-1: “mostrar os spans numa escala de tempo única, com número de ordem, recuo por hierarquia, duração e grupos que recolhem”] — A página do trace desenha barras numa escala temporal comum; início determina a posição, duração determina a largura, ordem numérica e recuo representam sequência e hierarquia, e grupos de spans podem ser recolhidos/expandidos; a aparência da amostra é implementada em `src/components/trace-escala.css`. A-1 e A-5. A posição esperada é `(início do span - início do trace) / duração do trace` e a largura esperada é `duração do span / duração do trace`, com tolerância de 1 px; o teste novo compara ambas as medidas contra a pista.
- **B-2** [pedido: "Primeira folha trace-escala, página do trace e detalhe do span, preservando o restante; use a base painel-v1 atual."] [spec 386 R-2: “mostrar quem chamou, quem foi chamado, início, fim e duração”] — O detalhe do span expõe caller, callee, início, fim e duração, conforme os dados disponíveis no trace. A-2.
- **B-3** [pedido: "Primeira folha trace-escala, página do trace e detalhe do span, preservando o restante; use a base painel-v1 atual."] [spec 386 R-2: “com ida e volta por mouse, toque e teclado”] — Navegar do detalhe ao pai, ao filho e de volta à linha é possível por mouse, toque e teclado, com controles focáveis e nomes acessíveis em português, espanhol e inglês, com as novas legendas em `src/i18n/traces.json`. Os seletores estáveis são `span-pai`, `span-filho`, `span-voltar`, `passo-barra` e a pista que contém `passo-barra`; o teste novo confirma `passo-barra` e a pista por bounding boxes e `span-pai`/`span-filho` no cenário A-3. A-2.
- **B-4** [pedido: "Primeira folha trace-escala, página do trace e detalhe do span, preservando o restante; use a base painel-v1 atual."] [spec 386 R-3: “sem texto por cima de texto e sem rolagem lateral no celular”] — Trace curto e longo, inclusive nomes extensos, permanecem legíveis a 390 px e 1272 px, sem sobreposição nem rolagem horizontal. A-3 e A-5.
- **B-5** [pedido: "Primeira folha trace-escala, página do trace e detalhe do span, preservando o restante; use a base painel-v1 atual."] [spec 386 R-4: “Nenhuma função atual de Traces (filtros, estatísticas, entrada e saída, metadados, idiomas) DEVE sumir.”] — Preservar todas essas funções presentes na base, sem removê-las nem alterar seus resultados. A-4.
- **B-6** [pedido: "Primeira folha trace-escala, página do trace e detalhe do span, preservando o restante; use a base painel-v1 atual."] [spec 386 D1: “o desenho é o da amostra com nota 9,1 do Designer; a amostra usa dados inventados.”] — A apresentação da página do trace e do detalhe segue a linguagem visual da amostra aprovada, mantendo o restante existente no estilo atual conforme D2. A-5.

## Bordas
- entrada: [R-1, “escala de tempo única”] trace curto e longo: posição e largura correspondem ao início e duração (eval_1).
- colisao: [R-1, “pai vem antes do filho”] spans irmãos e nomes iguais continuam distinguíveis pela ordem e hierarquia (eval_1).
- tempo: [R-1, “início e duração”] início/fim e duração coerentes na escala e no detalhe, sem arredondar a posição fora do intervalo (eval_1).
- falha: [R-2, “quem chamou, quem foi chamado”] span sem pai ou sem filho mantém detalhe navegável sem criar destino inválido (eval_1).
- real: [A-5, “Com dados reais, fotos de um trace curto e um longo, claro e escuro, no computador e no celular”] conferir em prévia real; apenas essa validação visual usa dado real (eval_2 e prévia).
- legado: [R-4, “Nenhuma função atual de Traces”] filtros, estatísticas, entrada/saída, metadados e idiomas preservados (eval_2).

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/traces-detalhe.spec.ts tests/unit/trace-passos.spec.ts --maxWorkers=1
}
```
A unidade cobre tipos, unidade e conversão das medidas temporais, além do detalhe e da navegação pai/filho. Implementação/testes pertencem às etapas seguintes; aqui não se altera teste.

## eval_2
```bash
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return $?
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-escala.spec.ts tests/e2e/trace-na-ordem.spec.ts tests/e2e/trace-acabamento.spec.ts tests/e2e/ate-o-span.spec.ts -g "A-[1-4]:|TNO-(1|7|8|10|13|16):|TAC-1:|AS-2:" --grep-invert "AS-3:"
}
```
Build fora do flock; Playwright dentro. A seleção limitada executa A-1 a A-4 do teste novo, TNO-1/7/8/10/13/16, TAC-1 e AS-2; AS-3 fica excluído porque falha na base `df69eb133` por visibilidade do breadcrumb e já está inscrito em `vermelhos.txt`. Essa seleção verifica a primeira folha e regressões diretamente ligadas ao detalhe e à escala, sem rodar o restante amplo de cada arquivo.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/traces-detalhe.spec.ts tests/unit/trace-passos.spec.ts --maxWorkers=1
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return $?
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-escala.spec.ts tests/e2e/trace-na-ordem.spec.ts tests/e2e/trace-acabamento.spec.ts tests/e2e/ate-o-span.spec.ts -g "A-[1-4]:|TNO-(1|7|8|10|13|16):|TAC-1:|AS-2:" --grep-invert "AS-3:"
}
eval_1 && eval_2
```
A-1 a A-4 são selecionados no teste dedicado; TNO-1/7/8/10/13/16, TAC-1 e AS-2 são regressões focais, e AS-3 é excluído pela falha de visibilidade do breadcrumb já registrada em `vermelhos.txt` na base `df69eb133`. A-5 será verificado em prévia real, com dados reais, claro/escuro e computador/celular, trace curto e longo; Designer atribui nota mínima 9.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "unidade: detalhe, interação e estrutura temporal dos spans"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "build e e2e da página do trace, interação e preservação do legado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 65
  sandbox_type: host
  output_artifacts: [src/components/TraceNaOrdem.tsx, src/components/TraceDetalhe.tsx, src/components/PassoLinha.tsx, src/components/trace-escala.css, src/i18n/traces.json]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Leo | task-architect
- worker: trace-escala | task-architect
- juiz: reviewer | code-reviewer

## Rollback Plan
Reverter somente as mudanças da página do trace e do detalhe se escala, navegação ou preservação do legado falhar; conservar o comportamento prévio de Traces na base.

## Observability Hooks
(none)

## Anti-Patterns
- Alterar dados coletados ou a página da execução fora do trace.
- Remover ou reescrever filtros, estatísticas, entrada/saída, metadados ou idiomas para encaixar a amostra.
- Fazer a lista geral de Traces nesta folha.
- Usar apenas fixture para declarar A-5 concluído.

## Do-Not-Touch
- O laço não edita testes; os seis caminhos declarados em `tests.paths` ficam disponíveis para o preflight e devem ser preservados pelo worker.
- Lista geral de Traces, reservada à segunda parte da spec 386.
- Coleta e persistência de spans.
- Dados reais em arquivos, fixtures ou commits.

## Open Questions
(none)
