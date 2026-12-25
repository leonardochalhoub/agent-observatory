---
id: T-20261222-periodo-listas
title: "Execuções e Traces com o mesmo período, semana por padrão"
titulo: "Execuções e Traces com o mesmo período, semana por padrão"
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
  - src/app/api/runs/route.ts
  - src/app/api/traces/route.ts
  - src/app/execucoes/page.tsx
  - src/components/Periodo.tsx
  - src/components/Runs.tsx
  - src/components/Traces.tsx
  - src/components/periodo.css
  - src/server/traces.ts
creates_paths: []
source_note: "item 243 v10, parte 3 (periodo-execucoes-traces); as partes 1, 2, 4 e 5 são folhas próprias"
created: 2026-12-25T18:40:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "periodo-base-d no ar (b69fba03): o componente Periodo.tsx e o endereço do intervalo já existem"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off: true
evidence_refs: []

tests:
  na: "os testes são os arquivos de tests/ listados em touches_paths e creates_paths; escritos com o contrato, sem commit"
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-25T21:44:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:116656adce132dc4514fc9abf74f7dcb0abaa3155fc82bb0e6de982500732ffc
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T21:49:33Z
accepted_tier: 1
accepted_attempt_id: 5b03a86d-edde-4470-b817-f0422871a937
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:116656adce132dc4514fc9abf74f7dcb0abaa3155fc82bb0e6de982500732ffc
acceptance_record_digest: sha256:951106478ee62631c32b4996165f303c28fd5704e4584a06e559179de999d7db
---

Papel: worker Nina | especialista-telas; leia a definição dela e atue como tal.

# Execuções e Traces com o mesmo período, semana por padrão

## Pedido do dono
- "O filtro de período fica igual em todas as abas, com datas à escolha, e o que você escolher vale em todas" (item 243 v10, objetivo).
- "Sim, construa" (item 243, P2, sobre a amostra `periodo-em-todas.html`).
- Esta folha é a parte 3 de 5: Execuções e Traces. As outras partes (base, Factories e Desempenho, Tarefas e Agile, FinOps e Tokenomics) são folhas próprias.
- Trechos da spec 243 v10 usados nos testes (R-1 a R-3 e anexo): "Sem escolha, o período DEVE ser a semana"; "os mesmos botões Hoje, Semana, Mês, 6 meses e Personalizado"; "O período escolhido DEVE ficar no endereço e valer na aba seguinte, ao recarregar e ao voltar"; "com datas à escolha"; "data inválida ou invertida diz o erro e não muda nada"; "tem os cinco botões"; "De e Até em dd/mm/aaaa"; "com de e ate (aaaa-mm-dd) no intervalo"; "periodo=dia|semana|mes|6meses|intervalo"; "O filtro de período no lado direito da faixa"; "valer na aba seguinte".

