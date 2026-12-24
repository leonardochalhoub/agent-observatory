---
id: T-20261222-acertos-no-celular
title: "Acertos no celular: Ingestão, Agile e Traces a 390 px"
titulo: "Acertos no celular"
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
  - src/components/Fontes.tsx
  - src/components/fontes.css
  - src/i18n/fontes.json
  - src/components/agile.css
  - src/app/globals.css
  - src/components/Traces.tsx
creates_paths:
  - tests/e2e/acertos-no-celular.spec.ts
source_note: "F18a acertos-no-celular"
created: 2026-12-24T12:53:18Z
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
accepted_at: 2026-12-24T13:12:43Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/acertos-no-celular.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T13:05:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3e1336ce948b122e39d191332ff5d553ff05762c838f474f483ce2632888157e
accepted_tier: 1
accepted_attempt_id: 36ddd79b-6657-4741-893d-b9eb646a8609
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3e1336ce948b122e39d191332ff5d553ff05762c838f474f483ce2632888157e
acceptance_record_digest: sha256:8e12393c457d597de17e2f7eb26aa3f4205e2b4cfebe4e8f15d617d19f35d97e
---
Papel: worker Dora | especialista-telas.

# Acertos no celular: aviso com "Ver os outros", Abrir todos com borda, e Traces sem rolagem para o lado

## Pedido do dono
Nota do Designer (R-22 a R-24, da spec F69, anexo F):
- R-22: Com "Ver arquivo e linha" aberto no celular, o caminho DEVE usar a largura do cartão, com "Copiar" embaixo dele. DEVEM aparecer três caminhos e um botão que mostra os outros.
- R-23: Na aba Agile, "Abrir todos" DEVE ter borda de botão em todas as larguras. A página NÃO DEVE passar a rolar na sua tela por causa disso.
- R-24: A aba Traces NÃO DEVE rolar para o lado no celular, por mais comprido que seja o nome de uma tarefa. Os filtros DEVEM ficar em duas colunas iguais, e nenhuma palavra DEVE quebrar no meio, nem nos cartões do alto nem nos filtros.
Provas: A-10 (avisos no celular), A-11 (Abrir todos), A-12 (Traces no celular).

## Behavior
- **B-1** — Com "Ver arquivo e linha" aberto a 360 e a 390 px, o caminho usa a largura do cartão, com "Copiar" embaixo, 44 px de altura. Três exemplos à vista, depois "Ver os outros {n}" (n = total − 3); com quatro, "Ver o outro"; com três, não há botão. O clique mostra os dez, tira o botão e põe o foco no "Copiar" do quarto [pedido: "o caminho DEVE usar a largura do cartão"]
- **B-2** — A 1272 px aparecem os dez exemplos, sem botão, como hoje [pedido: "o caminho DEVE usar a largura do cartão"]
- **B-3** — Na aba Agile, "Abrir todos" tem borda de 1 px com contraste de 3 para 1; 32 px de altura acima de 1200 e 44 px abaixo; a 1272 × 649 a página fechada não rola [pedido: "borda de botão em todas as larguras"]
- **B-4** — Traces a 360 e a 390 px, com uma tarefa de 130 letras escolhida no filtro: nada rola para o lado e o × da pílula ligada cabe dentro da janela [pedido: "por mais comprido que seja o nome de uma tarefa"]
- **B-5** — Os seis cartões do recorte têm o nome em cima do número e a mesma altura (diferença de até 1 px) [pedido: "nem nos cartões do alto"]
- **B-6** — Os filtros ficam em duas colunas iguais; "Tarefa" e "Buscar" na largura toda [pedido: "Os filtros DEVEM ficar em duas colunas iguais"]
- **B-7** — A ordem do Tab é Papel, Projeto, Tarefa, Modelo, Período, Ordem, "Só com erro", Buscar; o Seletor de Projeto vem antes do de Tarefa em `Traces.tsx` (sem frase própria na nota: é a prova A-12) [pedido: "Os filtros DEVEM ficar em duas colunas iguais"]
- **B-8** — A pílula de filtro ganha `data-largo` quando o texto passa de 24 letras e ocupa a linha toda (`grid-column: 1 / -1`) [pedido: "por mais comprido que seja o nome de uma tarefa"]

## Onde mexer (arquivo e função)
O anexo F inteiro, com o CSS, é a implementação. Cópia literal da spec, sem edição:

### F. Parte 3: `acertos-no-celular`

