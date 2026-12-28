---
id: T-20261222-trace-cronologia-cabe
title: "Cronologia do detalhe Traces"
titulo: "cronologia com recolhimento, densidade e escala"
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
  - src/components/PassoLinha.tsx
  - src/components/trace-escala.css
  - src/components/PassoPainel.tsx
  - src/i18n/traces.json
  - tests/e2e/trace-detalhe-tempo.spec.ts
  - tests/e2e/trace-acabamento.spec.ts
  - tests/e2e/trace-barra-filtros.spec.ts
  - tests/e2e/trace-cabecalho.spec.ts
  - tests/e2e/trace-casos-raros.spec.ts
  - tests/e2e/trace-escala.spec.ts
  - tests/e2e/trace-na-ordem.spec.ts
  - tests/e2e/trace-painel-io.spec.ts
creates_paths: []
source_note: "F18a trace-cronologia-cabe"
created: 2026-12-28T11:41:55Z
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
accepted_at: 2026-12-28T14:55:02Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/trace-acabamento.spec.ts
    - tests/e2e/trace-barra-filtros.spec.ts
    - tests/e2e/trace-cabecalho.spec.ts
    - tests/e2e/trace-casos-raros.spec.ts
    - tests/e2e/trace-detalhe-tempo.spec.ts
    - tests/e2e/trace-escala.spec.ts
    - tests/e2e/trace-na-ordem.spec.ts
    - tests/e2e/trace-painel-io.spec.ts
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-28T14:19:52Z
signed_off_sig: hmac-sha256-v3:705d1b9b:df9ae7e05b5626a4f4858c95e3e2aa20077ecfd5c365eeb8d0ad769f3684cfcd
accepted_tier: 1
accepted_attempt_id: f4a305e2-4a4d-4619-902d-c853fbb8597b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:df9ae7e05b5626a4f4858c95e3e2aa20077ecfd5c365eeb8d0ad769f3684cfcd
acceptance_record_digest: sha256:8ce56605e25f4d4f7ce391d3f88f0780613d038378c2e5af4c399a3ba8d5fd18
---
Papel: worker Eva | task-architect.

## Pedido do dono

O dono pediu: “O trabalho inteiro recolhido com Recebeu a tarefa e Entregou visíveis, íntegra ao abrir; ambos os trechos têm até duas linhas.”

O item 386 pede “por favor ajude aqui com carinho. os Traces e Spans são muito importantes e visualizá-los bem é fundamental”. O R-1 da especificação do item pede “uma escala de tempo única, com número de ordem, recuo por hierarquia, duração e grupos que recolhem”. A divisão aprovada em `386-detalhe-divisao.md` e as medidas em `386-detalhe-prova.md` definem o alcance desta folha S. O inspetor lateral e a folha móvel são a segunda folha, que parte do commit aprovado desta.

Trechos da divisão aprovada da folha 386

- os passos aparecem antes de “O trabalho inteiro”
- altura de 44–52 px no desktop e 64 px no celular
- Cinco marcas de tempo de zero ao fim (0%, 25%, 50%, 75%, 100%) e guias verticais alinhadas aos trilhos
- preservam seus números e seleção ao reabrir
- A abertura do detalhe existente na linha, os links diretos, a busca, o filtro, a navegação por erros e a devolução de foco continuam utilizáveis.
- O TAC-12 existente deve passar sem mudar a expectativa de 14 pares em 1272 px.
- com cobertura de claro/escuro e pt/en/es
- Em duração indisponível, manter a linha e a indicação de ausência conforme o caso focal.
- Compactar com o contrato de “Mais detalhes” preservado.
- Larguras calculadas abaixo de 2 px, inclusive duração zero, usam losango de 6 px centrado no tempo real.
- a devolução de foco continuam utilizáveis
- Medir a altura das linhas e a borda inferior da quinta com cabeçalho alto sintético representativo.

## Goal

Mostrar a cronologia dos passos em `/traces/[id]` com escala única e linhas compactas, preservando a navegação e o detalhe que abre na própria linha.

## Context

