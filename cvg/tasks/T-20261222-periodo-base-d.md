---
id: T-20261222-periodo-base-d
title: "O mesmo filtro de período no Dashboard, com Personalizado"
titulo: "Período igual no Dashboard, com datas à escolha"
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
  - src/components/Dashboard.tsx
  - src/app/page.tsx
  - src/app/api/dashboard/route.ts
  - src/server/dashboard.ts
  - src/components/ThemeButton.tsx
  - src/lib/idioma.ts
  - src/components/dashboard.css
creates_paths:
  - src/components/Periodo.tsx
  - src/components/periodo.css
  - src/i18n/periodo.json
source_note: "item 243 v10, parte 1 (periodo-base); as partes 2 a 5 são folhas próprias"
created: 2026-12-25T18:20:00Z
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
signed_off: true
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-25T18:52:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:101a7a107d44dde85bfccfe6bfeacd09793da750ca6a50a03c56d9aae375cf08
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T19:31:20Z
accepted_tier: 1
accepted_attempt_id: 6af232cc-a03c-4eb7-8a4d-f87a80762457
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:101a7a107d44dde85bfccfe6bfeacd09793da750ca6a50a03c56d9aae375cf08
acceptance_record_digest: sha256:b9c364e1a071defb123b32c7b34ba0effd173e94f64a515305c7549fba0a6b77
---

Papel: worker Nina | especialista-telas; leia a definição dela e atue como tal.

# O mesmo filtro de período no Dashboard, com Personalizado

## Pedido do dono
- "o filtro de período fica igual em todas as abas, com datas à escolha, e o que você escolher vale em todas" (item 243 v10, objetivo, aprovado por P2 "Sim, construa" com a amostra `periodo-em-todas.html`).
- Esta folha é a parte 1 de 5: o componente comum, o endereço, as abas e o Dashboard com o quadro. As outras abas (Factories, Desempenho, Execuções, Traces, Tarefas, Agile, FinOps, Tokenomics) ficam para as folhas seguintes.
- Trechos da spec 243 v10 e da amostra aprovada ("Sim, construa"): os mesmos botões Hoje, Semana, Mês, 6 meses e Personalizado; entrada ruim vira semana; /api/dashboard e /api/quadro aceitam intervalo; só a coluna Concluída segue o período; valer na aba seguinte; faixa a 1248 e 984 px; nomes acessíveis para leitor de tela; i18n pt/es/en.

## Context
- O Dashboard tem hoje os seus botões em `src/components/Dashboard.tsx` (`.dashboard-periodos`, `data-testid="periodo-<chave>"`) e a página lê `periodo` em `src/app/page.tsx`. Muitos testes antigos usam os `data-testid` `periodo-dia|semana|mes|6meses`: eles ficam como estão.
- `src/lib/period.ts` (`periodRange`, com `intervalo` e `custom`) e `src/components/tokenomics/filtro.ts` (`doEndereco`, `paraEndereco`, `INICIO` = semana) já fazem o endereço e o intervalo. O componente reusa os dois; não copia.
- `/api/quadro` já aceita `periodo=intervalo&from&to` e `src/server/quadro.ts` já faz só a coluna Concluída seguir o período (PS-2 e PR-3 passam na base). `/api/dashboard` ainda responde 400 para `intervalo`.
- `src/server/dashboard.ts` aceita só `dia|semana|mes|6meses` e chama `periodRange(periodo, agora)` sem intervalo; `trechoAnterior` não aceita intervalo.
- As abas da faixa e o menu "Mais páginas" saem de `src/components/ThemeButton.tsx`, com `comFactory(href, factory)`. A factory já vai no endereço e é preservada por `enderecoDaFactory`.
- Textos: `src/i18n/principal.json` já tem `Período`, `Hoje`, `Semana`, `Mês`, `6 meses` (valores iguais aos da amostra) e `finops.json` tem `De` e `Até`. Só os textos novos vão para `src/i18n/periodo.json`, que precisa ser registrado em `src/lib/idioma.ts`.
- Amostra aprovada: `~/.local/share/agent-observatory-specs/amostras/periodo-em-todas.html` (CSS `.faixa`, `.periodo`, `.pers`, `.escopo`, `.aviso`, e o JS do painel). É o desenho: não redesenhe.