**Arquivos (6):** `src/components/Fontes.tsx`, `src/components/fontes.css`, `src/i18n/fontes.json`, `src/components/agile.css`, `src/app/globals.css` (só regras `.traces-*` e `.trace-stat*` até 600 px) e `src/components/Traces.tsx`, com duas mudanças: o `Seletor` de Projeto vem antes do de Tarefa, e a `Pilula` ganha `data-largo` quando o texto passa de 24 letras. `Agile.tsx` não muda. A 197 vai traduzir os textos de `Traces.tsx` logo depois: não mexa em mais nada ali.

**O CSS do ensaio, que passou na página de verdade.** É este que entra, com cada regra no arquivo e na faixa de largura dela:

```css
/* Ingestão, no celular */
@media (max-width: 768px) {
  .fontes-exemplos li { display: grid; gap: 4px; padding: 8px 0; }
  .fontes-exemplos code { line-height: 18px; overflow-wrap: anywhere; }
  .fontes-exemplos .fontes-copiar { width: 100%; }
  .fontes-exemplos:not([data-todos]) > li:nth-child(n + 4) { display: none; }
  .fontes-mais { display: block; width: 100%; min-height: 44px; margin-top: 4px; border: 1px solid var(--color-control-border); border-radius: 6px; background: none; color: var(--color-ink); font-size: 13px; }
  /* o título divide a linha com a contagem; o resto usa a largura do cartão */
  .fontes-avisos > li > div { display: contents; }
  .fontes-avisos > li > div > * { grid-column: 2 / -1; }
  .fontes-avisos > li > div > p:first-child { grid-column: 2; }
  .fontes-avisos > li > .fontes-quantos { grid-column: 3; grid-row: 1; }
  .fontes-avisos .fontes-ver { justify-self: start; }
  .fontes-avisos > li > div > :is(.fontes-exemplos, .fontes-mais) { grid-column: 1 / -1; }
  .fontes-exemplos { padding-left: 0; border-left: 0; }
  .fontes-situacao > p:not(.fontes-frase) { padding-left: 26px; }
}
/* Agile: "Abrir todos" com cara de botão */
.agile .agile-todos { border: 1px solid var(--color-control-border); }
/* Traces, no celular: filtros em duas colunas iguais, "Tarefa" e a busca na largura toda */
@media (max-width: 600px) {
  .traces-filtros { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 8px; align-items: end; }
  .traces-filtros > :not(.traces-campo, label, .traces-pilula) { grid-column: 1 / -1; }
  .traces-filtros > .ghost { justify-self: start; }
  .traces-pilula { justify-content: space-between; white-space: normal; overflow-wrap: anywhere; line-height: 18px; }
  .traces-pilula[data-largo] { grid-column: 1 / -1; padding-block: 4px; }
  .traces-campo { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .traces-campo > label { min-height: 0; line-height: 20px; }
  .traces-campo > select { width: 100%; }
  .traces-campo:has(> #filtro-tarefa) { grid-column: 1 / -1; }
  .traces-campo:has(> .traces-sentido) { column-gap: 0; }
  .traces-filtros label.busca { flex-direction: column; align-items: stretch; gap: 4px; line-height: 20px; }
  .trace-stat { flex-direction: column; justify-content: flex-start; align-items: flex-start; gap: 2px; }
  .trace-stat-rotulo { white-space: nowrap; }
}
```

**Na `LinhaDoAviso`:** o estado `todos` põe `data-todos` na lista, e o botão `.fontes-mais` vem depois dela, escondido por CSS acima de 768 px. Ele existe só com mais de três exemplos; ao clicar, some e o foco vai para o "Copiar" do quarto. Ao fechar "Ver arquivo e linha", volta a três.

**Frases novas em `fontes.json`:** "Ver os outros {n}" ("Ver los otros {n}", "Show the other {n}") e "Ver o outro" ("Ver el otro", "Show the other one").

**Testes:** um arquivo novo, `tests/e2e/acertos-no-celular.spec.ts`, com A-10, A-11 e A-12 e caminhos e nomes inventados. Antigos que abrem o que muda: `fontes-avisos`, `fontes-acabamento`, `agile-epicos` (o caso que mede 1272 × 649), `traces-cabe`, `traces-estatisticas` (TE-5) e `traces-filtros` (TF-9 e o caso que lê a ordem dos filtros, se houver).

**Bordas**

- **entrada:** caminho sem barra nem hífen, de 150 letras seguidas: quebra em qualquer ponto e não alarga a página.
- **legado:** a 1272 e a 984 px, as listas de avisos e os cartões de Traces ficam como estão.
- **colisao:** dois motivos abertos ao mesmo tempo: cada um tem o seu "Ver os outros".
- **tempo:** n/a: nada aqui depende da hora.
- **falha:** motivo sem nenhum exemplo guardado: não aparece "Ver arquivo e linha", como hoje.
- **real:** na prévia, a 390 px, os três motivos de verdade abertos, e Traces com a tarefa de nome mais comprido escolhida no filtro.