A base desta folha é `40a87d377c6163801e532a74830cc6af15061f4a` de `origin/painel-v1`. Na caracterização anterior do protótipo `b9d89ee883b78f3e1bfc27f9ce8b01cdb44a1bb0`, foram registradas oito linhas desktop de 48 px, quatro móveis de 68 px e um desvio de 0,139 px no centro do losango. A prova do protótipo `5a1d5609e` mostra por que o cabeçalho curto é insuficiente: em 390×844, a quinta linha de 68 px termina em y=837 no focal e em y=863 com cabeçalho alto. Com 64 px por linha e início em y=523, termina em y=843. Esses números caracterizam a prova anterior. O aceite depende de medições da futura implementação.

Reaproveitar `TraceNaOrdem.tsx` para ordem, grupos e cabeçalho, `PassoLinha.tsx` para linhas e marcadores e `trace-escala.css` para densidade e régua. `PassoPainel.tsx` é referência de comportamento e fica reservado à segunda folha. Em `5a1d5609e`, TAC-12 encontrou 15 pares em 1272 px. A base de comparação `041b4f68f4` passou com 14 pares.

## Behavior

- **B-1** [pedido: "O trabalho inteiro recolhido com Recebeu a tarefa e Entregou visíveis"] A seção “O trabalho inteiro” começa recolhida; “Recebeu a tarefa” e “Entregou” ficam visíveis integralmente, cada trecho limitado a duas linhas. Ao expandir, os passos aparecem na cronologia; recolher não altera a lista, seleção ou numeração.
- **B-2** [pedido: "altura de 44–52 px no desktop e 64 px no celular"] Com a seleção fechada e rolagem zero, medir cada linha, a contagem de linhas inteiras e o transbordo horizontal. Exigir ao menos sete linhas completas a 1272×649 e cinco a 390×844. No móvel, usar cabeçalho alto sintético representativo da prova e verificar que a borda inferior da quinta linha está dentro dos 844 px.
- **B-3** [pedido: "Cinco marcas de tempo de zero ao fim (0%, 25%, 50%, 75%, 100%) e guias verticais alinhadas aos trilhos"] Mostrar os cinco tempos, com a duração exata à direita. Uma largura calculada inferior a 2 px, inclusive duração zero, usa losango de 6 px centrado no tempo real. Em TD-3, o erro de centro é inferior a 0,1 px. Manter os extremos dentro da faixa e exibir a indicação de ausência quando a duração é indisponível.
- **B-4** [pedido: "preservam seus números e seleção ao reabrir"] Numerar em ordem temporal, recuar os filhos e permitir recolhê-los sem renumerar as linhas visíveis. Ao reabrir, recompor os mesmos IDs, números e seleção.
- **B-5** [pedido: "A abertura do detalhe existente na linha, os links diretos, a busca, o filtro, a navegação por erros e a devolução de foco continuam utilizáveis."] Cobrir abertura e Escape no detalhe em linha, com retorno do foco ao acionador. Exercitar link direto e controles existentes de busca, filtro e próximo erro. Preservar acesso a Entrada e Saída pelo detalhe atual.
- **B-6** [pedido: "O TAC-12 existente deve passar sem mudar a expectativa de 14 pares em 1272 px."] Compactar o cabeçalho preservando “Mais detalhes” e os campos do desktop. Se “Quem pediu” mudar de posição no móvel, validar seu acesso em 390 px.
- **B-7** [pedido: "com cobertura de claro/escuro e pt/en/es"] Preservar régua, densidade, leitura dos controles e detalhe nos temas e idiomas existentes.

## Bordas

- entrada: [pedido: "Em duração indisponível, manter a linha e a indicação de ausência conforme o caso focal."] (eval_2) Reter a linha numerada com “sem dado” e sem barra.
- legado: [pedido: "Compactar com o contrato de “Mais detalhes” preservado."] (eval_2) TAC-6 e as quatro variantes de TP-11 mantêm seus asserts existentes e passam em 984×662 com rolagem interna; TAC-12 conserva 14 pares em 1272 px.
- colisao: [pedido: "preservam seus números e seleção ao reabrir"] (eval_2) Recolher um pai com filho selecionado preserva os números dos irmãos visíveis e restaura a seleção do filho ao expandir.
- tempo: [pedido: "Larguras calculadas abaixo de 2 px, inclusive duração zero, usam losango de 6 px centrado no tempo real."] (eval_2) Distinguir zero de duração indisponível e exigir erro de centro inferior a 0,1 px em TD-3.
- falha: [pedido: "a devolução de foco continuam utilizáveis"] (eval_2) Testar Escape no detalhe em linha e confirmar que o foco volta ao controle do passo.
- real: [pedido: "Medir a altura das linhas e a borda inferior da quinta com cabeçalho alto sintético representativo."] (eval_2) Simular o cabeçalho alto com dados inventados, conferir sete e cinco linhas completas nos dois viewports e registrar as medidas e capturas.

