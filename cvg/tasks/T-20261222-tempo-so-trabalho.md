---
id: T-20261222-tempo-so-trabalho
title: "Tempo dos agentes conta só o trabalho, sem o tempo parado"
titulo: "Tempo dos agentes: só trabalho"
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
  - src/lib/tempos.ts
  - src/components/TempoDosAgentes.tsx
  - src/i18n/principal.json
  - src/server/horas.ts
  - README.md
  - README.pt-BR.md
  - README.es.md
  - tests/unit/dashboard-tres-tempos.spec.ts
  - tests/unit/horas.spec.ts
  - tests/e2e/dashboard-tres-tempos.spec.ts
  - tests/e2e/idioma-principal.spec.ts
creates_paths: []
source_note: "F18a tempo-so-trabalho"
created: 2026-12-25T16:45:12Z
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
accepted_at: 2026-12-25T17:10:56Z
evidence_refs: []

tests:
  paths:
    - tests/unit/dashboard-tres-tempos.spec.ts
    - tests/unit/horas.spec.ts
    - tests/e2e/dashboard-tres-tempos.spec.ts
    - tests/e2e/idioma-principal.spec.ts
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-25T16:46:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f8aaa7c35f4db4dc55472f542558db5fde22cef6e238ccc9ad9ddcfa35d08468
accepted_tier: 1
accepted_attempt_id: fd28d1d4-f848-40d1-ab4d-c677d247f016
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f8aaa7c35f4db4dc55472f542558db5fde22cef6e238ccc9ad9ddcfa35d08468
acceptance_record_digest: sha256:3cf14e97a21d50ab6852417e73d13480baac8805918f41388e83d5a5c7dec76c
---
Papel: worker Nina | especialista-telas.

# Tempo dos agentes conta só o trabalho; o parado sai do título e "conversas com bots" vira "fora das factories"

## Pedido do dono
Chat do Professor, 25/12: "a soma não dá 2031, dá 2017. Sobre a conversa, não é apenas sobre mim, é a conversa entre os bots também. Se 1300 horas foram de espera, faz sentido computá-las como horas de trabalho?" (13h00) e, à proposta de tirar o tempo parado do total, "sim" (13h08).

Decisões nossas, que podem ser vetadas: só o título e os rótulos da faixa mudam; a frase "Os três somam o total do período." sai; o README usa a mesma conta. O dólar fora das factories não foi conferido contra o FinOps. Dados de teste inventados (546 h, 133 h, 1.340 h).

## Behavior
- **B-1** — O título "Tempo dos agentes · N h" soma só o trabalho: agentes das factories mais as conversas fora das factories. Dentro de uma factory, é o trabalho dela (os bots não entram). Sem o trabalho, o título diz "sem dado", nunca zero. [pedido: "faz sentido computá-las como horas de trabalho?"] Prova: TD-1, TD-2, TD-3 (eval_2); TD-U5 (eval_1).
- **B-2** — O tempo só aberto continua à vista como terceira parte, com o número, separado do título e de fora da soma (546 + 133 = 679 h no título; 1.340 h à parte). A barra e o layout não mudam além disso. [pedido: "sim"] Prova: TD-1 (eval_2); TD-U1 e TD-U5 (eval_1).
- **B-3** — "conversas com bots" vira "fora das factories" nos três idiomas: "fora das factories · custa ≈ US$ X" com o custo do FinOps, "· custo não calculado" sem custo, e "· só no total" dentro de uma factory. [pedido: "é a conversa entre os bots também"] Prova: TD-1, TD-2, TD-3 (eval_2); TD-6 (eval_2, es e en).
- **B-4** — A explicação do "?" diz que entra você falando com os bots, um bot falando com outro, automações e outros usos sem factory. Com custo na faixa, a explicação mostra o valor e nunca diz "calculado"; "Custo não calculado." só quando a faixa também não tem custo. A frase "Os três somam o total do período." sai. [pedido: "é a conversa entre os bots também"] Prova: TD-5, TD-7 (eval_2); TD-6 (eval_2, es e en).
- **B-5** — A faixa segue com 40 px e a página não rola a 1272 × 649 com os rótulos novos. [pedido: "sim"] Prova: TD-1 (eval_2).
- **B-6** — As horas da factory no README e em `horasDaFactory` (src/server/horas.ts) são o trabalho de agente, a mesma conta de `trabalhoDeAgente` (src/server/tokenomics.ts), sem as esperas. O parágrafo "A conta:" (pt), "La cuenta:" (es) e "How it is counted:" (en) é reescrito sem "com as esperas" e sem "o fim menos o começo". [pedido: "faz sentido computá-las como horas de trabalho?"] Prova: H-1, H-1b (eval_1).

