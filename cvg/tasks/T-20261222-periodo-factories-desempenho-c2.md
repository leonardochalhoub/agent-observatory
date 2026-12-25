---
id: T-20261222-periodo-factories-desempenho-c2
title: "Factories e Desempenho com o mesmo período, com Personalizado"
titulo: "Período igual em Factories e Desempenho"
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
  - src/components/Factories.tsx
  - src/components/factories.css
  - src/components/Desempenho.tsx
  - src/components/desempenho.css
  - src/components/FactoryNoTopo.tsx
  - src/components/periodo.css
  - src/app/api/factories/route.ts
  - src/app/api/desempenho/route.ts
  - src/server/desempenho.ts
creates_paths: []
source_note: "item 243 v10, parte 2 (periodo-factories-desempenho); a parte 1 é periodo-base-d, já verde"
created: 2026-12-25T19:00:00Z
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
signed_off_at: 2026-12-25T20:48:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b01279a29c9d5fdb6e09b7442666f92e40198c02a67755e9618b80858b7d9f92
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T21:28:27Z
accepted_tier: 1
accepted_attempt_id: 9c55ec5b-1b89-4102-b9f4-883c74b0c7ac
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b01279a29c9d5fdb6e09b7442666f92e40198c02a67755e9618b80858b7d9f92
acceptance_record_digest: sha256:fb508cc7f91df19b9fc2a671714f1b37085a5a2dff9c1234e97525df76ea0336
---

Papel: worker Nina | especialista-telas. Leia a definição dela e atue como tal.

# Factories e Desempenho com o mesmo período, com Personalizado

## Pedido do dono
- "os mesmos botões Hoje, Semana, Mês, 6 meses e Personalizado" (spec v10, R-1: as nove abas com período).
- "Abrir FinOps e Factories sem nada no endereço marca Semana." (spec v10, A-2; R-2 diz "Sem escolha, o período DEVE ser a semana, inclusive em FinOps e Factories").
- "valer na aba seguinte, ao recarregar e ao voltar" (spec v10, R-3).
- "um intervalo De e Até muda os dados" (spec v10, A-1).
- "data inválida ou invertida diz o erro e não muda nada" (spec v10, A-1).
- "o que você escolher vale em todas" (spec v10, objetivo).
- "O filtro de período no lado direito da faixa" (spec v10, escopo dentro, a lista das abas).
- "Sim, construa" (P2, aprovação da amostra periodo-em-todas.html, que traz os textos em pt, es e en).
- Esta folha é a parte 2 de 5 do item 243 v10: Factories (lista e página de uma factory) e Desempenho. A parte 1 (`periodo-base-d`) já é o componente comum (`src/components/Periodo.tsx`), o endereço e o Dashboard, e está verde.

## Context
- O componente comum já existe e não se copia: `src/components/Periodo.tsx` (props `escolhido`, `intervalo`, `linkInvalido`, `onEscolhe`, `onAplica`), com `data-testid="periodo-<chave>"`, `periodo-intervalo`, o painel `role="dialog"` e o aviso `role="status"`. Reusar; não editar a não ser para ganhar um parâmetro, e nesse caso parar e perguntar.
- Endereço e intervalo: `src/components/tokenomics/filtro.ts` (`doEndereco`, `paraEndereco`, `INICIO` = semana) e `src/lib/period.ts` (`periodRange`, com `intervalo` e `custom`). Reusar.
- Factories hoje: `src/components/Factories.tsx` tem um grupo próprio (classe `factory-periodos`, quatro botões de `lib/period`), `lePeriodo(...) ?? "mes"` nas duas telas (lista e página de uma factory) e `qs` que omite `mes` (`periodo === "mes" ? "" : ...`). A rota `src/app/api/factories/route.ts` tem `q.get("periodo") || "mes"`, e já aceita `periodo=intervalo` com `from` e `to` (via `intervaloDoPedido`, de `src/server/factories.ts`).
- Desempenho hoje: `src/components/Desempenho.tsx` tem um grupo próprio (classe `periodos`, linhas 739 em diante) e o padrão do cliente é `mes` (`?? "mes"`, linha 628), embora a rota `src/app/api/desempenho/route.ts` já use `semana` quando não há período. A rota aceita só `dia|semana|mes|6meses` (`PERIODOS` de `src/server/dashboard.ts`), e `desempenho(db, { periodo, factory }, agora)` em `src/server/desempenho.ts` chama `periodRange(filtro.periodo, agora)` sem intervalo.
- A faixa do alto é `src/components/FactoryNoTopo.tsx` (`data-testid="faixa"`). Esta folha põe o grupo Período nela, do lado direito, em Factories e Desempenho (e na página de uma factory). O filtro de factory da faixa não muda de regra.
- "Mais páginas" é `button.mais` com `popover` id `mais-paginas` (`src/components/MaisPaginas.tsx`, não editar). O link de Desempenho no menu leva o período pela base (B-10 de `periodo-base-d`).
- Textos: tudo que é novo do filtro já está em `src/i18n/periodo.json` (base). Não criar texto novo fora dela.
- Testes: `tests/e2e/periodo-tela.ts` tem os nomes em pt, es e en (`NOMES`, `ORDEM`, `grupo`, `botao`, `personalizado`, `painel`, `campo`); `tests/unit/periodo-tela-nomes.spec.ts` confere esses nomes com a tabela de textos.

