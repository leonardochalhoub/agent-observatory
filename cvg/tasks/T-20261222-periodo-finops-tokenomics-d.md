---
id: T-20261222-periodo-finops-tokenomics-d
title: "FinOps e Tokenomics com o mesmo período, Semana por padrão"
titulo: "Período igual em FinOps e Tokenomics"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-periodo-base-d]
supersedes: (none)

touches_paths:
  - src/components/Finops.tsx
  - src/app/api/finops/route.ts
  - src/app/api/finops/tarefas/route.ts
  - src/app/tokenomics/page.tsx
  - src/app/api/tokenomics/camadas/route.ts
  - src/components/FactoryNoTopo.tsx
  - src/components/periodo.css
  - tests/e2e/periodo-tela.ts
  - tests/e2e/finops-filtros.spec.ts
  - tests/e2e/finops.spec.ts
  - tests/unit/finops-leve.spec.ts
creates_paths:
  - tests/e2e/periodo-finops.spec.ts
  - tests/e2e/periodo-tokenomics.spec.ts
  - tests/unit/finops-periodo-rota.spec.ts
source_note: "item 243 v10, parte 5 (periodo-finops-tokenomics); a parte 1 é periodo-base-d, já verde"
created: 2026-12-25T21:00:00Z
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
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-25T22:35:50Z
signed_off_sig: hmac-sha256-v3:705d1b9b:051cde867be23511f383f3e77434a8c513729b8e3df7ffde5b07c95deaec991f
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T23:02:31Z
accepted_tier: 1
accepted_attempt_id: f09f13de-5454-4a52-ba8b-4827b0fd0335
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:051cde867be23511f383f3e77434a8c513729b8e3df7ffde5b07c95deaec991f
acceptance_record_digest: sha256:83f4687c856523dd7657865cbc5fcfc4b59be56780c49795313eeb9f4bed0d01
---

Papel: worker Nina | especialista-telas. Leia a definição dela e atue como tal.

# FinOps e Tokenomics com o mesmo período, Semana por padrão

## Pedido do dono
- "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão" (chat do Professor, 23/12/2026, P1; a parte deste item é o período).
- "os mesmos botões Hoje, Semana, Mês, 6 meses e Personalizado" (spec v10, R-1).
- "Sem escolha, o período DEVE ser a semana, inclusive em FinOps e Factories." (spec v10, R-2; esta folha cobre FinOps).
- "Abrir FinOps e Factories sem nada no endereço marca Semana." (spec v10, A-2).
- "O período escolhido DEVE ficar no endereço e valer na aba seguinte, ao recarregar e ao voltar." (spec v10, R-3).
- "um intervalo De e Até muda os dados" (spec v10, A-1).
- "data inválida ou invertida diz o erro e não muda nada" (spec v10, A-1).
- "O filtro de período no lado direito da faixa" (spec v10, escopo dentro).
- "o que você escolher vale em todas" (spec v10, objetivo).
- "Sim, construa" (P2, aprovação da amostra periodo-em-todas.html, com os textos em pt, es e en).
- Esta folha é a parte 5 de 5 do item 243 v10: FinOps e Tokenomics. A parte 1 (`periodo-base-d`) já é o componente comum (`src/components/Periodo.tsx`), o endereço e o Dashboard. O De e Até da barra de FinOps sai (vira Personalizado).

