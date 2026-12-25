---
id: T-20261222-centavo-chegada
title: "Tokenomics: arrival time and latest calls (server)"
titulo: "Cada centavo tem dono: chegada e últimas chamadas (servidor)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: [T-20261222-centavo-primeiro-nivel-c2]
supersedes: (none)

touches_paths:
  - src/lib/gastos.ts
  - src/server/gastos.ts
  - src/server/tokenomics.ts
creates_paths:
  - src/lib/medidas.ts
  - src/app/api/tokenomics/chamadas/route.ts
  - tests/unit/medidas.spec.ts
  - tests/unit/chamadas-servidor.spec.ts
tests:
  paths:
    - tests/unit/medidas.spec.ts
    - tests/unit/chamadas-servidor.spec.ts
source_note: "spec F96 tokenomics-centavo, parte 2 (pedido do dono em 24/12/2026, spec v2): folha 1 de 2 (servidor)"
created: 2026-12-25T04:30:00Z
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
evidence_refs: []
signed_off: true
signed_off_by: supervisor:Dalva
signed_off_at: 2026-12-25T04:48:26Z
signed_off_sig: hmac-sha256-v3:705d1b9b:112d70a044a6200a69555d9b983fbfe6da8dffba0950389fce255e1b1feb5ccd
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T04:57:19Z
accepted_tier: 1
accepted_attempt_id: 86b5cca7-08b7-4979-bbaa-9e6a4a575713
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:112d70a044a6200a69555d9b983fbfe6da8dffba0950389fce255e1b1feb5ccd
acceptance_record_digest: sha256:cec3eda8b7b06d3de0b7d0b4aa11717fecb48e5d88c188dd8dae59d8c81e213f
---
Papel: worker Iago | especialista-dados-ts; leia a definição e atue como tal. Modelo de partida: Haiku 5.5 `high`.
Papéis: supervisor | agentspec:architect:genai-architect; juiz | agentspec:python:code-reviewer.

# Tokenomics: chegada e últimas chamadas, servidor

## Pedido do dono
- P1 (24/12/2026 19:07, chat do dono): "adicione texto falando que os tokens da factory são gastos diretamente com supervisors e workers especialistas, e falar sobre isso, mostrar algo. isso mostra que o dinheiro foi mapeado desde a origem até o último centavo em tempo real."
- P2 (24/12/2026 18:26, chat do dono): "você mostra poucos números, gráficos interativos, especialmente em relação a números reais in and out que temos a cada layer até o mais granular."
- P3 (24/12/2026 19:30, chat do dono): "Em todas as apresentações de números, mediana é sim uma boa medida, porém o p90 e o p99 são muito importantes também"

Esta folha é a metade do servidor do pedido: a rota das últimas chamadas e a medida de chegada. A tela é a folha `T-20261222-centavo-cliques`, que depende desta.

## Context
- A parte 1 (`T-20261222-centavo-primeiro-nivel`) já tem `gastos` em `GET /api/tokenomics`, com `chegada: null`. Esta folha troca esse `null` por uma medida real e cria a rota `GET /api/tokenomics/chamadas`.
- O total e a lista precisam falar da mesma conta: a lista só mostra chamada que já entrou no total. O `corte` (a hora da chamada mais nova contada) é o que liga as duas.
- Reuso, sem copiar: `donasDe` (factories.ts, já tem cache por chave do banco), `papeisDoGrafo` (papeis.ts), `repoOf` (label.ts), `quemDoEspecialista` e `papelDeTela` (server/gastos.ts), `lerRecorte` (recorte.ts) e `quantil` de `src/server/contas-tarefas.ts`, que não muda.
- O preço vem de `priceCall` e `loadPrices` de `src/server/pricing.ts`, com o mesmo arquivo que o FinOps usa (`OBS_PRICES` ou `config/prices.json`).

## Goal
Depois desta folha, `GET /api/tokenomics` devolve `gastos.chegada` com mediana, p90, p99, casos e maior (ou `null` sem chamada), e `GET /api/tokenomics/chamadas` devolve as últimas chamadas de uma fatia, da mais nova para a mais velha, sem nenhuma depois do corte, com validação de cada parâmetro e um teto de varredura. Nenhuma tela muda nesta folha.

