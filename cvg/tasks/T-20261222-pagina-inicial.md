---
id: T-20261222-pagina-inicial
title: "O Dashboard passa a ser a página que abre: período e cinco indicadores"
titulo: "Página principal com os indicadores"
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
  - src/app/page.tsx
  - src/app/layout.tsx
  - src/components/ThemeButton.tsx
  - src/app/globals.css
  - tests/e2e/casca.spec.ts
  - tests/e2e/menu-390.spec.ts
creates_paths:
  - src/components/Dashboard.tsx
  - src/components/dashboard.css
  - src/lib/indicadores.ts
  - tests/unit/indicadores.spec.ts
  - tests/e2e/pagina-inicial.spec.ts
  - tests/e2e/dashboard-cena.ts
source_note: "F18a pagina-inicial"
created: 2026-12-23T05:14:54Z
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
accepted_at: 2026-12-23T05:48:18Z
evidence_refs: []

tests:
  paths:
    - tests/unit/indicadores.spec.ts
    - tests/e2e/pagina-inicial.spec.ts
    - tests/e2e/dashboard-cena.ts
    - tests/e2e/casca.spec.ts
    - tests/e2e/menu-390.spec.ts
signed_off: true
signed_off_by: supervisor:Olga
signed_off_at: 2026-12-23T05:16:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:46535dca7fa206f7597050ee4674ed16077de86011aae7f7b6f683341de3ae8b
accepted_tier: 1
accepted_attempt_id: 008560f1-f080-44c6-ab5f-d0cff46c8783
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:46535dca7fa206f7597050ee4674ed16077de86011aae7f7b6f683341de3ae8b
acceptance_record_digest: sha256:d47037479740489d77d72d56f68df785bfab391b5aab9990ce393fbb4cab5074
---
Papel: worker Rui | especialista-telas; leia a definição dela e atue como tal.

# O Dashboard passa a ser a página que abre: período e cinco indicadores

## Pedido do dono
"e uma main page que abre padrão ou se clicar no nome agent-observatory, com um dashboard bem completo sobre as métricas" (20/12). "na main page com dashboards que te pedi, e indicadores, quero um quadro kanban ao vivo" (22/12). "Dashboard primeiro" (20/12, sobre a ordem das abas). "eu quero que clicar no agent_observatory do canto superior esquerdo seja link para a main de dashboards" (22/12). Esta folha entrega a página com os indicadores; o quadro entra na folha seguinte, embaixo deles.

