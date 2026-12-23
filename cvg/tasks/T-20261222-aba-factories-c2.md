---
id: T-20261222-aba-factories-c2
title: "A aba Factories"
titulo: "Aba Factories"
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
  - src/components/ThemeButton.tsx
  - src/components/data.ts
  - src/app/globals.css
creates_paths:
  - src/lib/factories.ts
  - src/components/Factories.tsx
  - src/components/factories.css
  - src/app/factories/page.tsx
  - src/app/factories/[id]/page.tsx
source_note: "F18a aba-factories"
created: 2026-12-23T02:54:06Z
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
accepted_at: 2026-12-23T03:30:44Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Joana
signed_off_at: 2026-12-23T03:09:51Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c65b213cad8ffe7ff99969b01b64f08b6ce91a1e015992a292adf0c31e21836f
accepted_tier: 1
accepted_attempt_id: e56c6102-10a6-4ad4-b54a-c228941b4674
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c65b213cad8ffe7ff99969b01b64f08b6ce91a1e015992a292adf0c31e21836f
acceptance_record_digest: sha256:b3dfee8e42d3b39fa768f06f0a89226f2b24aee729d4dd6c28bb16c4f6002dbe
---
Papel: worker Elisa | especialista-telas; leia a definição dela e atue como tal.

# A aba Factories: quem trabalha agora, em quê e quanto custou

## Pedido do dono
"Uma aba para Factories. De alguma forma, uma factory precisa declarar que é a Factory TAL NOME, e isso pode ser agrupado no UI com uma aba" (22/12). E: "você não criou a aba Factories" (21h03); "dentro de uma factory eu posso ter tasks, que terão execuções com traces e spans. quero acesso fácil a esses caminhos" (21h05).

## Behavior
- **B-1** — **A aba.** "Factories" é a primeira da barra (`ABAS`), marcada em `/factories` e em `/factories/<id>`. As seis cabem numa linha a 390 px (letra de 13 px) e a 360 px (12 px), sem a página rolar de lado [pedido: "Uma aba para Factories"]
- **B-2** — **A lista, `/factories`:** um cartão por factory, na ordem que o servidor manda. Nome, selo do estado, resumo numa linha, uma frase do que acontece agora com o link da tarefa, quatro números (em andamento, esperando você, concluídas, execuções) e o custo com os tokens [pedido: "uma factory precisa declarar que é a Factory TAL NOME"]
- **B-3** — **A faixa do alto** soma tudo, com o que não é de nenhuma: "N de M" trabalhando agora, tarefas em andamento, esperando você e o custo do período. O que não é de nenhuma factory fica numa linha tracejada só, no fim, e abre `/factories/sem-factory` [pedido: "isso pode ser agrupado"]
- **B-4** — **Caminho curto:** o cartão inteiro abre a factory (o nome é o link, e o `::after` dele cobre o cartão; vale o Enter); o nome da tarefa, por cima, abre `/tarefas/<n>` [pedido: "quero acesso fácil a esses caminhos"]
- **B-5** — **A página da factory, `/factories/<id>`:** link de volta, nome e selo, resumo, o bloco "Agora", a faixa de números e as tarefas: dez à vista, "Ver as N tarefas" mostra todas, cada uma com link, selo, data e execuções. "Sem factory" não tem selo nem "Agora": tem "De onde vem", com as partes [pedido: "dentro de uma factory eu posso ter tasks"]
- **B-6** — **O período** (Dia, Semana, Mês, 6 meses) começa no mês, fica na URL (`?periodo=`) e vai junto da lista para a factory e de volta. Valor desconhecido vale o mês [pedido: "Uma aba para Factories"]
- **B-7** — **Nunca "sem dado" nem zero inventado.** Sem execução: "nenhum gasto". Sem preço: "custo não calculado". Parte sem preço: o custo e, depois, "N chamadas sem custo calculado". Carregando, erro com "Tentar de novo", nenhuma factory declarada, factory desconhecida e avisos do arquivo têm cada um a sua mensagem [pedido: "Uma aba para Factories"]
- **B-8** — **Ao vivo, com calma:** uma rajada de avisos vira um pedido só a cada 15 s, e o último nunca se perde [pedido: "Uma aba para Factories"]
- **B-9** — Contraste e alvos passam nos dois temas; os cartões da mesma linha têm a mesma altura; três colunas a 1248 px, duas a 984 px, uma a 390 px [pedido: "Uma aba para Factories"]

