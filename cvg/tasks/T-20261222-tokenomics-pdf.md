---
id: T-20261222-tokenomics-pdf
title: "Tokenomics: baixar a própria página em PDF, em retrato ou paisagem, sem título de tarefa"
titulo: "Tokenomics: baixar a página em PDF, em retrato ou paisagem"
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
  - src/app/tokenomics/page.tsx
  - src/i18n/tokenomics.json
  - src/components/tokenomics.css
creates_paths:
  - src/components/tokenomics/pdf.tsx
  - src/components/tokenomics/pdf.css
  - tests/unit/tokenomics-pdf.spec.ts
  - tests/e2e/tokenomics-pdf.spec.ts
  - tests/fixtures/idioma/tokenomics-pdf.arquivos
source_note: "F18a tokenomics-pdf"
created: 2026-12-26T00:47:55Z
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
accepted_at: 2026-12-26T01:11:47Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-pdf.spec.ts
    - tests/e2e/tokenomics-pdf.spec.ts
    - tests/fixtures/idioma/tokenomics-pdf.arquivos
signed_off: true
signed_off_by: supervisor:Nara
signed_off_at: 2026-12-26T00:55:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3794a43efbd8252ec13ac600641a000216d72d700acf7158403470403e7e6fd9
accepted_tier: 1
accepted_attempt_id: 79ecaea3-8563-41bc-a4c5-bf56721baaed
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3794a43efbd8252ec13ac600641a000216d72d700acf7158403470403e7e6fd9
acceptance_record_digest: sha256:64275feca03ead8d6811fed772235d2338943b49e23fb2d30c9095c04fc8341c
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# Tokenomics: baixar a página em PDF

## Pedido do dono
"um botão para baixar um PDF da própria página"; "em retrato ou paisagem, sem dado pessoal nem segredo"; "o arquivo abre nas duas orientações e traz os mesmos totais da tela". Amostra aprovada pelo Designer (9,1): `~/.local/share/obs-shots/325/amostra-v2/` (amostra.html, retrato.pdf, paisagem.pdf). Ajustes dele: não cortar bloco sem quebra fixa; borda da estimativa mais escura na impressão; texto apagado com 4,5:1 e mínimo 10 pt.

## Behavior
- **B-1** — Na barra da aba há o botão "Baixar PDF" e os rádios "Retrato" (marcado) e "Paisagem", com 44 px de altura abaixo de 1200 px e texto de 12 px ou mais. O botão de apresentação continua como está [pedido: "um botão para baixar um PDF da própria página"]
- **B-2** — O botão chama `window.print()`, sem dependência nova. O `@page` segue o rádio (A4 retrato ou paisagem). Um elemento `data-testid="pdf-aviso"` com `aria-live="polite"` avisa o que fazer (salvar como PDF na janela de impressão) [pedido: "um botão para baixar um PDF da própria página"]
- **B-3** — O PDF abre nas duas orientações com a folha certa [pedido: "um botão para baixar um PDF da própria página"]
- **B-4** — Na impressão saem menu, faixa, rodapé, filtros (`.barra`, `.vivo`), busca, o próprio botão, diálogos, o quadro (`#b2q`) e toda lista ou texto com título de tarefa (linhas e caminho do bloco de camadas em factory ou tarefa, "Cada centavo tem dono" nos níveis com tarefa, tarefas de origem em "Onde você entra", `datalist`). No lugar dos filtros, um cabeçalho só de papel `data-testid="pdf-cabecalho"` diz "Tokenomics", o período (datas De e Até) e a factory, ou "todas as factories"; nunca título de tarefa [pedido: "um botão para baixar um PDF da própria página"]
- **B-5** — O papel sai no tema claro mesmo com a tela escura (tokens globais redefinidos em `@media print`, vencendo `:root[data-theme="dark"]`), todo texto com 13,3 px (10 pt) ou mais e 4,5:1, borda da estimativa tracejada e escura (7:1 contra o branco), cartões e números com `break-inside: avoid` e nenhuma quebra de página fixa [pedido: "um botão para baixar um PDF da própria página"]
- **B-6** — Os totais do papel são os mesmos da tela: é a própria página, sem recalcular nada [pedido: "um botão para baixar um PDF da própria página"]
- **B-7** — Textos novos nos três idiomas em `src/i18n/tokenomics.json`: "Baixar PDF" = "Descargar PDF" / "Download PDF"; "Retrato" = "Vertical" / "Portrait"; "Paisagem" = "Horizontal" / "Landscape" [pedido: "um botão para baixar um PDF da própria página"]

