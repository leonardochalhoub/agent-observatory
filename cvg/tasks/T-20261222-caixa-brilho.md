---
id: T-20261222-caixa-brilho
title: "Cada caixa da arquitetura com o brilho do seu estado"
titulo: "Brilho de cada estado"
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
  - src/components/Graph.tsx
  - src/components/Balao.tsx
  - src/app/globals.css
  - tests/e2e/grafo.spec.ts
  - tests/e2e/grafo-status.spec.ts
  - tests/e2e/face-no.spec.ts
  - tests/e2e/grafo-face.spec.ts
  - tests/e2e/grafo-layout.spec.ts
  - tests/e2e/grafo-arestas.spec.ts
creates_paths:
  - src/lib/caixa.ts
  - tests/unit/caixa-estado.spec.ts
  - tests/e2e/caixa-brilho.spec.ts
source_note: "F18a caixa-brilho"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-23T00:28:24Z
evidence_refs: []

tests:
  paths:
    - tests/unit/caixa-estado.spec.ts
    - tests/e2e/caixa-brilho.spec.ts
    - tests/e2e/grafo-status.spec.ts
    - tests/e2e/face-no.spec.ts
    - tests/e2e/grafo-face.spec.ts
    - tests/e2e/grafo-layout.spec.ts
    - tests/e2e/grafo.spec.ts
    - tests/e2e/grafo-arestas.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T23:10:32Z
signed_off_sig: hmac-sha256-v3:705d1b9b:151fb4854e37a97b9ddb3b4f0a05f50735d19a6a278b1a92348287f3147bb7d3
accepted_tier: 1
accepted_attempt_id: 2e459cfd-2140-4c44-bb13-b1daad74ab98
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:151fb4854e37a97b9ddb3b4f0a05f50735d19a6a278b1a92348287f3147bb7d3
acceptance_record_digest: sha256:81f0b9c50577861c7b6e2ed1e92f6322fde5ee868b7441684657149c29293798
---
Papel: worker Fio | especialista-telas; leia a definição dela e atue como tal.

# Cada caixa da arquitetura com o brilho do seu estado

## Pedido do dono
"deve ter brilho de uma cor para ocioso, outro para em andamento, outro para finalizado com sucesso etc. cada status uma leitura visual clara" (22/12). E: "site não está com novo layout e marcações nas runs como pedi antes" (22/12, 14:47).

## Behavior
- **B-1** — Cada caixa do grafo leva o estado em três canais: ícone, texto e contorno com brilho de cor própria. O elemento `[data-testid="node"]` ganha `data-estado="<codigo>"` (o `data-status` continua) e o nó do React Flow ganha a classe `caixa-<codigo>`. Os códigos, textos e ícones vêm de `src/lib/estado.ts` (`CODIGOS_ESTADO`, `TEXTO_ESTADO`, `ICONE_ESTADO`) [pedido: "brilho de uma cor para ocioso, outro para em andamento, outro para finalizado com sucesso"]
- **B-2** — `estadoDaCaixa(n)` (nova, em `src/lib/caixa.ts`, pura) devolve `n.estado` quando o servidor o manda. Sem ele, traduz o estado de hoje sem inventar sucesso: `running` → `andamento`; `idle` → `ocioso`; `failed` → `falhou` (motivo "terminou com erro"); `done` com `statusInferred` falso → `concluido`; `done` deduzido → `sem-resultado` (motivo "terminou, resultado não registrado"); `unknown` → `sem-resultado` (motivo "o registro não diz como terminou") [pedido: "cada status uma leitura visual clara"]
- **B-3** — No juiz, o veredito vence, até o `n.estado` do servidor: `UPHELD` → `concluido` com o texto "Aceito"; `REFUTED` → `falhou` com o texto "Refutado"; outro veredito ou nenhum → a regra B-2. O resumo do grupo de juízes diz "6 aceitos · 2 refutados" em vez de "6 UPHELD · 2 REFUTED"; outro veredito vira "sem veredito". O detalhe e o cartão do agente continuam com o valor original [pedido: "cada status uma leitura visual clara"]
- **B-4** — A linha do estado (`data-testid="node-estado"`) é ícone, espaço e texto, em uma linha só, na cor do estado, com `title` igual a `motivo ?? prova`. Saem o asterisco, o "(inferido)" e o item `legenda-inferido`. Em `falhou`, `sem-resultado` e `sem-sinal`, o motivo aparece embaixo (`data-testid="node-motivo"`, até 2 linhas) [pedido: "cada status uma leitura visual clara"]
- **B-5** — **Tentativas em sequência.** `tentativas(nodes, edges)` (nova, em `src/lib/caixa.ts`, pura): entre caixas que não são juiz, com o mesmo criador (aresta `spawn`), o mesmo papel e o mesmo `name`, ordenadas por `own.startedAt`, se nenhuma começa antes de a anterior terminar, cada uma recebe "tentativa 2 de 5 · começou 14:57" (hora de São Paulo); o resultado é um `Map` de `id` para esse texto. Fim ausente só vale na última. Uma caixa só, ou caixas que rodaram ao mesmo tempo, não recebem nada. Quem recebe o texto (`data-testid="node-tentativa"`) mostra o título sem a hora no fim; o `title` da caixa não muda [pedido: "cada status uma leitura visual clara"]
- **B-6** — **Modo denso:** com 20 ou mais caixas concluídas na tela, o elemento do grafo ganha `data-denso="true"` e o brilho das concluídas cai para 4 px e 0,12 [pedido: "cada status uma leitura visual clara"]
- **B-7** — O balão do mouse (`Balao.tsx`) usa `especialistaRotulo(node)` também quando não há especialista: nenhuma tela do grafo diz "não declarado" [pedido: "site não está com novo layout e marcações nas runs"]
- **B-8** — Nada se move nesta folha: nem animação nem transição. O giro de quem está em andamento é a próxima etapa [pedido: "outro para em andamento"]