## Scope
**Dentro**
- A função pura `medidas()` em `src/lib/medidas.ts`.
- `chegadaDe` e a rota de chamadas em `src/server/gastos.ts`, com a classificação de fatia que a conta e a rota compartilham.
- O campo `chegada` do tipo `Gastos` em `src/lib/gastos.ts` (de `null` para `Medida | null`).
- A rota nova em `src/app/api/tokenomics/chamadas/route.ts`.
- A passagem de `agora` e do instante de arranque em `src/server/tokenomics.ts`.

**Fora**
- A tela, o clique, a lista visível e a atualização de 10 s: são da folha de cliques.
- Mudar `quantil`, a conta do FinOps (`metrics.ts`), o preço (`config/prices.json`) ou a janela de `/api/tokenomics`.
- Trocar a fonte da chegada: ela vem de `usage.read_at − usage.ts`, como o banco já grava.

## Requirements
- **R-A (rota).** `GET /api/tokenomics/chamadas` DEVE validar cada parâmetro e responder 400 ao que não passar. [pedido: "números reais in and out que temos a cada layer até o mais granular"] Prova: CH-1.
- **R-B (corte).** A lista DEVE conter só chamada com `ts` até o `corte`, da mais nova para a mais velha. [pedido: "até o último centavo em tempo real"] Prova: CH-2.
- **R-C (chegada).** `gastos.chegada` DEVE ser `{ casos, mediana, p90, p99, maior }` em segundos, com p90 e p99 `null` quando há menos de dez casos. [pedido: "o p90 e o p99 são muito importantes também"] Prova: MD-1 a MD-3, CH-5.
- **R-D (janela da chegada).** A chegada DEVE usar só chamadas das últimas três horas, lidas depois do arranque do servidor. [pedido: "em tempo real"] Prova: CH-5.
- **R-E (teto).** A rota DEVE olhar no máximo 2 000 linhas por resposta e dizer quando parou antes de achar as pedidas. [pedido: "em tempo real"] Prova: CH-4.
- **R-F (quem).** `quem` DEVE ser só comparado em JavaScript: nunca entra em SQL nem vira HTML. Prova: CH-3.

## Behavior
- **B-1** validação da rota. A rota DEVE responder 400 a `quantas` fora de 5 ou 10, a `lado` fora de `dentro|fora`, a `papel` que não combina com o lado, a `factory` que `lerRecorte` recusa (`null`), a `corte` que não é instante ISO, e a `de` ou `ate` que não são datas reais `AAAA-MM-DD`. Sem `quantas`, vale 5. [pedido: "números reais in and out que temos a cada layer até o mais granular"] Prova: CH-1.
- **B-2** corte e ordem. A lista DEVE ter só chamadas com `ts` até `corte`, da mais nova para a mais velha, com o tamanho de `quantas`. [pedido: "até o último centavo em tempo real"] Prova: CH-2.
- **B-3** chegada. `medidas()` DEVE dar `casos`, `mediana` (quantil 0,5), `p90` (0,9), `p99` (0,99) e `maior`, com a mesma interpolação de `quantil`. Com menos de dez casos, `p90` e `p99` são `null`, e a mediana e o maior continuam. Sem nenhum caso, `chegada` é `null`. [pedido: "mediana é sim uma boa medida, porém o p90 e o p99 são muito importantes também"] Prova: MD-1 a MD-4, CH-6.
- **B-4** janela da chegada. A chegada DEVE medir `read_at − ts` só das chamadas com `ts` nas três horas até `agora` e `read_at` depois de `subiuEm`. [pedido: "em tempo real"] Prova: CH-5.
- **B-5** teto e tempo. A rota DEVE parar em 2 000 linhas lidas e responder `olhadas` e `parcial`. Parcial é verdadeiro só quando parou no teto com menos chamadas que `quantas`. O tempo na cópia do banco (alvo 300 ms) é medido à mão e registrado na entrega (ver Medição). [pedido: "em tempo real"] Prova: CH-4 e a medição.
- **B-6** `quem` só comparado. Um `quem` com texto de SQL ou HTML DEVE dar zero resultado (ou o texto cru no JSON) e não alterar o banco. [pedido: "números reais in and out"] Prova: CH-3.

