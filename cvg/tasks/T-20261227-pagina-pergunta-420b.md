---
id: T-20261227-pagina-pergunta-420b
title: "pagina Pergunte a Factory bem acabada e estado verdadeiro"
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
  - src/app/api/teste-simples/route.ts
  - src/server/teste-simples.ts
  - src/components/TesteSimples.tsx
  - src/components/PercursoPergunta.tsx
  - src/components/fluxo.css
  - src/i18n/teste-simples.json
  - tests/e2e/teste-simples-percurso.spec.ts
creates_paths:
  - src/components/teste-simples.css
  - tests/e2e/teste-simples-pagina.spec.ts
  - tests/unit/teste-simples-orfa.spec.ts
source_note: "tarefa 420: o dono viu a pagina inteira e disse que continua feia"
created: 2026-12-27T17:12:17Z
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
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-27T17:29:57Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T17:50:27Z
evidence_refs: []

titulo: "Deixar a página Pergunte à Factory bem feita e mostrar o estado real"
tests:
  paths:
    - tests/unit/teste-simples-orfa.spec.ts
    - tests/e2e/teste-simples-pagina.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:5d5efcb2e299ef9c74b69d059565e916c131db58718b73da349193b815cd25e3
accepted_tier: 1
accepted_attempt_id: 9e57ab55-2acb-4085-8c37-ac6eb17fda78
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5d5efcb2e299ef9c74b69d059565e916c131db58718b73da349193b815cd25e3
acceptance_record_digest: sha256:d798007b535b61d3d78f451b49bcc1a21835c221ea31fbbbbecffa29f93a7322
---
Papel: worker Lia | frontend-developer.

## Pedido do dono
"continua feião" (27/12, sobre a página inteira "Pergunte à Factory"). Pedido do Tech Lead a partir disso: formulário, histórico com hora de São Paulo, estado, especialistas e dispatch claros, sem lista crua nem fileira de "Não informado"/"Não medido", mapa integrado nos dois temas, e o estado verdadeiro da pergunta presa em "Em andamento". Sem identidade nova e sem função nova.

## Behavior
- **B-1** — Formulário num cartão: rótulo em cima, `textarea` na largura toda, "Enviar" (e "Cancelar espera") alinhados à direita embaixo. [pedido: "formulário"]
- **B-2** — Uma seção "Histórico" com um cartão (`article.pergunte-item`) por pergunta, a mais nova primeiro (inclui a recém-enviada; nada fica fora da seção). Cartão: etiqueta de estado (`.pergunte-estado` com `data-cor`), hora `<time dateTime={em}>` no texto de `formatDateTime` (`src/lib/period.ts`, São Paulo; nunca o ISO), a pergunta em `h3`, a resposta num bloco `.pergunte-resposta`. Sem resposta, o bloco diz o motivo; o motivo aparece uma vez só. [pedido: "continua feião"]
- **B-3** — Especialistas e Dispatch numa grade `dl.pergunte-quem` (Supervisor e Primeiro Worker; Dispatch em letra mono pequena); tempos medidos na mesma grade, legíveis ("12 s", "1 min 23 s"; abaixo de 1000 ms, "120 ms"). Dado que falta NÃO vira linha própria: uma única frase `.pergunte-falta` "Sem registro de: …" lista o que falta. Em nenhum lugar da página aparecem "Não informado" ou "Não medido". [pedido: "continua feião"]
- **B-4** — `GET /api/teste-simples`: registro "em andamento" que não é a pergunta em execução NESTE processo e (começou antes de o processo subir, ou há mais de 16 minutos) volta com `estado: "sem retorno"` e `motivo: "o painel parou antes de gravar o fim, ou o prazo passou"`. Só na leitura: o arquivo não é alterado. Os demais ficam como estão. A tela mostra "Sem retorno" e a frase traduzida "O fim desta pergunta não foi gravado: o painel parou ou o prazo passou. Envie de novo para ter a resposta." [pedido: "continua feião"]
- **B-5** — O "Percurso da pergunta" é um cartão só (o `Fluxo` dentro dele sem borda, fundo nem margem própria), com o título e os botões de modo na mesma linha. Com resposta registrada mostra só `percurso-resposta` (sem repetir em `percurso-ultimo`). Em "Só este teste", etapa cheia sem `data-percurso` perde o preenchimento (Release não parece feita). O mapa da tela Factories não muda. [pedido: "continua feião"]

## Context
Causa da pergunta presa (provada no journal): o painel foi reiniciado com o POST aberto; só existe a linha inicial e `ler()` em `route.ts` a repete para sempre. Troque `emUso: boolean` pelo id em execução (`string | null`) e derive na leitura; início do processo = `Date.now() - process.uptime()*1000`. Acrescente "sem retorno" ao tipo em `src/server/teste-simples.ts`.

`TesteSimples.tsx` importa `./teste-simples.css`; `<main className="pergunte">`. Cores só pelos tokens. `data-cor`: andamento→"andamento", concluido→"concluido", falhou e timeout→"falhou", cancelado→"sem-resultado", ocupado→"esperando", sem retorno→"sem-sinal". Textos novos em `src/i18n/teste-simples.json` como `"Português": ["Espanhol","Inglês"]` ("Sem retorno", a frase de B-4, "Sem registro de: {itens}", "Detalhes" só se usar); antes de criar uma chave, procure se já existe em outro JSON de `src/i18n`; tire as que ficarem sem uso. Os `data-testid` `percurso*`/`fluxo*` e os textos "Resposta registrada · HH:MM:SS" continuam. Em `tests/e2e/teste-simples-percurso.spec.ts` ajuste só a asserção de `percurso-ultimo` quando há resposta (passa a não existir). Os dois testes novos já estão no repositório: faça-os passar, não os edite.