## Cores e contornos (só em `src/app/globals.css`)
Os tokens entram nos três blocos de tema que já existem: `:root`, o escuro do sistema e `:root[data-theme="dark"]`.

| Token | Escuro | Claro | Brilho escuro | Brilho claro |
|---|---|---|---|---|
| `--run-a`, `--run-b`, `--run-c` | #FFFFFF, #FFE45C, #7FD8FF | #0A5BD0, #D99A00, #0891C8 | `--run-g` rgb(127 216 255 / .40) | rgb(8 145 200 / .28) |
| `--criado` | #B39DFF | #6B4FD8 | `--criado-g` rgb(179 157 255 / .30) | rgb(107 79 216 / .22) |
| `--espera` | #FF9F43 | #C25E00 | `--espera-g` rgb(255 159 67 / .35) | rgb(194 94 0 / .28) |
| `--ocioso` | #5B8DEF | #2F5FD0 | `--ocioso-g` rgb(91 141 239 / .22) | rgb(47 95 208 / .16) |
| `--ok` | #3DDC97 | #0E8A55 | `--ok-g` rgb(61 220 151 / .18) | rgb(14 138 85 / .14) |
| `--erro` | #FF5D6C | #D12D3F | `--erro-g` rgb(255 93 108 / .35) | rgb(209 45 63 / .26) |
| `--semres` | #C9D3D8 | #5A6B73 | `--semres-g` rgb(201 211 216 / .14) | rgb(90 107 115 / .12) |
| `--semsin` | #7F969E | #6B7B83 | sem brilho | sem brilho |

Cor do **texto** do estado: no escuro, a do contorno (`--run-c` para andamento). No claro, quatro escurecem para passar de 4,5:1 sobre o branco: andamento #06719C, esperando #B05500, concluído #0B7A4B e sem sinal #5F6F77. Declare um token `-t` para cada estado.

O fundo da caixa é `var(--color-subtle)`. Contornos no `.react-flow__node.caixa-<codigo>` (hoje a borda vem do `style` em `build()`, `Graph.tsx`, e o estilo em linha vence o CSS: tire a borda de lá):
- `criado`: 1,5 px tracejado; sombra `0 0 10px var(--criado-g)`
- `andamento`: 2 px transparente com `background: linear-gradient(var(--color-subtle), var(--color-subtle)) padding-box, conic-gradient(from 135deg, var(--run-a), var(--run-b) 25%, var(--run-c) 50%, var(--run-a) 75%, var(--run-a)) border-box`; sombra `0 0 14px var(--run-g)`
- `esperando`: 2 px transparente com o mesmo recurso e dois arcos: `conic-gradient(var(--espera) 0 110deg, transparent 110deg 180deg, var(--espera) 180deg 290deg, transparent 290deg)`; sombra `0 0 12px var(--espera-g)`
- `ocioso`: 1 px sólido; sombra `0 0 8px var(--ocioso-g)`
- `concluido`: 1 px sólido; sombra `0 0 8px var(--ok-g)`
- `falhou`: 2 px sólido nos quatro lados e uma faixa de 3 px no topo por sombra interna (`inset 0 3px 0 var(--erro)`, antes da sombra `0 0 12px var(--erro-g)`), somando 5 px de cor no topo. Não use `border-top-width: 5px`: a borda cobre a ponta da seta de criação que chega ao topo da caixa e o teste A-5 de `grafo-arestas.spec.ts` falha (ápice 8 px, não 4,7)
- `sem-resultado`: 1 px sólido; sombra `0 0 6px var(--semres-g)`
- `sem-sinal`: 1 px pontilhado, sem sombra

