---
id: T-20261217-cabecalho-compacto
title: "Cabeçalho compacto e grafo inteiro a 1280x720"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/app/page.tsx
  - src/components/RunTabs.tsx
  - src/components/Graph.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, entram junto do bind"
source_note: "(none)"
created: 2026-12-17T07:00:00Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-17T09:36:09Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T09:57:57Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:b6001f29d43f01e24caac329d11bb845dc6f00edc6ed9631ba34163fced69750
accepted_tier: 1
accepted_attempt_id: 1707f1c6-38ef-4223-bce0-bc1a25fb3f18
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b6001f29d43f01e24caac329d11bb845dc6f00edc6ed9631ba34163fced69750
acceptance_record_digest: sha256:fc9740cf173ed86b67a37923bf28456d33f05907fbf1bc15d99121c453d7121e
---

# "Cabeçalho compacto e grafo inteiro a 1280x720"

> **Why:** A 1280x720 o cabeçalho da execução (título da seção, linha de ao vivo e três linhas de dados) ocupa cerca de 180 px, a barra de zoom e a nota de custo ficam fora da caixa, e a caixa do grafo começa em y = 372: a última fileira de nós sai da janela.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O cabeçalho da execução (a partir de 900 px de largura) fica com no máximo 120 px, em duas linhas; zoom, centralizar e legenda ficam dentro da caixa do grafo; a nota de custo vira dica; a caixa vai até o fim da janela. A 1280x720, com juízes, supervisor e workers, todos os nós aparecem inteiros sem rolar. Pronto quando eval_1 passa.

## Context

Leia `src/app/page.tsx`, `src/components/RunTabs.tsx` (`Cabecalho` e o cartão `.run-cabecalho`), `src/components/Graph.tsx` (a `.graph-bar`, o `useLayoutEffect` da altura, a `.legenda`) e `src/app/globals.css` (`.run-cabecalho`, `.cab-titulo`, `.cab-linha`, `.graph-bar`, `.graph`, `.aviso-conexao`). Não edite testes; não rode npm nem npx.

1. **page.tsx**: com `?run=` não há `<h1>` "Arquitetura da execução" nem `<LiveStatus />` acima do cartão. Na lista (sem `?run=`) o `<h1>Execuções</h1>` e o `<LiveStatus />` ficam como hoje.
2. **RunTabs.tsx, `Cabecalho`**:
   - o título (`data-testid="cab-titulo"`) passa a `<h1 className="cab-titulo">`;
   - as duas linhas de dados viram uma só, `<div className="cab-linha">`, com os spans `cab-projeto`, `cab-tempo`, `cab-contagem` e `cab-total` (mesmos textos e testids de hoje), seguidos de `<LiveStatus />` (importado de `./data`);
   - o `cab-total` ganha `title={ESTIMATIVA}` (importe a constante de `./AgentCard`) e, logo depois dele, `<span className="sr-only">{ESTIMATIVA}</span>`: a nota "É ≈, não é cobrança" vira dica no custo e texto acessível;
   - em todos os outros estados do `Cabecalho` (carregando, erro, execução inexistente) o `<LiveStatus />` também aparece (sozinho, ou depois do `Estado`), para o aviso "ao vivo" nunca sumir.
3. **Graph.tsx**:
   - a `.graph-bar` sai de cima da caixa e entra dentro de `.graph`, antes de `.grafo-area`, como uma tira no topo à esquerda, com os mesmos botões e o mesmo `data-testid="graph-controls"`;
   - o parágrafo `{ESTIMATIVA}` e o import dele saem do Graph (a nota agora vive no custo do cabeçalho e no cartão do agente);
   - no `useLayoutEffect` da altura (`ajusta`), além do `resize` da janela, crie um `ResizeObserver` que observa `document.body` e chama `ajusta`: o que fica acima da caixa muda de altura depois da montagem (dados que chegam, aviso que aparece) e a caixa acompanha; o cleanup chama `disconnect()`;
   - a altura continua `Math.max(440, window.innerHeight - topo)` a partir de 900 px.
4. **globals.css**:
   - `.graph-bar` vira tira dentro da caixa: `flex: none; padding: 4px 8px; border-bottom: 1px solid var(--border)`, sem margem; a `.legenda` já é a tira de baixo;
   - a partir de 900 px, `.run-cabecalho` é uma grade `grid-template-columns: auto minmax(0, 1fr) auto` com `grid-template-areas: "voltar titulo abas" "linha linha linha"`, `align-items: center`, `gap: 4px 12px`, `padding: 8px 16px`; a classe `.ghost` ocupa `voltar`, `.cab-titulo` ocupa `titulo` (uma linha, `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`), `.tabs` ocupa `abas`, `.cab-linha` ocupa `linha`;
   - `.cab-linha .aviso-conexao` e `.run-cabecalho > .aviso-conexao` têm `margin: 0 0 0 auto` (o "ao vivo" vai para o fim da linha 2); este último também ocupa a área `linha`;
   - abaixo de 900 px nada do cabeçalho muda de aparência, e `.aviso-conexao button` tem `min-height: 44px; min-width: 44px` (alvo de toque do visual-geral V9, a 390 px).

