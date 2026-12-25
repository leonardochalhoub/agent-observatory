---
id: T-20261222-agile-sprints-dados
title: "Sprints do ano: calendário ISO, registro que só cresce e a rota"
titulo: "Sprints: calendário, registro e rota"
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
  - src/server/painel-arquivo.ts
creates_paths:
  - src/lib/sprint.ts
  - src/server/agile/sprints.ts
  - src/app/api/agile/sprints/route.ts
  - tests/unit/sprints.spec.ts
source_note: "F18a agile-sprints-dados"
created: 2026-12-25T03:51:07Z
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
execution_backend: claude
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T04:04:58Z
evidence_refs: []

tests:
  paths:
    - tests/unit/sprints.spec.ts
signed_off: true
signed_off_by: supervisor:Lúcia
signed_off_at: 2026-12-25T03:56:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4fd7316ad65f6d7be6924d9bd8eecc46b53fd76583996be83d2458b3b2d44f67
accepted_tier: 1
accepted_attempt_id: 50c42e17-38ed-4875-82cb-82ce2786a7b0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4fd7316ad65f6d7be6924d9bd8eecc46b53fd76583996be83d2458b3b2d44f67
acceptance_record_digest: sha256:e565423e8375e3059716a73c7d2dd51ca066013f427f2d0aeecb9b765597f661
---
Papel: worker Bia | especialista-dados-ts.

# Sprints do ano: calendário ISO, registro que só cresce e a rota (tarefa 302, folha 1 de 2)

## Pedido do dono
- "faça sprints automáticas com Número nos nomes, começando sempre pela primeira semana de um ano, até o final sexta-feira da seguinte. Em um mês de 4 meses, existem 2 sprints" (chat do Professor, 24/12/2026 21:10)
- "se em 22/12/2026 iniciou uma sprint (botão de iniciar, depois botão de Fechar a sprint, depois review do que foi feito, quais histórias vão de uma sprint pra outra" (mesmo chat, 21:10)

Fonte: `SPEC_T302.md` v2 e a amostra aprovada `amostra-agile.html` (fora do repositório). Esta folha não tem tela: a tela é a folha `agile-sprints-tela`, que chama a rota daqui.

## Behavior
- **B-1** — As sprints do ano saem do calendário ISO: duas semanas, de segunda da primeira até sexta da segunda, numeradas desde a semana 1 do ano ISO. 2026 tem 27 sprints: a semana 53 (de 28/12 a 01/01/2027) é a Sprint 27, de uma semana. 2025 tem 26. [pedido: "começando sempre pela primeira semana de um ano, até o final sexta-feira da seguinte"] Prova: CAL-1, CAL-3, CAL-4, CAL-5, CAL-6.
- **B-2** — 22/12/2026 cai na Sprint 26, de 14/12 a 25/12, e 23:30 de 25/12 em São Paulo ainda é o dia 25. [pedido: "se em 22/12/2026 iniciou uma sprint"] Prova: CAL-2, CAL-7, ROTA-3.
- **B-3** — Iniciar grava a próxima sprint da factory (a maior entre a de hoje e a última fechada mais um) com dia e hora (instante em UTC) numa linha `sprint-iniciou` de `sprints.jsonl`, na pasta do registro. Com uma sprint aberta na factory, outra não inicia (`ja-aberta`, rota 409); outra factory inicia a dela. [pedido: "botão de iniciar"] Prova: REG-1, REG-2, REG-8, ROTA-2.
- **B-4** — Fechar grava a revisão numa linha `sprint-fechou`: feitas (coluna `concluida`) e não terminadas, cada uma com a decisão (`proxima` por padrão; `backlog` se foi desmarcada). Cancelada (coluna nula) não entra. A linha é um retrato: mudar a história depois não muda o que foi gravado. [pedido: "depois review do que foi feito, quais histórias vão de uma sprint pra outra"] Prova: REG-3, REG-4, REG-6.
- **B-5** — Recusas, sem gravar nada: fechar sem sprint aberta (`sem-aberta`); destino que não é `proxima` nem `backlog`, história que não está na lista de não terminadas e factory desconhecida (`destino-invalido`, `factory-desconhecida`); na rota, origem de outro site e tipo que não é JSON (403), corpo sem factory ou com ação inventada (400). O GET diz a sprint aberta, ou a próxima que Iniciar começa, e responde 404 para factory desconhecida. [pedido: "botão de Fechar a sprint"] Prova: REG-6, REG-7, ROTA-1, ROTA-3.
- **B-6** — O registro só cresce e nada é apagado: cada ação acrescenta uma linha, o começo do arquivo fica igual, e nada é escrito fora da pasta do registro: nem no Orca, nem no banco do painel, nem no painel (`atendeGravacao` não grava sprint). [pedido: "depois review do que foi feito"] Prova: REG-5; e2e S-3 da folha `agile-sprints-tela` (assinatura das fontes).