Raio de 12 px em todas. O supervisor se distingue pelo rótulo em maiúsculas que já tem, e não mais pela borda grossa: a borda agora é do estado. O destaque de seleção (`data-destacado`, contorno por `outline`) fica como está.

Seletor: use `.react-flow__node.caixa-<codigo>` (dois nomes de classe). Só `.caixa-<codigo>` perde para a borda padrão do React Flow. O navegador a 1× desenha 1,5 px como 1 px: escreva 1,5 px na folha de estilo mesmo assim. Nome de classe `caixa-*` e os tokens novos não existem hoje em `globals.css` (conferido com grep).

## Onde mexer (arquivo e função)
- `src/lib/caixa.ts` (novo): `estadoDaCaixa`, `vereditoTexto`, `tentativas`
- `src/lib/estado.ts`: já existe com o contrato; não mude
- `src/components/Graph.tsx`: `card()` (linha do estado, motivo, tentativa, título sem hora), `face()` (`data-estado`), `flowNodes` em `build()` (classe `caixa-<codigo>`, sem borda em linha), `resumo()` (vereditos), a legenda (`inferido` sai), `STATE` e `ICONE` continuam exportados para quem os usa
- `src/components/Balao.tsx`: a linha do especialista
- `src/app/globals.css`: tokens e as oito classes

## Context
Os testes já estão no repositório: `tests/unit/caixa-estado.spec.ts`, `tests/e2e/caixa-brilho.spec.ts` e os migrados (`grafo-status`, `face-no` FN-4, `grafo-face` F-1 e F-3, `grafo-layout` L-4). Rode o unitário primeiro. Nenhum total muda (FinOps, execuções, tarefas). O servidor ainda não manda `n.estado` em toda execução: `Node.estado` é opcional no tipo que a tela usa.

## Goal
Quem abre uma execução vê, sem ler, o que está em andamento, o que passou, o que não passou e o que está sem resultado, pela cor e pela forma do contorno, e lê o mesmo em texto.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/caixa-estado.spec.ts` falha na base com `Error: Failed to resolve import "../../src/lib/caixa"` (o módulo é novo; o teste não importa nada mais).
- `tests/e2e/caixa-brilho.spec.ts` CB-1..CB-7 falham na base com `Error: expect(locator).toHaveAttribute(expected) failed … Expected string: "concluido"` (o atributo `data-estado` não existe) e CB-6 com `Expected string: "true"` em `data-denso`.
- Migrados: `grafo-status` (`Expected pattern … ✓ Concluído`, a caixa ainda diz "concluído*"), `face-no` FN-4 (`Expected string: "– Sem resultado"`), `grafo-face` F-3 (`Expected substring: "6 aceitos · 2 refutados"`; F-1 já passa na base, é guarda) e `grafo-layout` L-4 (guarda: passa na base, só tira a borda do supervisor).

## Rótulos
- texto novo: os oito de `TEXTO_ESTADO`, `Aceito`, `Refutado`, `aceitos`, `refutados`, `tentativa N de M · começou HH:MM`, `terminou com erro`, `terminou, resultado não registrado`, `o registro não diz como terminou`
- texto que sai: `(inferido)`, `* estado inferido`, `UPHELD` e `REFUTED` na caixa, `não declarado` no balão

## Bordas
- entrada: caixa sem `own.startedAt` não entra em tentativa; veredito desconhecido cai na regra B-2 (tests/unit/caixa-estado.spec.ts, eval_1)
- legado: execução antiga sem prova aparece como "Sem resultado", nunca como concluída (tests/unit/caixa-estado.spec.ts, eval_1)
- colisao: caixas iguais que rodaram ao mesmo tempo não viram tentativa (tests/unit/caixa-estado.spec.ts, eval_1)
- tempo: a hora da tentativa é a de São Paulo, com relógio fixo na fixture (tests/unit/caixa-estado.spec.ts, eval_1)
- falha: n/a — a tela só lê o que o servidor manda
- real: contagens por estado e screenshot na prévia a 1248×790 depois do merge (tests/e2e/caixa-brilho.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e as funções puras
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/caixa-estado.spec.ts && npm run typecheck && npx vitest run tests/unit/caixa-estado.spec.ts; }
# eval_2: só os casos de tela que a folha cria ou muda
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/caixa-brilho.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/caixa-brilho.spec.ts tests/e2e/grafo-status.spec.ts tests/e2e/face-no.spec.ts tests/e2e/grafo-face.spec.ts tests/e2e/grafo-layout.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo.spec.ts tests/e2e/grafo-arestas.spec.ts -g "E-ARCH|A-5"; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "estado da caixa, veredito e tentativas (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "brilho, ícone, texto, motivo, tentativas e modo denso nas caixas, em dois temas e duas janelas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 5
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
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/estado.ts`, `src/server/label.ts`, `src/server/derive.ts`, e todo teste fora da lista de touches

## Open Questions
(none)
