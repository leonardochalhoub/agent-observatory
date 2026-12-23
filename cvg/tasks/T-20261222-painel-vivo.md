---
id: T-20261222-painel-vivo
title: "O painel se atualiza sozinho, com quantas abas houver"
titulo: "Painel sempre vivo, e o aviso só quando o dado é velho"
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
  - src/components/data.ts
  - src/components/Factories.tsx
  - src/components/factories.css
  - src/i18n/casca.json
creates_paths:
  - tests/unit/aba-escondida.spec.ts
  - tests/unit/aviso-calmo.spec.ts
  - tests/e2e/aba-escondida.spec.ts
  - tests/e2e/aviso-calmo.spec.ts
source_note: "F18a painel-vivo"
created: 2026-12-23T17:20:17Z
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
accepted_at: 2026-12-23T18:39:20Z
evidence_refs: []

tests:
  paths:
    - tests/unit/aba-escondida.spec.ts
    - tests/unit/aviso-calmo.spec.ts
    - tests/e2e/aba-escondida.spec.ts
    - tests/e2e/aviso-calmo.spec.ts
signed_off: true
signed_off_by: supervisor:Sílvia
signed_off_at: 2026-12-23T17:25:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fe1a6d825ce5876f017569b40c5a4a22df4394607a1af1cc6fdce359dfe94962
accepted_tier: 1
accepted_attempt_id: 3c8526f0-a42c-40d9-9cda-28588a82ebf8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fe1a6d825ce5876f017569b40c5a4a22df4394607a1af1cc6fdce359dfe94962
acceptance_record_digest: sha256:48cee96b1af444d8ac93b564d54f2d63aa6368f5ddc47010942967aa001622b6
---
Papel: worker Nico | especialista-telas.

# O painel se atualiza sozinho, com quantas abas houver

## Pedido do dono
"a aba factories não se atualiza sozinha" (23/12, 12h55) e "acontece muito isso Dados desatualizados: a busca falhou. Tentando de novo…" (23/12, 12h16). Causa medida em 23/12 no painel real: o navegador só dá seis conexões por site, somando todas as abas; cada aba do painel, mesmo escondida, segura uma com o aviso ao vivo; com seis abas, a sexta não recebe nada e mostra o aviso de dados desatualizados. E a aba Factories não diz de que hora são os números, então não dá para saber se ela se atualizou.

## Behavior
- **B-1** — A aba escondida solta a conexão ao vivo e não abre outra. De volta à vista, religa na hora, uma vez só, e pede os dados de novo. Com oito abas do painel abertas, a que está à vista recebe os dados e se atualiza sozinha [pedido: "a aba factories não se atualiza sozinha"]
- **B-2** — A aba Factories e a página de cada factory mostram, na linha dos botões de período, à direita, "ao vivo · dados de HH:MM:SS": a hora dos números, que anda sozinha. Se a resposta traz o cabeçalho `x-dados-de`, vale a hora dele; senão, a da chegada da resposta [pedido: "a aba factories não se atualiza sozinha"]
- **B-3** — O painel sem responder por menos de 20 segundos, como ao se atualizar (11 s), não mostra aviso nenhum; a tela segue pedindo a cada 2 s e volta sozinha [pedido: "acontece muito isso Dados desatualizados"]
- **B-4** — Passados 20 segundos sem resposta, o aviso diz de que horário são os números da tela, nos três idiomas, e some quando a resposta volta [pedido: "acontece muito isso Dados desatualizados"]
- **B-5** — Uma resposta que demora até 30 segundos chega à tela: não é jogada fora nem pedida de novo no meio [pedido: "a busca falhou. Tentando de novo…"]

