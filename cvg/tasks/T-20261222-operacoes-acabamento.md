---
id: T-20261222-operacoes-acabamento
title: "FinOps: o card de últimas operações igual à amostra"
titulo: "Acabamento das últimas operações"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/UltimasOperacoes.tsx
  - src/components/operacoes.css
creates_paths:
  - tests/e2e/operacoes-acabamento.spec.ts
source_note: "F18a operacoes-acabamento"
created: 2026-12-23T13:52:40Z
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
accepted_at: 2026-12-23T14:18:41Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/operacoes-acabamento.spec.ts
signed_off: true
signed_off_by: supervisor:Dora
signed_off_at: 2026-12-23T13:57:50Z
signed_off_sig: hmac-sha256-v3:705d1b9b:27a473a8a6f367939b57a2ba3514f150281d679639715706aa094f11185093f6
accepted_tier: 1
accepted_attempt_id: db8804b8-6e10-4d70-b27c-1d8d51268ada
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:27a473a8a6f367939b57a2ba3514f150281d679639715706aa094f11185093f6
acceptance_record_digest: sha256:6a48c671387310ca7486d808bc8c00ef8215d614e0cacbb59f64ffb24cb64472
---
Papel: worker Zeca | especialista-telas; leia a definição dela e atue como tal.

# FinOps: o card de últimas operações igual à amostra

## Pedido do dono
"o FinOps estão com os gráficos bem feios, e as tabelas muito longas. adicione lógica de botão com n últimas operações, e clicar se quiser ver tudo, com filtros* no card. […] deixa-los lindos e profissionais, úteis" (22/12). O card "Últimas operações" já está no painel e faz tudo isso, mas saiu diferente da amostra que o dono viu, porque o contrato não dizia as medidas: rótulos ao lado dos campos e quebrados ("Busc/ar"), linhas de 49 px em vez de 37, linhas verticais fortes, a conta e os botões em linhas separadas, e "Próxima" deixa a página no fim da lista.

## Behavior
- **B-1** — Cada filtro tem o rótulo em cima do campo, numa linha só, alinhado à esquerda com ele. A partir de 900 px os seis ficam numa fileira que vai de uma beirada à outra do card, e a busca é a mais larga [pedido: "com filtros* no card"]
- **B-2** — Cada linha da tabela tem 37 px, e só linhas horizontais separam as linhas. O nome da operação tem peso 400 e só é sublinhado ao passar o mouse ou ao receber o foco do teclado [pedido: "deixa-los lindos e profissionais"]
- **B-3** — Embaixo da lista, numa linha só: a conta à esquerda e os botões à direita. Vale também em "Ver tudo", com Anterior e Próxima [pedido: "lindos e profissionais"]
- **B-4** — Em "Ver tudo", Próxima e Anterior levam ao começo do card [pedido: "clicar se quiser ver tudo"]
- **B-5** — Só aparece botão que faz alguma coisa: com até 10 operações não há 10, 25 e 50 nem "Ver tudo"; com 12, há 10, 25 e "Ver tudo (12)"; com as 12 à vista, "Ver tudo" some. O foco nunca se perde: se o botão que o receberia não existe, vai para a busca; se Próxima ou Anterior se desliga por chegar ao fim ou ao começo, vai para a outra [pedido: "lógica de botão com n últimas operações"]
- **B-6** — Abaixo de 900 px, os filtros vão dois a dois, com a mesma largura. Cada operação ocupa duas linhas de texto e 65 px: o nome com o valor na mesma altura; embaixo, data, projeto, modelo e tokens numa linha só, e quem encolhe é o projeto [pedido: "úteis"]

## Onde mexer (arquivo e função)
- `src/components/UltimasOperacoes.tsx`:
  - `Linha`, em `.detalhe`: quatro filhos diretos, cada um com o seu " · " na frente: a data (`<time>`), o projeto (`<span className="encolhe">`), o modelo e os tokens
  - `UltimasOperacoes`: um `ref` no `<section>` do card e `irPara(p)`, que troca a página e chama `scrollIntoView({ block: "start" })` no card. Anterior e Próxima usam `irPara`
  - um `<div className="operacoes-pe">` depois da tabela, sempre presente, com `operacoes-soma` primeiro e os botões (ou as páginas) depois
  - os botões de quantidade só existem com mais de 10 operações na lista filtrada; o de 25, com mais de 10; o de 50, com mais de 25; "Ver tudo", com mais do que a quantidade escolhida
  - o efeito que devolve o foco: `((foco.current === "voltar" ? voltar : verTudo).current ?? busca.current)?.focus()`. Um segundo efeito, quando a página muda em "Ver tudo": se o elemento com foco é um botão desligado ou o `body`, o foco vai para o botão ligado das páginas, com `focus({ preventScroll: true })`
