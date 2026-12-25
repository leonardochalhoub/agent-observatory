---
id: T-20261222-risco-recusada
title: "Tokenomics: o cartão Quando não dá certo diz quanto custa uma tentativa recusada"
titulo: "Tokenomics: quanto custa uma tentativa recusada"
status: ready
format_version: 3
profile: standard
effort: L
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-risco-primeiro]
supersedes: (none)

touches_paths:
  - src/server/derive.ts
  - src/server/tokenomics.ts
  - src/lib/tokenomics.ts
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics/risco.tsx
  - src/i18n/tokenomics.json
creates_paths:
  - src/server/recusadas.ts
source_note: "pedido do dono: o cartão de contratar mostra o custo medido das tentativas que a Fábrica recusou"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "risco-primeiro no painel-v1"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
evidence_refs: []

tests:
  na: "testes escritos nesta folha (tests/unit/risco-recusada.spec.ts e casos RR-1 a RR-5 em tests/e2e/tokenomics-risco.spec.ts), commitados antes do bind"
signed_off: false
---

Papel: worker Nara | task-architect.

# Tokenomics: quanto custa uma tentativa recusada no cartão de contratar

## Pedido do dono

Mostrar, no cartão "Quando não dá certo", quanto custa em US$ uma tentativa que a Fábrica recusou, medido nas chamadas ao modelo dessas sessões: mediana, cauda e total do período. Repositório público: todos os dados dos testes são inventados.

## Behavior

- **B-1** — A cada derivação, o servidor guarda em `meta` ('recusadas') as sessões de execução que o registro da Fábrica liga a uma linha com `accepted: false`, sem repetir. A resposta de `/api/tokenomics` traz `risco.recusadas`: uma tentativa por sessão recusada que tem chamada no período, com `dia`, `factory` e `nano`. Sem a chave em `meta`, `recusadas` é `null`. [pedido: "quanto custa uma tentativa recusada"]
- **B-2** — O lado da factory do cartão "Quando não dá certo" mostra a mediana em US$ das recusadas do período e da factory da página; com dez casos ou mais, "p90 {a}, p99 {b}, {n} casos"; com menos, "o maior foi {a}, {n} casos"; e "todas as recusadas do período somam {v}". Casos sem custo calculado ficam fora das medidas e viram "{n} sem custo calculado"; se todos forem sem custo, "sem dado". Lista vazia diz "nenhuma recusada no período". `null` diz "sem dado". Nunca zero no lugar de falta. [pedido: "o custo medido da factory"]

## Context

- Origem: `factory/runs.jsonl`. `src/server/adapters/fabrica.ts` (função `note`) grava dois eventos por linha: `gate` (type `gate`, name `run`, body JSON com `accepted`) e, quando a linha traz `supervisor_sessao` e executores, `registro` (type `registro`, name `registro`, body JSON com `executores[].sessao`). As chaves são `fabrica:<escopo>factory/runs.jsonl:<sha>:<task>` e `fabrica:<escopo>factory/runs.jsonl:registro:<sha>:<task>`. O par liga pelos dois últimos pedaços da chave, separados por ":" (sha e tarefa). O `<escopo>` (`projeto-xxxxxxxx:`) muda de um repositório para outro e não entra no casamento.
- `sessao` do registro é o `external_id` da execução no Claude Code (o nome do arquivo de sessão).
- Medidas: `src/lib/medidas.ts` (`medidas`, com p90 e p99 só a partir de dez casos). Formatação: `src/components/format.ts` (`usd`, `tk`, `numero`). Custo: `src/server/metrics.ts` (`callsByRun`, `metric`). Factory: `src/server/factories.ts` (`SEM_FACTORY`, `seguemATarefa`). Não crie outra conta.
- **Custo por tentativa:** `metric(chamadas)` devolve `nanoUsd` (soma só das chamadas com preço) e `missing` (chamadas com preço faltando). Use `nano = missing === 0 ? nanoUsd : null`. **Não use `somaNula`** de `src/server/tokenomics.ts`: ela ignora os `null` e só fica `null` quando nenhuma chamada tem preço. Aqui uma chamada sem preço torna a tentativa sem custo calculado, então a regra é tudo ou nada.
- **Unidade:** "tentativa" é a sessão de executor que o registro lista, porque o registro não agrupa por linha. Ver Open Questions.