## Ciclo anterior

- causa: PB-8: a linha .dashboard-cab tem 40 px (margem negativa, a partir de 1100 px) e o grupo com escopo e aviso em coluna passa dela e cobre o cabeçalho
- correcao: a partir de 1100 px o grupo Período, o escopo e o aviso cabem numa única linha de 40 px: .periodo em linha, sem quebrar, escopo à esquerda dos botões; aviso fora do fluxo (abaixo, absoluto); o texto do período cede com reticências. Só periodo.css e dashboard.css bastam
- skill: contrato de tela diz a altura da linha que sobe para a faixa

## Goal
O Dashboard mostra o grupo Período com Hoje, Semana, Mês, 6 meses e Personalizado; o período vai para o endereço e para as abas; o intervalo De e Até muda os dados pela API; no quadro só a coluna Concluída muda.

## Behavior
- **B-1** — O grupo "Período" do Dashboard tem os cinco botões nesta ordem: Hoje, Semana, Mês, 6 meses, Personalizado (es: Hoy, Semana, Mes, 6 meses, Personalizado; en: Today, Week, Month, 6 months, Custom). Sem período no endereço, Semana fica marcada. [pedido: "os mesmos botões Hoje, Semana, Mês, 6 meses e Personalizado"]
- **B-2** — Personalizado abre o painel "Personalizado" (dialog) com os campos De e Até, placeholder dd/mm/aaaa (en: mm/dd/yyyy), preenchidos com o período atual (Até nunca depois de hoje) e com o foco em De ao abrir. [pedido: "com datas à escolha"]
- **B-3** — Um intervalo válido aplicado põe `periodo=intervalo&de=aaaa-mm-dd&ate=aaaa-mm-dd` no endereço, manda `from` e `to` às rotas `/api/dashboard` e `/api/quadro`, mostra o intervalo no texto do período e no botão, e fecha o painel. [pedido: "com datas à escolha"]
- **B-4** — Erros do painel, com o texto da amostra: vazio "Preencha De e Até."; data que não existe "Data inválida. Use dd/mm/aaaa."; De depois de Até "De não pode ser depois de Até."; Até depois de hoje "Até não pode ser depois de hoje.". O campo recebe `aria-invalid`, Aplicar fica desabilitado, e o endereço e as chamadas não mudam. [pedido: "com datas à escolha"]
- **B-5** — Esc fecha o painel e devolve o foco a Personalizado; clicar fora fecha sem mudar o período. [pedido: "com datas à escolha"]
- **B-6** — Escolher Hoje, Semana, Mês ou 6 meses troca o período, tira o intervalo do endereço, mantém a factory do endereço e fica no endereço ao recarregar. Semana não aparece no endereço. [pedido: "o que você escolher vale em todas"]
- **B-7** — Entrada ruim vira Semana: período que não existe, ou intervalo com dia inexistente ou com De depois de Até, deixa Semana marcada e mostra o aviso "Período do link inválido; mostrando Semana." (role status). [pedido: "entrada ruim vira semana"]
- **B-8** — `/api/dashboard` aceita `periodo=intervalo` com `from` e `to` (aaaa-mm-dd, dias que existem, from não depois de to), com as mesmas regras de `/api/factories`. Sem `from`/`to`, ou com dia inválido, responde 400. O servidor devolve `periodo` com `chave` "intervalo", `de`, `ate` e `rotulo` "dd/mm/aaaa a dd/mm/aaaa", e `anterior` null (sem variação). [pedido: "/api/dashboard e /api/quadro aceitam intervalo"]
- **B-9** — No quadro com o intervalo, só a coluna Concluída muda; Planejada, Em andamento, Esperando e Com erro têm os mesmos cartões em qualquer período. [pedido: "só a coluna Concluída segue o período"]
- **B-10** — Os links das nove abas (Dashboard, Factories, Agile, Tarefas, Execuções, Traces, FinOps, Tokenomics, Desempenho) e o de Desempenho no menu levam `periodo` (e `de`/`ate` no intervalo) junto com a factory. O link de Ingestão no menu não leva período. [pedido: "valer na aba seguinte"]
- **B-11** — Faixa do período: a 1248 × 790 os cinco botões ficam numa linha dentro da janela; a 984 × 662 ficam dentro da janela, com 44 px de altura cada um. A linha de escopo "Semana, vale para as abas" aparece com o período. [pedido: "faixa a 1248 e 984 px"]
- **B-12** — Nomes para leitor de tela: o grupo se chama "Período"; o botão Personalizado tem `aria-haspopup="dialog"` e `aria-expanded`; o painel se chama "Personalizado"; com intervalo o botão se chama "Personalizado: 01/12/2026 a 10/12/2026"; o painel aberto não tem violação grave no axe. [pedido: "nomes acessíveis para leitor de tela"]
- **B-13** — Os textos novos estão em `src/i18n/periodo.json` nos três idiomas, com o par [espanhol, inglês] da amostra (Personalizado/Custom, Aplicar/Apply, os quatro erros, o escopo e o aviso do link). Os textos que já existem ficam onde estão. [pedido: "i18n pt/es/en"]