## Ciclo anterior

- causa: eval_2 cortava o playwright em 60 s e a rodada leva mais de 70 s; três seletores de teste errados
- correcao: prazo de 240 s e seletores corrigidos; o código do primeiro ciclo estava certo
- skill: o prazo de cada comando do eval sai do tempo medido

## Goal
Factories (lista e página de uma factory) e Desempenho mostram o mesmo grupo Período da base, com Semana como padrão, Personalizado com De e Até, o intervalo no endereço (`periodo=intervalo&de&ate`) e na API (`from` e `to`), e o período que a pessoa escolhe segue para a aba seguinte.

## Behavior
- **B-1** — Factories (lista e página de uma factory) e Desempenho mostram o grupo "Período" da base com os cinco botões nesta ordem: Hoje, Semana, Mês, 6 meses, Personalizado (es: Hoy, Semana, Mes, 6 meses, Personalizado; en: Today, Week, Month, 6 months, Custom). O grupo fica na faixa do alto, do lado direito. [pedido: "os mesmos botões Hoje, Semana, Mês, 6 meses e Personalizado"] [pedido: "O filtro de período no lado direito da faixa"]
- **B-2** — Sem período no endereço, Factories e Desempenho marcam Semana e pedem `periodo=semana`. Factories deixa de usar Mês como padrão (rota e cliente); Desempenho deixa de usar Mês no cliente. [pedido: "Abrir FinOps e Factories sem nada no endereço marca Semana."]
- **B-3** — Trocar o período põe `periodo=<chave>` no endereço, pede a API com esse período e segue para a página de uma factory e de volta; recarregar mantém o período. Em Desempenho, Mês escolhido em Factories segue pelo menu. [pedido: "valer na aba seguinte, ao recarregar e ao voltar"]
- **B-4** — Um intervalo válido aplicado põe `periodo=intervalo&de=aaaa-mm-dd&ate=aaaa-mm-dd` no endereço, manda `from` e `to` a `/api/factories` e a `/api/desempenho` (em todos os pedidos do intervalo, inclusive a conta da faixa), mostra o intervalo no botão e no escopo, e fecha o painel. [pedido: "um intervalo De e Até muda os dados"]
- **B-5** — Erros do painel em Factories e em Desempenho: data que não existe, De depois de Até e campo vazio mostram o erro da base, desabilitam Aplicar e não mudam o endereço nem pedem o intervalo. [pedido: "data inválida ou invertida diz o erro e não muda nada"]
- **B-6** — O período escolhido vale em todas as telas desta folha: a escolha em Factories aparece em Desempenho pelo menu, e um período que não existe no endereço mostra Semana com o aviso da base. [pedido: "o que você escolher vale em todas"]
- **B-7** — Na faixa, a 1248 × 790, o grupo Período cabe em 40 px de altura numa linha só, e não cobre o botão "Mais páginas": um clique nele abre o menu (teste de clique). [pedido: "O filtro de período no lado direito da faixa"]
- **B-8** — Os nomes do grupo, dos botões e do painel saem da tabela de textos, em pt, es e en; os ajudantes de teste (`tests/e2e/periodo-tela.ts`) batem com ela, e os testes de tela rodam nas três línguas. [pedido: "Sim, construa"]

