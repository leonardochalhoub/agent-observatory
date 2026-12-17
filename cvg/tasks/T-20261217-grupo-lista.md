---
id: T-20261217-grupo-lista
title: "Grupo abre a lista de agentes no painel de detalhe"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Graph.tsx
  - src/components/Detail.tsx
creates_paths: []
tests:
  na: "testes do supervisor, entram junto do bind (grupo-lista.spec.ts e a migração dos e2e antigos)"
source_note: "(none)"
created: 2026-12-17T06:01:47Z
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
signed_off_at: 2026-12-17T06:20:21Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T06:38:10Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:0d74fe7ccd3b3bfc6faa079438773cb7ed8043381d5d223aa9bd6bc120c0220a
accepted_tier: 1
accepted_attempt_id: f2c07f7f-7014-4029-bfdb-feb16eee1da2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0d74fe7ccd3b3bfc6faa079438773cb7ed8043381d5d223aa9bd6bc120c0220a
acceptance_record_digest: sha256:02ce943332ba7e9c94790164c6d385711009a9ac486706ef19d5f5ff90e07cf9
---

# "Grupo abre a lista de agentes no painel de detalhe"

> **Why:** Hoje o nó de grupo (mais de 4 irmãos do mesmo papel) expande dentro do grafo: muda o zoom e a posição dos nós e a execução com muitos juízes vira uma parede de cartões. O Designer quer o grupo como porta para uma lista, no painel de detalhe.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Clique, Enter ou toque no nó de grupo (juízes ou workers) abre, no painel de detalhe (terceira zona a 1440, folha inferior a 390), uma lista com uma linha por agente do grupo. O grupo nunca expande no grafo. Pronto quando eval_1 passa.

## Context

Leia `src/components/Graph.tsx` (`agrupar`, `resumo`, `build`, o `expandir` e o estado `expandidos`) e `src/components/Detail.tsx` (`Detail`, `RunTabs` só passa `agente` ao `Detail`). Não edite testes; não rode npm nem npx.

1. **Graph.tsx**
   - Remova o estado `expandidos`, a função `expandir` e o parâmetro `abertos` de `agrupar`/`build` (o grupo nunca abre no grafo; `agrupar(tree)` devolve sempre os grupos fechados).
   - Exporte `agrupar`, `STATE`, `ICONE` e os tipos `Arv` e `No` para a lista usar.
   - A face do grupo: `<div data-testid="node-group" className="grafo-no" data-external-id={n.externalId}>`, e o texto "Expandir" vira `Ver os {n.grupo.length}`.
   - Clique no nó, e Enter ou Espaço no nó focado, chamam `abrir(\`grupo:${chave}\`, elementoDoNo)` em vez de expandir; `chave` é o `chave` do item do grupo. O zoom e as posições não são tocados (nada de `enquadradaEm.current = null`).
2. **Grupo** (componente novo, dentro de `Detail.tsx`; só dois arquivos mudam): `Grupo({ run, chave, vez, onClose, abrirFilho })`.
   - Busca `/api/runs/${run}/tree` com `useJson` e acha os membros em `agrupar(tree).items.find(i => i.chave === chave)?.grupo`.
   - Mesma casca do painel de agente (`<section data-testid="detail" className="zona-detalhe">`; `role="dialog"` e `aria-modal` abaixo de 900 px, como o `Detail`; cabeçalho `data-testid="detail-cab"` com `<h2 tabIndex={-1}>` que recebe o foco a cada `vez`, botão Fechar; corpo `data-testid="detail-corpo"`). Esc fecha. Reaproveite a casca do `DetalheAgente` (a alça, a leitura de tela estreita) em vez de copiá-la: extraia uma casca única que os dois usam.
   - Título: `8 juízes` ou `6 workers` (contagem e papel plural: `worker`, `sub-worker`, `executor`).
   - Corpo: `<ul data-testid="grupo-lista">` com `<li data-testid="grupo-linha" data-external-id={externalId}>` e, dentro, um `<button type="button">` com: ícone de estado (`aria-hidden`), veredito, modelo, hora e custo, separados por " · ". Veredito de juiz = primeira palavra de `judgment.verdict` ("sem veredito" se faltar); de worker = o texto do estado (`STATE`). Modelo = `n.model ?? "modelo não registrado"`; hora = `dateTime(n.own.startedAt)`; custo = `usd(n.own.nanoUsd, n.own.missing)`.
   - Ordem: REFUTED primeiro, depois a ordem da árvore. Só as 30 primeiras linhas ficam na lista visível; as demais vão num `<details>` fechado com `<summary>Mais N itens</summary>` e a mesma `<ul>` de linhas.
3. **Detail.tsx**: o `Detail` de hoje vira `DetalheAgente`; o novo `Detail` passa a aceitar `agente` = `grupo:<chave>`. Para esse valor mostra `Grupo`; ao escolher uma linha, mostra o painel do agente (o corpo de hoje) com um botão `Voltar ao grupo` (`data-testid="detail-voltar-grupo"`) no cabeçalho, ao lado de Fechar, que volta à lista. Agente comum fica como está. A linha escolhida vale só para a abertura (`vez`) em que foi escolhida: clicar no nó do grupo de novo mostra a lista (G-4b).
4. **Face do grupo**: o título, o custo e o "Ver os N" ficam em elementos com `data-testid="grupo-resumo"` (o custo continua texto simples, sem `Num`, para o clique no nó nunca cair num número).