- `src/components/operacoes.css`: as medidas abaixo. As regras continuam começando por `.finops .card.operacoes`

## Medidas e cores
- Filtros: `display: flex`, `flex-wrap: wrap`, `align-items: flex-end`, 8 px entre eles, margem de 8 px em cima e 12 px embaixo. Campo em coluna, com 4 px entre rótulo e controle, `flex: 1 1 116px` (o primeiro, `2 1 176px`; abaixo de 900 px, todos `1 1 calc(50% - 4px)`) e `min-width: 0`. Rótulo de 12 px, altura de linha 16 px, `white-space: nowrap`, `var(--color-muted)`. Controle com `width: 100%`
- Pé: `display: flex`, `flex-wrap: wrap`, `justify-content: space-between`, `align-items: center`, `gap: 8px 16px`, 12 px abaixo da tabela, e a conta sem margem
- Tabela: letra de 14 px com altura de linha 20 px e 8 px de respiro nas células (20 + 16 + 1 de borda = 37). Células com `border: 0 solid color-mix(in srgb, var(--color-muted) 20%, transparent)` e `border-bottom-width: 1px`: a regra geral do `globals.css` põe borda nos quatro lados
- A altura mínima de 32 px (44 abaixo de 900 px) vale para `button:not(.num)`: o número clicável é texto da linha, e com ela a linha vai a 49 px
- "Quando" em `var(--color-muted)`. Nome com `text-underline-offset: 3px`
- Celular: `.operacao` com `display: contents`, para o nome e os detalhes serem itens da grade da linha; o valor em `grid-area: 1 / 2`, com 12 px de respiro em cima e embaixo e altura de linha 20 px; os detalhes em `grid-column: 1 / -1`, em `display: flex`, com `margin-top: -8px` e 12 px embaixo. Os filhos com `flex: none` e `white-space: pre`; só `.encolhe` encolhe, com reticências
- Nenhuma cor nova, sem animação nem transição

## Context
O teste já está no repositório: `tests/e2e/operacoes-acabamento.spec.ts` (novo); leia primeiro. O teste do card (`tests/e2e/ultimas-operacoes.spec.ts`) já passa e deve continuar passando. Os textos e o servidor não mudam.

## Goal
O card de últimas operações fica igual à amostra que o dono viu, no computador e no celular.

## Mensagens esperadas na base (medidas em 23/12)
Falham os 6 testes de `operacoes-acabamento.spec.ts`; os 8 de `ultimas-operacoes.spec.ts` já passam.
- OA-1 e OA-6: `Error: 1248 Buscar: o rótulo não quebra`, com 2 linhas onde se espera 1
- OA-2: `Error: 1248: altura da linha: 49 e 37`
- OA-3: `Error: 1248 Ver tudo (60): mesma linha: 2122.6875 e 2088.890625`
- OA-4: `Error: Próxima: o começo do card volta à vista`, com `false`
- OA-5: com 8 operações ainda existe `operacoes-quantas` (`Expected: 0`, `Received: 1`)

## Rótulos
- texto novo: nenhum

## Bordas
- entrada: 8, 12, 60 e 120 operações, e nome e projeto que não cabem (tests/e2e/operacoes-acabamento.spec.ts, eval_2)
- legado: tudo o que o card já fazia continua igual (tests/e2e/ultimas-operacoes.spec.ts, eval_2)
- colisao: sair de "Ver tudo" com um filtro que já cabe em 25 deixa o foco na busca (tests/e2e/operacoes-acabamento.spec.ts, eval_2)
- tempo: n/a — nenhuma conta de tempo muda
- falha: n/a — nenhum pedido de dado muda
- real: as medidas são as da amostra que o dono viu, com seis filtros e custos até centenas de milhares (tests/e2e/operacoes-acabamento.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/operacoes-acabamento.spec.ts && npm run typecheck
}
# eval_2: o desenho do card e tudo o que ele já fazia
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/operacoes-acabamento.spec.ts tests/e2e/ultimas-operacoes.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o card compila (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "o desenho do card, medido, e tudo o que ele já fazia (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 110
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- supervisor: Dora | agentspec:architect:genai-architect
- worker: Zeca | especialista-telas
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