## Bordas
- entrada: intervalo com dia que não existe, From depois de To, período fora da lista e letras no campo (eval_1 em `tests/unit/desempenho-rota.spec.ts` R-3 e R-5, e `tests/unit/factories.spec.ts` FD-7; eval_2 em `tests/e2e/periodo-factories.spec.ts` PF-4 e `tests/e2e/periodo-desempenho.spec.ts` PD-3).
- legado: `/api/factories` sem período agora é semana (FD-7; eval_1), `?periodo=mes` segue igual (eval_1 FD-7), `?periodo=ano` mostra Semana com aviso (eval_2 em `tests/e2e/periodo-factories.spec.ts` PF-5 e `tests/e2e/factories.spec.ts` FT-5), e `data-testid="periodo-<chave>"` não muda (eval_2 em `tests/e2e/desempenho-tela.spec.ts` DT-1 e FT-5).
- colisao: n/a — o endereço é do navegador e não há escrita concorrente; o filtro de factory da faixa não muda de regra e a regressão dele fica em `tests/e2e/faixa-da-factory.spec.ts`, fora deste eval.
- tempo: a semana começa na segunda pelo cálculo de `periodRange` (eval_1 em `tests/unit/factories.spec.ts` FD-7, que usa `periodRange("semana", AGORA).label` e não um texto copiado); o intervalo De e Até inclui os dois dias (eval_1 em `tests/unit/desempenho-rota.spec.ts` R-5, com 2026-12-02 a 2026-12-02; eval_2 em PF-3).
- falha: intervalo inválido na API é 400 (eval_1, R-5); se a API de Factories ou de Desempenho falhar com 500, a mensagem de erro atual segue — n/a — sem teste novo, por ser a mesma mensagem da base.
- real: textos em espanhol e inglês da tela e dos ajudantes (eval_1 em `tests/unit/periodo-tela-nomes.spec.ts` NT-1; eval_2 em PF-1 e PD-1 nas três línguas). A prévia com dado real é do supervisor, depois do merge; esta folha prova com respostas inventadas.

## Rótulos
- Personalizado
- Período
- Período do link inválido; mostrando Semana.

## Success Criteria

```bash
# eval_1: tipos e unidade (rotas, servidor, nomes e a semana padrão); até 2 min (tsc ~30 s, vitest ~3 s)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 90 npx tsc --noEmit 2>&1 | tail -40 || return 1
  timeout 60 nice -n 10 npx vitest run tests/unit/desempenho-rota.spec.ts tests/unit/factories.spec.ts tests/unit/periodo-tela-nomes.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: telas (e2e) de Factories e Desempenho; o build vem antes, e só o playwright usa a trava. Até 3 min no total.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  timeout 120 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock timeout 240 npx playwright test tests/e2e/periodo-factories.spec.ts tests/e2e/periodo-desempenho.spec.ts tests/e2e/factories.spec.ts tests/e2e/desempenho-tela.spec.ts -g "PF-|PD-|FT-5|DT-1" --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto; /api/desempenho aceita intervalo com from e to e 400 nas entradas ruins; /api/factories sem período é semana; os nomes em pt, es e en batem com a tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-4, B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "grupo Período com os cinco botões em Factories (lista e página de uma factory) e Desempenho, em pt, es e en; Semana padrão; intervalo no endereço e em from e to; erros do painel; endereço e aba seguinte; faixa de 40 px numa linha com o clique em Mais páginas"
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
Medidas nesta preparação, em `b69fba03` com `node_modules` deste worktree:
- `tests/unit/desempenho-rota.spec.ts` R-5: `intervalo aceito: expected 400 to be 200` (a rota ainda não aceita intervalo).
- `tests/unit/factories.spec.ts` FD-7: `expected { chave: 'mes', …(1) } to deeply equal { chave: 'semana', …(1) }` (o padrão ainda é mês).
- `tests/unit/periodo-tela-nomes.spec.ts` NT-1 e NT-2: passam na base (os textos já estão nas tabelas).
- `npx tsc --noEmit`: passa na base (27 s).
- E2E, não rodado aqui (sem build): previsto PF-1 e PD-1 falham por não haver o grupo com cinco botões (Factories tem quatro, sem Personalizado, e Desempenho tem o grupo fora da faixa); PD-4 por não haver grupo na faixa; FT-5 e DT-1 pela semana padrão; PD-5 pelo link de Mês sem período.

## Papéis
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` (`git checkout -- <arquivo>`), apagar os de `creates_paths` e estacionar a folha com o contexto do que falhou.

