---
id: T-20261222-traces-modelo-negrito-c2
title: "A bandeira parada fecha em 108 px, e o modelo fica em negrito na lista de Traces"
titulo: "Bandeira fechada e modelo em negrito"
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
  - src/components/idioma.css
  - src/components/Traces.tsx
creates_paths: []
source_note: "F18a traces-modelo-negrito"
created: 2026-12-24T16:31:54Z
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
accepted_at: 2026-12-24T17:21:43Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Antônia
signed_off_at: 2026-12-24T16:48:47Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5e4a855f6de06a317d46ac265360ae74d6bd714ec667d13e0bf5c1ccc6790cf3
accepted_tier: 1
accepted_attempt_id: d9d5522f-0447-4ab7-862f-2e8e2c710f9c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5e4a855f6de06a317d46ac265360ae74d6bd714ec667d13e0bf5c1ccc6790cf3
acceptance_record_digest: sha256:227303657773708f0ddc4fac600c843d56db57435edf6508dd3d7284b1d17c27
---
Papel: worker Lara | especialista-telas; leia a definição dela e atue como tal.

# O nome do modelo em negrito na lista de Traces

## Pedido do dono
"sempre SUPERVISOR maiúsculo, assim como WORKER . e o nome do modelo quero sempre em negrito" (chat do Professor, 23/12/2026, 16h10, com foto da arquitetura). Regra R-8 da SPEC_F79: o nome do modelo sai em negrito em toda tela.

Conserto (24/12, defeito em produção, mesma folha): "dá um flash de 3 segundos do PT-BR, depois fecha para a bandeira, o mesmo quando clicar em outro idioma. Dá o flash, aparece ES-ES, fecham juntos o que foi selecionado novo, e ficam apenas as bandeiras, com a selecionada em destaque" (chat do Professor, 23/12/2026, 14h20). Medido no `painel-v1` (base `63a46c67`): o trilho do seletor fica em 154 px e o pino em 80 px o tempo todo; deviam ser 108 e 34 quando parado, e só ganham 154 e 80 enquanto a sigla do idioma está à vista (3 s).

Medido em 24/12/2026 na prévia do `painel-v1` (base `63a46c67`): a lista de Traces mostra o modelo sem negrito, nas 30 linhas da tabela e nos cartões a 390 px. A página de um trace já está em negrito (`TraceNaOrdem.tsx`, linha 109). Nada mais muda.

## Behavior
- **B-1** — Na tabela de Traces, o NOME do modelo (o curto, "Sonnet 5.5") sai em `<strong>` com peso 600; o esforço (" · low") fica no peso normal, 400. O texto visível e o `title` da linha ("Modelo: claude-sonnet-5-5 · low") não mudam [pedido: "o nome do modelo quero sempre em negrito"]
- **B-2** — No cartão de Traces, a 390 px, o nome do modelo como veio da API ("claude-sonnet-5-5") sai em `<strong>` com peso 600; o esforço fica no peso normal. O texto visível não muda [pedido: "o nome do modelo quero sempre em negrito"]
- **B-3** — Sem modelo registrado, a célula diz "modelo não registrado · sem esforço" no peso normal. A frase não é nome de modelo, então não entra em negrito [pedido: "o nome do modelo quero sempre em negrito"]
- **B-4** — Parado (nenhuma escolha há mais de 3 s, ou página recém-aberta), a partir de 1200 px: o trilho do seletor tem 108 × 32 px (3 + 3 × 34 + 3); o pino tem 34 × 26 e fica sob a escolhida, em x = 3 + n × 34; cada opção tem 34 × 26 [pedido: "e ficam apenas as bandeiras, com a selecionada em destaque"]
- **B-5** — Aberto (a sigla do idioma escolhido está à vista, durante 3 s): o trilho vai a 154 px, o pino e a opção escolhida vão a 80 px; a sigla sai ao lado da bandeira. O seletor de aberto é `.idioma-trilho:has(.idioma-sigla.aberta)` [pedido: "dá um flash de 3 segundos do PT-BR, depois fecha para a bandeira"]
- **B-6** — Fechamento: 3 s depois da escolha (cada escolha recomeça a conta), a sigla fecha, o trilho volta a 108 px e o pino a 34 px, em 180 ms, sem mexer nas abas do cabeçalho. Com movimento reduzido, a troca é instantânea (0 ms) [pedido: "fecham juntos o que foi selecionado novo"]
- **B-7** — Na troca, o pino e a escolhida deslizam juntos até a nova opção; as duas dimensões passam pela mesma curva (180 ms), e o movimento reduzido zera as duas [pedido: "fecham juntos o que foi selecionado novo"]

## Onde mexer (arquivo e função)
1. `src/components/Traces.tsx`, função `modeloNome` (linha 106) e a linha 168 (`<div title={...}>{modeloNome(x)}</div>`): o nome curto vai em `<strong>` quando `x.model` existe; o " · " e o esforço ficam fora dele. O `title` da linha 168 não muda.
2. `src/components/Traces.tsx`, função `modelo` (linha 104) e a linha 212 (`<span className="muted">{modelo(x)}</span>`, cartão): o `x.model` inteiro vai em `<strong>`, quando existe; o esforço fica fora.
3. `src/components/idioma.css` (arquivo de produto da folha, conserto): no bloco `@media (min-width: 1200px)`, o `.idioma-trilho` vira 108 px parado e ganha `:has(.idioma-sigla.aberta) { width: 154px }`; o `.idioma-pino` vira 34 px e ganha `.idioma-trilho:has(.idioma-sigla.aberta) .idioma-pino { width: 80px }`; a `.idioma-opcao:has(input:checked)` deixa de ter 80 px fixos e ganha 80 px só com a sigla aberta (`.idioma-trilho:has(.idioma-sigla.aberta) .idioma-opcao:has(input:checked)`). `width` entra em `transition` com `var(--desliza)` (180 ms). O bloco `prefers-reduced-motion` zera as três transições. O `translateX(calc(var(--escolhido) * 34px))` fica como está.
4. Nenhum outro arquivo de produto. `src/components/Idioma.tsx` já tem a sigla de 3 s (`SIGLA_MS = 3000`): não muda. Total fora de `tests/`: 2 arquivos (`Traces.tsx` para o negrito, `idioma.css` para o conserto do trilho).