## Onde mexer
1. `src/lib/sprint.ts` (novo): `semanasDoAno(ano)`, `sprintDe(dia)` (recebe `AAAA-MM-DD` e devolve `{ano, numero, inicio, fim, semanas}`), `sprintsDoAno(ano)`, `proximaSprint({ano, numero})` e `diaDeSP(instante)` (dia civil de São Paulo, com `Intl` e `America/Sao_Paulo`). Puro: sem `Date` local, sem banco, sem pasta.
2. `src/server/agile/sprints.ts` (novo): `iniciaSprint(factory, agora)`, `fechaSprint(factory, agora, decisoes, historias)`, `estadoDasSprints(factory, agora)`, e os tipos `HistoriaDaRevisao` e `Revisao`. Lê e grava `sprints.jsonl` na pasta que `pasta()` devolve (de `src/server/agile/registro.ts`), com `mkdirSync` recursivo e `appendFileSync`. Resultado sempre `{ok: true, valor}` ou `{ok: false, motivo}`. A sprint aberta é a última iniciada e não fechada da factory; a próxima é a maior entre a sprint de hoje (pelo calendário) e a última fechada mais um, na sequência do calendário; sem nenhuma fechada, é a sprint de hoje. Quem fechou a 20 e volta na semana da 26 inicia a 26 (REG-8).
3. `src/app/api/agile/sprints/route.ts` (novo): `GET ?factory=` devolve `{factory, aberta, proxima, revisoes}` sem banco; sem parâmetro vale a primeira factory do registro. `POST` com `{acao: "iniciar" | "fechar", factory, destinos?}`: `iniciar` não toca o banco; `fechar` lê as histórias com `arvore(runtime().db)`, filtra pela factory e tira as de coluna nula, e chama `avisaGravacao()` depois de gravar.
4. `src/server/painel-arquivo.ts` (muda, só para extrair): a guarda de origem, de tipo JSON e de leitura do corpo de `atendeGravacao` vira uma função exportada, `lePedido(request)`, que devolve o corpo ou a resposta de recusa. `atendeGravacao` passa a usá-la; as respostas (403 de origem, 403 de tipo, 400 de parâmetro) são as mesmas de hoje.

## Armadilhas
- 2026 tem 53 semanas ISO: não suponha 52. A semana 53 é sozinha, e a Sprint 27 acaba na sexta 01/01/2027.
- `new Date("2026-12-22")` lê meia-noite UTC, que cai no dia anterior em São Paulo: as contas de dia são sobre o texto `AAAA-MM-DD`, e só `diaDeSP` usa o instante.
- `atendeGravacao` escreve no painel: a rota de sprints não o usa para gravar; só a guarda extraída.
- Não importe o banco nem o adapter do Orca nos arquivos de `src/lib` e na rota de iniciar: o estado e o início não leem o banco.
- `lerRegistro()` lê só `factory.jsonl`; o arquivo das sprints tem nome próprio (`sprints.jsonl`), fora do cache de épicos.
- Os testes usam `OBS_AGILE` numa pasta temporária: nenhum caso grava na pasta real da Factory.

## Context
- Pasta do registro: `pasta()` em `src/server/agile/registro.ts` (`OBS_AGILE`, senão `~/.local/share/factory/agile`). O registro dos épicos é só leitura (`factory.jsonl`) e continua assim.
- Factories conhecidas: `lerRegistro().factories` (linhas `factory` do `factory.jsonl`).
- Histórias: `arvore(db)` em `src/server/agile/arvore.ts`, com `numero`, `titulo`, `factory`, `coluna` (nula = cancelada) e `pontos`.
- Relógio: `now()` em `src/server/runtime.ts` (lê `OBS_NOW`).
- Amostra e spec: fora do repositório (`SPEC_T302.md` v2, `amostras/agile-sprints/amostra-agile.html`). A regra das datas é a da R-1 da spec.

## Goal
O servidor conhece as sprints do ano, guarda início e revisão num registro que só cresce, e recusa o que não pode, sem tocar no Orca nem no banco do painel.