## Onde mexer (arquivo e função)
1. `src/components/data.ts`:
   - `TIMEOUT_MS` passa de `10_000` para `30_000`; `export const CALMA_MS = 20_000`.
   - `Search` ganha `certo: number | null` (hora da última resposta) e `semResposta: number | null` (hora em que saiu o primeiro dos pedidos que falham em seguida; `null` = o último deu certo). Em `useBusca`: os dois nascem `null` no `records.set`; em `run`, `const saiu = Date.now()` antes do pedido; no acerto, `certo: Date.parse(r.headers.get("x-dados-de") ?? "") || Date.now()` (a hora dos números, quando o servidor a diz) e `semResposta: null`; na falha, `semResposta: records.get(key)!.semResposta ?? saiu`. O retorno ganha `certo: atual?.certo ?? null`.
   - Função nova, pura e exportada, `dadosVelhos(buscas: Iterable<Pick<Search, "certo" | "semResposta">>, agora: number): number | null`: olha só as buscas com `semResposta !== null` e `agora - semResposta >= CALMA_MS`; sem nenhuma, `null`; senão, o menor `certo` entre elas, ou `0` se nenhuma tem `certo`.
   - `Stale`: a leitura passa a ser `dadosVelhos(records.values(), Date.now())` (no servidor, `null`). `null` não mostra nada; `0` mostra `t("O painel não está respondendo. Tentando de novo…")`; outro valor mostra `t("Sem resposta do painel desde as {hora}. Os números desta tela são desse horário. Tentando de novo…", { hora: hora.format(desde).slice(0, 5) })`. O `<p role="alert" className="stale">` é o de hoje.
   - Função nova `aoTrocarDeAba()`, no lugar de `avisaTodos` como ouvinte de `visibilitychange` em `liga` e em `desliga`: com `document.visibilityState !== "hidden"`, chama `reconecta()` e `avisaTodos()`; escondida, `clearTimeout(pausa)`, `clearTimeout(vigia)`, `fonte?.close()` e `fonte = null`, sem mexer em `estado` (senão pisca "reconectando…" na volta). Em `liga`, só chama `abre()` se a aba não estiver escondida.
   - `LiveStatus` passa a aceitar `{ dados }: { dados?: number | null }`; o rótulo usa `dados === undefined ? ultimoMs : dados`. Quem usa `<LiveStatus />` não muda.
2. `src/i18n/casca.json`: sai a chave "Dados desatualizados: a busca falhou. Tentando de novo…" e entram as duas novas, com as mesmas traduções de `tests/fixtures/idioma/casca.json`.
3. `src/components/Factories.tsx`: `Periodos` ganha `certo: number | null` e devolve `<div className="factory-linha">` com o grupo de botões de hoje e, depois dele, `<LiveStatus dados={certo} />`. As duas telas (`ListaDeFactories` e `PaginaDaFactory`) tiram `certo` do `useBusca` e o passam nos quatro lugares em que `Periodos` aparece.
4. `src/components/factories.css`: `.factory-periodos` perde a `margin`; `.factory-linha { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 16px; margin: 8px 0 12px; }` e `.factory-linha .aviso-conexao { margin: 0; }`.

## Armadilhas
- `Date.now()` da hora do acerto é o de quando a resposta chega, não o de quando o pedido saiu. O cabeçalho pode faltar ou vir estragado: nos dois casos vale a hora da chegada.
- `reconecta()` já não faz nada se há conexão aberta: é isso que impede a segunda conexão quando o evento se repete.
- Não mexa nos testes nem no `Finops.tsx`: ele tem o limite e o aviso próprios.

## Context
Os testes já estão no repositório. Novos: `tests/unit/aba-escondida.spec.ts` (AE-1 a AE-5), `tests/unit/aviso-calmo.spec.ts` (AC-1 a AC-4), `tests/e2e/aba-escondida.spec.ts` (AB-1 a AB-4) e `tests/e2e/aviso-calmo.spec.ts` (AV-1 a AV-3). Ajustados, porque diziam a regra antiga (aviso na primeira falha e limite de 10 s): os casos D2 D3 e D6 de `tests/e2e/reconexao.spec.ts`, o IS-7 de `tests/e2e/idioma-seletor.spec.ts` e `tests/fixtures/idioma/casca.json`.