## Goal

O cartão "Quando não dá certo" mostra o custo medido das tentativas que a Fábrica recusou, com a mediana, a cauda e o total do período e da factory da página.

## Onde mexer (arquivo e função)

- `src/server/recusadas.ts` (novo, puro, sem banco): `export function sessoesRecusadas(eventos: { key: string; name: string | null; body: string | null }[]): string[]`. Para cada evento `name === "run"` com body JSON cujo `accepted === false`, pega o par (sha, tarefa) da chave. Para cada evento `name === "registro"` cujo par está nessa lista, lê `executores[].sessao` (só strings). Devolve as sessões sem repetir, na ordem de aparição. Corpo que não é JSON, `null`, ou executores que não são lista são ignorados sem lançar.
- `src/server/derive.ts`, no fim de `derive()` (roda no `ingest-worker`, nunca na resposta da página): `SELECT key, name, body FROM event WHERE type IN ('gate', 'registro') AND name IN ('run', 'registro')`, passa à função e grava `INSERT OR REPLACE INTO meta VALUES ('recusadas', JSON.stringify(sessoes))`. Grava sempre, mesmo `[]`, para que "registro existe, nada recusado" seja `[]` e não `null`. O filtro de `name` na consulta só evita carregar corpos de recibos (`cvg/receipts`, que também são `type gate`); o resultado é o mesmo.
- `src/server/tokenomics.ts`, em `montaContas`: lê `meta` 'recusadas' (ausente → `recusadas: null`). Pega os `run.id` cujo `external_id` está na lista (`json_each`), chama `callsByRun` só com esses ids e monta, para cada run com ao menos uma chamada: `dia = diaBR(ms da última chamada)`, `factory = dona.get(id) ?? SEM_FACTORY`, `nano` pela regra de custo acima. Só entra o que está em `naJanela(dia)`. Devolve em `risco: { primeiro, recusadas }`.
- `src/lib/tokenomics.ts`, em `ContasJson.risco`: `recusadas?: { dia: string; factory: string; nano: number | null }[] | null`.
- `src/app/tokenomics/page.tsx`, na linha do `<Risco>`: a prop `recusadas={dados.risco?.recusadas == null ? null : dados.risco.recusadas.filter((x) => x.dia >= de && x.dia <= ate && (!e.f || x.factory === e.f))}`.
- `src/components/tokenomics/risco.tsx`: prop `recusadas?: { nano: number | null }[] | null`. Só o cartão `data-cartao="contratar"` muda:
  - `null`/ausente: o lado da factory fica como hoje ("sem dado", com o aviso de registro faltando).
  - `[]`: valor `tk("nenhuma recusada no período")`, sem notas.
  - Com casos: `priced` = os `nano` não nulos; `sem` = quantos são `null`. Se `priced` está vazio: valor `null` e nota `tk("{n} sem custo calculado")`, sem o aviso de registro faltando. Senão: `m = medidas(priced)`; valor `usd(m.mediana)`; notas, nesta ordem: `tk("por tentativa recusada (mediana)")`; a cauda com `usd` (`p90 {a}, p99 {b}, {n} casos` se `m.p90 !== null`, senão `o maior foi {a}, {n} casos`); `tk("todas as recusadas do período somam {v}", { v: usd(soma, sem) })` (`usd` com `sem` põe "parcial ({n} sem dado)"); e `{n} sem custo calculado` só se `sem > 0`.
  - `LadoFactory` mostra o aviso "falta o registro do risco medido" só quando o valor é `null` e não há notas.
  - Os outros cartões (`render` e `sair`) não mudam.