## Decisões
- **D-A (fatia da rota).** Uma função só, `fatiaDe(run, factory, papel)` em `src/server/gastos.ts`, define o lado e o papel de tela para a conta e para a rota. Factory `null` ou sem dona é fora; fora, papel `bot` é `bot` e o resto é `avulso`; dentro, o papel vem de `papelDeTela` (sub-worker vira worker). A rota e a conta NÃO DEVEM ter duas classificações.
- **D-B (arranque).** `subiuEm` é `Date.now() − process.uptime() * 1000`, calculado uma vez em `montaContas` e passado por parâmetro; os testes passam o valor explicitamente.
- **D-C (trace).** `trace` é o `run_id` da chamada. A página de traces ainda não é ligada nesta folha.
- **D-D (filtro de quem).** Ausente é qualquer `quem`; vazio (`quem=`) é "sem especialidade" (`null`); texto é comparação exata depois de `quemDoEspecialista` ou `repoOf`.
- **D-E (valor).** `nano` é o preço de tabela da API já calculado por `priceCall`; sem preço, `null` (a tela diz "sem preço").
- **D-F (de/ate).** `de` e `ate` são dias de São Paulo, inclusivos; o início de cada dia é `03:00Z` (São Paulo não tem horário de verão desde 2019).

## Código (o que mudar, por arquivo)
Cinco caminhos de escrita, o limite de uma folha L.
- `src/lib/medidas.ts` (novo): `export interface Medida { casos: number; mediana: number; p90: number | null; p99: number | null; maior: number }` e `export function medidas(valores: number[]): Medida | null`. Importa `quantil` de `../server/contas-tarefas` (puro, não muda). Valores já são finitos e em segundos; a função ordena uma cópia.
- `src/lib/gastos.ts` (uma linha): `chegada: Medida | null` no lugar de `chegada: null`, com o comentário atualizado.
- `src/server/gastos.ts`: `fatiaDe` (D-A), `chegadaDe(db, agora, subiuEm): Medida | null` (B-3, B-4), `lerFiltro(url): Filtro | null` (B-1), `chamadasRecentes(db, agora, filtro): { chamadas: Chamada[]; olhadas: number; parcial: boolean }` (B-2, B-5, B-6). `Chamada = { id: number; em: string; papel: string; quem: string | null; modelo: string | null; nano: number | null; trace: number }`. `gastosDaResposta` ganha os parâmetros `agora` e `subiuEm` e põe `chegada: chegadaDe(...)`.
- `src/server/tokenomics.ts`: `montaContas(db, agora, subiuEm = arranque())` repassa os dois a `gastosDaResposta`. Nada mais muda na conta.
- `src/app/api/tokenomics/chamadas/route.ts` (novo): `GET(request)` faz `lerFiltro(new URL(request.url))`; `null` responde `badRequest()` do runtime; senão `reply((db) => chamadasRecentes(db, now(), filtro))`.

Consulta nova (`usage JOIN run`, `ORDER BY ts DESC`, em lotes de 200 até 2 000 linhas), com o índice `usage_ts`. Preço só nas linhas lidas, com `priceCall`.

## Medição de tempo (feita antes desta folha, cópia do banco, fora do repositório)
Cópia feita com o backup do SQLite (não com `cp`). Medidas no mesmo banco, a quente, salvo onde está escrito.
- Lista, as 10 mais novas, só SQL: 2 ms.
- Janela inteira sem teto, só SQL: 338 ms. Por isso o teto de 2 000 linhas (B-5).
- Chegada, três horas, só SQL: 4 ms (2 166 linhas lidas).
- `papeisDoGrafo`, por chamada: 21 a 74 ms (lê todas as arestas, 5 429 linhas).
- `donasDe`: 1,8 a 3,5 s na primeira chamada do processo; 0,6 ms depois (já tem cache). A rota usa `donasDe` como está, e o custo frio é o mesmo que `/api/tokenomics` já paga.
- Preço: 167 a 206 ms para todas as chamadas de 78 execuções (11 226 chamadas). Como a rota só precifica as linhas lidas, isso é um teto superior.
Conta esperada no quente: SQL ms + papéis até 74 ms + preço de até 2 000 linhas, abaixo de 300 ms. A medida final com a rota pronta é feita à mão na mesma cópia e anotada na entrega. Não é eval: depende de um banco local.