## Onde mexer (arquivo e função)
- `src/components/tokenomics/pdf.tsx` e `pdf.css`: novos (botão, rádios, aviso, `<style>` do `@page`, cabeçalho de papel, `@media print`)
- `src/app/tokenomics/page.tsx`: o componente na `.barra` (o cabeçalho de papel fica fora de `.barra` e `.vivo`)
- `src/i18n/tokenomics.json`; `src/components/tokenomics.css` só se alguma regra de impressão precisar ficar junto da regra de tela
- Não mexer no que `apresentacao.tsx` faz

## Context
Os testes já estão no repositório: `tests/unit/tokenomics-pdf.spec.ts`, `tests/e2e/tokenomics-pdf.spec.ts` e `tests/fixtures/idioma/tokenomics-pdf.arquivos`. Não edite testes. Esta folha parte de `tokenomics-padrao` já mesclada (tokens globais e `#beaba`). O teste troca `window.print` por um contador e mede a folha com `page.pdf({ preferCSSPageSize: true })`; o `@page` precisa estar no documento depois de escolher o rádio. Cuidado com os rótulos de 12 e 13 px (gráficos, 24 horas, legendas): todos sobem na impressão. Listas em `<details>` abertas também não vão ao papel.

## Goal
A pessoa baixa a Tokenomics em PDF, em retrato ou paisagem, claro, legível, sem título de tarefa e com os totais da tela.

## Mensagens esperadas na base (medidas em painel-v1 antes da folha A; conferir no bind, depois dela)
- `tests/unit/tokenomics-pdf.spec.ts`: TPF-1 e TPF-2 `ENOENT ... pdf.tsx` / `pdf.css`; `idioma.spec.ts` ID-4 `ENOENT ... pdf.tsx`
- e2e: PDF-1 `radio 'Retrato' ... element(s) not found`; PDF-2 `header.top Expected: hidden Received: visible`; PDF-4 `Expected: > 0.85 Received: 0.0027...`; PDF-5 `button 'Descargar PDF' ... element(s) not found`
- PDF-3 é guarda: depois da folha A ela já passa na base (antes dela falha por faltar `#beaba`)
- Passam na base (guardas): TH-12, TA-3, TP-1 e, depois de A, PAD-1, PAD-2 e PAD-7

## Bordas
- entrada: sem escolher nada sai em retrato (PDF-1, eval_2)
- legado: a tela e o "Baixar apresentação" não mudam fora da impressão (TH-12, TA-3, TP-1, PAD-1, eval_2)
- colisao: os rádios têm `name` próprio, diferente dos da apresentação (TP-1, eval_2)
- tempo: o cabeçalho de papel mostra o período escolhido na hora (PDF-2, eval_2)
- falha: cancelar a janela de impressão não muda nada na página: o `@media print` só vale no papel (PDF-2 volta à tela, eval_2)
- real: n/a — o supervisor baixa o PDF na prévia real depois do merge

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/tokenomics-pdf.spec.ts && npm run typecheck && npx vitest run tests/unit/tokenomics-pdf.spec.ts tests/unit/tokenomics-padrao.spec.ts tests/unit/tokenomics-historia.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40 )
}
# eval_2: tela e papel (build fora da trava)
eval_2() { ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/tokenomics-pdf.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" || exit 1; npm run build 2>&1 | tail -40; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "${rc:-1}" -eq 0 ] || exit "$rc"; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-pdf.spec.ts tests/e2e/tokenomics-padrao.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-acertos.spec.ts tests/e2e/tokenomics-apresentacao.spec.ts -g "PDF-|PAD-(1|2|7) |TH-12 |TA-3 |TP-1 " 2>&1 | tail -40 ); }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, window.print sem dependência nova, sem quebra fixa e três idiomas (typecheck e vitest)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-5, B-7]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "botão, folha nas duas orientações, o que some no papel, mesmos totais e tema claro (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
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
eval_1 && eval_2
```

## Papéis
- supervisor: Nara | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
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