- `src/i18n/tokenomics.json`: três chaves novas, em `["Espanhol", "Inglês"]`: "por tentativa recusada (mediana)" → ["por intento rechazado (mediana)", "per rejected attempt (median)"]; "todas as recusadas do período somam {v}" → ["todos los rechazados del período suman {v}", "all rejected attempts in the period add up to {v}"]; "nenhuma recusada no período" → ["ningún rechazado en el período", "no rejected attempts in the period"]. Conferido com grep agora: nenhuma das três existe em `src/i18n/*.json`. "{n} sem custo calculado", "sem dado" e "parcial ({n} sem dado)" já existem em `principal.json`: usar, não repetir. "p90 {a}, p99 {b}, {n} casos", "o maior foi {a}, {n} casos" e "falta o registro do risco medido" já estão em `tokenomics.json`.

## Behavior (testes que provam)

- B-1 → eval_1: RRC-1 (accepted, executores, sem accepted), RRC-2 (mesma linha em dois escopos conta uma vez), RRC-3 (corpo ruim ignorado), RRC-4 (derive grava meta), RRC-5 (meta vira `risco.recusadas`: dia, factory, nano, janela, sem chamada e inexistente fora), RRC-6 (sem meta é `null`; meta `[]` é `[]`).
- B-2 → eval_2: RR-1 (11 casos: mediana US$ 6, p90 US$ 10, p99 US$ 19, soma US$ 75, caso de 10/12 fora), RR-2 (3 casos e um sem custo), RR-3 (lista vazia), RR-4 (`null` é sem dado), RR-5 (todos sem custo).

## Bordas

- tempo: chamada antes de 12/12 não conta a tentativa (RRC-5, sessão de 10/12). Chamada às 02h30 UTC de 25/12 cai no dia 24/12 (RRC-5).
- falha: sessão sem chamada, ou que não está no banco, não entra (RRC-5). Sem a chave em `meta`, `null` e "sem dado" (RRC-6, RR-4). Com a chave e lista vazia, "nenhuma recusada no período" (RRC-6, RR-3).
- real: depois do merge, conferir com o banco real pela prévia (`/api/tokenomics`, sem número escrito à mão). Não é teste desta folha.
- entrada: corpo ilegível, `accepted` ausente ou `true`, executores que não são lista, ou sem `sessao`, são ignorados (RRC-1, RRC-3).
- legado: os cartões "Até começar a render" e "Quando alguém sai" não mudam (tokenomics-risco RL-1 a RL-4, tokenomics-lado-a-lado LA-*).
- colisao: a chave `meta` 'recusadas' é nova; `grep` agora confirma que nenhum arquivo de `src/` a usa. Só `derive()` a grava; a página só lê.

## Rótulos

"por tentativa recusada (mediana)", "todas as recusadas do período somam {v}", "nenhuma recusada no período" (novos); "p90 {a}, p99 {b}, {n} casos", "o maior foi {a}, {n} casos", "{n} sem custo calculado", "sem dado", "parcial ({n} sem dado)", "falta o registro do risco medido" (já existem).

## Success Criteria