## Testes (dados inventados; a conta ao lado)
**Unidade, `tests/unit/medidas.spec.ts`:**
- **MD-1 (B-3):** cem números de 1 a 100, em ordem inversa. Conta: mediana na posição 49,5 → 50,5; p90 na 89,1 → 90,1; p99 na 98,01 → 99,01; maior 100; casos 100.
- **MD-2 (B-3):** dez números de 1 a 10. Conta: mediana 4,5 → 5,5; p90 na posição 8,1 → 9,1; p99 na 8,91 → 9,91; maior 10; casos 10 (com dez já há p90 e p99).
- **MD-3 (B-3):** nove números de 1 a 9. Mediana 5; maior 9; casos 9; p90 e p99 `null`.
- **MD-4 (B-3):** vazio é `null`; um número (7) dá mediana 7, maior 7, casos 1, p90 e p99 `null`.

**Servidor, `tests/unit/chamadas-servidor.spec.ts`** (banco temporário com `tmp()`, `OBS_FACTORIES` gravado no teste, duas factories inventadas "padaria-aurora" e "horta-vizinha"; agora `2026-12-24T21:00:00Z`):
- **CH-1 (B-1, falha):** `GET` com `quantas=7`, `lado=meio`, `papel=dono`, `factory=../x`, `corte=ontem`, `de=2026-02-30` e `papel=bot` com `lado=dentro`: todos 400, sem tocar no banco. Com só os obrigatórios e `quantas` ausente, `lerFiltro` devolve `quantas: 5`.
- **CH-2 (B-2, corte):** 30 chamadas de um supervisor da padaria, uma por minuto a partir de 14:00Z de 24/12. Corte às 14:20Z. Com `quantas=5`: minutos 20, 19, 18, 17, 16, nessa ordem. Com `quantas=10`: dez linhas. Nenhuma com `ts` depois do corte.
- **CH-3 (B-6, quem só comparado):** `quem="x' OR 1=1 --"` devolve zero linhas e as 30 linhas de `usage` continuam. Um supervisor com especialidade `agentspec:python:<b>x</b>` devolve `quem` `"<b>x</b>"` como texto no JSON, sem escapar.
- **CH-4 (B-5, teto):** 2 500 chamadas de um supervisor da padaria, com `lado=fora` e `papel=bot` (nenhuma casa): `chamadas` vazio, `parcial: true`, `olhadas: 2000`. Sem filtro e `quantas=10`: dez linhas, `parcial: false`, `olhadas: 10`.
- **CH-5 (B-4, chegada):** quatro chamadas. (a) `ts` 20:30:00Z, `read_at` 20:30:02Z (2 s, entra). (b) `ts` 20:40:00Z, `read_at` 20:40:05Z (5 s, entra). (c) `ts` 19:50Z, `read_at` 19:52Z, antes de `subiuEm` 20:00Z: fora. (d) `ts` 17:00Z: fora, passa das três horas. Esperado: `casos: 2`, `mediana: 3.5`, `maior: 5`, `p90: null`, `p99: null`.
- **CH-6 (B-3, falha):** banco sem chamada nas três horas: `chegadaDe` devolve `null`, e `chegada` na resposta é `null`.
- **Regressão, sem editar:** `tests/unit/centavo-servidor.spec.ts` (CS-1 a CS-3) continua verde. CS-3 espera `chegada` `null`; isso segue porque as datas de `read_at` da fixture são de 24/12, antes do arranque do processo de teste.

