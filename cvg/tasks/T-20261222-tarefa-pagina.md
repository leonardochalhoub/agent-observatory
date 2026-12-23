---
id: T-20261222-tarefa-pagina
title: "A página da tarefa mostra a arquitetura primeiro e explica quando não há nenhuma"
titulo: "Página da tarefa: arquitetura primeiro"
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
  - src/app/tarefas/[numero]/page.tsx
  - src/components/Graph.tsx
  - src/app/globals.css
  - tests/e2e/arquitetura-da-tarefa.spec.ts
creates_paths:
  - src/lib/tarefa.ts
  - src/components/TextoDoItem.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - tests/unit/tarefa-texto.spec.ts
  - tests/e2e/tarefa-pagina.spec.ts
source_note: "F18a tarefa-pagina"
created: 2026-12-23T02:07:41Z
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
accepted_at: 2026-12-23T02:39:48Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tarefa-texto.spec.ts
    - tests/e2e/tarefa-pagina.spec.ts
    - tests/e2e/arquitetura-da-tarefa.spec.ts
signed_off: true
signed_off_by: supervisor:Tereza
signed_off_at: 2026-12-23T02:08:54Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3b3ea96b3dae23a999ac56f2189634b7eded053d6dbb3b5d7b3cc451652d5ae6
accepted_tier: 1
accepted_attempt_id: a1404f67-b74e-4ab6-b191-d6c67a194ca7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3b3ea96b3dae23a999ac56f2189634b7eded053d6dbb3b5d7b3cc451652d5ae6
acceptance_record_digest: sha256:c75d596a3992d767672b5e919aca2bd3f2c123420d77d5c6bf95a12c8cff2320
---
Papel: worker Caio | especialista-telas; leia a definição dela e atue como tal.

# A página da tarefa mostra a arquitetura primeiro e explica quando ainda não há nenhuma

## Pedido do dono
"essa tela para essa tarefa, parece que falta dados sem motivo. não inicia arquitetura, nada?" (22/12, 21h15, em `/tarefas/197`). E "Precisa de ajuste" (22/12, 21h, sobre a página da tarefa).

## Behavior
- **B-1** — **Topo**, numa linha: o link "← Tarefas", o título inteiro no `h1` (22/28 px, nunca cortado) e a pílula do estado, `data-testid="tarefa-estado"`: ◌ Planejada, ● Em andamento, ◐ Esperando você, ◐ Esperando, ✓ Concluída, – Cancelada, ? Estado desconhecido. O ícone é `aria-hidden`; nunca aparece o código em inglês [pedido: "Precisa de ajuste"]
- **B-2** — **Faixa de números**, `ul[data-testid="tarefa-faixa"]` com altura mínima de 40 px, um `li` por item, nesta ordem: bot; dia em que foi criada (`dd/mm/aaaa`); tempo; custo; tokens; link "N execuções" (`data-testid="tarefa-execucoes"`, para `/?tarefa=<n>`). O que não tem valor não aparece: sem chamadas, não há tempo, custo nem tokens; sem execução, não há link. Com chamadas e sem preço: "custo não calculado" [pedido: "parece que falta dados sem motivo"]
- **B-3** — **Um despacho:** a arquitetura vem direto, sem cabeçalho nem nome repetido. A 1248×790 a barra dela começa em y ≤ 190 e a área tem 560 px ou mais. O custo aparece uma vez só fora do grafo [pedido: "não inicia arquitetura, nada?"]
- **B-4** — **Dois ou mais:** um grupo por despacho, `section[data-testid="despacho"]` com `<details open>`: todos começam abertos. Primeiro quem está em andamento ou esperando, depois do mais recente para o mais antigo. O `summary` (`data-testid="despacho-cabecalho"`, 44 px) traz "1 de 3" (classe `ordem`: a ordem em que os supervisores começaram), a marca "agora" (classe `agora`, só em quem está vivo), o nome no `h2`, a pílula `despacho-estado` e o custo `despacho-total` (some quando não há valor) [pedido: "Precisa de ajuste"]
- **B-5** — O link "Execução →" (`data-testid="despacho-execucao"`, `/?run=<id do supervisor>`) fica fora do `summary` e antes dele no DOM: abrir a execução não recolhe o grupo, e o Tab passa pelos dois. "Expandir tudo" e "Recolher tudo" ficam no fim da faixa, só com dois ou mais despachos [pedido: "Precisa de ajuste"]
- **B-6** — **Nome do despacho:** a Orca corta o título em 80 letras e repete o da tarefa. Se o título é só o da tarefa (inteiro ou cortado com "..."), o nome é "Supervisor chamado às 22:29", ou "Supervisor chamado em 21/12 às 22:29" em outro dia; se é "<tarefa> · parte", o nome é a parte, com maiúscula; senão, é o próprio título [pedido: "Precisa de ajuste"]
- **B-7** — **Nenhum despacho:** no lugar da arquitetura, `section[data-testid="tarefa-espera"]` tracejada, com 96 px ou mais: a situação ("Na fila desde 21:13"), "A arquitetura aparece aqui quando o supervisor for chamado." quando ainda pode mudar, e o resumo já aberto. Sem barra de arquitetura, sem zeros [pedido: "não inicia arquitetura, nada?"]
- **B-8** — **Resumo** embaixo, `section[data-testid="tarefa-resumo"]`: 2 linhas e o botão "Ler tudo", que abre no lugar e vira "Ler menos", com `aria-expanded` e o foco nele. O botão só existe quando há mais texto do que cabe. Resumo igual ao título não aparece. `**negrito**`, `` `código` ``, listas com "-", listas numeradas e títulos com "#" aparecem formatados: nunca há "**" na tela [pedido: "parece que falta dados sem motivo"]
- **B-9** — **Ao vivo:** com a página aberta, um aviso do servidor busca os dados de novo, no máximo uma vez a cada 10 s, e o supervisor novo aparece sozinho. O aviso não cancela nem atrasa a primeira carga; uma falha não apaga o que já se vê; o grupo que a pessoa recolheu continua recolhido [pedido: "não inicia arquitetura, nada?"]
- **B-10** — Saem da página: o bloco do pedido (repetia o título), a tabela "Execuções desta tarefa" e a tabela de passos embaixo de cada grafo (ela continua na página da execução). A 984 e a 390 px nada rola de lado [pedido: "Precisa de ajuste"]

