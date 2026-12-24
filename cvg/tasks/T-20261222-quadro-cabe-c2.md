---
id: T-20261222-quadro-cabe-c2
title: "O Dashboard cabe na tela, e a coluna abre inteira com setinha para recolher"
titulo: "Quadro que cabe na tela"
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
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/components/dashboard.css
  - src/i18n/principal.json
  - src/lib/quadro-cabe.ts
creates_paths: []
source_note: "F18a quadro-cabe"
created: 2026-12-24T04:53:56Z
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
accepted_at: 2026-12-24T06:11:11Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-24T05:53:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:390d8c996f043a659d447df12cfc7a0cf429ddfda95113bd60160df360589dc2
accepted_tier: 1
accepted_attempt_id: 1f190472-4999-44d2-9671-1fc7f0540c84
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:390d8c996f043a659d447df12cfc7a0cf429ddfda95113bd60160df360589dc2
acceptance_record_digest: sha256:83b25e2db1b528e277dc8298aeb3d684c81270a673c1b0a71a6ff2f447aa2def
---
Papel: worker Nara | especialista-telas; leia a definição dela e atue como tal.

# O Dashboard cabe na tela, e a coluna abre inteira com setinha para recolher

## Pedido do dono
"o dashboard main page deve caber na minha tela, sem barra de rolagem. O layout do quadro kanban pode ser limitado a este tamanho, com a opção de mostrar mais itens" (P1, 23/12 23:03). "também quero que haja no quadro kanban uma setinha no lado superior direito, para recolher as opções ao mínimo, após o usuário clicar para listar todas" (P3, 23/12 23:05). "quando expandir, expanda tudo e a página se ajusta. não quero barra de rolagem dentro das barras de status" (P4, 23/12 23:09). Pedido extra do dono, dado ao coordenador em 24/12: respiro acima do título do quadro, porque a 1248 e a 390 px o título encosta nos indicadores.

## Context
- O rodapé (49 px) está no ar e entra na conta. Hoje o Dashboard tem 772 px na tela de 1272 × 649. A coluna aberta rola por dentro (`Rola`, `.quadro-rola`); isso sai.
- A barra do topo não gruda: o cabeçalho da coluna usa `top: 0`.
- `globals.css` desliga `transition` e `animation`: o giro da setinha sai por `Element.animate` e respeita movimento reduzido e "Pausar movimento".

## Ciclo anterior

- causa: testes contavam 3 cartoes fixos, e o quadro agora mostra quantos cabem; reinicio do Orca cortou o laco
- correcao: testes medem antes e comparam. Falta so no codigo: (IP-1) a 390 px em espanhol o texto Ver todas quebra em 3 linhas, nao pode quebrar (white-space nowrap ou esconder a palavra quando nao couber); (QT-3) na coluna Com erro vazia o total saiu da linha do nome: volte-o para a mesma linha
- skill: factory-licoes

## Goal
Você abre o Dashboard e vê tudo de uma vez, dos números ao rodapé, sem rolar, de 901 px de largura em diante. Para ver mais cartões de uma coluna, um clique abre a coluna inteira, e a setinha do canto recolhe. Esta folha não mexe no filtro (folha `filtro-na-coluna`) nem nos avisos (folha `aviso-no-canto`).