## Observability Hooks
(none)

## Anti-Patterns
- copiar `src/components/Periodo.tsx`, `src/lib/period.ts` ou `src/components/tokenomics/filtro.ts` para as telas em vez de importar
- manter o grupo próprio de Factories ou de Desempenho ao lado do componente comum
- trocar o `data-testid` `periodo-<chave>` ou o nome do grupo "Período"
- deixar o intervalo mudar a coluna ou o cartão que não é do período (Planejada, Em andamento, Esperando, Com erro)
- deixar Mês como padrão em qualquer ponto (rota de Factories, cliente de Desempenho, `qs` de Factories)
- criar texto novo fora de `src/i18n/periodo.json` para o que já existe (Período, Hoje, Semana, Mês, 6 meses, De, Até)
- editar testes além dos listados em `tests` e em `touches_paths`, ou relaxar um teste para ele passar
- rodar `npm run build` ou `playwright` sem `2>&1 | tail -40` (o erro tem de aparecer)

## Do-Not-Touch
- `src/components/Periodo.tsx` (reuse; mudar só com pergunta antes)
- `src/components/MaisPaginas.tsx`
- `src/components/tokenomics/filtro.ts`
- `src/lib/period.ts`
- `src/server/quadro.ts`
- `src/app/api/quadro/route.ts`
- `src/components/Quadro.tsx`
- `src/components/factory-no-topo.css`
- `src/components/ThemeButton.tsx`
- `src/i18n/`
- `src/server/factories.ts` (só a leitura de `intervaloDoPedido`, sem mudar)
- `config/prices.json`
- `tests/fixtures/`
- `tests/e2e/periodo-base.spec.ts` e `tests/e2e/dashboard-cena.ts` (da parte 1)

## Open Questions
- **Tamanho.** A tabela de tamanhos põe effort S em no máximo dois caminhos únicos; esta folha tem nove fora de `tests/` e oito de teste (17 no total), e o pedido é S com no máximo 12 fora de `tests/`. O `taskspec validate` vai dizer se isso passa. Se não passar, a saída é dividir em duas folhas (Factories; Desempenho e faixa) ou o dono aceitar o aviso. Não resolvo sozinho.
- **Faixa ou cabeçalho.** O spec pede o filtro "no lado direito da faixa" para as nove abas. A parte 1 pôs o grupo no cabeçalho do Dashboard. Esta folha põe em Factories e Desempenho na faixa; o Dashboard fica no cabeçalho até a faixa ser decidida para todas. Confirmar com o dono antes do bind.
- **Altura: 40 px contra 44 px de toque.** A parte 1 (B-11) pede 44 px de altura por botão a 984 × 662. Esta folha pede 40 px numa linha para a faixa a 1248. Entre as duas, a faixa a 984 px fica com 44 px e pode cobrir a faixa (que é de 40 px). Decidir antes de assinar.
- **FactoryNoTopo.** A base listou `FactoryNoTopo.tsx` como não mexer, porque o filtro de factory já está no ar. Esta folha precisa de um espaço na faixa para o grupo; a mudança é só de encaixe, sem tocar no filtro de factory. Se o dono preferir outro caminho, a folha para aqui.
- **"Sim, construa" como citação dos textos.** É a aprovação da amostra, que traz os textos em pt, es e en. Se o dono quiser uma citação própria para o i18n, trocar em B-8.
- **Dependência.** PD-5 (Mês segue para Desempenho pelo menu) depende do B-10 de `periodo-base-d`. Se a parte 1 não tiver mergeado, PD-5 falha por motivo de outra folha.
- **Testes de tela não rodados aqui.** Sem build neste worktree. O vermelho do e2e fica para o laço (eval_2), com a previsão acima.
