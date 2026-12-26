---
id: T-20261222-vigia-aberto-fechado-c2
title: "Vigia: olho aberto ou fechado e modelo por extenso"
titulo: "Olho do Vigia aberto ou fechado, modelo em texto"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Vigia.tsx
  - src/components/vigia.css
  - src/components/quadro.css
  - src/i18n/principal.json
creates_paths: []
source_note: "F18a vigia-aberto-fechado"
created: 2026-12-26T00:49:13Z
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
accepted_at: 2026-12-26T01:30:14Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Bia
signed_off_at: 2026-12-26T01:16:19Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d77e68303a00d5103680f15ecad5a644a04edc5cce2810ac5e953c1dbe21900a
accepted_tier: 1
accepted_attempt_id: ed772d3c-95e0-493c-b926-3649dd4256aa
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d77e68303a00d5103680f15ecad5a644a04edc5cce2810ac5e953c1dbe21900a
acceptance_record_digest: sha256:1bd0f7ac5c4d3f6c4c69996899f585e20b79b54d628626607b13afba3714348c
---
Papel: worker Rui | especialista-telas.

# Vigia: olho aberto ou fechado e o modelo escrito por extenso, sem selo e sem caixa

## Pedido do dono
"não quero um AO VIVO igual ao outro. Retire. Se o olho estiver aberto, está on. se não fecha. não gostei de como está o haiku também. dentro de uma caixa, feio. Deixe apenas texto, meio transparente, bonito, executivo, profissional, escrito o nome completo Claude Haiku 5.5 temperatura tal"

## Behavior
- **B-1** — O selo de estado sai da linha, em todos os estados: componente `Selo`, `.vg-selo`, `.vg-off`, `.vg-falha` e o import de `ao-vivo.css` em `Vigia.tsx`. `AoVivo` e `ao-vivo.css` não mudam. [pedido: "não quero um AO VIVO igual ao outro. Retire."]
- **B-2** — Olho aberto é ligado; fechado é desligado, sem barra e sem íris (peças abaixo). Ligando é olho aberto pela metade (pálpebra caída) com a íris pulsando só em opacity (1,2 s, parado com movimento reduzido), e no lugar do custo por hora vem o texto "ligando há {n} s"; sem sinal segue aberto e pontilhado. Até 900 px o botão do olho tem 44 px de altura. [pedido: "Se o olho estiver aberto, está on. se não fecha."]
- **B-3** — O estado continua dito sem o selo: `aria-label` do switch "Vigia {estado}" e a linha Estado do cartão. [pedido: "Se o olho estiver aberto, está on. se não fecha."]
- **B-4** — O modelo é só texto, sem borda e sem fundo, meio transparente, com contraste de 4,5:1 ou mais nos temas claro e escuro. [pedido: "dentro de uma caixa, feio. Deixe apenas texto, meio transparente"]
- **B-5** — O texto é "Claude Haiku 5.5 · temperatura baixa" (nível traduzido: low/medium/high/xhigh/max = baixa/média/alta/muito alta/máxima; es baja/media/alta/muy alta/máxima; en low/medium/high/very high/max; nível desconhecido aparece como veio; é o effort registrado, comentar no código): "Claude " + `modeloCurto(modelo)` e, depois de " · ", `Leitura.esforco` (o `nivel` real da última chamada). Sem esforço, só o nome; sem modelo, "modelo sem dado". Nome que `modeloCurto` não encurta aparece como veio, sem "Claude " na frente. O `aria-label` do botão usa o mesmo nome. [pedido: "escrito o nome completo Claude Haiku 5.5 temperatura tal"]
- **B-6** — O cartão usa o mesmo nome completo e "temperatura {nivel}" no lugar de "esforço {nivel}". [pedido: "escrito o nome completo Claude Haiku 5.5 temperatura tal"]
- **B-7** — O custo continua. A 1272x649 e a 390 nada é cortado e a linha do título não fica mais alta; até 900 px, custo em cima e nome embaixo, no bloco de 44 px. Até 900 px o modelo quebra no " · " em duas linhas ("Claude Haiku 5.5" e embaixo "temperatura baixa", sem o ponto do meio): custo, nome e temperatura com line-height 14 px, três linhas em 42 px. Ao lado da pílula do quadro sobram cerca de 160 px: nada pode passar de 390 nem criar rolagem de lado. [pedido: "bonito, executivo, profissional"]

