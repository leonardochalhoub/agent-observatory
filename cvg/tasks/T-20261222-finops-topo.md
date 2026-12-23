---
id: T-20261222-finops-topo
title: "FinOps: o custo e como ele foi pago no topo, e o resto recolhido"
titulo: "Topo do FinOps mais curto"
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
  - src/components/Finops.tsx
  - src/components/DiaADia.tsx
  - src/app/globals.css
  - src/lib/period.ts
  - tests/e2e/app.ts
  - tests/e2e/finops-kpis.spec.ts
  - tests/e2e/finops-kpis-limpos.spec.ts
  - tests/e2e/kpis-mesma-altura.spec.ts
  - tests/e2e/finops-sobras.spec.ts
  - tests/e2e/sobras-dados.spec.ts
  - tests/e2e/finops-dias.spec.ts
  - tests/e2e/finops-tabelas.spec.ts
  - tests/e2e/procedencia.spec.ts
  - tests/e2e/reconexao.spec.ts
  - tests/e2e/controles-tipografia.spec.ts
  - tests/e2e/totais.spec.ts
  - tests/unit/period.spec.ts
creates_paths:
  - tests/e2e/finops-topo.spec.ts
source_note: "F18a finops-topo"
created: 2026-12-23T09:04:04Z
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
accepted_at: 2026-12-23T09:30:55Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/finops-topo.spec.ts
    - tests/unit/period.spec.ts
signed_off: true
signed_off_by: supervisor:Dora
signed_off_at: 2026-12-23T09:08:20Z
signed_off_sig: hmac-sha256-v3:705d1b9b:22aacbdd4d6cd2bf15e5498d8e78513f1d4ed9a66e1f0d907f3e23d34af6cc23
accepted_tier: 1
accepted_attempt_id: 0cae92c5-50bd-4622-a598-9352a5682cea
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:22aacbdd4d6cd2bf15e5498d8e78513f1d4ed9a66e1f0d907f3e23d34af6cc23
acceptance_record_digest: sha256:22250433c402100eedcf838806032c1e59bdeada888166b89ee25b4a5ef46cc4
---
Papel: worker Bento | especialista-telas; leia a definição dela e atue como tal.

# FinOps: o custo e como ele foi pago no topo, e o resto recolhido

## Pedido do dono
"o FinOps estão com os gráficos bem feios, e as tabelas muito longas. [...] deixa-los lindos e profissionais, úteis" (22/12). E: "até agora o finops continua feio, mesmo depois da minha spec" (22/12, 17:55). O dia a dia já tem gráficos novos, e modelo e projeto já são barras. Falta o topo: hoje são cinco cartões soltos, a tabela de cobrança repete o total embaixo, e o "0" do eixo sai cortado nos dois primeiros gráficos.

