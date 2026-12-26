---
id: T-20261222-bots-tela-c2
title: "Aba Bots, parte 2: a aba no menu e a tabela"
titulo: "Aba Bots: a tabela"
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
  - src/components/MaisPaginas.tsx
  - src/components/FactoryNoTopo.tsx
  - src/components/ThemeButton.tsx
  - src/i18n/casca.json
  - README.md
  - README.pt-BR.md
  - README.es.md
  - CLAUDE.md
creates_paths:
  - src/app/bots/page.tsx
  - src/components/Bots.tsx
  - src/components/bots.css
source_note: "F18a bots-tela"
created: 2026-12-26T08:55:42Z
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
accepted_at: 2026-12-26T09:28:58Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Bruno
signed_off_at: 2026-12-26T09:17:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:35b09dbd621a6399c58c67f7589fde0db5039670ba168ac26aed0004f5c67436
accepted_tier: 1
accepted_attempt_id: bdc2d305-6df6-4b1f-971f-bbc7c23148ea
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:35b09dbd621a6399c58c67f7589fde0db5039670ba168ac26aed0004f5c67436
acceptance_record_digest: sha256:2732862cc3c25a8b97db30048e055a67ec1c5ff7e8d94bc8174dabb71409010a
---
Papel: worker Caio | especialista-telas; leia a definição dele e atue como tal.

# Aba Bots, parte 2: a aba no menu e a tabela

## Pedido do dono
"No menu de 3 pontos, acima ou abaixo de 'agentes', aba 'Bots' com tudo: quais usamos, onde, como, tokens, custos, modelos." A conta já existe (`GET /api/bots`, `src/server/bots.ts`); esta folha só mostra. Desenho do Designer: cabeçalho igual ao das outras abas, quatro números e uma tabela por bot, que vira cartões em tela estreita. Barras por modelo e factory e o detalhe de um bot ficam para a parte 3: não faça.

## Behavior
- **B-1** — O menu de três pontos ganha "Bots" logo abaixo de Agentes, com ícone de traço e a frase "Quais bots usamos, onde, como e quanto custam."; o nome do botão passa a "Mais páginas: Desempenho, Ingestão, Agentes, Bots e Tipos de Tarefas" [pedido: "aba 'Bots'"]
- **B-2** — `/bots` tem o cabeçalho das outras abas: factory e Período na faixa, a pílula ao vivo na página, o título "Bots" [pedido: "No menu de 3 pontos, acima ou abaixo de 'agentes', aba 'Bots'"]
- **B-3** — Quatro números: bots em uso, sessões, tokens e custo ≈ (estimativa, com a parte sem preço dita) [pedido: "tokens, custos"]
- **B-4** — Tabela na ordem da rota (maior custo primeiro): Bot, Onde, Como, Modelos (nome em negrito), Tokens (entrada, saída, cache), Custo ≈ US$, Sessões, Última vez [pedido: "quais usamos, onde, como, tokens, custos, modelos"]
- **B-5** — Falta de dado é "sem dado", nunca 0; sem o cadastro, um aviso; sem bot no período, o estado vazio [pedido: "aba 'Bots' com tudo"]
- **B-6** — Abaixo de 900 px cada linha vira um cartão; em nenhuma largura há rolagem de lado nem nome cortado; claro e escuro; três idiomas [pedido: "aba 'Bots' com tudo"]