## Armadilhas
1. `textContent` não muda com `<strong>`: os testes que leem o texto da célula (`traces-tabela.spec.ts` linhas 65-66, `traces-temperatura.spec.ts` linha 26) continuam valendo. Não reescreva a asserção para contar negrito.
2. `modeloNome` também monta o texto da reserva ("modelo não registrado"). Só o nome de verdade (quando `x.model` existe) vai em negrito.
3. Não mexa em `modeloCurto` nem no filtro de modelo (`Seletor` da linha 393): ali o `<option>` não aceita negrito (R-8 da spec, armadilha 7 da folha 2).
4. Peso 600 é `font-weight` no CSS da tabela ou `<strong>` com o peso padrão do navegador (700): o teste exige 600 ou mais, então qualquer um dos dois passa. Não use cor nova para destacar.
5. O trilho parado (108) e aberto (154) só se distinguem com a sigla à vista. Medir o seletor sem escolha (como SB-1) dá 108; medir logo depois de uma escolha dá 154 até a sigla fechar. Por isso BO-2 e BS-13 usam `page.clock` (BO-2 pela opção `relogio` do `abre`).
6. A folga de 12 px entre o idioma e o tema (`barra-e-menu` linha 97, `seletor-bonito` SB-1 linha 33) vale enquanto o idioma continua antes do tema no cabeçalho: o trilho encolhe pela esquerda. Se a folga mudar, é a regra de `margin-left: auto` do cabeçalho, não esta folha.
7. A-5 de `barra-e-menu` (linha 101, `letra das abas`) espera 13 px a 390, e a página mede 12. Não é esta folha: a regra `header.top nav:has(.aba-n) a { font-size: 12px }` com `max-width: 413px` (`globals.css` linha 87) entrou na entrega `agile-epicos-d` (commit 00112b31). A bandeira não toca na letra das abas. Não rode A-5 como verde desta folha.

## Context
- Testes antigos que leem a célula do modelo, sem mudança esperada: `tests/e2e/traces-tabela.spec.ts` (TT-3, `toContainText("Sonnet 5.5 · sem esforço")` e o `title`); `tests/e2e/traces-temperatura.spec.ts` (TTP-1, `toContainText("Sonnet 5.5 · low")`). Ambos comparam o texto, que não muda.
- Teste novo: `tests/e2e/traces-modelo.spec.ts` (TM-1 a 1248 e a 390; TM-2 sem modelo).
- Fora desta folha: a página de um trace (negrito já existe) e o filtro de modelo (`<option>`).

## Ciclo anterior

- causa: teste errado: o SB-2 cobrava a lista de transições antiga do pino
- correcao: comecar o laço e corrigir o teste contra o código que ele deixou
- skill: factory-licoes

## Goal
Na lista de Traces, o nome do modelo aparece em negrito, a 1248 e a 390 px, e o resto da célula e o `title` ficam como estão.

## Rótulos
- Sonnet 5.5

## Bordas
- entrada: modelo "claude-sonnet-5-5" sai em negrito como "Sonnet 5.5" na tabela e como "claude-sonnet-5-5" no cartão (tests/e2e/traces-modelo.spec.ts TM-1).
- legado: trace sem modelo registrado sai com "modelo não registrado · sem esforço" no peso normal, sem `<strong>` (tests/e2e/traces-modelo.spec.ts TM-2).
- colisao: n/a — a folha só muda o peso da fonte; não há pedido de dados, troca de idioma nem filtro novo envolvido. Os testes de filtro e ordem de Traces (traces-filtros, traces-tabela) não mudam.
- tempo: n/a — sem relógio nesta folha.
- falha: n/a — sem I/O nem resposta nova; uma lista que falha segue como hoje (tela de erro existente, sem mudança).
- real: textContent e `title` da célula iguais ao de hoje, provado pelas asserções existentes (tests/e2e/traces-tabela.spec.ts TT-3, tests/e2e/traces-temperatura.spec.ts TTP-1) e pelo texto de TM-1.

## Success Criteria

```bash
# eval_1: só typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  timeout 120 npm run typecheck 2>&1 | tail -40 || return 1
}
# eval_2: build e o caso de tela da lista (1248 e 390), com o build antes; o flock só em volta do playwright
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-modelo.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-tabela.spec.ts -g "TT-3" 2>&1 | tail -40 || return 1
  # conserto do seletor: parado 108/34, aberto 154/80, fechado de novo em 3 s
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/bandeira-sigla.spec.ts -g "BS-1|BS-6|BS-13" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/seletor-bonito.spec.ts -g "SB-1|SB-2" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/barra-e-menu.spec.ts -g "BO-2" 2>&1 | tail -40 || return 1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos: o JSX novo de Traces.tsx compila"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a lista de Traces a 1248 e a 390: nome do modelo com peso 600 ou mais, esforço abaixo de 600, texto e title iguais"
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
- supervisor: Antônia | agentspec:architect:genai-architect
- worker: Lara | especialista-telas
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