## Context
- O componente comum já existe e não se copia: `src/components/Periodo.tsx` (props `escolhido`, `intervalo`, `linkInvalido`, `onEscolhe`, `onAplica`), com `data-testid="periodo-<chave>"`, `periodo-intervalo`, o painel `role="dialog"` e o aviso `role="status"`. Ele já importa `./periodo.css`. Reusar; não editar.
- Endereço e intervalo de Tokenomics: `src/components/tokenomics/filtro.ts` (`doEndereco`, `paraEndereco`, `INICIO` = semana). Já é Semana por padrão; reusar.
- FinOps hoje: `src/components/Finops.tsx` tem um grupo próprio (`role="group"` com classe `periodos`, linha 380, quatro botões de `PERIODS`, com `dia` para Hoje), `useState<Query>({ period: "mes" })` (linha 202), inputs De e Até de tipo `date` dentro do cartão `data-testid="finops-filtros"` (linhas 393 a 400, `period-from` e `period-to`), e `apply`/`custom` com `intervalo`. A rota `src/app/api/finops/route.ts` tem `q.get("period") || "mes"` (linha 15), e as rotas `src/app/api/finops/tarefas/route.ts` (linha 11) fazem o mesmo. A API recebe `period`, `from` e `to`: manter esses nomes na API, só trocar o padrão para `semana`.
- Tokenomics hoje: `src/app/tokenomics/page.tsx` tem um grupo próprio (linha 44 `PERIODOS` com Hoje, Semana, Mês, 6 meses; grupo em linha 181, classe `periodos`), usa `doEndereco` e `paraEndereco` e `pedido` com `periodo=intervalo&from&to`. A rota `src/app/api/tokenomics/camadas/route.ts` tem `q.get("periodo") || "mes"` (linha 15): o padrão do servidor é Mês e o da tela é Semana. Esta folha põe o servidor em Semana.
- Faixa do alto: `src/components/FactoryNoTopo.tsx` (`data-testid="faixa"`, classe `faixa`). Esta folha põe o grupo Período nela, do lado direito, em FinOps e Tokenomics, como em Factories. O filtro de factory da faixa não muda de regra.
- "Mais páginas" é `button.mais` com `popover` id `mais-paginas` (`src/components/MaisPaginas.tsx`, não editar). O grupo não pode cobri-lo.
- Textos: tudo que é novo do filtro já está em `src/i18n/periodo.json` (base). Não criar texto novo fora dela. Os textos que saem (De e Até da barra de FinOps) continuam no i18n para o painel.
- Testes: `tests/e2e/periodo-tela.ts` tem os nomes em pt, es e en (`NOMES`, `ORDEM`, `grupo`, `botao`, `personalizado`, `painel`, `campo`). Testes de FinOps com Mês como padrão (`tests/e2e/finops-filtros.spec.ts`, `tests/e2e/finops.spec.ts`) e a impressão digital dos campos de `tests/unit/finops-leve.spec.ts` mudam por causa da Semana padrão; atualizar só o que o padrão muda.

## Goal
FinOps e Tokenomics mostram o mesmo grupo Período da base na faixa do alto, com Semana como padrão nas telas e nas rotas, Personalizado com De e Até, e o intervalo no endereço (`periodo=intervalo&de&ate`) e na API (`from` e `to`). O De e Até da barra de FinOps sai.

## Behavior
- **B-1** — FinOps e Tokenomics mostram o grupo "Período" da base com os cinco botões nesta ordem: Hoje, Semana, Mês, 6 meses, Personalizado (es: Hoy, Semana, Mes, 6 meses, Personalizado; en: Today, Week, Month, 6 months, Custom). O grupo fica na faixa do alto, do lado direito. [pedido: "os mesmos botões Hoje, Semana, Mês, 6 meses e Personalizado"] [pedido: "O filtro de período no lado direito da faixa"]
- **B-2** — Sem período no endereço, FinOps e Tokenomics marcam Semana e pedem `periodo=semana` às rotas; as rotas `/api/finops`, `/api/finops/tarefas` e `/api/tokenomics/camadas` respondem Semana sem `periodo`. [pedido: "Abrir FinOps e Factories sem nada no endereço marca Semana."] [pedido: "Sem escolha, o período DEVE ser a semana, inclusive em FinOps e Factories."]
- **B-3** — Trocar o período põe `periodo=<chave>` no endereço, pede a API com esse período e recarregar mantém o período; a aba seguinte (ex.: Tokenomics pelo menu) recebe o mesmo período. [pedido: "valer na aba seguinte, ao recarregar e ao voltar"]
- **B-4** — Um intervalo válido aplicado põe `periodo=intervalo&de=aaaa-mm-dd&ate=aaaa-mm-dd` no endereço, manda `from` e `to` às rotas de FinOps e de Tokenomics (em todos os pedidos do intervalo), mostra o intervalo no botão e no escopo, e fecha o painel. [pedido: "um intervalo De e Até muda os dados"]
- **B-5** — Em FinOps, os campos De e Até saem da barra de filtros (`finops-filtros`): não há mais `period-from` nem `period-to` na barra. Erros do painel (data que não existe, De depois de Até, campo vazio) mostram o erro da base, desabilitam Aplicar e não mudam o endereço nem pedem o intervalo. [pedido: "data inválida ou invertida diz o erro e não muda nada"]
- **B-6** — Trocar o período em FinOps não muda os cartões de Planejada, Em andamento e Esperando de nenhuma outra tela (só a coluna Concluída do quadro segue o período; a regra fica em `periodo-base-d`). O período escolhido vale em FinOps e Tokenomics; um período que não existe no endereço mostra Semana com o aviso da base. [pedido: "o que você escolher vale em todas"]
- **B-7** — Na faixa, a 1248 × 790, o grupo Período cabe numa linha só de 40 px, com botões de 36 px (44 px até 600 px de largura) e não cobre o botão "Mais páginas": um clique nele abre o menu (teste de clique). [pedido: "O filtro de período no lado direito da faixa"]
- **B-8** — Os nomes do grupo, dos botões e do painel saem da tabela de textos, em pt, es e en; os ajudantes de teste (`tests/e2e/periodo-tela.ts`) batem com ela, e os testes de tela de FinOps e de Tokenomics rodam nas três línguas. [pedido: "Sim, construa"]

