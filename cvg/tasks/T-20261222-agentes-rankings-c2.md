---
id: T-20261222-agentes-rankings-c2
title: "Rankings e detalhe do agente na aba Agentes (308, parte 3)"
titulo: "Rankings e detalhe (308)"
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
  - src/components/Agentes.tsx
  - src/lib/idioma.ts
creates_paths:
  - src/lib/rankings.ts
  - src/components/Rankings.tsx
  - src/components/AgenteDetalhe.tsx
  - src/components/agentes-rankings.css
  - src/i18n/agentes-rankings.json
source_note: "F18a agentes-rankings"
created: 2026-12-25T08:06:09Z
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
accepted_at: 2026-12-25T08:28:11Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Yolanda
signed_off_at: 2026-12-25T08:22:16Z
signed_off_sig: hmac-sha256-v3:705d1b9b:92bb1734d1cdb4bfce591c5518ea6d8e36b4bf3ad06cc26b238cf2decfa1db86
accepted_tier: 1
accepted_attempt_id: ed9a9d7c-a9e4-40f8-b032-5b7f1b59558b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:92bb1734d1cdb4bfce591c5518ea6d8e36b4bf3ad06cc26b238cf2decfa1db86
acceptance_record_digest: sha256:1413a479e97ae583091b93d07d7d3ba354ac1c5e98445fbf9097df6911ebc893
---
Papel: worker Lina | especialista-telas; leia a definição dela e atue como tal.

# Rankings e detalhe do agente na aba Agentes (308, parte 3)

## Pedido do dono
eu quero em algum lugar ter um ranking de agentes, com dados diversos. pode ficar numa aba dentro de ... junto de Performance e Ingestão. Quero saber quais agentes temos, lista ordenada com filtro que pegue até metadados. Quero saber quais papéis são mais chamados, ranking de supervisor com especialista tal, ranking de worker especialista tal , tokens processados, modelos usados, temperaturas, custos. tudo sobre nossos agentes

(dono, 24/12, perto das 21h20, chat do Professor.)

Pedido do Designer, dado pela supervisora em 25/12: o detalhe do agente é um diálogo; a 390 ocupa a largura; Esc e o botão Fechar (44 px ou mais) fecham e devolvem o foco ao nome que abriu.

Esta folha é a parte 3: os três rankings (papéis, supervisores por especialidade, workers por especialidade) e o detalhe do agente, na página `/agentes` que a parte 2 (`agentes-lista-c2`) cria. Não muda o menu.

## Dependência
Depende da lista (`agentes-lista-c2`, commit `db02fbe5`, branch `task/agentes-lista-c2`): `src/components/Agentes.tsx`, `src/lib/agentes.ts` e `src/i18n/agentes.json` vêm de lá, e esta folha roda sobre esse commit. A conta (`src/server/agentes.ts` e `GET /api/agentes`) já está no `painel-v1`: nenhuma rota nova, nenhuma linha nova em `ROTAS`.
Os testes da lista (`tests/e2e/agentes-lista.spec.ts`) são ajustados nesta folha: os seletores de tabela passam a ser escopados à região "Lista de agentes", porque a seção de rankings também tem tabelas. Nenhum teste da lista deixa de afirmar o que afirmava.

