---
id: T-20261222-periodo-tarefas-agile-d
title: "Período igual em Tarefas e Agile, semana por padrão"
titulo: "Período igual em Tarefas e Agile"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-periodo-base-d, T-20261222-periodo-factories-desempenho-c2]
supersedes: (none)

touches_paths:
  - src/components/Tarefas.tsx
  - src/components/tarefas.css
  - src/components/Agile.tsx
  - src/components/agile.css
  - src/components/QuadroAgile.tsx
  - src/components/FactoryNoTopo.tsx
  - src/components/Periodo.tsx
  - src/components/periodo.css
  - tests/e2e/lista-de-tarefas.spec.ts
creates_paths:
  - tests/e2e/periodo-tarefas-agile.spec.ts
  - tests/unit/tarefas-periodo.spec.ts
source_note: "item 243 v10, parte 4 (periodo-tarefas-agile); a parte 1 é periodo-base-d e a parte 2 é periodo-factories-desempenho"
created: 2026-12-25T21:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "periodo-base-d e periodo-factories-desempenho mergeados (o grupo comum e o grupo na faixa existem)"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
accepted: true
signed_off: true
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-25T22:34:25Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c1afa05621f201874dc6a86c4be8aa654781a8d98d857c185090e0372f3e320d
accepted_by: leochalhoub
accepted_at: 2026-12-25T22:47:36Z
accepted_tier: 1
accepted_attempt_id: 5ef2a73f-9860-48c0-b188-a5172fa87972
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c1afa05621f201874dc6a86c4be8aa654781a8d98d857c185090e0372f3e320d
acceptance_record_digest: sha256:d5cd9e5b6a5ab47247b82c4c511d2a95a70dd4e136a501e0d9fd374c98694e47
---

Papel: worker Nina | especialista-telas. Leia a definição dela e atue como tal.

# Período igual em Tarefas e Agile, semana por padrão

## Pedido do dono
- "Sim, construa"
- "O filtro de período fica igual em todas as abas, com datas à escolha, e o que você escolher vale em todas." (spec v10, objetivo)
- "Escolher em Tarefas, ir para Execuções e recarregar mantém o período." (spec v10, A-3)
- "Trocar o período não muda os cartões de Planejada, Em andamento e Esperando." (spec v10, A-5)
- "Só a coluna Concluída segue o período; as outras mostram o agora." (spec v10, R-5, texto da amostra)
- "Sim, construa" (P2, aprovação da amostra periodo-em-todas.html)

## Context
- Desenho: `~/.local/share/agent-observatory-specs/amostras/periodo-em-todas.html`. Na amostra, Agile mostra "As histórias pedidas e concluídas no período, e os pontos de cada épico." (filtra pelo período); Tarefas mostra "Quais tarefas aparecem: as que tiveram atividade no período, da factory da faixa."; no Quadro Kanban só a coluna Concluída segue o período (texto: "Concluída segue o período; as outras mostram o agora.").
- Componente comum: `src/components/Periodo.tsx` (props `escolhido`, `intervalo`, `linkInvalido`, `onEscolhe`, `onAplica`; `data-testid="periodo-<chave>"`, `periodo-intervalo`, painel `role="dialog"`, aviso `role="status"`). Reusar; não copiar. O CSS dos botões precisa ser importado por `Periodo.tsx` para dar 44 px de toque a 390 px.
- Endereço e intervalo: `src/components/tokenomics/filtro.ts` (`doEndereco`, `paraEndereco`, `INICIO` = semana) e `src/lib/period.ts` (`periodRange`, `lePeriodo`). Reusar.
- Tarefas hoje: `src/components/Tarefas.tsx` lê `?periodo=` (linha 129) e tem um `<select id="filtro-periodo">` com `label` "Período" (linha 269 em diante). Esse select sai; o grupo da faixa passa a valer (Semana sem período no endereço).
- Agile hoje: `src/components/Agile.tsx` não tem seletor de período; a lista usa `textoDoPeriodo`. O grupo da faixa passa a filtrar a lista pelas histórias pedidas e concluídas no período.
- Quadro: `src/components/QuadroAgile.tsx` mostra as colunas; só a coluna Concluída segue o período. As colunas Planejada, Em andamento e Esperando não mudam com o intervalo.
- Faixa: `src/components/FactoryNoTopo.tsx` (`data-testid="faixa"`). O grupo Período fica do lado direito, como em Factories e Desempenho. O filtro de factory da faixa não muda de regra.
- Textos: tudo que é novo já está em `src/i18n/periodo.json` (base). Não criar texto novo fora dela.

## Goal
Tarefas e Agile mostram o mesmo grupo Período da faixa, com Semana como padrão, Personalizado com De e Até, o intervalo no endereço (`periodo=intervalo&de&ate`), e o período escolhido segue para a aba seguinte. Em Agile e no quadro, só a coluna Concluída segue o período.