CSS de `teste-simples.css` (use este):
```css
.pergunte { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; min-width: 0; }
.pergunte h1, .pergunte h2, .pergunte h3, .pergunte p { margin: 0; }
.pergunte-cab p { color: var(--color-muted); }
.pergunte-cartao, .pergunte .percurso-pergunta { min-width: 0; margin: 0; padding: 14px 16px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-subtle); }
.pergunte-form { display: grid; gap: 8px; }
.pergunte-form label { font-size: 13px; font-weight: 600; color: var(--color-ink); }
.pergunte-form textarea { width: 100%; min-height: 96px; padding: 8px 10px; border: 1px solid var(--color-control-border); border-radius: 8px; background: var(--color-canvas); color: var(--color-ink); font: inherit; resize: vertical; }
.pergunte-acoes { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.pergunte-acoes button { height: 32px; padding: 0 16px; border-radius: 16px; background: var(--color-canvas); color: var(--color-ink); font-size: 13px; font-weight: 600; }
.pergunte-acoes button[type="submit"]:not(:disabled) { background: var(--color-ink); color: var(--color-canvas); border-color: var(--color-ink); }
.pergunte button:disabled { opacity: .5; cursor: default; }
.pergunte-historico { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
.pergunte-item { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.pergunte-topo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; }
.pergunte-estado { padding: 2px 10px; border: 1px solid var(--cor-borda); border-radius: 99px; color: var(--cor-texto); font-size: 12px; font-weight: 600; }
.pergunte-topo time, .pergunte-rotulo, .pergunte-falta { font-size: 12px; color: var(--color-muted); }
.pergunte-item h3 { font-size: 15px; font-weight: 600; color: var(--color-ink); white-space: pre-wrap; }
.pergunte-resposta { padding: 10px 12px; border-radius: 8px; background: var(--color-canvas); color: var(--color-ink); white-space: pre-wrap; }
.pergunte-resposta[data-vazia] { color: var(--color-muted); }
.pergunte-quem { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px 16px; margin: 0; }
.pergunte-quem dt { font-size: 12px; color: var(--color-muted); }
.pergunte-quem dd { margin: 0; color: var(--color-ink); }
.pergunte-quem small { display: block; font-family: var(--font-geist-mono), monospace; font-size: 12px; color: var(--color-muted); }
@media (max-width: 899px) { .pergunte-acoes button { height: 44px; border-radius: 22px; } }
```
Em `fluxo.css`, no bloco `.percurso-pergunta`: cabeçalho em linha (`.percurso-cab{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}`), `h2` 14px na cor `--color-muted`, `.percurso-pergunta .fluxo{margin:8px 0 0;padding:0;border:0;background:transparent}`, `.fluxo.fluxo-so-teste .fluxo-no.fluxo-cheio:not([data-percurso]){background:var(--fluxo-caixa);color:inherit}` (e o `.fluxo-sub`/`.fluxo-sem` dela em `--color-muted`).

## Vermelho na base
- tests/unit/teste-simples-orfa.spec.ts — a linha órfã segue "em andamento": é o defeito de B-4
- tests/e2e/teste-simples-pagina.spec.ts — a página antiga não tem os cartões, a hora legível nem o campo na largura toda

## Goal
A página inteira com o mesmo desenho das outras telas, estado verdadeiro, nos dois temas, a 1272 e 390 px, sem rolagem lateral.

## Bordas
- entrada: tests/e2e/teste-simples-pagina.spec.ts — histórico vazio
- legado: eval_2 — mapa da tela Factories e percurso seguem
- colisao: eval_1 — chave de idioma sem repetição
- tempo: tests/unit/teste-simples-orfa.spec.ts — antes do processo, mais de 16 min, recente
- falha: tests/unit/teste-simples-orfa.spec.ts — linha órfã; o arquivo não muda
- real: n/a — dados inventados; prints conferidos depois

## Success Criteria

```bash
# eval_1: tipos, leitura do estado, idioma e proibições
eval_1() {
  test -f tests/unit/teste-simples-orfa.spec.ts && npm run typecheck && npx vitest run tests/unit/teste-simples-orfa.spec.ts tests/unit/percurso.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts tests/unit/teste-simples-pergunta.spec.ts
}

# eval_2: telas tocadas
eval_2() {
  test -f tests/e2e/teste-simples-pagina.spec.ts && npm run build && npx playwright test tests/e2e/teste-simples-pagina.spec.ts tests/e2e/teste-simples-percurso.spec.ts tests/e2e/teste-simples-percurso-consertos.spec.ts tests/e2e/teste-simples-desligado.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "telas tocadas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 25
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

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Lia | frontend-developer
- worker: Duda | agentspec:test:test-generator
- worker: Rui | agentspec:python:code-reviewer
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes novos para passarem
- apagar ou reescrever o histórico
- mostrar zero onde falta dado

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