## Bordas
- entrada: intervalo com dia que não existe, De depois de Até, período fora da lista e letras no campo (eval_1 em `tests/unit/finops-periodo-rota.spec.ts`; eval_2 em `tests/e2e/periodo-finops.spec.ts` PFI-4 e `tests/e2e/periodo-tokenomics.spec.ts` PT-3).
- legado: `/api/finops` sem período agora é semana (eval_1); `?periodo=mes` segue igual (eval_1); `?periodo=ano` mostra Semana com aviso (eval_2 em PFI-5 e PT-5); `data-testid="period-<chave>"` de FinOps passa a ser `periodo-<chave>` do componente comum, e o antigo `period-from` / `period-to` sai (eval_2 em PFI-1 e finops-filtros).
- colisao: n/a — o endereço é do navegador e não há escrita concorrente; o filtro de factory da faixa não muda de regra e a regressão dele fica em `tests/e2e/faixa-da-factory.spec.ts`, fora deste eval.
- tempo: a semana começa na segunda pelo cálculo de `periodRange` (eval_1 em `tests/unit/finops-periodo-rota.spec.ts`, que usa `periodRange("semana", AGORA).label` e não um texto copiado); o intervalo De e Até inclui os dois dias (eval_1, com 2026-12-02 a 2026-12-02).
- falha: intervalo inválido na API é 400 (eval_1); se a API de FinOps ou de Tokenomics falhar com 500, a mensagem de erro atual segue — n/a — sem teste novo, por ser a mesma mensagem da base.
- real: textos em espanhol e inglês da tela e dos ajudantes (eval_2 em PFI-1 e PT-1 nas três línguas). A prévia com dado real é do supervisor, depois do merge; esta folha prova com respostas inventadas.

## Rótulos
- Personalizado
- Período
- Período do link inválido; mostrando Semana.

## Success Criteria