## Behavior
- **B-1** — Abaixo da lista (depois do total), `/agentes` tem uma região "Rankings" com título de nível 2 e a frase "Quem foi chamado mais, por papel e por especialidade.". São três tabelas, cada uma com legenda (caption) = título: "Papéis mais chamados", "Supervisores por especialidade", "Workers por especialidade". Colunas: Posição, Nome (botão que abre o detalhe, B-7), Chamadas, Tokens, Custo. Sem agente com chamada no período: "Nenhum agente chamado neste período." no lugar das tabelas. [pedido: "quais papéis são mais chamados, ranking de supervisor com especialista tal, ranking de worker especialista tal"]
- **B-2** — Papéis: uma linha por papel com chamadas > 0; o nome sai em maiúsculas (SUPERVISOR, WORKER, SUB-WORKER, AGENTE, JUIZ, pela `rotuloPapel`). A linha sem especialidade conta no papel dela (WORKER). Ordem: chamadas, maior primeiro; empate pela ordem do servidor. [pedido: "quais papéis são mais chamados"]
- **B-3** — Supervisores e workers: uma linha por especialidade com chamadas > 0, em posição 1, 2, 3… Ordem: chamadas, maior primeiro; empate pela ordem do servidor (a regra de desempate da lista, folha agentes-lista-c2). A linha sem especialidade fica só em "Workers por especialidade", no fim, sem posição ("sem posição"), e a tabela diz quantas execuções ela soma: "{n} execuções sem especialidade, sem posição". Não entra em "Supervisores por especialidade". [pedido: "ranking de supervisor com especialista tal, ranking de worker especialista tal"]
- **B-4** — Nunca chamado: agente com 0 chamadas não entra em nenhuma das três tabelas e não recebe posição; a seção diz "Fora dos rankings: {texto}", com "{n} nunca chamado" ou "{n} nunca chamados" (chaves já existentes da lista). [pedido: "tudo sobre nossos agentes"]
- **B-5** — Total bate com a lista: a soma de chamadas, tokens e custo da tabela "Papéis mais chamados" é o total das linhas mostradas pela lista (folha agentes-lista-c2), com a sem especialidade dentro e a chamada sem preço fora do custo. Conta (dados inventados em `tests/fixtures/agentes-rankings.ts`): chamadas workers 214 + 71 + 9 + 41 = 335, supervisores 30 + 30 = 60, total 395; tokens 132 + 15 + 2 + 1.100 + 560 + 300 = 2.109; custo 90 + 1 + 2 + 12 = 105 US$, com 101 chamadas sem preço (71 de workers e 30 de supervisor). Testes: RK-U3 e RK-1. (A-4) [pedido: "tokens processados"]
- **B-6** — Custo: `usd(nanoUsd, semPreco)` de `format.ts`, com "≈ US$ …". Custo nulo (nenhuma chamada com preço) mostra "sem dado", nunca zero nem "US$ 0"; custo parcial mostra "parcial ({n} sem dado)" (chave de `principal.json`). [pedido: "custos"]
- **B-7** — Detalhe: o nome de uma linha de ranking, ou o nome da lista (o botão do cabeçalho da linha, que a parte 2 deixou sem ação), abre um diálogo com o nome "Detalhe do agente {nome}". Conteúdo, com os dados da mesma linha: especialidade ("Especialidade"), papel · origem ("Origem"), chamadas, tarefas (número e título), tokens (entrada · saída · cache), custo, modelos e temperaturas (como a lista), tempo (mediana, depois p90, p99 e casos, como a lista), última vez, projetos e factories. Campo vazio segue a regra da lista: "nunca chamado" ou "sem dado", nunca zero. [pedido: "tudo sobre nossos agentes"]
- **B-8** — Diálogo: ao abrir, o foco vai para o diálogo; Esc e o botão "Fechar" fecham; o foco volta ao botão do nome que abriu. A 390 px o diálogo ocupa a largura da tela, com a rolagem vertical dentro dele, e o botão "Fechar" tem 44 px ou mais de largura e de altura. (Pedido do Designer, 25/12.) [pedido: "tudo sobre nossos agentes"]
- **B-9** — Três idiomas: os textos novos saem de `src/i18n/agentes-rankings.json` (as chaves da fixture `tests/fixtures/idioma/agentes-rankings.json`); os textos já existentes (Fechar, Chamadas, Tokens, Custo, Papel, Tarefas, Modelos, Temperaturas, Tempo mediano, Última vez, nunca chamado, sem dado, parcial) são reusados por `t()`, sem repetir a chave. Números por `format.ts` (`int`, `usd`); papel em maiúsculas nos três idiomas. Texto só em português em `Rankings.tsx` ou `AgenteDetalhe.tsx` não passa no teste de idioma. [pedido: "tudo sobre nossos agentes"]
- **B-10** — Larguras: a 390 px cada ranking continua tabela (Posição, Nome, Chamadas, Custo, com os tokens embaixo do nome) e a página não rola na horizontal; a 1272 px também não rola na horizontal com os três rankings na tela. [pedido: "tudo sobre nossos agentes"]

## Context
- Dados: `LinhaDoAgente` de `src/server/agentes.ts` (só `import type`, como na lista). A lista já recebe `{ rows, catalogoLido }` de `GET /api/agentes`; os rankings usam as mesmas linhas, sem nova busca.
- Funções: `tokensTotal` e `rotuloPapel` de `src/lib/agentes.ts` (lista). Nada de função nova de formatação.
- Ranking puro: `ranking(linhas, grupo)` em `src/lib/rankings.ts`, com `Grupo = "papel" | "supervisor" | "worker"`, `Item { chave, chamadas, tokens, nanoUsd, semPreco, posicao, linhas }` e `Ranking { itens, naoChamados, semEspecialidade }`. Tokens somados por `tokensTotal` (nulo se alguma linha for nula). Custo: soma das linhas com preço; nulo se nenhuma tiver preço; `semPreco` soma as chamadas sem preço. `chave` é o papel (`"worker"`) ou a especialidade; `null` só na linha sem especialidade (sem posição).
- Papel: `Papel` de `src/server/papeis.ts` (`supervisor`, `worker`, `sub-worker`, `agente`, `juiz`); minúsculas na conta, maiúsculas na tela.
- Formatação: `int`, `usd`, `minutos`, `dataCurta` de `src/components/format.ts`.
- Diálogo: `role="dialog"` e `aria-modal`; `Fechar` e Esc (padrão de `src/components/Detail.tsx`).
- Testes e2e da lista: `LISTA(page)` = `getByRole("region", { name: "Lista de agentes" })`; a seção de rankings é `getByRole("region", { name: "Rankings" })`.

