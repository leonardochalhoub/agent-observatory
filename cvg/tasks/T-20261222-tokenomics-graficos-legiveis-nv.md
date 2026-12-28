---
id: T-20261222-tokenomics-graficos-legiveis-nv
title: "Tokenomics com gráficos legíveis"
titulo: "Alvos, escala, legenda, eixo e rótulos de tempo"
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
  - src/components/tokenomics.css
  - src/components/tokenomics/camadas-grafico.tsx
  - src/components/tokenomics/horas24.tsx
  - src/components/tokenomics/risco.tsx
  - src/i18n/tokenomics.json
  - src/server/camadas-tempo.ts
  - tests/e2e/tokenomics-24h.spec.ts
  - tests/unit/camadas-fundo.spec.ts
creates_paths:
  - tests/e2e/tokenomics-graficos-legiveis.spec.ts
source_note: "F18a tokenomics-graficos-legiveis-nv"
created: 2026-12-28T11:41:06Z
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
accepted_at: 2026-12-28T12:48:02Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-graficos-legiveis.spec.ts
    - tests/e2e/tokenomics-24h.spec.ts
    - tests/unit/camadas-fundo.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-28T11:55:56Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6259c38f01d219673fe4039aa22aa8ea46f799a5dc42172d75fe3e3771de3744
accepted_tier: 1
accepted_attempt_id: 96f92578-9b86-4d8a-944f-6df8268a871b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6259c38f01d219673fe4039aa22aa8ea46f799a5dc42172d75fe3e3771de3744
acceptance_record_digest: sha256:86f9cef3f29baf3cfdf7ac85b1448313587126b64de8676719cb260b86118762
---
Papel: worker Nina | task-architect.

# Tokenomics: gráficos legíveis.

## Pedido do dono
Itens 6–9: "alvo dos gráficos diários de pelo menos 44 px de altura"; "quantidade em texto junto do título ao focar/tocar"; "entrada com cache distinta de entrada nova"; "um rótulo por cor, faixa real e sem registro separado, 13 px/20 px/8 px, quebra no celular"; "em 390 px, 0 h, 6 h, 12 h, 18 h sem empilhar letras e Provável separado de 63 h na tabela"; "Até começar a render distingue Tempo até a produtividade de Tempo até o primeiro especialista iniciar". Tudo em PT, ES e EN, claro e escuro, 1272 × 649 e 390 × 844.

## Ciclo anterior

- causa: A suíte detectou três comparações integrais com o objeto anterior. A entrega da C2 exigiu registro oficial do worker de código após o reaproveitamento do patch.
- correcao: Incluir as parcelas esperadas de entrada nova, gravada e relida em NV-6, NV-7 e NV-12 e preservar totais, paginação, limites e comparações integrais. Rodar novo laço oficial, com o patch reposto no protótipo da folha.
- skill: task-spec.

## Goal
Tornar os gráficos de tokenomics legíveis e informativos em desktop e celular, preservando escalas, faixas e distinção semântica dos tempos. Comprovar os itens 6–9 usando fixtures inventadas em PT, ES e EN, nos temas claro e escuro, em 1272×649 e 390×844.

## Context
A base de integração é `origin/painel-v1`. A folha cobre gráficos diários, mapa 24h, eixo horário e textos de tempo até começar a render. Os testes devem exercer a interface com dados sintéticos, sem depender de dados privados ou de duração de relógio. No protótipo `4319723e` (base `origin/painel-v1`), o inventário de produto é exatamente: `src/components/tokenomics.css`, `src/components/tokenomics/camadas-grafico.tsx`, `src/components/tokenomics/horas24.tsx`, `src/components/tokenomics/risco.tsx`, `src/i18n/tokenomics.json` e `src/server/camadas-tempo.ts`. Confirme no código qual componente possui cada comportamento. Limite arquivos de produto alterados a esses seis caminhos. Os testes focais devem ficar nos caminhos reais `tests/unit/tokenomics-24h.spec.ts`, `tests/unit/painel-escala.spec.ts`, `tests/unit/camadas-fundo.spec.ts`, `tests/e2e/tokenomics-24h.spec.ts` e `tests/e2e/grafico-interativo.spec.ts`; aproveite fixtures existentes e não crie arquivos de teste sem necessidade. Preserve os casos antigos que abrem `/tokenomics`, incluindo `tests/e2e/tokenomics-24h.spec.ts`, `tests/e2e/grafico-interativo.spec.ts` e `tests/e2e/tokenomics-padrao.spec.ts`, e confira regressão da tela nessa rota. `tests/e2e/tokenomics-24h.spec.ts` é o teste vizinho prioritário para faixa/eixo; `tests/e2e/grafico-interativo.spec.ts` é o vizinho para foco/interação. `tests/e2e/tokenomics-padrao.spec.ts` cobre a entrada padrão da mesma tela.