## Behavior
- **B-1** — Tarefas e Agile mostram o grupo "Período" da faixa com os cinco botões nesta ordem: Hoje, Semana, Mês, 6 meses, Personalizado (es: Hoy, Semana, Mes, 6 meses, Personalizado; en: Today, Week, Month, 6 months, Custom). O select antigo "Período" de Tarefas sai. [pedido: "Sim, construa"]
- **B-2** — Sem período no endereço, Tarefas e Agile marcam Semana e não usam Mês como padrão. [pedido: "Sim, construa"]
- **B-3** — Trocar o período põe `periodo=<chave>` no endereço, recarregar mantém o período, e a escolha segue para Execuções e de volta para Tarefas. [pedido: "Sim, construa"]
- **B-4** — Um intervalo válido aplicado põe `periodo=intervalo&de=aaaa-mm-dd&ate=aaaa-mm-dd` no endereço, filtra a lista de Tarefas e de Agile pelo intervalo (os dois dias inclusive) e mostra o intervalo no botão. [pedido: "Sim, construa"]
- **B-5** — Erros do painel em Tarefas e Agile: data que não existe, De depois de Até e campo vazio mostram o erro da base, desabilitam Aplicar e não mudam o endereço nem a lista. [pedido: "Sim, construa"]
- **B-6** — No quadro de Agile, só a coluna Concluída muda com o período; Planejada, Em andamento e Esperando ficam iguais ao trocar o período (teste de contagem antes e depois). [pedido: "Sim, construa"]
- **B-7** — Na faixa, a 1248 × 790, o grupo Período cabe numa linha e não cobre o botão "Mais páginas" (teste de clique). [pedido: "Sim, construa"]
- **B-8** — Os nomes do grupo, dos botões e do painel saem da tabela de textos, em pt, es e en, e os testes de tela rodam nas três línguas. [pedido: "Sim, construa"]

## Bordas
- entrada: intervalo com dia que não existe, De depois de Até, período fora da lista (eval_1 em `tests/unit/tarefas-periodo.spec.ts`; eval_2 em `tests/e2e/periodo-tarefas-agile.spec.ts`).
- legado: `?periodo=mes` segue igual; `?periodo=ano` mostra Semana com o aviso "Período do link inválido; mostrando Semana." (eval_2).
- colisao: n/a — o endereço é do navegador e não há escrita concorrente; o filtro de factory da faixa não muda de regra.
- tempo: a semana começa na segunda pelo cálculo de `periodRange` (eval_1, usa `periodRange("semana", AGORA).label`, sem texto copiado); o intervalo inclui os dois dias (eval_1, 2026-12-02 a 2026-12-02).
- falha: n/a — sem teste novo; a falha da API de Tarefas ou de Agile segue a mensagem atual, a mesma da base.
- real: n/a — a prévia com dado real é do supervisor, depois do merge; esta folha prova com respostas inventadas (eval_2 nas três línguas).

## Rótulos
- Personalizado
- Período
- Período do link inválido; mostrando Semana.

## Success Criteria

```bash
# eval_1: tipos e unidade (filtro de Tarefas e Agile, datas, semana padrão e nomes); até 2 min
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 90 npx tsc --noEmit 2>&1 | tail -40 || return 1
  timeout 60 nice -n 10 npx vitest run tests/unit/tarefas-periodo.spec.ts tests/unit/periodo-tela-nomes.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: telas (e2e) de Tarefas e Agile; o build vem antes; o playwright roda sem timeout interno e usa a trava.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  timeout 300 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto; Tarefas e Agile aceitam o intervalo; semana é o padrão; os nomes em pt, es e en batem com a tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-4, B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "grupo Período com os cinco botões em Tarefas e Agile, em pt, es e en; Semana padrão; intervalo no endereço e na lista; erros do painel; só Concluída segue no quadro; faixa de 40 px numa linha com o clique em Mais páginas; sem o select antigo de Tarefas"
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
- manter o select "Período" de Tarefas ao lado do grupo da faixa
- trocar o `data-testid` `periodo-<chave>` ou o nome do grupo "Período"
- deixar o intervalo mudar Planejada, Em andamento ou Esperando
- deixar Mês como padrão em qualquer ponto
- criar texto novo fora de `src/i18n/periodo.json`
- relaxar um teste para ele passar; `getByRole("status")` sozinho; seletor de link do menu que não seja por href; o contador de traces é `.count`; em inglês "De" é "From"
- `timeout` interno no comando playwright

## Do-Not-Touch
- `src/components/MaisPaginas.tsx`
- `src/components/tokenomics/filtro.ts`
- `src/lib/period.ts`
- `src/components/Quadro.tsx` (o quadro do Dashboard)
- `src/i18n/`
- `tests/fixtures/`
- `tests/e2e/periodo-base.spec.ts` e `tests/e2e/periodo-factories.spec.ts` (partes 1 e 2)

## Open Questions
- **Tamanho.** Effort S admite no máximo dois caminhos únicos na tabela de tamanhos. Esta folha tem oito fora de `tests/` (dentro do limite de 12) e cinco em `tests/` (13 no total). `taskspec validate` vai dizer se passa; se não, dividir em Tarefas e Agile.
- **Papel do worker.** O pedido cita "Tais" como worker; a regra da folha põe Nina | especialista-telas. Esta folha usa Nina; confirmar.
- **Testes a conferir.** `tests/e2e/agile-quadro.spec.ts`, `tests/e2e/tarefas-lista.spec.ts` e `tests/unit` que citem o select ou o padrão de Tarefas precisam ser conferidos com `git grep` antes do bind; só entram em `touches_paths` os que mudam.
- **Texto do quadro.** "Concluída segue o período; as outras mostram o agora." está na amostra, não em `src/i18n/periodo.json`. Se não estiver na base, a folha para antes de criar texto novo.
- **Dependência.** B-3 (Tarefas para Execuções) depende da base; B-7 depende da faixa da parte 2.
- **Testes não rodados aqui.** Sem build neste worktree; o vermelho do e2e fica para o laço.