## Pedido do dono

"O grupo não expande mais dentro do grafo. Clique, Enter ou toque no nó de grupo abre uma lista no painel de detalhe: a terceira zona a 1440, a folha inferior a 390. Vale para grupos de juízes e de workers. Cada linha mostra veredito (ícone e texto), modelo, hora e custo. REFUTED vem primeiro. Ficam 30 linhas visíveis e o resto recolhido. Clicar numa linha abre o detalhe daquele agente, com 'Voltar ao grupo'. O texto 'Expandir' do nó muda para algo que diga que abre a lista, por exemplo 'Ver os 8'."

## Behavior

- **B-1** [pedido: "abre uma lista no painel de detalhe: a terceira zona a 1440"] — GIVEN a execução com 8 juízes WHEN clica no nó de grupo THEN o painel mostra 8 linhas, à direita do grafo, REFUTED primeiro (G-1).
- **B-2** [pedido: "Cada linha mostra veredito (ícone e texto), modelo, hora e custo"] — THEN cada linha traz veredito, modelo, hora (hh:mm) e custo em US$ (G-1).
- **B-3** [pedido: "O grupo não expande mais dentro do grafo"] — THEN o transform do viewport e a posição de todo nó são os mesmos antes e depois de abrir, e nenhum texto do grafo fica com tamanho x zoom abaixo de 12 px (G-2).
- **B-4** [pedido: "Clique, Enter ou toque no nó de grupo"] — THEN Enter no nó focado abre a lista e Esc fecha e devolve o foco ao nó do grupo (G-3); um toque a 390 px abre a folha inferior com a lista (G-6); o grupo de workers abre do mesmo modo (migrado em grafo-face F-4).
- **B-5** [pedido: "Clicar numa linha abre o detalhe daquele agente, com 'Voltar ao grupo'"] — THEN a linha abre o cartão do agente e o botão volta à lista (G-4).
- **B-6** [pedido: "Ficam 30 linhas visíveis e o resto recolhido"] — GIVEN 35 workers THEN 30 linhas visíveis e `<details>` fechado "Mais 5 itens" com as 5 restantes (G-5).
- **B-7** [pedido: "O texto 'Expandir' do nó muda"] — THEN o nó diz "Ver os 8" e não "Expandir" (G-1).

## Testes por comportamento

Base (mensagem medida): G-1 "expect(locator).toContainText(expected) failed — Expected substring: \"Ver os 8\" Received: \"8 juízes · 6 UPHELD · 2 REFUTED≈ US$ 8,00Expandir\""; G-2..G-5 e F-4/F-7 "expect(locator).toHaveCount(expected) failed — Expected: 8 (ou 6, ou 30) Received: 0" (o clique expande o grupo no grafo, sem lista); G-3 e G-6, F-3 e grafo-um-no "expect(locator).toBeVisible() failed — grupo-lista: element(s) not found"; E-ARCH six-main "toHaveCount Expected: 6 Received: 0". Verdes no protótipo: os 7 testes de grupo-lista, grafo-face, grafo-um-no, grafo, grafo-zoom, grafo-layout, grafo-abertura, grafo-enquadramento, cartao, procedencia E-PROV, balao, juiz, arvore, detalhe, layout, tres-zonas, totais, visual-geral (143 de 144 na primeira rodada; o 144º, E-PROV, passou depois do ajuste de `grupo-resumo`).

Migração dos e2e antigos (já feita nos testes do bind, sem perder asserção de dado): `app.ts` troca `expandirGrupos` por `abrirGrupo` e `abrirDoGrupo`; `grafo.spec.ts` (E-ARCH six-main: as 6 delegações do gabarito saem da lista do grupo e a aresta cheia/tracejada vai ao nó de grupo), `grafo-face.spec.ts` (F-3, F-4, F-7), `grafo-um-no.spec.ts`, `cartao.spec.ts` (E-CARD-3), `procedencia.spec.ts` (six-main), `grafo-zoom.spec.ts`; `grafo-layout`, `grafo-abertura` e `grafo-enquadramento` dão um papel próprio a cada nó mockado, assim nenhum grupo se forma e o estresse de 17 a 137 nós fica.

## Bordas

- entrada: grupo com 35 workers: 30 linhas e o resto recolhido (tests/e2e/grupo-lista.spec.ts)
- legado: agente fora de grupo abre o painel como antes (tests/e2e/cartao-a.spec.ts)
- colisao: id de grupo negativo não colide com agente; o painel abre pelo `grupo:<chave>` (tests/e2e/grafo.spec.ts)
- tempo: n/a — sem E/S nova
- falha: n/a — a lista usa a árvore que o grafo já busca
- real: tests/e2e/grupo-lista.spec.ts

## Rótulos

- node-group
- grupo-lista
- grupo-linha
- grupo-resumo
- detail-voltar-grupo

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/grupo-lista.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grupo-lista.spec.ts tests/e2e/grafo-face.spec.ts tests/e2e/grafo-um-no.spec.ts tests/e2e/grafo.spec.ts tests/e2e/grafo-zoom.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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

- Screenshots da prévia (execução com grupo de juízes, lista aberta a 1440 e a 390).

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.
- Não mude zoom, viewport nem posição de nó ao abrir o grupo.

## Do-Not-Touch

- tests/
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
