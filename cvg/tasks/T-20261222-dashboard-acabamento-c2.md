---
id: T-20261222-dashboard-acabamento-c2
title: "Acabamento do Dashboard: barra sem rolagem, aviso de 52 px, respiro no cabeçalho e no filtro, mais um cartão"
titulo: "Acabamento do Dashboard"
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
  - src/components/mais-paginas.css
  - src/components/Avisos.tsx
  - src/components/avisos.css
  - src/components/Dashboard.tsx
  - src/components/quadro.css
  - src/lib/quadro-cabe.ts
  - src/i18n/principal.json
creates_paths: []
source_note: "F18a dashboard-acabamento"
created: 2026-12-24T08:51:37Z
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
accepted_at: 2026-12-24T09:23:14Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-24T09:15:17Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fc72f471c7188bebc09e7b8fd411fa27d63c774b02b869bcd9d0ca7694ae152f
accepted_tier: 1
accepted_attempt_id: 882c6fbb-883e-47c0-9577-e54e4bd217ef
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fc72f471c7188bebc09e7b8fd411fa27d63c774b02b869bcd9d0ca7694ae152f
acceptance_record_digest: sha256:0bfee0a280a4ab43c8338023a78a8c3ee9b40eabdfa03d213c1d400679814cc7
---
Papel: worker Vera | especialista-telas.

# Acabamento do Dashboard: barra sem rolagem, aviso de 52 px, cabeçalho e campo com respiro, mais um cartão

## Pedido do dono
"o dashboard main page deve caber na minha tela, sem barra de rolagem". "gostaria que tivesse um pequeno x para eu fechar. se aparecer, configure para ser um pop up do lado direito superior". "quando expandir, expanda tudo e a página se ajusta. não quero barra de rolagem dentro das barras de status". "quero um filtro bonito integrado de forma orgânica no algoritmo dos quadros kanban". (R-22 a R-26, anexo H da spec.)

## Context
- Cinco consertos medidos na página pronta. O resto do Designer já está certo: não mexa (área de clique da dica, foco de 2 px, "Limpar filtro" com 44 px no celular).
- A linha "+ 19 na fila" no pé NÃO entra.

## Ciclo anterior

- causa: quatro testes e o pedido estavam errados (vão antigo no QC-11, contagem por idioma no IP-1, frase em inglês que não cabe, aperto do aviso em toda largura)
- correcao: testes e frase acertados e provados com o código (PROVA=VERDE) antes de assinar
- skill: factory-licoes

## Goal
A barra do topo nunca rola, o aviso tem sempre 52 px, o cabeçalho grudado e o campo do filtro respiram, e cabe mais um cartão quando faltavam poucos pixels.