## Behavior
- **B-1** — O topo (`finops-kpis`) tem o custo e um cartão por forma de cobrança que teve chamada, nesta ordem: "Pela assinatura" (`kpi-assinatura`, `subscription`), "Pago por uso" (`kpi-api`, `api`) e "Cobrança não identificada" (`kpi-sem-cobranca`, `unknown`). Cada um tem o valor, que é um `Num` com `billing` e `field: "usd"` na fonte, e, embaixo, a fatia dele: "97,6% do equivalente". No de cobrança não identificada: "2,4% · o painel não sabe como foi cobrado". Com parte sem custo, o número fica inteiro numa linha e o " parcial (9 sem dado)" desce para a de baixo, como já é no primeiro cartão: a 390 px, ele numa linha só alarga a página. A tabela "Por forma de cobrança" sai [pedido: "as tabelas muito longas"]
- **B-2** — Com uma forma só, o cartão dela repetiria o mesmo número: não aparece, e a nota do primeiro diz "(estimativa) · tudo pela assinatura", "(estimativa) · tudo pago por uso" ou "(estimativa) · o painel não sabe como foi cobrado" [pedido: "úteis"]
- **B-3** — Tokens, chamadas, agentes, "Tempo somado" (era "Tempo de parede") e a linha de tokens por tipo passam, sem mudar nenhum número, para o bloco "Mais números": um `details` fechado, `data-testid="finops-mais-numeros"`, depois de "Por agente" [pedido: "lindos e profissionais, úteis"]
- **B-4** — "Qualidade do dado" vira o último bloco da página, também um `details` fechado (`finops-avisos`), e o título diz quantos avisos há: "Qualidade do dado: 1 aviso", "Qualidade do dado: 3 avisos". Sem aviso, o bloco não existe [pedido: "úteis"]
- **B-5** — Os dois blocos nascem fechados. O que a pessoa abriu continua aberto quando ela troca o período ou o filtro, mesmo que os números saiam da tela durante a carga [pedido: "úteis"]
- **B-6** — Nos três gráficos do dia a dia, o "0" (e "US$ 0") do eixo aparece inteiro, as letras dos eixos têm 12 px e cada rótulo fica numa linha só, mesmo o de um valor enorme ("US$ 400 mi"). A grade fica fraca nos dois temas [pedido: "gráficos bem feios"]
- **B-7** — A 1248 e a 984 px, o topo é uma fileira só; a 390 px, um cartão por linha. O título de cada bloco recolhido é um alvo de 44 px, com seta (▸ fechado, ▾ aberto). O título de "Por modelo", "Por projeto" e "Por agente" começa a 16 px da borda do card, como os outros: hoje sobram mais 12 px em cima dele. Nada rola para o lado e o axe não acusa nada [pedido: "lindos e profissionais"]
- **B-8** — Hora com milhar leva ponto: "3.284 h 31 min" [pedido: "úteis"]

## Onde mexer (arquivo e função)
- `src/components/Finops.tsx`:
  - `BILLING` dá lugar a uma lista com chave, `data-testid`, título, o que segue a fatia e a nota de quando é a única. A fatia é a `fatia` de `src/lib/dias.ts`, num `span` com `data-testid="finops-fatia"`; o que segue a fatia fica fora do `span`
  - `tables` fica só com "Por agente"
  - os cartões de tokens, chamadas, agentes e tempo, e o `dl` `finops-tokens-detalhe`, mudam de lugar inteiros (mesmos `data-testid`, `data-field` e `Num`). Dentro do bloco, os quatro perdem a classe `card` e ficam só com `kpi`: no painel, cartão não fica dentro de cartão
  - os avisos viram uma lista de elementos (cada um com `key`), para contar quantos há; `aviso` sai
  - `<details className="card recolhido">` com `open` e `onToggle` ligados a um `useState` do próprio `Finops`: é o que segura o bloco aberto quando os números somem e voltam (B-5)
  - um `<h2 className="sr-only">Indicadores</h2>` no topo: sem ele a página pula do `h1` para o `h3`
- `src/components/DiaADia.tsx`, `Grafico`: `fontSize: 12` nos dois eixos; no eixo y, `width={76}` e os espaços do rótulo trocados por espaço que não quebra (`.replace(/ /g, "\u00a0")` no `tickFormatter`), porque com letra de 12 px o gráfico parte "US$ 400 mi" em duas linhas; e, nos gráficos sem eixo de datas (`!p.x`), 8 px de margem embaixo
- `src/app/globals.css`:
  - sai a regra de cinco colunas de `[data-testid="finops-kpis"]`
  - `section[data-testid^="finops-"] h2` ganha `margin: 0 0 8px` (B-7)
  - `.finops .kpis` com `repeat(auto-fit, minmax(min(240px, 100%), 1fr))`. Dentro de `.recolhido`, 200 px no lugar de 240, `gap: 16px`, e `.kpi` com `padding: 0`
  - o `white-space: normal`, hoje só do `finops-total`, vale para todo `.kpi p.big` de `[data-testid="finops-kpis"]` (B-1). O valor passa por `custoDoCartao`, que já troca os espaços do número pelos que não quebram
  - `.recolhido > summary` com 44 px de altura e a seta em `::before` (o `summary` do projeto é `display: flex`, sem a seta do navegador)
  - grade do gráfico (`.dias .recharts-cartesian-grid line`) em `color-mix(in srgb, var(--color-muted) 20%, transparent)`: `--color-border` é escura demais no tema claro