## Bordas
- entrada: datas com letra, 31/02, De depois de Até, ano 2099, e período fora da lista (PB-4, PB-7, PI-1, PE-2). (eval_2)
- legado: `periodo-<chave>` mantém o `data-testid` (testes antigos); `/api/dashboard?periodo=intervalo` sem datas segue 400 (`tests/unit/dashboard.spec.ts`); a factory no endereço não muda; o endereço sem período segue com Semana; `dashboard-periodo` continua sendo o texto do período.
- colisao: n/a — o endereço é do navegador; não há escrita concorrente.
- tempo: dia civil de São Paulo: 01/12/2026 às 00:00 é 03:00 UTC (PS-1). O campo Até abre em hoje, e hoje é o de São Paulo; o teste usa 2099 para não depender da data. (eval_1)
- falha: intervalo ruim na API é 400 e na tela vira Semana com aviso (B-7); se `/api/dashboard` falhar, a mensagem de erro atual segue. (PB-7, tests/unit/periodo-rotas.spec.ts)
- real: a prévia com dado real a 1248 e 984 px é do supervisor, depois do merge; esta folha prova com respostas falsas (`dashboardFalso`). (eval_2)

## Rótulos
- Personalizado
- Período do link inválido

## Success Criteria

```bash
# eval_1: tipos e unidade (rotas, servidor, textos e endereço)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npx tsc --noEmit 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/periodo-rotas.spec.ts tests/unit/periodo-servidor.spec.ts tests/unit/periodo-idioma.spec.ts tests/unit/periodo-endereco.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: telas (e2e) do filtro, das abas e dos textos; o build fica fora da trava, que é só do playwright
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/periodo-base.spec.ts tests/e2e/aviso-no-canto.spec.ts tests/e2e/idioma-principal.spec.ts -g "PB-|AC-2:|IP-2:" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto; rota do Dashboard aceita o intervalo e 400 sem from/to; quadro com o intervalo só move Concluída; textos novos em periodo.json; endereço (guardas)"
    runnable: bash
    check_type: deterministic
    verifies: [B-7, B-8, B-9, B-13]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "grupo Período com os cinco botões a 1248 e 984; Personalizado com erros, foco, Esc e clique fora; intervalo na URL e na API; endereço e abas; nomes e axe; es e en; aviso do link; IP-2 e AC-2 com os botões novos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-10, B-11, B-12, B-13]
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
Rodadas aqui, com o `node_modules` de outro worktree, em `tests/unit/periodo-*.spec.ts`:
- PS-1 `RangeError: intervalo exige from e to` (`src/lib/period.ts:70`, pelo `dashboard`).
- PR-1 `expected 400 to be 200`.
- PI-1 `Cannot find module '/src/i18n/periodo.json'`.
- PI-2 `Personalizado: expected undefined to deeply equal ['Personalizado', 'Custom']`.
- Guardas que já passam na base: PS-2 (quadro), PR-2 e PR-3 (400 e quadro), PE-1 a PE-3 (endereço).
- `tsc --noEmit` na base: `periodo.json` não encontrado e `dashboard` com 6 argumentos (`Expected 3-5 arguments, but got 6`).
- E2E (não rodado aqui, sem build): PB-1 com quatro botões em vez de cinco; PB-2 sem o painel Personalizado; PB-3 sem a chamada com `from` e `to`; PB-4 sem os erros; PB-5 sem o painel; PB-6 e PB-7 sem o endereço e o aviso; PB-8 sem período nos links; PB-9 e PB-10 sem o grupo com esses nomes. AC-2 e IP-2 têm de passar só com a troca de seletor e dos botões.

## Papéis
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` (`git checkout -- <arquivo>`), apagar os de `creates_paths` e estacionar a folha com o contexto do que falhou.