## Behavior
- **B-1** — `header.top` tem `scrollHeight - clientHeight` igual a 0 a 1920, 1440, 1272, 1248, 1100, 984 e 768, e os três pontos mantêm 44 px ou mais de área de clique. LA-1 (`logo-acende.spec.ts`) fica verde sem mudar o teste [pedido: "sem barra de rolagem"]
- **B-2** — O aviso tem sempre 52 px, em pt, es e en, a 1272 e a 984, sem texto cortado: primeira linha o que houve, segunda o que muda e o link "Ver detalhes" [pedido: "gostaria que tivesse um pequeno x para eu fechar"]
- **B-3** — Coluna aberta e rolada: o cabeçalho grudado tem 8 px de respiro acima do nome e fundo que cobre a largura toda dos cartões, inclusive 1 px além da direita [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-4** — De 901 px em diante, o campo do filtro em uso fica a 4 px do nome, o cabeçalho mede 63 px antes, durante e depois; até 900 px nada muda [pedido: "quero um filtro bonito integrado de forma orgânica no algoritmo dos quadros kanban"]
- **B-5** — Vão entre cartões de 6 px, `padding` de baixo da coluna de 8 px, folga até o rodapé de 8 px, e a borda na conta vira 9 px [pedido: "o dashboard main page deve caber na minha tela"]

## Onde mexer (arquivo e função)
1. `src/components/mais-paginas.css`: o `::after` de `button.mais` passa 1 px do fundo acima de 1240 px (`inset: -8px 0 -10px` vira `-9px` embaixo); de 721 a 1240 px, o `padding-block: 8px; margin-block: -2px` do `nav` deixa 2 px de sobra: conteúdo igual à barra, com a mesma área de clique.
2. `src/components/Avisos.tsx`, `avisos.css`, `Dashboard.tsx` (`atencaoDe`): aviso único = linha 1 só a frase (sem link); linha 2 a segunda frase e o link, na mesma linha; nada quebra linha. Frases: "O painel não lê o Orca desde {quando}" / "As tarefas podem estar atrasadas."; "{n} arquivos não foram lidos" / "Ficaram fora dos números." (um só: "1 arquivo não foi lido" / "Ficou fora dos números."); "{n} chamadas com custo não calculado" (uma: "chamada") / "Falta o preço do {nome}." com um modelo, "Falta o preço de {n} modelos." com vários, "Falta o preço." sem lista. Com vários avisos, o cartão "{n} avisos do painel" e o botão também com 52 px; a lista usa a primeira linha de cada um. A 984 o cartão tem 320 px: se a frase não couber, reduza vãos e preenchimento, nunca quebre nem corte.
3. `src/components/quadro.css`: cabeçalho da coluna aberta grudado com respiro de 8 px e fundo que cobre a largura dos cartões e mais 1 px, sem mudar a altura de 63 px quando não está grudado nem a conta de quantos cabem.
4. `src/components/quadro.css`, dentro de `@media (min-width: 901px)`: `.quadro-filtro input { height: 24px; margin: 0; }`, `.quadro-filtro:is(:focus-within, [data-texto]) { top: 2px; }`, `.quadro-filtro input:focus-visible { outline-offset: -2px; }`.
5. `src/lib/quadro-cabe.ts`: separe o vão entre cartões (6, `quantosCabem`) da folga até o rodapé (8, `livreDaColuna`); o 11 vira 9; a linha do pé segue 24 + 8. CSS: `.quadro-lista` com `gap: 6px`, `.quadro-coluna` com `padding: 10px 10px 8px`.
6. `src/i18n/principal.json`: os textos abaixo; tire as chaves que deixaram de ser usadas.

## Textos novos
- `"O painel não lê o Orca desde {quando}": ["El panel no lee Orca desde el {quando}", "No data from Orca since {quando}"]`
- `"{n} chamada com custo não calculado": ["{n} llamada con coste sin calcular", "{n} call with cost not calculated"]`
- `"{n} chamadas com custo não calculado": ["{n} llamadas con coste sin calcular", "{n} calls with cost not calculated"]`
- `"As tarefas podem estar atrasadas.": ["Las tareas pueden ir con retraso.", "Tasks may be out of date."]`
- `"Ficou fora dos números.": ["Quedó fuera de los números.", "Missing from the numbers."]`
- `"Ficaram fora dos números.": ["Quedaron fuera de los números.", "Missing from the numbers."]`
- `"Falta o preço.": ["Falta el precio.", "Price is missing."]`
- `"Falta o preço do {nome}.": ["Falta el precio de {nome}.", "Price missing for {nome}."]`
- `"Falta o preço de {n} modelos.": ["Falta el precio de {n} modelos.", "Price missing for {n} models."]`

## Bordas
- entrada: número grande de chamadas e de arquivos; dois modelos sem preço. (tests/e2e/dashboard-acabamento.spec.ts, DA-2)
- legado: resposta sem lista de modelos usa "Falta o preço." (tests/unit/quadro-cabe.spec.ts, QC-6, segue igual; o texto é conferido por tests/unit/idioma.spec.ts)
- colisao: três avisos juntos num cartão de 52 px. (tests/e2e/dashboard-acabamento.spec.ts, DA-2)
- tempo: a coluna aberta rolada e o campo antes, durante e depois do uso. (tests/e2e/dashboard-acabamento.spec.ts, DA-3 e DA-4)
- falha: janela baixa em que nenhum cartão cabe segue mostrando um. (tests/unit/quadro-cabe.spec.ts, QC-10)
- real: n/a — a prova no dado de hoje é olhar a prévia depois do merge.

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/quadro-cabe.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/aviso-no-canto.spec.ts
}
# eval_2: só os casos que abrem o que mudou
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/dashboard-acabamento.spec.ts tests/e2e/logo-acende.spec.ts tests/e2e/aviso-no-canto.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/idioma-principal.spec.ts -g "DA-|LA-1|AC-1|AC-2|AC-6|PI-5|IP-1|IP-2"; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "conta de quantos cabem com vão de 6, idiomas e chaves dos avisos (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-5]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "barra sem rolagem, aviso de 52 px, cabeçalho grudado e campo do filtro (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120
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
eval_2
```

## Papéis
- supervisor: Sofia | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar teste fora de touches_paths e creates_paths
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, testes fora de touches_paths e creates_paths

## Open Questions
(none)
