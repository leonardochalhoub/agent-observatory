---
id: T-20261222-trace-painel-altura
title: "Entrada e saída à vista, com a altura dividida"
titulo: "Painel: altura, mensagens e abas a 390"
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
  - src/components/TraceDetalhe.tsx
  - src/app/globals.css
  - tests/unit/static.spec.ts
creates_paths:
  - tests/e2e/trace-painel-altura.spec.ts
source_note: "F15b trace-painel-altura"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-22T14:16:48Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/trace-painel-altura.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T13:39:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1545045cb846ab8296701a8e499e8743e117de7ad6a3189ed8cbcad8c4780c46
accepted_tier: 1
accepted_attempt_id: 62273be5-a793-44e1-955d-53ca5ca094b6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1545045cb846ab8296701a8e499e8743e117de7ad6a3189ed8cbcad8c4780c46
acceptance_record_digest: sha256:6d9bdc284536e7395a160b0ed4afcd54fdb681c55970587bb26d1464e573e47b
---
Papel: worker Fio | claude-best-practices-specialist; leia a definição dela e atue como tal.

# Entrada e Saída à vista: divisão da altura, mensagens agrupadas e abas a 390

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output

## Behavior
- **B-1** — Divisão da altura (Designer, regra 1; `REVISAO_DESIGNER_F15.md`, "Complemento de 22/12"). Em `src/components/TraceDetalhe.tsx`, a área útil do painel é `data-testid="io-corpo"` (altura da janela menos a barra de abas e o cabeçalho do painel; a página não rola: `document.scrollingElement.scrollHeight <= innerHeight`). Dentro dela, `io-entrada` e `io-saida` são colunas flex; cada uma tem o cabeçalho `data-testid="io-cabecalho"` (36 px, fora da rolagem) e a área `data-testid="io-area"` (`overflow: auto`, `overscroll-behavior: contain`, `scrollbar-gutter: stable`, fade de 24 px no rodapé quando rola). Casos: **(a)** as duas curtas (soma das alturas naturais ≤ B): cada uma na altura natural, a Saída colada sob a Entrada, a sobra fica vazia; **(b)** uma longa e uma curta: a curta fica natural (no mínimo 96 px de conteúdo), a longa recebe B menos a curta, e nenhuma fica com menos de 160 px de conteúdo; **(c)** as duas longas: 50/50 (cada uma B/2, mínimo 160 px), cada uma rola por dentro. A altura é recalculada ao abrir um span, ao redimensionar a janela e ao recolher ou abrir uma seção. Sem divisória arrastável [pedido: "a entrada input e a saída output"]
- **B-2** — Mensagens (regra 2): até 20, em ordem cronológica. A mensagem `system` vem recolhida numa linha `data-testid="io-linha-recolhida"` de 28 px (±1) com `aria-expanded="false"` e o texto `<papel> · <tamanho> · <100 primeiros caracteres>`; as mensagens anteriores às 2 últimas ficam agrupadas num botão de 28 px (±1) `N mensagens anteriores` com `aria-expanded="false"`; as 2 últimas vêm abertas (cada uma com no máximo 40 linhas e `Mostrar tudo`, como já é). Clicar no grupo o abre e mostra as mensagens; `Expandir todas` e `Recolher todas` ficam no cabeçalho da seção. A Entrada abre rolada ao topo, e abrir o grupo não move a Saída [pedido: "bem bonita e organizada"]
- **B-3** — A 390 px o painel é uma folha de baixo `role="dialog"` com nome `Entrada e saída` (≥ 90 % da altura), que **abre sozinha** ao chegar ao trace (1 toque na lista até ler a Entrada), com abas `role="tablist"`: `Entrada` e `Saída` (≥ 44 px de altura; a Entrada selecionada; 1 toque na aba mostra a Saída; a divisão simultânea não cabe). Cabeçalho fixo com `Fechar`, `Anterior` e `Próximo` (movem a seleção, ≥ 44 px). A página não rola na horizontal; blocos de código rolam por conta própria; só tokens de cor; axe sem violação grave nos 2 temas [pedido: "sem muitos cliques"]

- **B-4** — Correção da folha anterior: o comentário da linha 167 de `src/components/TraceDetalhe.tsx` cita a palavra `innerHTML`, e `tests/unit/static.spec.ts` (E-NOHTML: sem HTML cru no código-fonte) ficou vermelho no merge do painel. Reescreva o comentário sem essa palavra (por exemplo "nós de texto, nunca HTML cru"); o resto do arquivo não muda e o texto segue escrito por nós de texto [pedido: "a Entrada literal Clara"]

## Context
`TraceDetalhe.tsx` (folhas anteriores; o painel mora nele) já têm o painel com as duas seções empilhadas, os formatos, o corte, o segredo e o `Copiar`; esta folha muda só o layout e o agrupamento das mensagens, sem mudar o texto literal, os testids antigos (`io-entrada`, `io-saida`, `io-texto`, `io-papel`…) nem o que `trace-painel-io` prova. O Designer deixou para outra rodada: numeração de linhas, JSON recolhível por chave e a divisória arrastável.

## Goal
Em 1440 e 1867 px a Entrada e a Saída aparecem juntas, sem rolar a página, qualquer que seja o tamanho delas; no celular a Entrada abre com 1 toque e a Saída com mais 1.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/static.spec.ts` E-NOHTML falha na base com `AssertionError: …/TraceDetalhe.tsx: expected … not to match /dangerouslySetInnerHTML|innerHTML/`; `tests/e2e/trace-painel-altura.spec.ts` TP-10, TP-13, TP-15 e TP-16 falham na base com `Error: expect(locator).toBeVisible() failed … getByTestId('io-corpo')` / `getByRole('dialog', { name: 'Entrada e saída' })` / `getByRole('tab', { name: 'Entrada' })`, e TP-16 com `getByTestId('io-linha-recolhida')` (ainda não há divisão, nem agrupamento, nem abas).

## Rótulos
- nenhum rótulo existente muda; `trace-painel-io`, `trace-cascata` e `trace-cabecalho` seguem valendo (o `Expandir todas` é opcional neles)

## Bordas
- entrada: 0, 1 e 20 mensagens; mensagem de 460 linhas (TP-13, TP-16, eval_1)
- legado: o texto literal, o corte, o segredo e o `Copiar` do painel não mudam (eval_1 guarda `trace-painel-io`)
- colisao: n/a — a altura é só layout
- tempo: n/a — sem dado temporal
- falha: n/a — sem I/O novo
- real: tests/e2e/trace-painel-altura.spec.ts TP-13 (1440x900 e 1867x900, 3 fixtures) e TP-10 (axe, 390) e as capturas do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: altura, mensagens e abas (e2e) mais as telas antigas da página do trace
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/trace-painel-altura.spec.ts && npm run typecheck && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; npx vitest run tests/unit/static.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-painel-altura.spec.ts tests/e2e/trace-painel-io.spec.ts tests/e2e/trace-cascata.spec.ts tests/e2e/trace-cabecalho.spec.ts tests/e2e/traces-tabela.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "divisão da altura nas 3 fixtures a 1440 e 1867, mensagens agrupadas e abas a 390 com axe (e2e) e as telas antigas da página"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 260
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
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
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