## Observability Hooks
(none)

## Anti-Patterns
- copiar `src/lib/period.ts` ou `src/components/tokenomics/filtro.ts` para o componente em vez de importar
- trocar o `data-testid` `periodo-<chave>` ou o nome do grupo "Período"
- deixar o intervalo mudar a coluna Planejada, Em andamento, Esperando ou Com erro
- criar texto novo fora de `src/i18n/periodo.json` para o que já existe (Período, Hoje, Semana, Mês, 6 meses, De, Até)
- editar testes além dos listados em `tests` e em `touches_paths`, ou relaxar um teste para ele passar
- rodar `npm run build` ou `playwright` sem `2>&1 | tail -40` (o erro tem de aparecer)

## Do-Not-Touch
- `src/components/tokenomics/filtro.ts`
- `src/lib/period.ts`
- `src/server/quadro.ts`
- `src/app/api/quadro/route.ts`
- `src/components/Quadro.tsx`
- `src/server/factories.ts`
- `src/components/FactoryNoTopo.tsx`
- `src/components/factory-no-topo.css`
- `src/components/MaisPaginas.tsx`
- `src/lib/indicadores.ts`
- `config/prices.json`
- `tests/fixtures/`

## Open Questions
- **Formato de data em inglês.** R-1 diz dd/mm/aaaa; a amostra usa mm/dd/yyyy no inglês (placeholder e erro). Este contrato segue a amostra (B-2, B-4, PB-10). Confirmar com o dono antes de assinar.
- **Tamanho.** São 10 caminhos fora de `tests/` (limite de 12 do COMUM), e 17 no total com os testes. O `taskspec validate` avisa duas vezes: L deveria ter no máximo 5 caminhos, e L pede uma condição de pronto só, mas aqui são duas evals. Ou o Caio aceita o limite do COMUM com esse aviso, ou a folha se divide: (a) componente, endereço, textos e CSS, com eval_1; (b) Dashboard, rotas, servidor e links, com eval_2.
- **Backend.** `effort: L` exige backend de longo horizonte: foi escrito `execution_backend: claude` (o `validate` aceita). Trocar se o executor for outro.
- **Onde o grupo fica.** Decidido: no cabeçalho do Dashboard, onde estão os botões hoje. A faixa da factory (`FactoryNoTopo`) é compartilhada, e mudar a faixa afeta todas as abas.
- **Agentes e Tipos de Tarefas no menu.** A amostra não os lista. Decidido: sem período (não estão nas nove abas).
- **Intervalo sem comparação.** Decidido: `anterior` null e nenhuma linha de variação nos cartões, sem texto novo.
- **Cartão no intervalo.** Decidido: o cartão mostra o `rotulo` que o servidor devolve (01/12/2026 a 10/12/2026), no lugar do nome curto do período.
- **Aviso do link inválido.** Vem da amostra ("Período do link inválido; mostrando Semana."), embora o spec diga só "entrada ruim vira semana". Incluído pelo desenho.
- **Testes de tela não rodados aqui.** Não há build nem `node_modules` próprio neste worktree. O vermelho do e2e fica para o `tests-antes.sh` do laço; os de unidade foram rodados na base.