## Onde mexer (arquivo e função)
- `src/lib/factories.ts` (novo, funções puras; `tests/unit/factories-tela.spec.ts` fixa nomes e resultados): os tipos da resposta e `haQuanto`, `seloDaFactory`, `seloDaTarefa`, `contagem`, `emOrdem`, `plural`
- `src/components/Factories.tsx` (novo): `ListaDeFactories` e `PaginaDaFactory({ id })`. Usa `useBusca` (`data.ts`), `Estado` (`Estado.tsx`: `carregando`, `erro`, `vazio`) e `int`, `usd`, `dataCurta` (`format.ts`). Chame `usd` sem o segundo argumento: com ele o texto sai "sem dado"
- `src/components/factories.css` (novo, importado por `Factories.tsx`): todo o estilo da aba
- `src/app/factories/page.tsx` e `src/app/factories/[id]/page.tsx` (novos): um `<main>` com o componente. `params` é uma `Promise`
- `src/components/ThemeButton.tsx`: só a lista `ABAS`
- `src/components/data.ts`: `useLiveCalmo(ms)`, irmã de `useLive()`, sobre o mesmo `assina`; nada mais muda
- `src/app/globals.css`: só o tamanho das abas abaixo de 600 px e abaixo de 380 px

**A URL do período:** `window.history.replaceState(null, "", url)`. Com `window.history.state` no primeiro argumento, o Next ignora a troca e a tela não muda.

## A resposta de `/api/factories?periodo=` (outra folha entrega; os testes daqui a imitam)
`{ periodo: { chave, rotulo }, avisos: string[], factories: Factory[], sem: Factory }`. `Factory`: `id, nome, resumo, repos, estado ("trabalhando" | "esperando-voce" | "parada" | "sem-registro"), agentesAgora, ultimaAtividade, execucoes, nanoUsd | null, semPreco, tokens | null, tarefas[{ numero, titulo, estado, atualizadaEm, execucoes, agora }], partes[{ nome, execucoes, nanoUsd, semPreco, tokens }]`.

## Marcas que os testes procuram (`data-testid`)
`periodo-<chave>` (com `aria-pressed`, num grupo "Período"); `factory-lista`, `factory-cartao` (com `data-estado`), `factory-link`, `factory-estado`, `factory-agora`, `factory-custo`; `factory-faixa` (um `dl`, cada número num `div` com `dd` e `dt`); `factory-sem`; `factory-avisos` (`role="alert"`); na página, `factory-partes` (lista), `factory-tarefas`, `factory-tarefa`, `factory-tarefa-estado`, `factory-todas`. O bloco "Agora" é uma `section` com `aria-label="Agora"`.

## O que o texto diz
| Situação | Frase de agora |
|---|---|
| trabalhando, com tarefa | "3 agentes em <tarefa>", e "e mais 1 tarefa" quando há outras |
| trabalhando, sem tarefa | "1 agente em conversa, sem tarefa ligada" |
| esperando você | "Espera a sua resposta em <tarefa>" |
| parada | "Última atividade em dd/mm hh:mm" |
| sem registro | "Nenhum agente dela apareceu no painel ainda" |

Selos: ● Trabalhando agora, ◐ Esperando você, ○ Parada há 3 dias, – Ainda sem registro; nas tarefas, os mesmos da aba Tarefas. O símbolo é `aria-hidden`. Avisos de vazio: "Nenhuma factory declarada ainda. Uma factory se declara no arquivo factories.yaml, na ferramenta da Factory.", "Esta factory não está no arquivo factories.yaml." (com o link "Ver todas as factories") e "Nenhuma tarefa ligada a ela ainda."