## Onde mexer (arquivo e função)
1. `src/components/MaisPaginas.tsx`: em `PAGINAS`, depois de Agentes: `{ nome: "Bots", href: "/bots", frase, tracos }`, numa linha só como as outras (um teste lê `nome: "…", href: "…"`). Troque os três textos "Mais páginas: …" (botão com e sem página, e o `aria-label` do cartão).
2. `src/app/bots/page.tsx` (novo): só monta `<Bots />`, como `src/app/tipos-de-tarefas/page.tsx`, sem `<main>` em volta (o `Bots` desenha o `<main className="page bots">`).
3. `src/components/FactoryNoTopo.tsx`: em `comPeriodo`, some `secao === "bots"`. `src/components/ThemeButton.tsx`: some `"/bots"` em `LEVAM_PERIODO`.
4. `src/components/Bots.tsx` (novo, `"use client"`), com `bots.css`:
   - `mostraTitulo("Bots")` de `useCaminho`, como em `TiposDeTarefas`.
   - Pedido: `/api/bots?period=<p>` com `p` = `usePeriodo().escolha.p` (de `FactoryNoTopo`); no intervalo, `from` e `to` de `escolha.de` e `escolha.ate`; depois `factory` de `useFactory()`, quando houver. A ordem é `period`, `from`, `to`, `factory`. `useLiveCalmo(30_000)` e `useBusca`, sem `trocando`; `Estado` para carregando, erro e vazio; `<div className="ao-cab"><AoVivo dados={certo} /></div>`.
   - Aviso `<p className="bots-aviso">` quando `orcaLido` é `false`. Uma linha diz "Custo é estimativa em equivalente de API, não é cobrança."
   - Resumo `<dl className="bots-resumo">` (ou lista), um item por número com `data-numero="bots|sessoes|tokens|custo"`: bots em uso = linhas com `proprio.sessoes > 0` ou `proprio.chamadasModelo > 0` (`int`); sessões = `total.proprio.sessoes`; tokens = soma das cinco categorias não nulas de `total.proprio.tokens`; custo = `usd(total.proprio.nanoUsd, total.proprio.semPreco)`. Com `total.proprio.sessoes` e `chamadasModelo` zero, sessões é "sem dado"; `tokens` nulo é "sem dado". Rótulos: "Bots em uso", "Sessões", "Tokens", "Custo ≈ US$".
   - Tabela dentro de `<div className="bots-lista">`: `thead th[data-col]`, `tbody tr[data-bot="<nome>"]`, o nome em `th scope="row"`, as células em `td data-col="onde|como|modelos|tokens|custo|sessoes|ultima"` com `data-rotulo={t(...)}`. Só o gasto próprio (`proprio`); `chamou` fica para a parte 3.
   - onde: cada item de `onde`: projeto, `int(agentes)` e, se `inferidos > 0`, `contagem(inferidos, "{n} inferido", "{n} inferidos")`. Todos os projetos.
   - como: as três primeiras `ferramentas` (nome e `int(chamadas)`), `t("mais {n}", …)` com as que sobram e, se há tarefas, `contagem(tarefas.length, "{n} tarefa", "{n} tarefas")`.
   - modelos: um `<b>{modeloCurto(modelo)}</b>` por modelo com nome.
   - tokens: três partes, "entrada", "saída" e "cache" (`cacheRead + cacheWriteShort + cacheWriteLong`, só as que têm dado); parte sem dado é "sem dado"; `tokens` nulo, a célula inteira é "sem dado".
   - custo `usd(nanoUsd, semPreco)`; sessões: "sem dado" se `sessoes` e `chamadasModelo` são zero, senão `int`; última vez `dataCurta`.
   - Célula sem nada (onde vazio; sem ferramenta e sem tarefa; sem modelo com nome) tem exatamente o texto "sem dado".
   - Números só pelas funções de `src/components/format.ts`; nada de `toLocaleString` nem `Intl`.
5. `bots.css`: só tokens de cor (`var(--…)`); sem `text-overflow`; `overflow-wrap: anywhere` nas células (há nome de ferramenta com 46 letras). A partir de 900 px é tabela (cabe em 901 sem rolar: `table-layout: fixed`). Abaixo de 900 px: `thead` fora da vista, `tr` e `td` em bloco, um cartão por bot, o rótulo pelo `td::before { content: attr(data-rotulo) }`. Modelos em `font-weight: 700`.
6. `src/i18n/casca.json`: os textos novos, iguais a `tests/fixtures/idioma/bots.json`, sem repetir chave de outro arquivo; os dois "Mais páginas: …" trocam para os de `tests/fixtures/idioma/casca.json`. Não crie outro JSON.
7. `README.md`, `README.pt-BR.md`, `README.es.md`: na seção das telas, a linha de **Bots** (mesmo nome nos três), depois de Agentes. `CLAUDE.md`: a linha `bots` na tabela "Páginas de `src/app`".