## Behavior
- **B-1** [pedido: "alvo dos gráficos diários de pelo menos 44 px de altura"] Cada gráfico diário tem área-alvo interativa com pelo menos 44 px de altura, sem alterar a escala representada; no fixture com valores conhecidos, a posição/altura relativa dos pontos e os valores exibidos continuam correspondendo à mesma escala.
- **B-2** [pedido: "quantidade em texto junto do título ao focar/tocar"] Ao focar ou tocar um ponto diário, exibir a quantidade em texto junto ao título do gráfico, legível e associada ao ponto selecionado; mouse, teclado e toque não dependem somente de cor.
- **B-3** [pedido: "entrada com cache distinta de entrada nova"] Diferenciar explicitamente um evento de entrada servido do cache de um evento de entrada novo, tanto no gráfico quanto na informação textual acessível, sem confundir as duas categorias.
- **B-4** [pedido: "um rótulo por cor, faixa real e sem registro separado, 13 px/20 px/8 px, quebra no celular"] No mapa de 24h, cada cor tem exatamente um rótulo identificável; a faixa desenhada coincide com a faixa horária real da fixture; a categoria sem registro aparece separada das faixas com registro. Rótulos usam 13 px, entrelinha de 20 px e espaçamento de 8 px. Em 390×844, rótulos quebram em linhas sem sair do contêiner nem se sobrepor.
- **B-5** [pedido: "em 390 px, 0 h, 6 h, 12 h, 18 h sem empilhar letras e Provável separado de 63 h na tabela"] Na largura de 390 px, o eixo apresenta `0 h`, `6 h`, `12 h` e `18 h` com cada rótulo íntegro e sem empilhar letras. Na tabela, `Provável` e `63 h` permanecem visualmente em campos separados e legíveis.
- **B-6** [pedido: "Até começar a render distingue Tempo até a produtividade de Tempo até o primeiro especialista iniciar"] Até começar a render, apresentar de modo distinto `Tempo até a produtividade` e `Tempo até o primeiro especialista iniciar`, sem colapsar ambos em um rótulo genérico. Preservar a distinção e a tradução em PT, ES e EN.
- **B-7** [pedido: "Tudo em PT, ES e EN, claro e escuro, 1272 × 649 e 390 × 844."] Cobrir cada comportamento em PT, ES e EN, tema claro e escuro, em 1272×649 e 390×844 com fixtures inventadas determinísticas; verificar conteúdo, geometria e legibilidade em cada combinação relevante.

## Bordas
- entrada: [pedido: "ao focar/tocar"] (eval_1) iniciar sem seleção; foco de teclado e toque selecionam o ponto e mostram quantidade textual junto ao título; saída do foco/toque não deixa valor de outro ponto anunciado como atual.
- legado: [pedido: "escala preservada"] (eval_1) comparar com valores e escala conhecidos da fixture e confirmar que o aumento da área-alvo não altera coordenadas/valores de dados nem filtros existentes.
- colisao: [pedido: "um rótulo por cor"] (eval_1) usar fixture com cores distintas e faixas adjacentes; cada cor tem um rótulo, sem rótulo duplicado, e a categoria sem registro não se funde com uma faixa registrada.
- tempo: [pedido: "Provável separado de 63 h na tabela"] (eval_2) a 390 px, conferir separação semântica e visual de `Provável` e `63 h`; confirmar também os quatro rótulos de hora inteiros, sem sobreposição ou letras empilhadas.
- falha: [pedido: "entrada com cache distinta de entrada nova"] (eval_1) fixture contendo ambas as categorias deve manter rótulos e estilos distinguíveis em claro/escuro e PT/ES/EN, inclusive quando uma categoria não tem registro.
- real: [pedido: "Até começar a render distingue Tempo até a produtividade de Tempo até o primeiro especialista iniciar"] (eval_2) testar a página renderizada com fixture inventada nas duas larguras, nos seis pares de idioma/tema aplicáveis; confirmar os dois conceitos distintos antes de qualquer ação do usuário.

## Success Criteria
Os sete comportamentos B-1 a B-7 passam com fixtures inventadas. O build passa antes de obter o lock E2E; o teste focal usa filtro `-g B-` e o caminho fica ajustável pelo supervisor via `TESTE_E2E` (padrão `tests/e2e/tokenomics-graficos-legiveis.spec.ts`).

```bash
eval_1() {
  npx vitest run tests/unit/tokenomics-24h.spec.ts tests/unit/painel-escala.spec.ts || return
  npx vitest run tests/unit/camadas-fundo.spec.ts -t 'NV-(6|7|12) '
}

eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return
  TESTE_E2E="${TESTE_E2E:-tests/e2e/tokenomics-graficos-legiveis.spec.ts}"
  flock /tmp/agent-observatory-e2e.lock npx playwright test "$TESTE_E2E" -g 'B-' || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-24h.spec.ts tests/e2e/tokenomics-padrao.spec.ts -g 'T24-6|T24-9|PAD-1|PAD-2'
}
```

A prova E2E usa fixtures inventadas e verifica foco/toque, quantidade textual, cache versus entrada nova, eixo e tabela em 1272×649 e 390×844, nos três idiomas e dois temas. A regressão legada focal executa exatamente T24-6 (geometria responsiva e toque), T24-9 (ordem/estrutura da página), PAD-1 (geometria visual base) e PAD-2 (entrada padrão); estimativa total do navegador: até 3 minutos.

## Exit Check
```bash
eval_1
eval_2
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Escala, mapa 24h e contrato dos totais de entrada novos, gravados e relidos passam com fixtures inventadas (NV-6, NV-7, NV-12)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-7]
    terminal: true
    expected_duration_sec: 100
  - id: eval_2
    description: "Build e provas E2E de interação, rótulos, tabela, idiomas e temas passam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [tests/unit/tokenomics-24h.spec.ts, tests/unit/painel-escala.spec.ts, tests/unit/camadas-fundo.spec.ts, tests/e2e/tokenomics-24h.spec.ts, tests/e2e/grafico-interativo.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Nina | task-architect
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