## Goal
O dono deixa quantas abas quiser abertas, e a que ele está olhando está sempre viva e diz de que hora são os números; o aviso de dado velho só aparece quando o dado é velho mesmo.

## Mensagens esperadas na base (medidas em 23/12)
- `npm run typecheck`: `tests/unit/aviso-calmo.spec.ts(3,10): error TS2305: Module '"@/components/data"' has no exported member 'CALMA_MS'` e outro igual para `dadosVelhos`.
- AE-1: `expected [ Fonte {} ] to have a length of +0 but got 1`; AE-3: `…length of +0 but got 2`; AE-4: `…length of 1 but got 5`. AE-2 e AE-5 já passam.
- AC-1: `expected undefined to be 20000`; AC-2 a AC-4: `TypeError: dadosVelhos is not a function`.
- ID-1: `casca.json: Sem resposta do painel desde as {hora}… : expected undefined to deeply equal [ …(2) ]`.
- AB-1: `page.goto: Timeout 20000ms exceeded`: sem conexão livre, a aba nem começa a abrir. AB-2, AB-3 e AB-4: `getByTestId('aviso-conexao').getByRole('status')`, `element(s) not found`: a aba Factories não tem o sinal.
- AV-1: `2 s fora do ar`, `locator('.stale')`, `Expected: 0`, `Received: 1`: o aviso aparece na primeira falha. AV-2: o texto recebido é o antigo. AV-3: `nenhum pedido repetido`, `Expected: 1`, `Received: 2`: aos 10 s a tela desiste e pede de novo.
- D2 D3 e D6 da Ingestão e IS-7: o aviso aparece antes da hora ou com o texto antigo.

## Rótulos
- texto novo: "ao vivo · dados de HH:MM:SS" na aba Factories e na página de cada factory (já existe no quadro da página principal)
- texto trocado: "Dados desatualizados: a busca falhou. Tentando de novo…" vira "Sem resposta do painel desde as HH:MM. Os números desta tela são desse horário. Tentando de novo…" ou, sem número nenhum na tela, "O painel não está respondendo. Tentando de novo…"

## Bordas
- entrada: aba aberta em segundo plano, evento de visibilidade repetido (tests/unit/aba-escondida.spec.ts, eval_1)
- legado: as outras telas com o sinal ao vivo continuam iguais (tests/e2e/ao-vivo-casos.spec.ts, eval_2)
- colisao: oito abas no mesmo navegador (tests/e2e/aba-escondida.spec.ts, eval_2)
- tempo: 19,999 s e 20 s sem resposta, resposta que leva 12 s (tests/unit/aviso-calmo.spec.ts, eval_1, e tests/e2e/aviso-calmo.spec.ts, eval_2)
- falha: aba escondida no meio de uma queda; painel fora do ar por 11 s e por mais de 20 s; pedido que nunca responde (tests/unit/aba-escondida.spec.ts, eval_1, tests/e2e/aviso-calmo.spec.ts e tests/e2e/reconexao.spec.ts, eval_2)
- real: as janelas do dono, 1248 × 790 e 984 × 662, e 390 (tests/e2e/aba-escondida.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, a aba escondida, quando avisar e as traduções
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/aba-escondida.spec.ts tests/unit/aviso-calmo.spec.ts tests/unit/ao-vivo-watchdog.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: oito abas de verdade, a hora na aba Factories, o aviso calmo, os casos do ao vivo e os quatro da Ingestão
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/aba-escondida.spec.ts tests/e2e/aviso-calmo.spec.ts tests/e2e/ao-vivo-casos.spec.ts tests/e2e/factories.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/reconexao.spec.ts -g Ingest && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/idioma-seletor.spec.ts -g IS-7; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a aba escondida solta a conexão, quando avisar de dado velho e as traduções (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "oito abas abertas, a hora dos números na aba Factories, o aviso calmo e os casos do ao vivo (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 220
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
- supervisor: Sílvia | agentspec:architect:genai-architect
- worker: Nico | especialista-telas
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