## Context
- O componente comum já existe: `src/components/Periodo.tsx` (grupo `role="group"` "Período" com Hoje, Semana, Mês, 6 meses e Personalizado; painel De e Até; linha de escopo; aviso `role="status"` do link inválido). O Dashboard o usa com `escolhido`, `intervalo`, `linkInvalido`, `onEscolhe` e `onAplica`. Reuse; não copie.
- `src/lib/period.ts` (`periodRange` aceita `custom`, `PERIODOS`, `lePeriodo`) e `src/server/factories.ts` (`intervaloDoPedido(q)`, linha 113: `from` e `to` com dias que existem e `from` não depois de `to`; é o que `/api/factories` usa) já fazem o intervalo no servidor. Reuse os dois.
- Execuções: `src/app/execucoes/page.tsx` monta `CabecaDaLista naFaixa` e `Runs`. `src/components/Runs.tsx` lê `periodo` da URL e só põe `periodo=` na chamada quando há (`lePeriodo`). Hoje, sem período, a lista é a inteira.
- Traces: `src/components/Traces.tsx` tem o select `filtro-periodo` (com `PERIODOS` de dia, semana, mês e 6 meses), a pílula "Período: {valor}" e `periodoDe`. Sai tudo isso; o período passa a ser o grupo da faixa.
- `/api/runs` (`src/app/api/runs/route.ts`) aceita `periodo` de `lePeriodo` (dia, semana, mes, 6meses); `intervalo` hoje é 400. Sem `limit` devolve a lista inteira, e é isso que RunTabs, grafo, linha do tempo e FinOps usam para achar execução por id: esse comportamento fica.
- `/api/traces` (`src/app/api/traces/route.ts`) tem `PERIODOS` sem `intervalo`, e o caminho com tabela pronta (`naHora`) também passa `periodo` a `paginaDeTraces`. `src/server/traces.ts` (linha 514) chama `periodRange(f.periodo, now)` sem `custom`: precisa receber o intervalo.
- Regra de tela: Execuções e Traces mandam `periodo=semana` à API quando não há período no endereço; a API sem `periodo` segue como antes. O endereço não leva `periodo=semana`.
- Faixa: as duas telas usam `CabecaDaLista naFaixa` e a faixa de `src/components/FactoryNoTopo.tsx` (`factory-no-topo.css`). O controle de período sobe para essa faixa, numa linha de até 40 px, à direita, sem cobrir "Mais páginas" (`BotaoMais`, `aria-label` com "Mais páginas").
- Fixtures (`tests/fixtures/make.ts`, relógio `OBS_NOW` 2026-12-12 12:00 UTC): a semana de São Paulo é 07/12 a 13/12. A sessão `time-day` cai em 11/12 (SP); `time-week` em 06/12 (SP); `time-month` em 30/11 (SP); `time-year` em 31/12/2025 (SP). São as únicas sessões de fixture fora da semana: os testes antigos que dependem da lista inteira são TFM (select de Período) e A-12 (ordem do Tab com `filtro-periodo`). Pela leitura, os outros testes de Execuções e Traces ou usam resposta falsa (`route`) ou não contam essas sessões; a prova final é o eval_2.
- Textos: `Personalizado`, `Aplicar`, os quatro erros, o escopo e o aviso do link já estão em `src/i18n/periodo.json` (base). `Período`, `Hoje`, `Semana`, `Mês`, `6 meses`, `De` e `Até` já existem. Não criar texto novo fora de `src/i18n/periodo.json`.
- Dados: só dados inventados (fixtures de `tests/fixtures/`, `Loja Aurora` e projetos fictícios). Nada real em teste, log ou commit.

## Goal
Execuções e Traces mostram o grupo Período da faixa (o mesmo do Dashboard), com a semana por padrão; o intervalo De e Até vai para o endereço (`periodo=intervalo&de&ate`) e para `/api/runs` e `/api/traces` (`from` e `to`); o select Período de Traces sai.