## Onde mexer (arquivo e função)
- `src/lib/tarefa.ts` (novo, funções puras; `tests/unit/tarefa-texto.spec.ts` fixa nomes, parâmetros e textos): `estadoDaTarefa`, `desde`, `semSupervisor`, `vivo`, `ordemDosDespachos`, `nomeDoDespacho`, `pedacos`, `blocos`
- `src/components/TextoDoItem.tsx` (novo): `TextoDoItem({ texto, aberto = false })`; a caixa é `div.texto-item[data-testid="texto-item"]`, sempre por elementos do React (nunca `dangerouslySetInnerHTML`). Meça a sobra com `scrollHeight > clientHeight + 1` num `useLayoutEffect` com `ResizeObserver`
- `src/components/Graph.tsx`: propriedade nova `passos = true` no `Graph`; `{passos && <Spans run={run} />}`. Só isso
- `src/app/tarefas/[numero]/page.tsx`: a página. Mantenha como estão hoje: 404 ("Tarefa não encontrada"), o detalhe ao lado (`Detail`), o link `abrir-trace` da raiz, o grafo que abre sozinho no celular, `despacho-motivo`, `despacho-parado-ha` e a borda tracejada do parado
- `src/app/tarefas/[numero]/tarefa.css` (novo, importado pela página): todo o estilo da página
- `src/app/globals.css`: saem as 14 linhas da página da tarefa (do comentário "página da tarefa (/tarefas/<n>)" até `[data-testid="tarefa-execucoes"] a`). As linhas da aba Tarefas, logo acima, são de outra folha: não mexa nelas

`useArquitetura` (na página) tem dois efeitos separados. O primeiro, por `numero` e por "Tentar de novo", faz a carga inicial. O segundo, por `useLive()`, espera até completar 10 s desde a última busca, com `setTimeout`, e troca os dados sem passar por "carregando". Um efeito só para os dois é o defeito que o B-9 proíbe.