```bash
# eval_1: tipos, a função pura, derive e montaContas (RRC-1 a RRC-6) e a tabela de idioma.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 110 bash -c 'npx tsc --noEmit && npx vitest run tests/unit/risco-recusada.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2' 2>&1 | tail -40
}
# eval_2: o cartão no servidor compilado, com dados inventados (RR-1 a RR-5 e os casos antigos de risco e lado a lado).
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-risco.spec.ts tests/e2e/tokenomics-lado-a-lado.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a função pura, derive grava meta, montaContas devolve risco.recusadas (com null sem meta) e a tabela de idioma sem chave repetida"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 110
  - id: eval_2
    description: "o cartão de contratar com 11 casos, menos de dez, lista vazia, null e todos sem custo; e os cartões antigos, no servidor compilado, com dados inventados"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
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

## Rollback Plan
Reverter o commit da folha. A linha `meta` 'recusadas' que a versão nova grava fica sem uso e não atrapalha a versão anterior.

## Papéis
- supervisor: (a definir no bind)
- worker: Nara | task-architect
- juiz: (a definir no bind)

## Observability Hooks
(none)

## Anti-Patterns
- usar `somaNula` para o custo da tentativa: ela soma só o que tem preço, e aqui uma chamada sem preço precisa deixar a tentativa sem custo
- tratar `null` como zero na mediana, na soma ou no total do período
- mostrar "US$ 0,00" ou "0" quando a lista está vazia ou o registro falta: vale "nenhuma recusada no período" ou "sem dado"
- converter nano-dólar em texto à mão na tela: use `usd`
- repetir "{n} sem custo calculado" em `tokenomics.json` (ele já está em `principal.json`)
- ler `meta` 'recusadas' na resposta da página, ou gravá-la fora de `derive()`
- trocar o casamento por sha por casamento pela chave inteira: o escopo muda entre repositórios
- copiar números ou nomes reais para teste, comentário ou título
- mexer em `tests/e2e/tokenomics-lado-a-lado.spec.ts` ou em `tests/unit/risco-primeiro.spec.ts` para passar

## Do-Not-Touch
- `src/server/risco.ts` (folha risco-primeiro; só importa `primeiroEspecialista`)
- `src/lib/medidas.ts` (só importa `medidas`)
- `src/components/format.ts` (só importa `usd`, `tk`, `numero`)
- `src/server/metrics.ts` (só importa `callsByRun` e `metric`)
- `src/server/pricing.ts`
- `src/server/factories.ts` (só importa `SEM_FACTORY` e `seguemATarefa`)
- `src/server/adapters/fabrica.ts` (o formato das chaves `gate` e `registro` é contrato desta folha; mudar aqui quebra o casamento)
- `src/server/db.ts` (esquema; `meta` já existe)
- `src/server/ingest-worker.ts`
- `src/i18n/principal.json` (só usar as chaves que já estão nele)
- `src/components/tokenomics/equipe.tsx`
- `src/components/tokenomics/engenheiro.tsx`
- `src/components/tokenomics/como.tsx`
- `src/components/tokenomics/cena.tsx`
- `src/components/tokenomics/saiu.tsx`
- `src/components/tokenomics/autonomia.tsx`
- `src/components/tokenomics/onde.tsx`
- `src/components/tokenomics/corrida.tsx`
- `tests/unit/risco-primeiro.spec.ts`
- `tests/unit/centavo-servidor.spec.ts` (só usado como modelo)
- `tests/e2e/tokenomics-lado-a-lado.spec.ts` (congelado para esta folha)
- `tests/e2e/tokenomics-dados.ts`
- `tests/e2e/app.ts` (harness)
- `tests/fixtures/idioma/*.arquivos`
- `tests/fixtures/tokenomics-amostra.html`
- `config/prices.json`
- `next-env.d.ts`

## Open Questions
1. **Tamanho (bloqueia o bind como L).** São 7 caminhos de escrita (6 em `touches_paths` e 1 em `creates_paths`). O limite de L é 5, e XL/XXL não podem ter escrita. O pedido foi uma folha, então não dividi. Decisão do supervisor: dividir em duas folhas (servidor: `recusadas.ts`, `derive.ts`, `tokenomics.ts`; tela: `lib/tokenomics.ts`, `page.tsx`, `risco.tsx`, `tokenomics.json`, com a tela dependendo da servidor), ou aceitar a exceção.
2. **Unidade.** Cada sessão de executor listada no registro conta como uma tentativa. Se uma linha do `runs.jsonl` tiver mais de um executor, cada um entra. Se o dono quiser uma tentativa por linha, a função precisa devolver o agrupamento por linha; isso não está no desenho.
3. A consulta de `derive()` tem `AND name IN ('run', 'registro')`, um desvio pequeno do desenho que só evita carregar corpos de recibos. Confirmar.