## Behavior
- **B-1** — Sem período no endereço, Execuções e Traces mostram a semana: Semana fica marcada, a lista e o contador só têm o que começou na semana de São Paulo, e o endereço não ganha `periodo`. [pedido: "Sem escolha, o período DEVE ser a semana"]
- **B-2** — As duas telas têm o grupo "Período" com Hoje, Semana, Mês, 6 meses e Personalizado, pelo mesmo componente `Periodo.tsx`. O select "Período" de Traces e a opção "Todo o período" saem. [pedido: "os mesmos botões Hoje, Semana, Mês, 6 meses e Personalizado"]
- **B-3** — Personalizado abre o painel com De e Até, placeholder dd/mm/aaaa, Até preenchido com hoje e foco em De. Um intervalo válido aplicado põe `periodo=intervalo&de=aaaa-mm-dd&ate=aaaa-mm-dd` no endereço, manda `from` e `to` a `/api/runs` ou `/api/traces`, mostra o intervalo no botão e fecha o painel. [pedido: "com datas à escolha"]
- **B-4** — Erros do painel com os textos da base (vazio, data que não existe, De depois de Até, Até depois de hoje): o campo recebe `aria-invalid`, Aplicar fica desabilitado, e endereço e chamadas não mudam. [pedido: "data inválida ou invertida diz o erro e não muda nada"]
- **B-5** — Esc fecha o painel e devolve o foco a Personalizado; clique fora fecha sem mudar o período. [pedido: "com datas à escolha"]
- **B-6** — Hoje, Semana, Mês e 6 meses trocam o período e tiram `de` e `ate` do endereço; Semana não aparece no endereço. O período fica ao recarregar, vale na aba seguinte (o menu leva `periodo` e `de`/`ate` para Execuções e Traces) e volta com o voltar do navegador. [pedido: "O período escolhido DEVE ficar no endereço e valer na aba seguinte, ao recarregar e ao voltar"]
- **B-7** — Entrada ruim vira Semana: período fora da lista, ou intervalo com dia inexistente ou De depois de Até, deixa Semana marcada, a lista da semana, e mostra o aviso "Período do link inválido; mostrando Semana." (role status). [pedido: "com de e ate (aaaa-mm-dd) no intervalo"]
- **B-8** — `/api/runs` e `/api/traces` aceitam `periodo=intervalo` com `from` e `to` (aaaa-mm-dd, dias que existem, `from` não depois de `to`); sem `from`/`to`, dia inválido ou `from` depois de `to`, respondem 400. O intervalo usa o dia civil de São Paulo, os dois dias incluídos. Sem `periodo`, a resposta é a de antes. [pedido: "periodo=dia|semana|mes|6meses|intervalo"]
- **B-9** — Abrir uma execução por id (`?run=`, busca `id=`) não depende do período: uma execução fora da semana abre e não vira "Execução não encontrada.". Derivado de R-2 (a semana não pode esconder o que já se abre por id). [pedido: "valer na aba seguinte"]
- **B-10** — A faixa: o grupo Período fica na faixa, a 1248 × 790 e a 984 × 662, numa linha de até 40 px, dentro da janela, sem cobrir o botão "Mais páginas"; a primeira linha da lista não desce (fica inteira dentro da janela de 790 px a 1248 × 790). [pedido: "O filtro de período no lado direito da faixa"]
- **B-11** — Nomes para leitor de tela: o grupo se chama "Período"; Personalizado tem `aria-haspopup="dialog"` e `aria-expanded`; o painel se chama "Personalizado"; com intervalo, o botão se chama "Personalizado: 30/11/2026 a 06/12/2026"; o painel aberto não tem violação grave no axe. [pedido: "tem os cinco botões"]
- **B-12** — Em espanhol: Hoy, Semana, Mes, 6 meses, Personalizado. Em inglês: Today, Week, Month, 6 months, Custom, e o campo mostra mm/dd/yyyy. [pedido: "De e Até em dd/mm/aaaa"]

## Bordas
- entrada: intervalo sem `from`/`to`, dia inexistente, De depois de Até, período fora da lista (PX-2, PX-7 na API; PXE-8 na tela). (eval_1, eval_2)
- legado: sem `periodo` a API segue com a lista inteira e o `id=` segue sem período (PX-4, PX-5, PX-9; `tests/unit/traces-api.spec.ts` entra no eval_1 como regressão). (eval_1)
- colisao: n/a — o endereço é do navegador; não há escrita concorrente.
- tempo: dia civil de São Paulo (00:00 de SP é 03:00 UTC): sessão de 06/12 23:59 SP fica fora da semana e dentro de 30/11 a 06/12; 07/12 00:00 SP entra na semana (PX-1, PX-3). Na tela o relógio do navegador é fixado em 12/12/2026 com `page.clock` para bater com `OBS_NOW` (PXE-3). (eval_1, eval_2)
- falha: 400 da API vira aviso e Semana na tela (PX-2, PX-7, PXE-8). Se `/api/runs` falhar, a mensagem de erro atual da lista segue: n/a — motivo: esse estado já existe em `Runs.tsx` e não muda nesta folha; se o worker mexer nele, vira eval.
- real: n/a — motivo: a prévia com dado real a 1248 e 984 px é do supervisor, depois do merge; esta folha prova com fixtures inventadas (eval_2 sobe o servidor com `start()`).

## Rótulos
- Personalizado
- Período do link inválido

## Success Criteria