## O desenho (só em `factories.css`; direção do bot Designer, 22/12)
| Peça | Medidas |
|---|---|
| Cartões | grade `repeat(auto-fill, minmax(min(100%, 340px), 1fr))`, vão de 12 px; fundo `--color-subtle`, borda de 1 px `--color-border`, `--radius-lg`, 14 × 16 px por dentro |
| Trabalhando ou esperando você | borda esquerda de 4 px na cor do estado: `--run-t` ou `--espera`; nada pisca nem se move |
| Selo | 12/20 px, peso 500, raio 999 px, `padding: 0 7px`, uma linha só; fundo `--color-subtle` também no cabeçalho (no tema claro a cor do estado sobre o fundo da página não chega a 4,5:1). Texto: `--run-t`, `--espera-t`, `--criado-t`, `--ok-t`, `--semres-t`; parada, `--color-muted` |
| Nome da factory | 15/22 px, peso 600; foco visível no cartão inteiro (`outline` de 2 px no `::after`) |
| Resumo | 13/18 px, `--color-muted`, uma linha com reticências; inteiro na página |
| Frase de agora | 13/18 px, até duas linhas, `min-height: 36px` na lista |
| Números do cartão | 16/22 px, peso 600, com o nome em 12/16 px; na faixa do alto, 20/26 px |
| Sem factory | borda tracejada, exatamente 56 px de altura a 1248 px |
| Linha de tarefa | grade `minmax(0, 1fr) auto 190px`, 40 px; abaixo de 600 px, o título ocupa a linha toda, com 44 px |
| Botões | 32 px de altura; 44 px abaixo de 900 px |

Nenhuma letra menor que 12 px, nenhuma cor fixa em `.tsx` ou `.ts`, nenhuma animação nem transição.

## Context
Os testes já estão no repositório: `tests/unit/factories-tela.spec.ts` (FL-1 a FL-3), `tests/e2e/factories.spec.ts` (FT-1 a FT-10, com a resposta da API imitada) e, com a aba nova na lista, `casca`, `menu-390`, `traces-tabela`, `lista-de-tarefas` e `visual-geral`. Nesta base `/api/factories` ainda não existe: outra folha, ao mesmo tempo, cria `src/server/factories.ts` e a rota. Não crie nada em `src/server` nem em `src/app/api`.

## Ciclo anterior

- causa: dois testes liam a tela antes de a lista chegar (FT-5 e FT-9)
- correcao: os dois esperam o pedido e os cartões
- skill: factory-licoes: teste não lê na hora o que chega depois

## Goal
Quem abre a aba vê, em um olhar, quais factories trabalham agora, quais esperam por ele e quanto cada uma custou, e chega à tarefa com um clique.

## Mensagens esperadas na base (medidas antes do bind)
- typecheck: `tests/unit/factories-tela.spec.ts: error TS2307: Cannot find module '../../src/lib/factories'`; os 3 do arquivo: `exporta seloDaFactory: expected 'undefined' to be 'function'`
- `tests/e2e/factories.spec.ts`: os 10 falham; `/factories` ainda não existe (`element(s) not found`, `toHaveText(expected) failed`)
- `casca` (C1, C2 e C7) e `menu-390` (MN-1 e MN-3) falham só onde listam as abas; os outros 5 dos dois arquivos passam

## Rótulos
- texto novo: `Factories`, `trabalhando agora`, `esperando você`, `Sem factory`, `De onde vem`, `Agora`, `Ver as N tarefas`

## Bordas
- entrada: período desconhecido, factory que não existe, resposta sem nenhuma factory (tests/e2e/factories.spec.ts, eval_2)
- legado: as outras abas e a barra continuam iguais, com uma aba a mais (tests/e2e/casca.spec.ts, eval_2)
- colisao: rajada de avisos ao vivo vira um pedido só (tests/e2e/factories.spec.ts, eval_2)
- tempo: "há 47 h" e, a partir de 48 h, dias (tests/unit/factories-tela.spec.ts, eval_1)
- falha: a API que falha mostra "Tentar de novo" e volta (tests/e2e/factories.spec.ts, eval_2)
- real: `/factories` na prévia a 1248×790 no escuro e a 984×662 no claro, depois do merge das duas folhas (tests/e2e/factories.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: tipos e o que a tela diz com a resposta
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/factories-tela.spec.ts && npm run typecheck && npx vitest run tests/unit/factories-tela.spec.ts; }
# eval_2: só os casos de tela que a folha cria ou muda
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/factories.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/factories.spec.ts tests/e2e/casca.spec.ts tests/e2e/menu-390.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "selos, tempo em palavras, ordem e contagem (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-5, B-7]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "a aba, a lista, a página, o período, os estados vazios, ao vivo e o desenho (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 140
retry_policy:
  max_iterations: 3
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
- supervisor: Joana | agentspec:architect:genai-architect
- worker: Elisa | especialista-telas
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