## Bordas
- entrada: `quantas` fora da lista, `lado` e `papel` que não combinam, `factory` malformada, `de` inexistente: `tests/unit/chamadas-servidor.spec.ts` (CH-1).
- legado: resposta sem `chegada` (parte 1) continua sendo `null`, e a tela da parte 1 segue como está: `tests/unit/centavo-servidor.spec.ts` (CS-3).
- colisao: duas chamadas com o mesmo `quem` em factories diferentes saem separadas, e sub-worker vira worker: `tests/unit/chamadas-servidor.spec.ts` (CH-2, com `fatiaDe`) e `tests/unit/centavo-servidor.spec.ts` (CS-1).
- tempo: `ts` depois de `agora`, e chamada de 02h30Z de 25/12, que é 23h30 de 24/12 em São Paulo (CH-5 e CH-2 em tests/unit/chamadas-servidor.spec.ts).
- falha: banco sem chamada, corte ausente, teto atingido (CH-6, CH-1 e CH-4 em tests/unit/chamadas-servidor.spec.ts).
- real: n/a — todo número dos testes é inventado; a medição de tempo usa a cópia local, fora do repositório.

## Success Criteria

```bash
# eval_1: tipos, medidas (MD-1 a MD-4), servidor (CH-1 a CH-6) e as regressões da parte 1 e do quantil
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/medidas.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/chamadas-servidor.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/centavo-servidor.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/centavo-conta.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/contas-tarefas.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, medidas (cem números conhecidos e menos de dez), rota (validação, corte, quem só comparado, teto), chegada (janela e arranque) e regressões da parte 1 e do quantil"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
```

## Papéis
- supervisor: Dalva | agentspec:architect:genai-architect
- worker: Iago | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter os cinco arquivos (o commit inteiro, com `git revert`). `gastos.chegada` volta a `null`, a rota nova some, e a tela da parte 1 segue como estava. Nenhum dado é gravado: a folha só lê o banco.

## Observability Hooks
(none)

## Anti-Patterns
- consulta de chamadas ao banco sem o teto de 2 000 linhas;
- `quem` dentro de `WHERE` ou de texto de HTML;
- duas classificações de fatia (uma na conta, outra na rota);
- mudar `quantil`, `metrics.ts`, `pricing.ts` ou `config/prices.json`;
- enfraquecer um teto ou um 400 para fazer o teste passar;
- nome real, número real, factory real ou bot real em teste, contrato ou commit;
- medir tempo com `cp` do banco: a cópia é sempre o backup do SQLite.

## Do-Not-Touch
Os arquivos abaixo não mudam nesta folha, um por linha:
- src/server/metrics.ts
- src/server/contas-tarefas.ts
- src/server/pricing.ts
- src/server/factories.ts
- src/server/papeis.ts
- src/server/label.ts
- src/server/recorte.ts
- src/server/runtime.ts
- src/server/db.ts
- src/components/data.ts
- src/components/tokenomics/centavo.tsx
- src/components/tokenomics/chamadas.tsx
- src/components/tokenomics.css
- src/i18n/tokenomics.json
- src/app/tokenomics/page.tsx
- config/prices.json
- config/tokenomics.json
- tests/unit/centavo-servidor.spec.ts
- tests/unit/centavo-conta.spec.ts
- tests/unit/contas-tarefas.spec.ts
- tests/e2e/centavo-dados.ts
- tests/e2e/centavo-primeiro-nivel.spec.ts
- tests/e2e/tokenomics-historia.spec.ts
- tests/e2e/tokenomics-equipe.spec.ts
- tests/e2e/tokenomics-acertos.spec.ts
- tests/e2e/tokenomics-dados.ts

## Open Questions
- Esforço L com backend `claude`: `taskspec validate` aceita. Se o dono preferir outro construtor de horizonte longo, troca `execution_backend`.
- A medida de tempo final (rota pronta, cópia do banco) é manual e não é eval. Se passar de 300 ms, o teto cai para 1 000 linhas e a folha volta.
- `trace` é o `run_id`, sem link para a página de traces (D-C).