## Ciclo anterior

- causa: Do-Not-Touch com rota entre crases
- correcao: linha sem crases; o código do c1 volta por repor-patch
- skill: task-spec

## Goal
Quem abre `/agentes` vê quais papéis são mais chamados e quais supervisores e workers mais trabalham, com chamadas, tokens e custo (com "sem dado" quando falta), e abre o detalhe de qualquer agente pela lista ou pelo ranking, pelo teclado e a 390 px, nos três idiomas.

## Mensagens esperadas na base (`task/agentes-lista-c2` = `db02fbe5`, com os testes desta folha)
- `tests/unit/agentes-rankings.spec.ts`: cai no import de `src/lib/rankings` (módulo não existe). Os 5 casos caem com essa mesma razão, e o `tsc` (eval_1) acusa o mesmo import.
- `tests/unit/idioma.spec.ts`: ID-1 cai porque `src/i18n/agentes-rankings.json` não existe; ID-4 cai porque `src/components/Rankings.tsx` (listado em `tests/fixtures/idioma/agentes-rankings.arquivos`) não existe. `idioma-principal.spec.ts` segue verde.
- `npm run build`: cai na base enquanto o unitário novo não compila, porque o `next build` confere os tipos de `tests/`. Por isso o e2e só roda com o código: com o unitário retirado do worktree de prova, LS-1 a LS-7 passam e RK-1 a RK-8 caem porque `/agentes` não tem a região "Rankings".
- `tests/e2e/agentes-lista.spec.ts`: LS-1 a LS-7 passam na base (verificado). A única mudança é o escopo dos seletores à região "Lista de agentes", com o nome do idioma em LS-5.

## Rótulos
Chaves novas em `src/i18n/agentes-rankings.json` (exatamente as da fixture `tests/fixtures/idioma/agentes-rankings.json`; não crie outras sem pedir): "Rankings", "Quem foi chamado mais, por papel e por especialidade.", "Papéis mais chamados", "Supervisores por especialidade", "Workers por especialidade", "Posição", "sem posição", "{texto}, sem posição", "Fora dos rankings: {texto}", "Nenhum agente chamado neste período.", "Detalhe do agente {nome}", "Especialidade", "Origem".
Reusadas, sem repetir a chave: "Fechar" (`fonte.json`), "Chamadas" (`principal.json`), "Tokens" (`finops.json`), "Custo" (`traces.json`), "Papel" (`finops.json`), "Tarefas" (`casca.json`), "Modelos", "Temperaturas", "Tempo mediano", "Última vez", "nunca chamado", "{n} nunca chamado", "{n} nunca chamados", "{n} execução sem especialidade", "{n} execuções sem especialidade", "⚠ sem especialidade", "sem dado", "parcial ({n} sem dado)", "equivalente em API, não cobrança" (todos em `agentes.json`, `principal.json` ou `fonte.json`).

## Bordas
- entrada: linha sem especialidade no ranking de workers, e supervisor sem preço (eval_1: RK-U2 e RK-U4; eval_2: RK-2 e RK-4)
- empate: dois supervisores com 30 chamadas, a ordem do servidor decide (eval_1: RK-U2; eval_2: RK-2)
- legado: agente nunca chamado fora dos três rankings (eval_1: RK-U5; eval_2: RK-3)
- colisao: o mesmo agente abre o mesmo detalhe pelo ranking e pela lista (eval_2: RK-5)
- tempo: n/a — os rankings não mostram tempo; a mediana fica no detalhe (B-7), e os casos de 1, 4 e 66 são da lista (LS-2)
- falha: n/a — sem conta a seção não aparece, e a falha do servidor já está coberta pela lista (LS-7); esta folha não muda a rota
- real: n/a — a soma de custo e tokens contra o FinOps do mesmo período é conferida na prévia, depois do merge, com cópia do banco; esta folha só prova com dados inventados (B-5)