## Behavior
- **B-1** — Com as colunas fechadas, de 901 px de largura em diante, a página tem exatamente a altura da janela, da barra do topo ao rodapé, e não tem barra de rolagem. O rodapé aparece inteiro [pedido: "o dashboard main page deve caber na minha tela, sem barra de rolagem"]
- **B-2** — A coluna fechada mostra só cartões inteiros: quantos couberem na janela, e nunca menos de um. Janela maior mostra mais; nenhum cartão aparece cortado [pedido: "O layout do quadro kanban pode ser limitado a este tamanho"]
- **B-3** — Se nem um cartão inteiro cabe na janela, a página volta a rolar, e nada fica cortado [pedido: "O layout do quadro kanban pode ser limitado a este tamanho"]
- **B-4** — Quando há cartão escondido, a coluna tem a setinha "Ver todas (N)" no canto superior direito do cabeçalho. Ao clicar, a coluna mostra todos os cartões, a página cresce, e o rodapé vai para o fim [pedido: "com a opção de mostrar mais itens"]
- **B-5** — A coluna aberta não tem barra de rolagem própria: a lista inteira fica no documento [pedido: "não quero barra de rolagem dentro das barras de status"]
- **B-6** — Com a coluna aberta, a setinha no mesmo canto recolhe a coluna ao mínimo, o rótulo vira "Recolher", e a tecla Esc faz o mesmo. Ao recolher, a rolagem volta a zero e o foco volta à setinha [pedido: "uma setinha no lado superior direito, para recolher as opções ao mínimo"]
- **B-7** — O cabeçalho da coluna aberta (nome, setinha) gruda no alto da janela enquanto a página rola, para a setinha ficar à mão em qualquer altura. Nenhum cartão aparece por cima dele [pedido: "uma setinha no lado superior direito"]
- **B-8** — Abrir uma coluna não muda as outras: largura, cartões e altura delas ficam como estavam. Duas colunas podem ficar abertas ao mesmo tempo [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-9** — A conta de quantos cartões cabem (B-2 e B-3) entra no quadro como uma função pura. A altura do rodapé vem do próprio elemento `[data-testid="rodape"]`, não de número fixo; a altura do título e o respiro acima dele entram na mesma conta [pedido: "respiro acima do título do quadro"]
- **B-10** — A 1248 px e a 390 px, o título do quadro tem respiro acima dos indicadores: o espaço entre a base do título e o topo do primeiro indicador é de pelo menos 8 px [pedido: "respiro acima do título do quadro"]
- **B-11** — Até 900 px de largura, a coluna fechada mostra três cartões, como hoje, e a página rola. A setinha fica no mesmo canto [pedido: "o layout do quadro kanban pode ser limitado a este tamanho"]

## Onde mexer (arquivo e função)
1. `src/lib/quadro-cabe.ts` (novo): exporta `ESPACO = 8`, `livreDaColuna({ janela, rodape, topo, pe }): number` e `quantosCabem(livre, alturas): number`.
   - `livreDaColuna` = `janela - rodape - 8 - topo - 11 - (pe ? 32 : 0)`. O `pe` é a linha "N em Revisão", de 24 px mais 8 de vão. Esta conta usa a altura medida do rodapé, que vem do DOM.
   - `quantosCabem` devolve a maior quantidade `k` em que a soma das alturas dos `k` primeiros cartões mais `8 * (k - 1)` é menor ou igual a `livre`, com o mínimo de 1 quando há cartão, e 0 quando a lista está vazia. Não usa DOM.
2. `src/components/Quadro.tsx` e `quadro.css`: a coluna fechada mostra `quantosCabem(...)` cartões; a aberta mostra todos, sem contêiner com `overflow` próprio. Saem `Rola`, `.quadro-rola` e `.quadro-moldura`; `content-visibility` continua nos cartões da coluna aberta. A setinha é `.quadro-mais` com `data-testid="coluna-mais"` (nomes mantidos). O cabeçalho da coluna usa `position: sticky; top: 0`.
3. `dashboard.css` e `src/i18n/principal.json`: o respiro acima do título do quadro (B-10) e os textos novos (abaixo). O conteúdo do painel mantém a largura de `.shell`.
4. `db.ts` não muda.

## Bordas
- entrada: um cartão mais alto do que a janela (mostra 1, e a página rola); título de 130 letras num cartão, que não pode empurrar a setinha para fora do cabeçalho; coluna com 25 cartões, aberta de uma vez. (tests/unit/quadro-cabe.spec.ts, QC-6)
- legado: coluna sem nenhum cartão mostra 0 e não tem setinha; a resposta de `/api/quadro` sem os campos novos abre igual. (tests/unit/quadro-cabe.spec.ts, QC-7)
- colisao: duas colunas abertas ao mesmo tempo (B-8); a coluna aberta e a janela mudam juntas; a coluna que esvazia com a setinha aberta volta ao normal, sem setinha. (tests/unit/quadro-cabe.spec.ts, QC-8)
- tempo: a janela muda de tamanho com a coluna aberta ou fechada: a conta refaz-se sem recarregar a página; a rolagem volta a zero quando a coluna recolhe. (tests/unit/quadro-cabe.spec.ts, QC-9)
- falha: a janela tão baixa que nem um cartão inteiro cabe (B-3); `livre` negativo; a coluna aberta sem nenhum cartão; `localStorage` ausente não impede o quadro de abrir. (tests/unit/quadro-cabe.spec.ts, QC-10)
- real: n/a — a prova no dado de hoje é olhar a prévia a 1272 × 649 depois do merge.

## Rótulos
- Recolher
- Ver todas ({n})
- Ver todas
- Mostrar menos

## Textos novos
- `"Recolher": ["Contraer", "Collapse"]` (rótulo da setinha quando aberta)
- `"Ver todas": ["Ver todas", "See all"]` (palavra da setinha fechada, quando a coluna tem 220 px ou mais; o nome acessível é sempre `Ver todas ({n})` quando fechada e `Recolher` quando aberta)
- Formato do repositório: a chave é o texto em português, o valor é `[espanhol, inglês]`. Chaves e valores em `src/i18n/principal.json` e no gabarito `tests/fixtures/idioma/principal.json`.
- A setinha mantém `aria-expanded` (`false` fechada, `true` aberta).
- "Mostrar menos" sai do quadro e do gabarito `tests/fixtures/idioma/principal.json` (o texto em `TraceDetalhe.tsx` é de outra tela e não muda)

## Testes
- **Unidade** (`tests/unit/quadro-cabe.spec.ts`): a conta de quantos cabem, com a tabela do anexo A, o rodapé vindo como parâmetro, as bordas e o mínimo de 1.
- **Tela** (`tests/e2e/quadro-cabe.spec.ts`): B-1 a B-8 e B-10, a 1272 × 649, 984 × 662, 1248 × 790, 1440 × 900, 1920 × 1080 e 390 px, nos dois temas.
- **Testes antigos** que citam "Ver todas", "Mostrar menos", a rolagem de dentro da coluna e a altura, ajustados na mesma folha: `tests/e2e/quadro-aberto.spec.ts`, `tests/e2e/quadro-tela.spec.ts`, `tests/unit/worker-que-entregou.spec.ts` (regra `.quadro-rola`, que vira `.quadro-lista`), `tests/fixtures/idioma/principal.json`.

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/quadro-cabe.spec.ts tests/unit/worker-que-entregou.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: a página que cabe, a coluna aberta, a setinha e os testes antigos do quadro
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-cabe.spec.ts tests/e2e/quadro-aberto.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/idioma-principal.spec.ts -g "CB-|QA-|QT-|IP-1|IP-3"; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a conta de quantos cartões cabem, o executor do laço e os idiomas (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a página cabe na janela, a coluna abre inteira, a setinha recolhe e o título tem respiro (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-10, B-11]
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
  timeout_minutes: 40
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
- supervisor: Sofia | agentspec:architect:genai-architect
- worker: Nara | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar teste fora de touches_paths e creates_paths
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, testes fora de touches_paths e creates_paths

## Open Questions
(none)