- `src/lib/period.ts`, `formatDuration`: horas com `toLocaleString("pt-BR")`

## Medidas e cores
Nenhuma cor nova, sem animação nem transição. O cartão dos blocos recolhidos tem 4 px de respiro em cima e embaixo; o título é o `h2` de cartão de hoje.

## Context
Os testes já estão no repositório: `tests/e2e/finops-topo.spec.ts` (novo) e os que mudaram de lugar os números (`app.ts`, `finops-kpis`, `finops-kpis-limpos`, `kpis-mesma-altura`, `finops-sobras`, `sobras-dados`, `finops-dias`, `finops-tabelas`, `procedencia`, `reconexao`, `controles-tipografia`, `totais` e `period`). Leia o novo primeiro: diz o texto exato. `openFinops`, em `tests/e2e/app.ts`, já abre os dois blocos antes dos testes antigos. `/api/finops` não muda.

## Goal
Quem abre o FinOps vê o custo do período e como ele foi pago, chega aos gráficos sem passar por cartões que não pediu, e acha o resto a um clique.

## Mensagens esperadas na base (medidas em 23/12)
Na unidade falham os 2 casos E-TIME de `period.spec.ts`: "3284 h 31 min" em vez de "3.284 h 31 min". Nas telas falham 14, por falta do que esta folha cria; os outros 30 já passam e devem continuar passando.
- TO-1: os títulos dos cartões são os cinco de hoje. TO-2 e TO-3: há 5 cartões, e não 1 nem 4
- TO-4, K-1, KA-1, KA-4 e D-10: não existe `finops-mais-numeros`
- TO-7: não existe `kpi-sem-cobranca`
- E-BILL: não há cartão com o título "Pela assinatura"
- TO-5: o título diz "Qualidade do dado", sem quantos avisos há
- TO-6: "US$ 0" do primeiro gráfico está cortado em 6,9 px
- KL-3: não existe o título "Tempo somado"
- D-8: há 5 cartões, e o teste espera pelo menos 6

## Rótulos
- texto novo: "Pela assinatura", "Pago por uso", "Cobrança não identificada", "do equivalente", "tudo pela assinatura", "tudo pago por uso", "o painel não sabe como foi cobrado", "Mais números", "Tempo somado", "Qualidade do dado: N avisos"

## Bordas
- entrada: forma de cobrança sem chamada no período não ganha cartão (tests/e2e/finops-topo.spec.ts, eval_2)
- legado: os números que saíram do topo continuam com a mesma fonte e o mesmo valor, em "Mais números" (tests/e2e/finops-kpis.spec.ts, eval_2)
- colisao: uma forma só de cobrança não repete o número do primeiro cartão (tests/e2e/finops-topo.spec.ts, eval_2)
- tempo: duração com mais de mil horas (tests/unit/period.spec.ts, eval_1)
- falha: n/a — a carga e o erro de `/api/finops` não mudam
- real: com o servidor de verdade, cada cartão tem o custo da forma dele e abre a própria fonte (tests/e2e/finops-topo.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e unidade (a duração)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/finops-topo.spec.ts && npm run typecheck && npx vitest run tests/unit/period.spec.ts
}
# eval_2: o topo, os dois blocos e o que já cobria os números que mudaram de lugar
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-topo.spec.ts tests/e2e/finops-kpis.spec.ts tests/e2e/finops-kpis-limpos.spec.ts tests/e2e/kpis-mesma-altura.spec.ts tests/e2e/finops-sobras.spec.ts tests/e2e/finops-dias.spec.ts tests/e2e/finops-tabelas.spec.ts tests/e2e/totais.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e a hora com milhar (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-8]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "o topo, os dois blocos recolhidos, o 0 dos eixos e os números que mudaram de lugar (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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
- worker: Bento | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