## eval_1

```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  timeout 600s npx tsc --noEmit &&
    timeout 600s npx vitest run tests/unit/traces-detalhe.spec.ts --maxWorkers=1 --testTimeout=20000
}
```

Confere tipos e preserva os resultados existentes de cabeçalho e relações pai/filhos. A geometria e os controles da tela são verificados em `eval_2`.

## Vermelhos conhecidos na base (fora de eval_2)

- **TD-S1**: após Escape, o teste procura foco no botão adiado “Passo filho breve”; na base o foco fica na linha e o locator do botão não existe (`RESULTADO-A1.md`, linha 4; saída original em `a1-verde-vermelho.log`).
- **TCR-2**: o seletor global `getByTestId('painel')` encontra dois painéis (`m1` e `f3-2`) e falha em modo estrito (`RESULTADO-A1.md`, linha 5; saída original em `a1-verde-vermelho.log`).
- **TCR-3**: a abertura excede o teto de 1.000 ms nos dois lados comparados: 1.320,6 ms na base e 1.309,6 ms no protótipo (`RESULTADO-A1.md`, linha 6; `a1-comparacao.log`).

## eval_2

```bash
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  timeout 600s npm run build &&
    PATH="$HOME/.local/state/obs-f18a/bin:$PATH" timeout 600s flock /tmp/agent-observatory-e2e.lock \
      npx playwright test tests/e2e/trace-*.spec.ts \
        --grep '(TD-[1-4]|TD-7|TD-S1|TAC-6|TP-11|TAC-12|TC-5|TP-5):' \
        --grep-invert '(TD-S1|TCR-2|TCR-3):' --reporter=line
}
```

Usar `231997b1b` como referência para TD-1, TD-2, TD-3, TD-4 (hierarquia e recolhimento) e TD-7. Incluir todos os arquivos `tests/e2e/trace-*.spec.ts` que abrem o detalhe e provar os asserts existentes, incluindo TAC-6 e quatro variantes de TP-11, sem alterar expectativas. Ampliar TD-2 com cabeçalho alto sintético, 64 px em 390 px e medição da borda inferior da quinta linha. Em TD-S1, verificar seleção pela interface em linha, preservação após recolher e reabrir, Escape, links diretos, busca, filtro, próximo erro e o acesso móvel a “Quem pediu” se deslocado. Verificar claro e escuro e pt/en/es nos viewports de aceite. Executar TAC-6, as quatro variantes de TP-11, TAC-12, TC-5 e TP-5 nos arquivos existentes, com suas expectativas originais.

Registrar seletivamente as alturas, a borda inferior da quinta linha, a contagem de linhas completas, o transbordo e o desvio do centro em TD-3. Guardar capturas sintéticas dos dois viewports na saída dos testes, com amostras de ambos os temas e cobertura dos idiomas nos asserts. Anexar o resultado dos casos focais e das três regressões. Usar somente dados inventados em evidências.

## Success Criteria

```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  timeout 600s npx tsc --noEmit &&
    timeout 600s npx vitest run tests/unit/traces-detalhe.spec.ts --maxWorkers=1 --testTimeout=20000
}

eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  timeout 600s npm run build &&
    PATH="$HOME/.local/state/obs-f18a/bin:$PATH" timeout 600s flock /tmp/agent-observatory-e2e.lock \
      npx playwright test tests/e2e/trace-*.spec.ts \
        --grep '(TD-[1-4]|TD-7|TD-S1|TAC-6|TP-11|TAC-12|TC-5|TP-5):' \
        --grep-invert '(TD-S1|TCR-2|TCR-3):' --reporter=line
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "Tipos e regressão unitária de cabeçalho e hierarquia"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-6]
    terminal: true
    expected_duration_sec: 110
  - id: eval_2
    description: "Build e casos focais de cronologia, densidade, escala, detalhe em linha e cabeçalho"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: [src/components/TraceNaOrdem.tsx, src/components/PassoLinha.tsx, src/components/trace-escala.css, tests/e2e/trace-detalhe-tempo.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Eva | agentspec:architect:genai-architect
- worker: worker-chronologia | task-architect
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