## Onde mexer (arquivo e função)
- `src/components/Vigia.tsx`: `Olho` (fechado no desligado), remover `Selo`, `modeloDaEtiqueta` e o import `ao-vivo.css`; nome completo numa função só, usada pela linha, pelo cartão (`linhasDoCartao`) e pelo `aria-label`.
- `src/components/vigia.css`: remover as regras do selo, do corte e a caixa de `.vg-modelo`.
- `src/i18n/principal.json`: "esforço {nivel}" sai; entra "temperatura {nivel}": ["temperatura {nivel}", "temperature {nivel}"], e os níveis (sem repetir chave já existente).
- `src/components/quadro.css`: só se a linha precisar.

### Peças (amostra do Designer, `/tmp/r1-vigia-design/v2.md`)
Olho fechado, viewBox 0 0 36 28, sem íris e sem barra:
```html
<path d="M3 7Q17 0 33 7"/>
<path d="M3 13Q16 19 29 13H34M7 15.1 5.5 18M22 15.6 23.5 18.6M26 14.4 28.2 16.8"/>
<path d="M12 18V25M17 18Q20 26 27 25Q32 24 30 21"/>
```
Ligado: aberto, íris cheia. Ligando: pálpebra de cima caída até a metade, íris com classe `iris pulsa`. Sem sinal: como hoje (pontilhado, meia pálpebra, `--espera-t`).

CSS a somar em `vigia.css`:
```css
@media (prefers-reduced-motion: no-preference) { .vigia[data-estado="ligando"] .iris.pulsa { animation: vigia-liga 1.2s ease-in-out infinite; } }
@keyframes vigia-liga { 50% { opacity: .25; } }
.vg-dados { gap: 16px; letter-spacing: .01em; }
.vg-custo { opacity: .8; }
.vg-modelo { opacity: .9; }
.vg-modelo { padding: 0; border: 0; border-radius: 0; color: inherit; font-weight: 500; }
.vg-dados:is(:hover, :focus-visible) > span { opacity: 1; }
@media (max-width: 900px) { .vg-dados { gap: 1px; } }
@media (max-width: 900px) { .vg-dados { letter-spacing: 0; padding: 0; } .vg-modelo { display: flex; flex-direction: column; } }
/* o modelo vem em dois spans; o " · " some até 900 px, mas o textContent da linha continua "Claude Haiku 5.5 · temperatura baixa" (esconda só visualmente) */
@media (max-width: 900px) { .vg-dados, .vg-custo, .vg-modelo { line-height: 14px; } }
```
A amostra recomenda "esforço" porque o dado é o `--effort`; o contrato segue o pedido do dono, "temperatura".

## Armadilhas
- A transparência entra na conta do contraste: conferir nos dois temas.
- `--ao-trilho` vem de `ao-vivo.css`; depois do selo nada do Vigia o usa.

## Context
Folha sobre `origin/painel-v1`, depois da r1-vigia.

## Ciclo anterior

- causa: contrato proibia quebrar o nome do modelo a 390 e ele nao cabe ao lado da pilula
- correcao: nome em duas linhas ate 900 px
- skill: especialista-telas

## Goal
O olho diz se está ligado; ao lado, custo e modelo em texto limpo.

## Mensagens esperadas na base (não medidas)
`vigia-modelo` tem "haiku" em vez do nome completo; `.vg-selo` existe; o desligado tem íris e barra.

## Rótulos
"temperatura {nivel}" (pt, es), "temperature {nivel}" (en), níveis traduzidos. "Claude Haiku 5.5" não se traduz.

## Bordas
- entrada: sem esforço, só o nome; sem modelo, "modelo sem dado" (eval_2)
- legado: nome fora do padrão `claude-família-N-N` aparece como veio — n/a — sem teste novo, é o retorno de `modeloCurto`
- colisao: cliques seguidos, vale o último (eval_2)
- tempo: ligando e sem sinal seguem de olho aberto e distintos (eval_2)
- falha: POST que falha volta o olho ao que era (eval_2)
- real: o dado real é `claude-haiku-5-5` com `nivel` — n/a — a fixture tem essa forma; nada real vai ao repositório

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/vigia-tela.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts
}
# eval_2: telas
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/vigia-cartao.spec.ts tests/e2e/vigia-olho.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, regras do olho, traduções e varreduras"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-6]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "sem selo, olho aberto e fechado, texto do modelo com AA, cartão, 1272x649 e 390 (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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
- supervisor: Bia | agentspec:architect:genai-architect
- worker: Rui | especialista-telas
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