## Escopo (touches_paths, 7 arquivos fora de tests/)
- src/lib/tempos.ts
- src/components/TempoDosAgentes.tsx
- src/i18n/principal.json
- src/server/horas.ts
- README.md
- README.pt-BR.md
- README.es.md

creates_paths: nenhum.

Do-not-touch: src/server/tokenomics.ts, src/server/dashboard.ts, src/server/factories.ts, src/components/Dashboard.tsx, src/components/format.ts, scripts/horas.ts, docs/horas.json, package.json e tests/ (os testes deste contrato já estão escritos e sem commit; o supervisor commita antes da assinatura). As marcas `<!-- horas -->` dos README e `docs/horas.json` não são editadas pelo laço: o supervisor roda `npm run horas` depois.

## Onde mexer (arquivo e função)
1. `src/lib/tempos.ts`: `tresTempos` devolve também `trabalho`: `null` quando `agentes` é `null`; senão `agentes + (bots ?? 0)`, em horas inteiras. `aberto` e o resto ficam como estão.
2. `src/components/TempoDosAgentes.tsx`:
   - O título mostra o `trabalho` de `tresTempos(total, agentes, bots)` (`null` vira "sem dado"), no lugar do total.
   - `nomeDosBots` usa as chaves da tabela de Rótulos (custa, custo não calculado, só no total).
   - A explicação tem as frases de B-4. Sai "Os três somam o total do período." Dentro de factory, a frase "Fora das factories: não são desta factory; aparecem só no total." substitui a antiga.
3. `src/i18n/principal.json`: saem as chaves antigas da faixa ("conversas com bots · custa", "conversas com bots · custa {usd}", "conversas com bots · custo não calculado", "conversas com bots · só no total", as três "Conversas com os bots: …" e "Conversas com os bots não são de uma factory: …", e "Os três somam o total do período."). Entram as da tabela de Rótulos. Fica "Conversas com os bots", usada em outras telas.
4. `src/server/horas.ts`: `horasDaFactory(db, id, declaradas)` = `trabalhoDeAgente(db, { from: new Date(0), to: new Date(8.64e15) }, factoryDasExecucoes(db, declaradas))[id] ?? 0`, em ms, convertido em horas com 2 casas. Saem a conta de começo e fim e o filtro de `comUso`. `trocaMarcas` fica igual.
5. README.md, README.pt-BR.md e README.es.md: só o parágrafo da conta (linha 393 em cada), reescrito como trabalho: soma dos trechos em que há sinal, com a espera de mais de 10 min fora. Não tocar nas marcas dos números.

## Armadilhas
- Não calcule o título como total − aberto: daria 2.019 − 1.340 e não separa o trabalho. Use `trabalho` (B-1).
- `bots = null` dentro de uma factory quer dizer "fora da conta", não "sem dado": o trabalho da factory é `agentes`.
- Zero só quando houve execução zero (TD-3, entrada). Dado ausente é sempre "sem dado".
- A cena padrão (`tests/e2e/dashboard-cena.ts`) não traz `trabalho`: a faixa dela diz "sem dado" (IP-2). Não mexer na cena.
- A conta de `horas.ts` é a do painel: usa os instantes de `usage` e `event`, não `started_at` nem `ended_at`.
- "custo não calculado" não aparece na explicação quando a faixa mostra custo (R-4).

## Context
Testes escritos e sem commit:
- tests/unit/dashboard-tres-tempos.spec.ts: TD-U1 ajustado (campo `trabalho`); TD-U5 novo (546 + 133 = 679; parado de 1.340 h fora; sem agentes, sem número).
- tests/unit/horas.spec.ts: H-1 reescrito (17 + 4 + 9 + 4 = 34 min; espera de 38 min fora); H-1b novo (igual a `trabalhoDeAgente` no mesmo corte); `pasta()` com sinais de 10 em 10 min, então H-4 a H-8 continuam com 2 h.
- tests/e2e/dashboard-tres-tempos.spec.ts: cena com 546, 133 e 1.340 h; TD-1 a TD-6 ajustados; TD-7 novo.
- tests/e2e/idioma-principal.spec.ts: IP-2 com a faixa em "sem dado" (a cena padrão não traz `trabalho`).

## Goal
O número "Tempo dos agentes" diz só o trabalho (agentes e fora das factories); o tempo parado fica à vista, à parte, com o nome "tempo só aberto"; e as conversas com bots viram "fora das factories", explicadas nos três idiomas.