```bash
# eval_1: tipos e unidade (rotas de FinOps e Tokenomics, Semana padrão, intervalo, nomes pt/es/en); até 2 min
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 90 npx tsc --noEmit 2>&1 | tail -40 || return 1
  timeout 60 nice -n 10 npx vitest run tests/unit/finops-periodo-rota.spec.ts tests/unit/finops-leve.spec.ts tests/unit/periodo-tela-nomes.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: telas (e2e) de FinOps e Tokenomics; o build vem antes, e só o playwright usa a trava. Até 3 min no total.
# NENHUM timeout interno no comando playwright: o prazo fica no executor.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  timeout 300 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/periodo-finops.spec.ts tests/e2e/periodo-tokenomics.spec.ts tests/e2e/finops-filtros.spec.ts -g "PFI-|PT-|FI-" --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto; /api/finops e /api/tokenomics/camadas sem período são semana; /api/finops aceita intervalo com from e to e 400 nas entradas ruins; os nomes em pt, es e en batem com a tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-4, B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "grupo Período com os cinco botões em FinOps e Tokenomics, em pt, es e en; Semana padrão; intervalo no endereço e em from e to; sem De e Até na barra de FinOps; erros do painel; endereço e aba seguinte; faixa de 40 px numa linha com o clique em Mais páginas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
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
Medidas a confirmar pelo worker antes do primeiro ciclo (não medidas nesta preparação):
- `tests/unit/finops-periodo-rota.spec.ts` (novo): `expected 'mes' to equal 'semana'` no padrão da rota de FinOps.
- `tests/unit/finops-leve.spec.ts`: a impressão digital dos campos muda com o padrão Semana; atualizar só o que o padrão muda.
- E2E: PFI-1 e PT-1 falham por não haver grupo com cinco botões na faixa; PFI-1 também acha `period-from` e `period-to` ainda na barra.

## Papéis
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` (`git checkout -- <arquivo>`), apagar os de `creates_paths` e estacionar a folha com o contexto do que falhou.

## Observability Hooks
(none)

## Anti-Patterns
- copiar `src/components/Periodo.tsx`, `src/components/tokenomics/filtro.ts` ou `src/lib/period.ts` para as telas em vez de importar
- manter o grupo próprio de FinOps ou de Tokenomics ao lado do componente comum
- deixar Mês como padrão em qualquer ponto (rota de FinOps, rota de tarefas, rota de camadas, `useState` de FinOps)
- trocar o `data-testid` `periodo-<chave>` ou o nome do grupo "Período"
- trocar os nomes de parâmetro da API (`period`, `from`, `to`, `periodo`) sem o eval pedir
- usar `getByRole("status")` sozinho: o aviso de link inválido e o de intervalo não aplicado são `role="status"`; buscar pelo texto
- achar o link do menu pelo texto: buscar pelo `href`; em inglês De é "From"
- `timeout` interno no comando playwright (o prazo fica no executor)
- editar testes além dos listados em `tests` e em `touches_paths`, ou relaxar um teste para ele passar
- testes de finops-leve com impressão digital de campos novos sem mudar o padrão: cada campo que muda vira assert explícito
- rodar `npm run build` ou `playwright` sem `2>&1 | tail -40` (o erro tem de aparecer)

## Do-Not-Touch
- `src/components/Periodo.tsx` (reuse; mudar só com pergunta antes)
- `src/components/MaisPaginas.tsx`
- `src/components/tokenomics/filtro.ts`
- `src/lib/period.ts`
- `src/i18n/`
- `src/server/factories.ts`
- `config/prices.json`
- `tests/fixtures/`
- `tests/e2e/periodo-base.spec.ts` e `tests/e2e/dashboard-cena.ts` (da parte 1)
- `src/components/Factories.tsx` e `src/components/Desempenho.tsx` (partes 2 e 3)

## Decisões (coordenador)
- **Tamanho.** effort fica S; o aviso de 14 caminhos de escrita é aceito.
- **Altura dos botões.** Na faixa de 40 px, os botões têm 36 px; até 600 px de largura o alvo de toque é de 44 px (a 984 × 662 o da parte 1 segue a regra dela).
- **FactoryNoTopo.** Pode ser tocado para encaixar o grupo Período; o filtro de factory não muda de regra.
- **Testes.** Os três arquivos novos de teste (`tests/unit/finops-periodo-rota.spec.ts`, `tests/e2e/periodo-finops.spec.ts`, `tests/e2e/periodo-tokenomics.spec.ts`) estão escritos e devem ficar vermelhos na base. `tests/e2e/finops-filtros.spec.ts` foi ajustado (F-1 a F-3 pelo contrato novo).
- **Dependência.** PFI-2 e PT-6 dependem de `periodo-base-d` (B-10); se a parte 1 não tiver mergeado, falham por motivo de outra folha.

## Open Questions
(none)

Nota: `tests/unit/finops-periodo-rota.spec.ts` foi corrigido (a rota pode devolver promessa); o `tsc` não falha mais por ele.