```bash
# eval_1: tipos e unidade (rotas de execuções e traces com intervalo; regressão das rotas de traces)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npx tsc --noEmit 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/periodo-execucoes-rotas.spec.ts tests/unit/traces-na-hora.spec.ts tests/unit/traces-api.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: build e telas (Playwright só com -g, dentro da trava; LD_LIBRARY_PATH do dev-env para o navegador; até 3 min no total)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  timeout 180 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  timeout 420 flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/periodo-execucoes-traces.spec.ts tests/e2e/traces-filtros-mais.spec.ts tests/e2e/acertos-no-celular.spec.ts -g "PXE-|TFM-[1-4]:|A-12: a ordem do Tab" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto; /api/runs e /api/traces aceitam intervalo com from e to e dão 400 sem eles ou com dia inválido; sem periodo e id= seguem como antes; traces-na-hora e traces-api seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-8, B-9]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "grupo Período nas duas telas com a semana por padrão; intervalo na URL e nas chamadas; erros, Esc e clique fora; endereço e aba seguinte; aviso do link; faixa a 1248 × 790 e 984 × 662; nomes e axe; es e en; TFM-1..4 e A-12 com a nova barra"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-10, B-11, B-12]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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

## Mensagens esperadas na base
Rodadas no worktree com `node_modules` (`npx vitest run tests/unit/periodo-execucoes-rotas.spec.ts`):
- PX-1 `expected 400 to be 200` (intervalo não existe em `/api/runs`); PX-6 `expected 400 to be 200` (idem em `/api/traces`).
- PX-2, PX-3, PX-4, PX-5, PX-7, PX-8 e PX-9 passam na base: são guardas e não podem regredir.
- Não rodadas aqui (sem build): os PXE falham na base com "element(s) not found" (não há grupo Período nas telas); PXE-9 passa na base (a busca por id já ignora o período: guarda). TFM-1, TFM-2, TFM-3, TFM-4 e A-12 falham na base com o select e a ordem antigos.

## Papéis
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` (`git checkout -- <arquivo>`), apagar os de `creates_paths` e estacionar a folha com o contexto do que falhou.

## Observability Hooks
(none)

## Anti-Patterns
- copiar `src/lib/period.ts`, `src/server/factories.ts` (`intervaloDoPedido`) ou `src/components/Periodo.tsx` para as telas em vez de importar
- trocar o `data-testid` `periodo-<chave>` do Dashboard ou o nome do grupo "Período"
- pôr `periodo=semana` no endereço quando a pessoa não escolheu nada
- mudar a API sem período (ela alimenta RunTabs, grafo, linha do tempo e FinOps) para ter semana por padrão: a semana é da tela
- esconder uma execução por id por causa do período (B-9)
- criar texto novo fora de `src/i18n/periodo.json` para o que já existe
- editar testes além dos listados em `tests` e em `touches_paths`, ou relaxar um teste para ele passar
- rodar `npm run build` ou `playwright` sem `2>&1 | tail -40` (o erro tem de aparecer)

## Do-Not-Touch
- `src/lib/period.ts`

## Open Questions
- **Parte 3 da spec lista R-1 e R-4.** R-4 (Ingestão e Como trabalhamos sem período) não é desta folha; este contrato segue R-1 a R-3, como pedido.
- **Tamanho.** São 12 caminhos fora de `tests/` (o limite do COMUM, no limite). São 16 no total com os testes. O `taskspec validate` avisa que S deveria ter no máximo 2 caminhos de escrita: é a mesma tensão da folha base. Caio decide se aceita o aviso ou se a folha se divide (a) componente e faixa, com eval_2 de tela; (b) rotas e servidor, com eval_1.
- **Onde o controle entra na faixa.** Decidido: o grupo sobe para a faixa de `FactoryNoTopo`, à direita, por um espaço para ele. Se o worker achar que a faixa precisa de outro desenho, para a folha e pergunta antes de mudar a faixa de todas as abas.
- **Caminho com tabela pronta (`naHora`) e intervalo.** Pela regra, a tabela pronta também deve receber `intervalo`. Nesta folha só há teste de unidade para o caminho sem tabela pronta (PX-6). Falta um caso que force o `naHora`: se o worker não conseguir prová-lo com `traces-na-hora`, a folha volta com essa dúvida.
- **Relógio.** O e2e fixa o relógio do navegador em 12/12/2026 (`page.clock`) para bater com `OBS_NOW`. Se o dono quiser o relógio real, os textos de "Até" mudam por dia; por isso o teste fixa.
- **Formato em inglês.** R-1 diz dd/mm/aaaa; a amostra usa mm/dd/yyyy no inglês (B-12). Segue a amostra. Confirmar com o dono antes de assinar.
- **Backend.** `effort: S` com `execution_backend: claude`. Trocar se o executor for outro.
- **Assinatura.** Esta folha nasce com `signed_off: false`. Só o supervisor assina pelo gate PRE.