## O desenho (só em `tarefa.css`)
| Peça | Medidas |
|---|---|
| Pílula e itens da faixa | 28 px de altura, `padding: 0 10px`, borda de 1 px, raio 999 px, 13 px |
| Cor da pílula | `data-cor` com o código do estado: `criado`, `andamento`, `esperando`, `ocioso`, `concluido`, `falhou`, `sem-resultado`, `sem-sinal`. Borda no tom do estado e texto no tom `-t` (`--criado`/`--criado-t`, `--run-t`, `--espera`/`--espera-t`, `--ocioso`, `--ok`, `--erro`, `--semres`, `--semsin`): são variáveis que já existem |
| Faixa | `margin: 4px 0`; "Expandir tudo" e "Recolher tudo" com 32 px, encostados à direita |
| Grupo | `position: relative`, 12 px entre grupos, 4 px depois da faixa, borda de 1 px e `--radius-md`; o grafo vai de borda a borda |
| Cabeçalho | `min-height: 44px`, `padding: 2px 112px 2px 12px`, seta ▾ aberta e ▸ fechada; nome 14/19 px, peso 600, inteiro |
| "Execução →" | `position: absolute; z-index: 1; top: 6px; right: 8px`, 32 px de altura |
| Bloco sem despacho | `padding: 12px 16px`, raio 12 px, borda tracejada na cor do estado, linhas de 14/20 px |
| Texto do resumo | até `80ch`, 14/20 px; fechado, `max-height: 40px; overflow: hidden` |
| Abaixo de 900 px | alvos de 44 px; o `h1` desce para uma linha só dele; somem os botões de expandir e os tokens; o nome do grupo desce para a linha de baixo |

Nenhuma cor fixa em `.tsx`, nenhuma animação nem transição. `title` da faixa: tempo, "Do primeiro início ao último fim dos agentes desta tarefa"; custo, "Equivalente em API, inclusive os despachos parados"; tokens, o número inteiro.

## Context
Os testes já estão no repositório: `tests/unit/tarefa-texto.spec.ts` (TT-1 a TT-7), `tests/e2e/tarefa-pagina.spec.ts` (TP-1 a TP-7) e o migrado `tests/e2e/arquitetura-da-tarefa.spec.ts` (AT-1 a AT-6). Nenhum dado, rota de API ou total muda: `Arquitetura` e `DespachoArquitetura`, de `src/server/tarefas.ts`, já trazem tudo.

## Goal
Quem abre uma tarefa vê a arquitetura dela sem rolar. Se ainda não há arquitetura, lê em uma frase por quê e o que vai aparecer.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/tarefa-texto.spec.ts`: `Failed to resolve import` ou `Cannot find module` de `src/lib/tarefa` (arquivo novo)
- `tests/e2e/tarefa-pagina.spec.ts`, 7 falham: TP-1 topo da arquitetura `Expected: <= 190`, `Received: 459.71875`; TP-2 `toHaveCount` 3, recebido 0; TP-3 `tarefa-espera` não encontrado; TP-4 e TP-6 (984 e 390) `texto-item` e `tarefa-faixa` não encontrados; TP-5 `Expected: > 0`, `Received: 0`. TP-7 (contraste) já passa e é guarda
- `tests/e2e/arquitetura-da-tarefa.spec.ts`: AT-1 a AT-4 falham (`tarefa-estado`, `tarefa-faixa` e `despacho-execucao` não encontrados; "2 execuções" contra a tabela antiga). AT-5 e AT-6 já passam

## Rótulos
- texto novo: `Expandir tudo`, `Recolher tudo`, `Execução →`, `agora`, `Resumo`, `Ler tudo`, `Ler menos`, `Na fila desde …`, `A arquitetura aparece aqui quando o supervisor for chamado.`
- texto que sai: `Pedido do dono`, `Execuções desta tarefa`

## Bordas
- entrada: resumo vazio, igual ao título, com marca sem par ou com quebra de linha do Windows (tests/unit/tarefa-texto.spec.ts, eval_1)
- legado: estado desconhecido e despacho sem conversa continuam legíveis (tests/e2e/arquitetura-da-tarefa.spec.ts, eval_2)
- colisao: vários despachos com o mesmo título cortado ganham a hora (tests/unit/tarefa-texto.spec.ts, eval_1)
- tempo: aviso ao vivo antes da primeira resposta e vários avisos em 10 s (tests/e2e/tarefa-pagina.spec.ts, eval_2)
- falha: a API que falha na atualização não apaga a tela; na primeira carga há "Tentar de novo" (tests/e2e/tarefa-pagina.spec.ts, eval_2)
- real: `/tarefas/168` e `/tarefas/197` na prévia a 1248×790 depois do merge (tests/e2e/tarefa-pagina.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, os textos da tarefa e a ordem dos despachos
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/tarefa-texto.spec.ts && npm run typecheck && npx vitest run tests/unit/tarefa-texto.spec.ts; }
# eval_2: só os casos de tela que a folha cria ou muda
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/tarefa-pagina.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-pagina.spec.ts tests/e2e/arquitetura-da-tarefa.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "estado, situação, ordem, nome do despacho e formatação do resumo (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "arquitetura no topo, grupos abertos, tarefa na fila, resumo e atualização ao vivo (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 120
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
- supervisor: Tereza | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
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