## Behavior
- **B-1** — `/` mostra o Dashboard (`<Dashboard inicial={periodo} />`). `/?run=<id>` segue abrindo a execução, como hoje. `/?tarefa=<n>` redireciona para `/execucoes?tarefa=<n>` [pedido: "uma main page que abre padrão"]
- **B-2** — O nome "Agent Observatory", na barra do topo, é um link para `/` (`a.marca`, dentro do `strong`), com a mesma letra e cor de hoje e 32 px de altura. As abas são, nesta ordem: Dashboard, Factories, Tarefas, Execuções, Traces, FinOps, Ingestão. Em `/` a marcada é Dashboard; em `/?run=…`, Execuções (`useSearchParams`). Até 600 px as sete ficam em duas linhas (4 e 3, em grade de quatro colunas), com letra de 13 px e alvo de 44 px, inclusive no nome do site [pedido: "se clicar no nome agent-observatory"]
- **B-3** — Linha do título, com 36 px: `h1` "Dashboard"; ao lado, em `data-testid="dashboard-periodo"`, o período, "dados de dd/mm hh:mm" (`leitura.em`, quando houver) e, sem comparação, "sem comparação: " e o motivo que o servidor manda, separados por " · "; à direita, o grupo "Período" com Hoje, Semana, Mês e 6 meses (chaves `dia`, `semana`, `mes` e `6meses`; `data-testid="periodo-<chave>"`, `aria-pressed`, 36 px; 44 px até 900 px de largura) [pedido: "um dashboard bem completo sobre as métricas"]
- **B-4** — O período começa em Semana, ou no `?periodo=` do endereço; valor desconhecido vira Semana. A escolha fica no endereço (`/?periodo=mes`; Semana é `/`), sem recarregar, e vale para os dois pedidos: `/api/dashboard?periodo=` e `/api/quadro?periodo=` [pedido: "um dashboard bem completo sobre as métricas"]
- **B-5** — Cinco indicadores (`data-testid="indicador-<id>"`), dentro de uma `section` `data-testid="indicadores"`, na mesma linha acima de 900 px, com 84 px de altura cada um. Cada um tem `h2` com o nome, um `<span>` com " · " e o período ("hoje", "semana", "mês", "6 meses"), `p.indicador-numero` e `p.indicador-linha` [pedido: "e indicadores"]:
  1. `custo`, "Equivalente em API": `usd(custo.nanoUsd)`; período sem execução, "≈ US$ 0,00"; com execuções e nenhum preço, "não calculado"
  2. `tarefas`, "Tarefas concluídas": o `total` da coluna `concluida` de `/api/quadro`, comparado com `concluidasAntes`; sem resposta do quadro, "sem dado"
  3. `execucoes`, "Agentes": `execucoes.total`, com o `title` "Quantos agentes trabalharam: cada sessão conta uma vez". A palavra "Execuções" fica só para a aba, que conta outra coisa (cada supervisor chamado)
  4. `tempo`, "Tempo dos agentes": `curto(tempo.ms)`, com o `title` "Soma do tempo de cada agente; os que rodaram juntos contam cada um"
  5. `aceite`, "Aceitas na 1ª tentativa": a porcentagem inteira, e na linha de baixo `linhaDoAceite`; sem etapa no período, "–"
- **B-6** — A linha de baixo dos quatro primeiros é `variacao(agora, antes, anterior.rotulo)`: "▲ 12% sobre a semana anterior". Sem comparação, a linha fica vazia e o cartão não muda de altura. Custo e tempo que o período anterior não teve contam como zero ("antes: 0") [pedido: "e indicadores"]
- **B-7** — Custo, execuções e tempo abrem a fonte: `<Num text src={{ field, period: "intervalo", from, to }} />`, com `field` `usd`, `agents` e `duracao`, e `from` e `to` como dias de São Paulo ("aaaa-mm-dd") do período; `periodo.ate` é exclusivo, então `to` é o dia do milissegundo anterior [pedido: "bem completo sobre as métricas"]
- **B-8** — Linha de atenção (`ul`, `data-testid="atencao"`), entre o título e os indicadores, só quando há o que dizer. Cada item é um link (`data-testid="atencao-<id>"`) com "⚠ " (`aria-hidden`) e o texto:
  - `orca`, para `/ingestao`: "O painel não consegue ler o Orca desde dd/mm hh:mm"
  - `arquivos`, para `/ingestao`: "2 arquivos não foram lidos" ou "1 arquivo não foi lido"
  - `preco`, para `/finops`: "640 chamadas com custo não calculado: falta o preço do Sonnet 5.6", com `modeloCurto` e os nomes separados por vírgula; sem nome de modelo, termina em "falta o preço" [pedido: "um dashboard bem completo"]
- **B-9** — Os dois pedidos se atualizam com os avisos do servidor por `useLiveCalmo(ms)`, que já existe em `data.ts`. Indicadores: 15 s. Quadro: 2 s [pedido: "ao vivo"]
- **B-10** — Sem resposta de `/api/dashboard`, no lugar dos indicadores fica o `Estado` de erro, com "Tentar de novo"; o título e o seletor continuam. Uma rota sem resposta não derruba a outra [pedido: "uma main page que abre padrão"]

## Onde mexer (arquivo e função)
- novos: `src/components/Dashboard.tsx`, com os estilos dela em `src/components/dashboard.css` (`import "./dashboard.css"`, como `Factories.tsx` faz), e `src/lib/indicadores.ts` (puro: `variacao`, `porcento`, `linhaDoAceite`, `curto`, `ha`, com os textos de `tests/unit/indicadores.spec.ts`; `ha` serve aos cartões da folha seguinte)
- `src/app/page.tsx`: os três caminhos de B-1 (`redirect` de `next/navigation`)
- `src/app/layout.tsx`: o nome vira `<strong><a className="marca" href="/">…</a></strong>`
- `src/components/ThemeButton.tsx`: `ABAS` e `Abas`
- `src/app/globals.css`: só `.marca` e a barra até 600 px (some a regra de 379 px, que existia para as seis numa linha)

