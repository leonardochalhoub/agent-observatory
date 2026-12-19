---
id: T-20261219-passos-grupos
title: "Passos: agente filho vira grupo recolhível, com o resumo na própria linha"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Spans.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-19T14:11:46Z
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
signed_off_at: 2026-12-19T14:26:55Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T15:18:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:461d68de012cb02a442e6ec0725519a4a98c8e67713a05f19833fbb3ce1c3526
accepted_tier: 1
accepted_attempt_id: 4228c9f0-469e-41ec-be69-c75b1f3ab23a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:461d68de012cb02a442e6ec0725519a4a98c8e67713a05f19833fbb3ce1c3526
acceptance_record_digest: sha256:69e35748d2f3bc505287bbdf0d4c736a67e06bef6657a6367cce85517bafe3da
---

# "Passos: agente filho vira grupo recolhível, com o resumo na própria linha"

> **Why:** Revisão do Designer (F6g/F6h, seção 1): a tabela de Passos mostra os 342 passos da execução 77 de uma vez. O agente filho deve ser uma linha de grupo, recolhida por padrão, com "N passos" e o resumo (duração e equivalente) na própria linha. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Em `Spans.tsx`, todo agente filho (agente com `depth` ≥ 1) que tem passos abaixo vira linha de grupo: um botão com `aria-expanded` e o rótulo "N passos" na célula do nome, a duração dele na coluna Duração e a soma do equivalente dos modelos de baixo na coluna Equivalente. Os grupos vêm recolhidos, com os passos de dentro fora do DOM. Nenhum passo some: abrindo os grupos, todo passo de antes está na tabela com os mesmos números. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Spans.tsx` e `src/app/globals.css`. Ficam como estão: `onlyCalls`, `timeBars`, `filterSpans`, `Detail`, a parte de cima de `Spans` (título, totais, handoff, filtros), a mensagem "Nenhum passo com este filtro." e a tabela da F6g (colunas, linha clicável, `Capped`). `spans` vem em pré-ordem, com `depth`.

1. **O que é grupo.** Agente com `depth` ≥ 1 e pelo menos um passo seguinte com `depth` maior (os passos de baixo são os seguintes contíguos com `depth` maior que o dele, em qualquer nível). A raiz (`depth` 0) e o agente sem passos abaixo não são grupo: não têm botão. Função exportada `grupos(spans)` devolve um `Map` por `id` com `{ count, nano, missing, modelos, runs }`: `count` = passos de baixo; `modelos` = quantos deles são `modelo`; `nano` = soma de `nanoUsd` dos `modelo` de baixo que têm preço (`null` se nenhum tem); `missing` = `modelo` de baixo sem preço; `runs` = o `run` do próprio agente e o de cada agente de baixo, separados por vírgula.
2. **Estado.** `abertos: Set<string>` em `Spans` (começa vazio: todos recolhidos; abrir um grupo não abre o neto). Função exportada `visiveis(spans, grupo, abertos, abrir)`: devolve só os passos que não estão dentro de grupo recolhido (`abrir` verdadeiro devolve todos). A tabela mostra `visiveis(filterSpans(...), grupo, abertos, fixo)` e o `Capped` corta essa lista em 30 como antes.
3. **Filtro ativo** ("Tipo de passo" diferente de "todos" ou "Só erros"): os grupos ficam abertos (`fixo`), para o resultado do filtro não sumir dentro de um grupo recolhido; o botão fica `disabled` com `aria-expanded="true"` e `title="Filtro ativo: grupos abertos"`. Sem filtro, volta ao estado de `abertos`.
4. **Linha do grupo** (a mesma `tr` do agente, com `data-testid="span"` e `data-grupo={count}`): na célula do nome, antes do nome, `<button type="button" className="grupo-btn" aria-expanded={aberto}>` com `<span aria-hidden="true">▸</span>` (recolhido) ou `▾` (aberto), um espaço e `{count} passo(s)` ("1 passo", "2 passos"), seguido de um espaço e do nome; só a linha de grupo leva esse botão e esse espaço (as outras células de nome ficam como estão). Clicar no botão alterna o grupo e só ele (o clique em `button` já não abre o detalhe da linha; Enter e Espaço no botão não passam pelo `onKeyDown` da linha, que só age com o foco na `tr`). Clicar ou Enter/Espaço na linha, fora do botão, continua abrindo o detalhe do agente.
5. **Resumo na própria linha.** A duração do agente já está na coluna Duração. Na coluna Equivalente da linha de grupo com `modelos` > 0: se `nano` é `null`, o texto "equivalente não registrado"; senão `<Num text={usd(nano, missing)} src={{ field: "usd", runs }} field="usd" />`. Grupo sem `modelo` de baixo: célula vazia. As células de tokens do grupo ficam vazias. O texto "N passos" do botão é só o rótulo (contagem de linhas); nenhum outro número novo aparece fora de `Num`.
6. **CSS** (`globals.css`, só tokens): `.passos .grupo-btn { font-size: 12px; line-height: 1.4; padding: 0 8px; margin-right: 4px; }`, `.passos .grupo-btn:disabled { cursor: default; color: var(--color-muted); }`, `.passos .grupo-btn:focus-visible { outline: 2px solid var(--color-strong); outline-offset: 1px; }`. Fundo e borda vêm da regra global de `button` (não sobrescreva: `controles-tipografia` CT-1 exige `--color-subtle` e borda de contraste).
7. Sem lista, sem barras. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Cada agente filho vira uma linha de grupo:
- um botão com aria-expanded e o rótulo "N passos";
- o resumo na própria linha: contagem, duração e custo do grupo.
Os grupos vêm recolhidos por padrão.
O recuo é de 16 px por nível, com no máximo 2 níveis visuais.
Recolhido, os filhos ficam fora do DOM ou hidden.
Abrir e fechar funciona pelo teclado, com Enter e Espaço no botão.
Na 77 com tudo recolhido, aparecem só as linhas do nível de cima.
O resumo de cada grupo bate com a soma dos filhos: contagem, duração do agente e custo.
Abrindo todos os grupos, todo passo de antes está na tabela com os mesmos números.
A linha do grupo continua abrindo o detalhe do agente; o botão de recolher é um alvo separado.
Critério g) do Designer: o aria-expanded do grupo alterna entre true e false; recolhido, os filhos ficam fora do DOM ou hidden.

## Behavior

- **B-1** [pedido: "Os grupos vêm recolhidos por padrão"] — THEN só as linhas do nível de cima aparecem (a raiz, os agentes filhos e os passos diretos da raiz); cada agente filho com passos abaixo tem o botão "N passos" com `aria-expanded="false"`, e os passos de dentro não estão no DOM; raiz e agente sem passos abaixo não têm botão.
- **B-2** [pedido: "O resumo de cada grupo bate com a soma dos filhos: contagem, duração do agente e custo"] — THEN o botão diz o número de passos de baixo ("1 passo" no singular), a coluna Duração do grupo é a do agente e a coluna Equivalente é a soma dos modelos de baixo, "equivalente não registrado" se nenhum tem preço.
- **B-3** [pedido: "Abrir e fechar funciona pelo teclado, com Enter e Espaço no botão"] — THEN clique, Enter e Espaço no botão alternam `aria-expanded` entre false e true e mostram ou escondem os passos diretos do grupo; o neto vem recolhido; o botão não abre o detalhe.
- **B-4** [pedido: "A linha do grupo continua abrindo o detalhe do agente"] — THEN clicar na linha do grupo, fora do botão, abre o detalhe (`aria-current="true"`) e não muda o grupo.
- **B-5** [pedido: "Abrindo todos os grupos, todo passo de antes está na tabela com os mesmos números"] — THEN, com todos os grupos abertos, os `data-span-id` são os da API, na ordem, com os mesmos tokens e equivalentes de antes.
- **B-6** [pedido: "O recuo é de 16 px por nível, com no máximo 2 níveis visuais"] — THEN o recuo da célula de nome é 8 + 16 × min(nível, 2) px; com filtro ("Só erros") os grupos ficam abertos (botão desabilitado, `aria-expanded="true"`) e o passo com erro aparece; sem o filtro voltam a recolhidos.

## Testes por comportamento

B-1: `tests/e2e/passos-grupos.spec.ts` PG-1. B-2: PG-2. B-3, B-4: PG-3. B-5: PG-4 (e `passos-tabela` PT-2, `spans`, `total-handoff` E1 a E3, `span-kinds`, `detalhe-abas`, `cartao-temperatura`, `procedencia` E-PROV). B-6: PG-5 (e `passos-tabela` PT-5). Conferência (fora do eval, por peso): `passos*`, `arvore*`, `spans*`, `traces*`, `procedencia*`, `detalhe*`, `layout*`, `controles-tipografia`, `totais`, `visual-geral` (axe V7).

Base (mensagem medida, rodada no ponto de partida, branch com os testes): PG-1 falha em `expect(received).toEqual(expected)` (a lista de linhas tem os passos de dentro: `Received + 6`); PG-2 em `expect(received).toMatch(expected)` (`Expected pattern: /^≈ US\$ 7,00$/`, `Received string: ""`); PG-3 falha em `expect(locator).toBeVisible()` (o botão `tr[data-span-id="g1"] .grupo-btn` não existe: `element(s) not found`); PG-4 e PG-5 em `expect(locator).toHaveAttribute(expected) failed` (`Expected: "true"`, `element(s) not found`). Os testes migrados (`grupos.ts`/`abrirGrupos`) passam na base e com a mudança.

Migração dos e2e antigos (feita antes do bind, sem perder asserção de dado): `cartao-temperatura`, `detalhe-abas` (o teste "agente com uma chamada só"), `span-kinds`, `total-handoff` (E1 a E3: `linhasDeModelo`), `passos-tabela` PT-5 e `procedencia` E-PROV abrem todos os grupos antes de ler os passos (helper `abrirGrupos`, que espera os passos e clica em cada botão recolhido até não sobrar); E-PROV também esconde `.passos .grupo-btn` da varredura de números (a contagem "N passos" é rótulo de linha, não métrica).

## Bordas

- entrada: grupo sem `modelo` de baixo deixa o Equivalente vazio; sem preço em nenhum, "equivalente não registrado" (tests/e2e/passos-grupos.spec.ts, PG-2)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere os Passos da execução 77 com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/passos-grupos.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-grupos.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/passos-grupos.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-grupos.spec.ts tests/e2e/passos-tabela.spec.ts tests/e2e/spans.spec.ts tests/e2e/total-handoff.spec.ts tests/e2e/span-kinds.spec.ts tests/e2e/detalhe-abas.spec.ts tests/e2e/cartao-temperatura.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 100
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
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