## Armadilhas
- São 11 arquivos; o teto é 12. Não crie `src/lib` nem outro JSON.
- O período desta tela é o do endereço (`periodo=`), e a rota pede `period=`.
- Arquivo de tela novo já está em `tests/fixtures/idioma/bots.arquivos`: texto solto nele reprova.
- Não mexa em `tests/`, em `src/server` nem em `src/app/api`.

## Context
Testes já no repositório. Novos: `tests/unit/bots-tela.spec.ts` (BU-1 a BU-4), `tests/e2e/bots-tela.spec.ts` (BTL-1 a BTL-5), `tests/fixtures/idioma/bots.json` e `bots.arquivos`. Ajustados porque contam o menu: `agentes-lista`, `casca`, `endereco`, `menu-390`, `menu-da-barra`, `nome-na-aba`, `r1-abas`, `tipos-tela`, `visual-geral` (e2e) e `tests/fixtures/idioma/casca.json`.

Já vermelhos no `painel-v1` antes desta folha (medido em 26/12, 16 casos; não são desta folha e ficam fora do eval): `barra-e-menu` A-5 (dois), BO-2, BO-3; `menu-390` MN-1; `menu-da-barra` A-3, A-7 (quatro), BORDA colisao e falha; `r1-abas` R1A-3; `tipos-tela` TT-15; `visual-geral` V4 e V9.

## Ciclo anterior

- causa: a tabela de endereco.spec não tinha a linha de /bots
- correcao: linha acrescentada no teste
- skill: factory-licoes

## Goal
O dono abre os três pontos, clica em Bots e vê quais bots usa, onde, como, com que modelos, quantos tokens e quanto custou.

## Mensagens esperadas na base
- BU-1: a lista do menu sem `/bots`; BU-2 a BU-4: arquivo que falta; BTL-1 a BTL-5: o link, a tabela e o resumo não existem (404).

## Rótulos
- Mais páginas: Desempenho, Ingestão, Agentes e Tipos de Tarefas

## Bordas
- entrada: factory e período no endereço vão para o pedido (tests/e2e/bots-tela.spec.ts, eval_2)
- legado: sem o cadastro do Orca, aviso (tests/e2e/bots-tela.spec.ts, eval_2)
- colisao: nome de ferramenta longo a 390 px não cria rolagem (tests/e2e/bots-tela.spec.ts, eval_2)
- tempo: última vez no fuso de São Paulo (tests/e2e/bots-tela.spec.ts, eval_2)
- falha: bot sem nada, sem preço e sem cache escrito dizem "sem dado", nunca 0 (tests/e2e/bots-tela.spec.ts, eval_2)
- real: n/a — o repositório é público e o teste usa resposta inventada; a tela é olhada com o banco real na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos, o menu, a página, os textos e as varreduras do repositório
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/bots-tela.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts tests/unit/docs.spec.ts tests/unit/tipos-tela.spec.ts tests/unit/endereco.spec.ts 2>&1 | tail -40
}
# eval_2: a tela no navegador, o menu e as contagens de cartões
eval_2() { cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/bots-tela.spec.ts tests/e2e/agentes-lista.spec.ts tests/e2e/menu-da-barra.spec.ts -g "BTL-|LS-1|A-1|A-2|A-4|A-6" 2>&1 | tail -40; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o menu, a página, os textos nos três idiomas e os README (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-6]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "a tela com resposta inventada: números, tabela, cartões, sem dado, idiomas e o menu (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
- supervisor: Bruno | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Nina | agentspec:python:code-reviewer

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