## Mensagens esperadas na base
- eval_1: `Cannot find module '../../src/lib/sprint'` (calendário), `Cannot find module '../../src/server/agile/sprints'` (registro) e `Cannot find module '../../src/app/api/agile/sprints/route'` (rota).
- eval_2: a rota não foi compilada: `test -f` do arquivo de rota no build sai com erro. O build em si passa na base; por isso o eval_2 checa a rota.

## Bordas
- entrada: factory desconhecida e destino inválido recusados (REG-7); corpo que não é JSON e ação inventada (ROTA-1) (tests/unit/sprints.spec.ts)
- legado: o arquivo `sprints.jsonl` ainda não existe: estado vazio, sem sprint aberta (ROTA-3) (tests/unit/sprints.spec.ts)
- colisao: duas factories com sprint aberta ao mesmo tempo (REG-2) (tests/unit/sprints.spec.ts)
- tempo: 23:30 de 25/12 em São Paulo ainda é a Sprint 26 (CAL-7); ano de 53 semanas (CAL-3) (tests/unit/sprints.spec.ts)
- falha: iniciar com a sprint aberta responde 409 (ROTA-2); fechar sem aberta é recusado (REG-6) (tests/unit/sprints.spec.ts)
- real: n/a — nenhum dado real; a conferência com o registro da Factory é do dono, na prévia.

## Success Criteria

```bash
# eval_1: tipos, as três suítes de unidade desta folha e as regras de forma do repositório (sem tela)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck 2>&1 | tail -40 && timeout 120 nice -n 10 npx vitest run tests/unit/sprints.spec.ts tests/unit/agile-rotas.spec.ts tests/unit/ordem-rotas.spec.ts tests/unit/painel-agile.spec.ts tests/unit/ordem-arquivo.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a rota de sprints entra no build do Next (não roda o navegador)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  test -f .next/server/app/api/agile/sprints/route.js
}
```

Os testes antigos que cobrem `painel-arquivo` (`agile-rotas`, `ordem-rotas`, `painel-agile`, `ordem-arquivo`) rodam no eval_1: a guarda extraída não pode mudar nenhuma resposta. Os testes desta folha são a prova: `tests/unit/sprints.spec.ts`, com três blocos (calendário CAL, registro REG e rota ROTA). O e2e de tela é da folha `agile-sprints-tela`.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, calendário, registro, rota e forma do repositório"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "a rota compila no build do Next"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-5]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 90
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

## Sem prova
- O registro real da Factory: a conferência com as sprints do dono é na prévia, depois do merge.
- A pertença de cada história a uma sprint depois do fechamento não é desta folha: é da tarefa 305.

## Papéis
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Bia | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- Gravar sprint com `atendeGravacao` ou com qualquer escritor de `painel-arquivo` que grava no painel ou no Orca.
- Ler ou escrever o banco do painel dentro de `iniciaSprint` ou do estado: só o fechamento lê as histórias.
- Mudar o formato das linhas `sprint-iniciou` e `sprint-fechou` depois de assinado.
- Mudar um teste desta folha para passar: os testes são a especificação.

## Do-Not-Touch
- `src/components/Agile.tsx`
- `src/components/sprints.css`
- `src/i18n/agile.json`
- `src/lib/idioma.ts`
- `src/lib/period.ts`
- `src/components/format.ts`
- `src/server/agile/registro.ts`
- `src/server/agile/arvore.ts`
- `src/server/agile/trabalho.ts`
- `src/server/runtime.ts`
- `src/middleware.ts`
- `src/server/label.ts`
- `src/server/derive.ts`
- `src/components/revisao.ts`
- `src/app/api/quadro/revisao/route.ts`
- `tests/unit/helpers.ts`
- `tests/unit/sprints-textos.spec.ts`
- `tests/e2e/app.ts`
- `tests/e2e/sprints.spec.ts`
- `tests/fixtures/make.ts`
- `tests/fixtures/expected.json`

## Open Questions
- **Fim da Sprint 27.** A R-1 da spec pede sexta (01/01/2027) e a D3 escreve "3/01". Esta folha segue a R-1 (CAL-3). Confirmar antes de assinar.
- **Campo de meta.** A amostra mostra uma meta por sprint. A spec não pede campo de meta, então esta folha não grava meta.
- **Factory.** A rota devolve a primeira factory do registro quando não há `?factory=`. Se houver mais de uma, a tela escolhe; confirmar se a primeira serve.