## Mensagens esperadas na base
Medidas nesta tarefa (`npx vitest run`, unidade):
- TD-U1: `expected { agentes: 40, bots: 10, aberto: 70 } to deeply equal { agentes: 40, bots: 10, …(2) }`
- TD-U5: `expected { agentes: 546, bots: 133, …(1) } to deeply equal { agentes: 546, bots: 133, …(2) }`
- H-1 e H-1b: `expected 3.5 to be 0.57` (a base mede o relógio: 2 h + 0,5 h + 1 h)

Previstas, não medidas (o e2e exige `next build`; o supervisor mede no `fatia3.sh assina`):
- TD-1: título "Tempo dos agentes · 2.019 h" em vez de "· 679 h".
- TD-7: não acha "fora das factories" no rótulo.
- IP-2: "Agent time · 401 h" em vez de "Agent time · no data".

## Rótulos
Chave em português; valor em [espanhol, inglês]. Os placeholders `{usd}` ficam nos dois.
- "fora das factories · custa" → ["fuera de las factories · cuesta", "outside the factories · costs"]
- "fora das factories · custa {usd}" → ["fuera de las factories · cuesta {usd}", "outside the factories · costs {usd}"]
- "fora das factories · custo não calculado" → ["fuera de las factories · costo sin calcular", "outside the factories · cost not calculated"]
- "fora das factories · só no total" → ["fuera de las factories · solo en el total", "outside the factories · only in the total"]
- "Fora das factories: você falando com os bots, um bot falando com outro, automações e outros usos sem factory. Custa {usd}; o valor é o do FinOps no mesmo período." → ["Fuera de las factories: tú hablando con los bots, un bot hablando con otro, automatizaciones y otros usos sin factory. Cuesta {usd}; el valor es el de FinOps en el mismo período.", "Outside the factories: you talking to the bots, a bot talking to another, automations and other uses without a factory. Costs {usd}; the value is FinOps's for the same period."]
- "Fora das factories: você falando com os bots, um bot falando com outro, automações e outros usos sem factory. Custo não calculado." → ["Fuera de las factories: tú hablando con los bots, un bot hablando con otro, automatizaciones y otros usos sin factory. Costo sin calcular.", "Outside the factories: you talking to the bots, a bot talking to another, automations and other uses without a factory. Cost not calculated."]
- "Fora das factories: não são desta factory; aparecem só no total." → ["Fuera de las factories: no son de esta factory; aparecen solo en el total.", "Outside the factories: they are not from this factory; they only appear in the total."]

Saem: "conversas com bots · custa", "conversas com bots · custa {usd}", "conversas com bots · custo não calculado", "conversas com bots · só no total", "Conversas com os bots: você falando com os bots, fora das factories. Custa {usd}; …", "Conversas com os bots: você falando com os bots, fora das factories. Custo não calculado. …", "Conversas com os bots não são de uma factory: aparecem só no total.", "Os três somam o total do período.".

## Bordas
- entrada: resposta sem o campo `trabalho` (nem no topo nem nas factories) → título e partes "sem dado" (TD-3 legado; TD-U5 `agentes: null`) (eval_1, eval_2).
- legado: resposta antiga com `trabalho` só no topo e sem `porFactory` → "sem dado" nas partes e no título (TD-3 legado) (eval_1, eval_2).
- colisao: factory escolhida com o período trocado, título e partes juntos: "mes" dá 150 h, 120, 30 e 150 (TD-2); fa-loja dá 546, "–" e 54 (TD-3) (eval_1, eval_2).
- tempo: parado de 1.340 h fica fora do título (TD-U5, TD-1); execução zero no dia dá "0 h" (TD-3, entrada) (eval_1, eval_2).
- falha: total ausente dá "sem dado" no título (TD-3, falha); factory sem sinal dá 0 (H-1, "nao-existe" e execução 4 sem uso) (eval_1, eval_2).
- real: o exemplo de H-1 (34 min; espera de 38 min entre 10h12 e 10h50 fora; começo e fim no relógio não contam) e H-1b (igual a `trabalhoDeAgente`) (eval_1, eval_2).

## Success Criteria

```bash
# eval_1: typecheck, as contas da faixa e das horas, e a tabela de idioma (ID-1)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/dashboard-tres-tempos.spec.ts tests/unit/horas.spec.ts tests/unit/idioma.spec.ts 2>&1 | tail -40
}
# eval_2: a faixa na tela (título, rótulos, explicação, 1272 × 649, contraste); build antes e fora da trava
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/dashboard-tres-tempos.spec.ts tests/e2e/idioma-principal.spec.ts -g 'TD-|IP-2' 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a conta do título e das horas da factory (trabalho, sem as esperas), e a tabela de idioma (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-6]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "a faixa na tela: título 679 h, rótulos fora das factories, explicação com os quatro usos, 1272 × 649 sem rolagem, e os três idiomas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 50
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
- worker: Nina | especialista-telas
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