## Onde mexer (arquivo e função)
1. `src/lib/rankings.ts` (novo): `ranking(linhas, grupo)` com os tipos `Grupo`, `Item` e `Ranking` (B-2 a B-6). Só importa o tipo de `src/server/agentes.ts` e `tokensTotal` de `src/lib/agentes.ts`.
2. `src/components/Rankings.tsx` (novo): `Rankings({ linhas, onAbrir })`; região "Rankings", as três tabelas com legenda, a nota de nunca chamado e a de sem especialidade; o nome de cada linha é botão e chama `onAbrir(linha, botao)` (B-1 a B-4, B-10).
3. `src/components/AgenteDetalhe.tsx` (novo): `AgenteDetalhe({ linha, origem, onFechar })`; diálogo com foco, Esc, botão Fechar de 44 px e foco devolvido a `origem` (B-7, B-8).
4. `src/components/agentes-rankings.css` (novo): tabelas dos rankings, diálogo a 390 px (largura da tela, rolagem interna) e botão Fechar; só `var(--color-...)` (B-8, B-10).
5. `src/i18n/agentes-rankings.json` (novo): as 13 chaves de `tests/fixtures/idioma/agentes-rankings.json`, com os mesmos valores (B-9).
6. `src/components/Agentes.tsx` (muda): renderiza `<Rankings>` depois do total; guarda o estado do detalhe (linha e botão de origem) e dá ação ao botão `agente-nome` da lista, que abre `<AgenteDetalhe>`. Nada mais da lista muda.
7. `src/lib/idioma.ts` (muda): importa `agentes-rankings.json` e o espalha em `TEXTOS`, como `agentes.json`.

## Armadilhas
- Não repita chave já existente (lista de reusadas acima): o teste de idioma acusa a repetição. Procure com `grep -rn '"<chave>"' src/i18n` antes de criar.
- A linha sem especialidade não tem posição nem número de ranking (B-3); não a numere para "completar" a tabela.
- Nunca chamado não aparece em ranking nenhum (B-4), nem como linha de zero.
- Ordem: chamadas maior primeiro, empate pela ordem do servidor. Não ordene por nome nem por custo (B-2, B-3).
- O foco do diálogo volta ao botão de origem, não ao corpo da página (B-8).
- Números: `usd()` e `int()` de `format.ts`; sem `toFixed` nem `toLocaleString` na mão.
- Cor: só token (`var(--color-...)`). Nenhum hex em `.tsx` ou `.ts` (V5 da lista).
- A função `ranking` não toca no DOM nem no React: é pura e testada em `tests/unit/agentes-rankings.spec.ts`.

## Success Criteria

```bash
# eval_1: tipos, as funções puras dos rankings, a lista (unidade) e os testes de idioma e estáticos; até 2 min no total
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 && timeout 80 npm run typecheck 2>&1 | tail -40 && timeout 40 npx vitest run tests/unit/agentes-rankings.spec.ts tests/unit/agentes-lista.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: a seção Rankings e o detalhe no navegador, com o site compilado antes; a lista (LS) segue no mesmo arquivo de ajuste de seletor; sem -g, porque o menu não muda nesta folha e os casos de menu já vermelhos no painel-v1 ficam fora
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && timeout 600 npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agentes-rankings.spec.ts tests/e2e/agentes-lista.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "os três rankings puros (papéis, supervisores, workers: ordem com empate, sem especialidade sem posição, nunca chamado fora, soma igual ao total, custo nulo e parcial), a lista (unidade), e os testes de idioma e estáticos (unidade e tipos)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5, B-6, B-9]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a seção Rankings e o detalhe no navegador: três tabelas com a conta, sem posição e nunca chamado fora, custo sem dado, detalhe com Esc e Fechar que devolvem o foco, 390 px com Fechar de 44 px, três idiomas, larguras sem rolagem horizontal; mais a lista (LS) com os seletores escopados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 25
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

## Do-Not-Touch
- `src/server/agentes.ts` e `src/app/api/agentes/route.ts` (conta, `painel-v1`)
- `src/server/respostas-worker.ts` (a rota a rota dos agentes já está em `ROTAS`)
- `src/lib/agentes.ts` (lista: só se importa; não muda `ordena`, `filtra`, `separa`, `tokensTotal`, `rotuloPapel`)
- `src/app/agentes/page.tsx` e `src/i18n/agentes.json` (lista)
- `src/components/MaisPaginas.tsx`, `src/components/ThemeButton.tsx` e `src/i18n/casca.json` (menu não muda nesta folha)
- `src/components/format.ts`, `src/components/data.ts`, `src/components/AoVivo.tsx` e `src/components/FactoryNoTopo.tsx` (reusados, sem mudança)
- `src/app/layout.tsx`, `src/components/Detail.tsx` (só como padrão de diálogo)
- `src/i18n/principal.json`, `src/i18n/finops.json`, `src/i18n/fonte.json`, `src/i18n/traces.json` e `src/i18n/listas.json` (chaves reusadas; não edite)
- `src/server/papeis.ts`, `src/server/metrics.ts`
- `config/prices.json` e `config/observatory.json`
- `tests/` (os testes entram no commit da supervisora, antes da assinatura)

## Papéis
- supervisor: Yolanda | agentspec:architect:genai-architect
- worker: Lina | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Open Questions
(none)