## Pedido do dono

"O cabeçalho fica com no máximo 120 px." "Os botões de zoom e a legenda flutuam dentro da caixa do grafo" "A caixa do grafo tem 100 vh menos o topo, com mínimo de 440 px." "todos os nós ficam inteiros dentro da caixa e da janela, sem rolar" "botões e legenda não cobrem nenhum nó" "vira dica no custo, por title e por um texto acessível"

## Behavior

- **B-1** [pedido: "O cabeçalho fica com no máximo 120 px."] — THEN a 1280x720 o `run-cabecalho` tem até 120 px, sem o título "Arquitetura da execução"; linha 1 com voltar, título e abas, linha 2 com projeto, data, duração, contagens, total e "ao vivo" (K-1).
- **B-2** [pedido: "A caixa do grafo tem 100 vh menos o topo, com mínimo de 440 px."] — THEN o topo da caixa fica em y ≤ 180 e a caixa vai até o fim da janela (K-2).
- **B-3** [pedido: "todos os nós ficam inteiros dentro da caixa e da janela, sem rolar"] — THEN os 8 nós (3 juízes, supervisor, 4 workers) ficam inteiros na caixa e na janela, sem se cruzar, com tamanho × zoom ≥ 12 px (K-3); com sub-workers a abertura é centrada no supervisor, com juízes e supervisor inteiros (K-6).
- **B-4** [pedido: "botões e legenda não cobrem nenhum nó"] — THEN zoom e centralizar ficam no canto superior esquerdo da caixa, a legenda no inferior esquerdo, e nenhum cobre nó, a 1280, 1440, 1920 e 390 px (K-4, Q-2, T-2).
- **B-5** [pedido: "vira dica no custo, por title e por um texto acessível"] — THEN o custo do cabeçalho traz a nota por `title` e por texto acessível, e a caixa do grafo não a repete (K-5; E-LABEL do totais continua verde).
- **B-6** [pedido: "O cabeçalho fica com no máximo 120 px."] — THEN o botão "Reconectar agora" do aviso, agora dentro do cartão, mede 44 px a 390 (visual-geral V9).

## Testes por comportamento

Base (mensagem medida em 2771c3c, 1280x720): K-1 `expect(locator).toHaveCount(0)`, Expected 0, Received 1 ("Arquitetura da execução"); K-2 `expect(received).toBeLessThanOrEqual(expected)`, Expected <= 180, Received 372; K-3 `dentro da janela`, Expected true, Received false (última fileira em y 712 a 815); K-4 `expect(received).toBe(expected)`, Expected true, Received false (a barra fica fora da caixa); K-5 `toHaveAttribute("title")`, Expected pattern /não é cobrança/, Received "". K-6 passa na base (regressão da abertura centrada). Q-2 (1920 e 1440) e T-2 (390) migrados: a barra agora tem de estar dentro da caixa e fora dos nós, `expect(received).toBe(expected)` Expected true, Received false na base. Verdes no protótipo: cabecalho-compacto (6), grafo-390, grafo-enquadramento, visual-geral, execucao-cabecalho.

Migração dos e2e antigos (já no patch de testes): `grafo-enquadramento` Q-2 e `grafo-390` T-2 deixam de exigir a barra fora da caixa. O protótipo mostrou que nenhum outro e2e de grafo, cartão, balão, juiz, árvore, procedência, detalhe, layout, tres-zonas, execução, totais ou grupo-lista contradiz a folha.

## Bordas

- entrada: título sem espaço e totais enormes não passam da borda do cartão a 390 e a 1440 (tests/e2e/execucao-cabecalho.spec.ts)
- legado: a 390 o cabeçalho e a árvore não mudam de aparência (tests/e2e/arvore-390.spec.ts)
- colisao: n/a — só layout
- tempo: n/a — sem E/S nova
- falha: execução inexistente e erro de rede mostram o aviso "ao vivo" sem cabeçalho de dados (tests/e2e/execucao-cabecalho.spec.ts)
- real: tests/e2e/cabecalho-compacto.spec.ts

## Rótulos

- run-cabecalho
- graph-controls
- graph-legend

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/cabecalho-compacto.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cabecalho-compacto.spec.ts tests/e2e/grafo-390.spec.ts tests/e2e/grafo-enquadramento.spec.ts tests/e2e/execucao-cabecalho.spec.ts tests/e2e/visual-geral.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Observability Hooks

- Screenshot da execução 77 a 1280x720, claro e escuro.

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.
- Não deixe o cabeçalho passar de 120 px a 1280 px.

## Do-Not-Touch

- tests/
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)