Já existem: `useBusca` e `useLiveCalmo` (`data.ts`), `Estado`, `Num` (`Provenance.tsx`), `usd`, `int`, `dataCurta` e `modeloCurto` (`format.ts`). Os tipos vêm de `Periodo` e `ReturnType<typeof dashboard>` (`src/server/dashboard.ts`) e de `ReturnType<typeof quadro>` (`import type`, que não leva código do servidor para a tela).

## Medidas
- Rótulo e linha de baixo: 12 px, linha de 16. Número: 24 px, peso 600, linha de 28, sem quebrar. Respiro: 11 px em cima e embaixo, 12 dos lados. Espaço entre as partes da página: 10 px.
- Os cinco na linha: o custo ocupa 1,25 da largura de cada um dos outros, para "≈ US$ 12.873,88" caber inteiro. Abaixo de 1200 px o `<span>` do período some e o número cai para 20 px. Até 900 px: duas colunas, com o custo na linha inteira.
- Cores: só as variáveis que já existem. A variação não ganha cor de bom ou ruim: gastar mais não é erro.

## Context
Os testes já estão no repositório: `tests/unit/indicadores.spec.ts`, `tests/e2e/pagina-inicial.spec.ts` (com a cena inventada de `tests/e2e/dashboard-cena.ts`) e os da barra, com as sete abas. Rode o de unidade primeiro. `/api/dashboard`, `/api/quadro` e `/execucoes` já existem.

## Goal
Quem abre o site vê o Dashboard, com os cinco números do período conferindo com o FinOps e com o quadro.

## Mensagens esperadas na base (medidas em 23/12)
- IN-1 a IN-4: não acha `src/lib/indicadores`
- PI-1: o endereço esperado é `/`, e não há link com o nome do site
- PI-2 a PI-8: não acha `indicador-…`, `periodo-…` nem `dashboard-periodo`

## Rótulos
- texto novo: "Dashboard", "Hoje", "Semana", "Mês", "6 meses", "Equivalente em API", "Tarefas concluídas", "Tempo dos agentes", "Aceitas na 1ª tentativa", "não calculado", "sem comparação", "dados de"

## Bordas
- entrada: `?periodo=` desconhecido, `intervalo` e `__proto__` viram Semana (tests/e2e/pagina-inicial.spec.ts, eval_2)
- legado: `/?run=` e `/?tarefa=`, usados em links guardados, seguem levando ao mesmo lugar (tests/e2e/pagina-inicial.spec.ts, eval_2)
- colisao: vinte avisos no mesmo segundo viram um pedido por rota (tests/e2e/pagina-inicial.spec.ts, eval_2)
- tempo: relógio adiantado, 59,6 segundos e 59,7 minutos não viram "60 s" nem "1 h 60 min" (tests/unit/indicadores.spec.ts, eval_1)
- falha: uma rota sem resposta não derruba a outra (tests/e2e/pagina-inicial.spec.ts, eval_2)
- real: na prévia, a 1248×790 e a 984×662, os números batem com o FinOps do mesmo período (tests/e2e/pagina-inicial.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e os textos dos indicadores
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/indicadores.spec.ts && npm run typecheck && npx vitest run --maxWorkers=3 tests/unit/indicadores.spec.ts
}
# eval_2: a página e a barra com sete abas
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/pagina-inicial.spec.ts tests/e2e/casca.spec.ts tests/e2e/menu-390.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "variação, porcentagem, tempo curto e linha do aceite (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-6]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "a página que abre, o período, os cinco indicadores, a atenção e a barra com sete abas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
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
- supervisor: Olga | agentspec:architect:genai-architect
- worker: Rui | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