Rascunho do código (só em `~/.local/state/obs-213/F-rascunho/novos/`, sem tocar em `src/`):
- `src/components/Fontes.tsx`: `LinhaDoAviso` ganha `todos`, `foco` e a lista com `data-todos`; o botão `fontes-mais` aparece com mais de três exemplos.
- `src/components/fontes.css`: regra base `.fontes-mais { display: none; }` e o bloco "Ingestão, no celular".
- `src/components/agile.css`: borda de `.agile .agile-todos`.
- `src/components/Traces.tsx`: Projeto antes de Tarefa; `Pilula` com `data-largo`.
- `src/app/globals.css`: bloco "Traces, no celular" (600 px).
- `src/i18n/fontes.json`: "Ver os outros {n}" (ES "Ver los otros {n}", EN "Show the other {n}") e "Ver o outro" (ES "Ver el otro", EN "Show the other one").

## Goal
A nota de 9,1 no celular: o caminho se lê e se copia, a lista de avisos não estoura, "Abrir todos" parece botão, e Traces não rola de lado com um nome de tarefa longo.

## Bordas
- entrada: caminho de 150 letras sem barra nem hífen, dez exemplos (tests/e2e/acertos-no-celular.spec.ts, eval_2)
- legado: a 1272 px, os dez exemplos aparecem sem botão (tests/e2e/acertos-no-celular.spec.ts, eval_2); 984 px sem teste ainda
- colisao: dois motivos abertos, cada um com o seu botão (tests/e2e/acertos-no-celular.spec.ts, eval_2)
- tempo: n/a — nada aqui depende da hora
- falha: n/a — motivo sem exemplo guardado não ganha botão, como hoje
- real: n/a — a prévia a 390 px com os três motivos de verdade é conferência manual do dono, fora do e2e

## Success Criteria

```bash
# eval_1: typecheck e as suítes de idioma e estática (um arquivo por vez)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: compila sob o lock do e2e; o arquivo novo sozinho; depois os casos antigos com -g
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  flock /tmp/agent-observatory-e2e.lock npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/acertos-no-celular.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/fontes-avisos.spec.ts tests/e2e/fontes-acabamento.spec.ts tests/e2e/agile-epicos.spec.ts tests/e2e/traces-cabe.spec.ts tests/e2e/traces-estatisticas.spec.ts tests/e2e/traces-filtros.spec.ts -g "A-6|AC-|AG-2|TCB-1|TCB-2|TE-5|TF-8|TF-9" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e as suítes de idioma e estática"
    runnable: bash
    check_type: deterministic
    verifies: [B-8]
    terminal: true
    expected_duration_sec: 180
  - id: eval_2
    description: "os casos novos de A-10, A-11 e A-12, e os casos antigos dos arquivos do anexo F"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 60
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

## Context
- Teste novo, sem commit: `tests/e2e/acertos-no-celular.spec.ts` (A-10 em três casos: 360/390 com dez, 4 e 3 exemplos, e 1272 com dez; A-11 em um caso; A-12 em dois casos de largura e um de ordem do Tab). Todo número tem a conta em comentário.
- Antigos que o anexo abre: `fontes-avisos` (A-6, o caso de dez continua igual a 1272 px), `fontes-acabamento` (AC-), `agile-epicos` (AG-2, 1272 × 649), `traces-cabe` (TCB-1 e TCB-2), `traces-estatisticas` (TE-5, 390 px), `traces-filtros` (TF-8 ordem e TF-9, 44 px a 390). Sem ajuste de asserção até a execução mostrar o que quebra: TF-9 é o mais exposto, porque o filtro passa a ter duas colunas.
- Rascunho: `~/.local/state/obs-213/F-rascunho/novos/src/...` (Fontes.tsx, fontes.css, agile.css, Traces.tsx, globals.css, i18n/fontes.json) e `~/.local/state/obs-213/F-rascunho/vivo.patch` vazio.

## Dúvidas para o coordenador (não decidi)
- R-24 diz "nenhuma palavra DEVE quebrar no meio, nem nos cartões do alto nem nos filtros". A-12 não confere quebra de palavra, e o teste não cobre isso. Quer uma asserção nova, ou fica como está?
- B-7 (ordem do Tab) não tem frase própria na nota; o texto citado é o de duas colunas, que é o mais próximo.
- Os seletores de Tab usam o `id` do `select` (`filtro-projeto`, etc.). Ordem e "Só com erro" ficam fora das quatro paradas de propósito.

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Dora | especialista-telas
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
