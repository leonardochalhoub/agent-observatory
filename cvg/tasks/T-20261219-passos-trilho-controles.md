---
id: T-20261219-passos-trilho-controles
title: "Passos: trilho fino de duração, controles numa barra e Mostrar mais"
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
created: 2026-12-19T15:48:19Z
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
signed_off_at: 2026-12-19T16:11:12Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T17:11:54Z
accepted_tier: 1
accepted_attempt_id: 0bd15265-9eed-44c1-b157-abddd14c6cae
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4a0cfcf2d50afe1a8eb6e001b98570ee0d1694d4cc4670a9d328c258c98513d7
acceptance_record_digest: sha256:1b115f37595aebfeb334524a20adeebb8169cc15f358bed1f2b384f6fb6380dc
signed_off_sig: hmac-sha256-v3:705d1b9b:4a0cfcf2d50afe1a8eb6e001b98570ee0d1694d4cc4670a9d328c258c98513d7
---

# "Passos: trilho fino de duração, controles numa barra e Mostrar mais"

> **Why:** Revisão do Designer (F6g/F6h, seção 1): a tabela de Passos mostra os controles soltos, "Mais N itens" num `details` e nenhuma noção de proporção da duração. Esta folha põe o trilho fino na coluna Duração, junta "Tipo de passo", "Só erros" e o contador numa barra de 36 px e troca "Mais N itens" por "Mostrar mais N". Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Em `Spans.tsx`, a coluna Duração ganha um trilho fino proporcional ao maior do mesmo nível; os controles ficam numa barra de 36 px com o contador "mostrando X de Y"; a lista mostra 30 linhas e o botão "Mostrar mais N" soma 30 por clique. Nenhum passo, número ou fonte some. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Spans.tsx` e `src/app/globals.css`. Ficam como estão: grupos recolhíveis (F6h passos-grupos), `onlyCalls`, `timeBars`, `filterSpans`, `visiveis`, `Detail`, totais, handoff, a linha clicável e as colunas. `Capped.tsx` não muda (outros quadros o usam); os Passos deixam de usá-lo.

1. **Trilho.** Função exportada `maiorPorNivel(spans)`: `Map` de `depth` para a maior `durationMs` entre **todos** os passos (não só os visíveis) que não são de `SEM_METRICA` e têm duração. Na célula `duracao` de passo com duração, depois do `Num` da duração: se `status === "erro"`, `<span className="muted"> erro</span>`; e sempre `<span className="trilho" aria-hidden="true" data-testid="trilho" data-erro={erro ? "true" : undefined}><i style={{ width: `max(2px, ${pct}%)` }} /></span>`, com `pct` = `durationMs / maior * 100` (0 se o maior é 0). Passo sem duração ("não registrada") e os tipos de `SEM_METRICA` não têm trilho.
2. **Controles.** O `<p>` dos filtros vira `<div className="controles-passos">` com, nesta ordem: o `label` "Tipo de passo" com o `select` de sempre, o `label` com o `checkbox` e o texto "Só erros" e `<span className="muted" data-testid="passos-contador">mostrando X de Y</span>`. `Y` = número de linhas da lista agora (depois do filtro e dos grupos recolhidos), `X` = `min(limite, Y)`, ambos em pt-BR (`toLocaleString("pt-BR")`). Mudar um filtro volta o limite a 30.
3. **Mostrar mais.** Estado `limite` (começa em 30). Uma só tabela (`caption` "Passos da execução", `thead` com as 5 colunas, `tbody` com as primeiras `limite` linhas); sai o uso de `Capped`, o parâmetro `primeira` e a legenda "Mais passos, nas mesmas colunas". Abaixo da tabela, enquanto sobrarem linhas, `<button type="button" className="passos-mais" onClick={() => setLimite(limite + 30)}>Mostrar mais {Math.min(30, sobra)}</button>`; sem sobra, o botão não existe.
4. **Vazio.** Sem passo no filtro: "Nenhum passo com erro" quando só "Só erros" está ativo (tipo "todos"); nos demais casos "Nenhum passo com este filtro.".
5. **CSS** (`globals.css`, só tokens): `.controles-passos { display: flex; align-items: center; gap: 16px; height: 36px; margin: 8px 0; font-size: 13px; }`, `.controles-passos .muted { margin-left: auto; font-variant-numeric: tabular-nums; }`, a até 899 px `.controles-passos { height: auto; min-height: 44px; flex-wrap: wrap; gap: 8px 16px; }`; `.passos .trilho { display: block; height: 4px; margin-top: 3px; background: var(--color-subtle); }`, `.passos .trilho i { display: block; height: 100%; background: var(--color-muted); }`, `.passos .trilho[data-erro] i { background: var(--color-expense); }`, `.passos-mais { margin: 8px 0; }`. Nada de preto nem de cor nova.
6. Sem lista, sem `hr`, sem barras fora do trilho. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Trilho de duração:
- 4 px de altura;
- fundo --color-subtle e preenchimento --color-muted, nunca preto;
- largura proporcional ao maior do mesmo nível, com mínimo de 2 px;
- aria-hidden;
- com erro, preenchimento --color-expense e o texto "erro".
Controles:
- "Tipo de passo" e "Só erros" numa barra única, com rótulos visíveis e 36 px de altura;
- o contador "mostrando X de Y";
- 30 linhas visíveis e o botão Mostrar mais N (mais 30 por clique) no lugar do texto Mais N itens.
Critérios f), h) e i) do Designer:
- f) A barra tem altura computada de 4 px, largura proporcional (teste com 3 durações conhecidas) e aria-hidden="true".
- h) "Mostrar mais" soma exatamente 30 (ou o restante), e o contador reflete o total real.
- i) Com "Só erros" ativo, aparecem só linhas com erro e o contador fica coerente. Sem nenhuma, aparece Nenhum passo com erro.
Nenhum trilho nem traço fica fora da coluna Duração. A altura computada da barra de controles é 36 px (±1).

## Behavior

- **B-1** [pedido: "largura proporcional ao maior do mesmo nível, com mínimo de 2 px"] — THEN o trilho tem 4 px de altura e `aria-hidden="true"`; o preenchimento do maior do nível ocupa o trilho inteiro, o de metade da duração ocupa metade (±1,5 px) e o de 1 ms contra 4 s mede 2 px; passo sem duração não tem trilho.
- **B-2** [pedido: "fundo --color-subtle e preenchimento --color-muted, nunca preto"] — THEN o fundo do trilho é `--color-subtle`, o preenchimento `--color-muted` (nunca `--color-ink`); com erro o preenchimento é `--color-expense` e a célula Duração diz "erro"; sem erro não diz.
- **B-3** [pedido: "Nenhum trilho nem traço fica fora da coluna Duração"] — THEN todo `.trilho` está numa célula `duracao`; não há `hr` nem `span-bar` ou `span-track` na seção.
- **B-4** [pedido: "numa barra única, com rótulos visíveis e 36 px de altura"] — THEN a barra `.controles-passos` tem "Tipo de passo" e "Só erros" visíveis, o contador "mostrando 30 de 71" e altura de 36 px (±1) a 1440.
- **B-5** [pedido: "Mostrar mais N (mais 30 por clique) no lugar do texto Mais N itens"] — THEN 30 linhas à vista; "Mostrar mais 30" leva a 60 e o contador a "mostrando 60 de 71"; depois "Mostrar mais 11" leva a 71 e o botão some; nenhum "Mais N itens".
- **B-6** [pedido: "Sem nenhuma, aparece Nenhum passo com erro"] — THEN com "Só erros" aparecem só os passos com erro e os ancestrais, com o contador coerente ("mostrando 2 de 2"); sem nenhum erro, "Nenhum passo com erro".

## Testes por comportamento

B-1 a B-3: `tests/e2e/passos-trilho-controles.spec.ts` TC-1, TC-2, TC-3 (e `passos-tabela` PT-4, `spans` "sem barras"). B-4: TC-4. B-5: TC-5 (e `passos-tabela` PT-6, `spans`). B-6: TC-6 (e `spans` filtro). Conferência (fora do eval, por peso): `passos*`, `arvore*`, `spans*`, `traces*`, `procedencia*`, `detalhe*`, `layout*`, `controles-tipografia`, `totais`, `visual-geral` (axe V7).

Base (mensagem medida, rodada no ponto de partida, branch com os testes): TC-1 falha em `expect(locator).toHaveAttribute(expected) failed` (`Expected: "true"`, `element(s) not found`: não existe `.trilho`); TC-2 em `expect(locator).toHaveCount(expected)` (esperado 1 trilho, 0 na página); TC-3 em `expect(received).toEqual(expected)` (`total: 4` esperado, 0 recebido); TC-4 em `expect(locator).toBeVisible()` (`.controles-passos`, `element(s) not found`); TC-5 em `expect(locator).toHaveCount(expected)` (`Expected: 30`, `Received: 71`); TC-6 em `expect(locator).toHaveText(expected)` (`passos-contador`, `Expected: "mostrando 2 de 2"`, `element(s) not found`).

Migração dos e2e antigos (feita antes do bind, sem perder asserção de dado): `spans.spec` (30 no DOM em vez de 81 à vista; as 81 linhas, na ordem da API, vêm de `mostrarTudo`; duração do passo com erro, "1 s erro"), `passos-tabela` PT-1, PT-2, PT-6 (`mostrarTudo` no lugar de clicar em "Mais 51 itens"), `total-handoff` (`linhasDeModelo` com `mostrarTudo`), `procedencia` E-PROV (esconde `passos-contador` e `.passos-mais` da varredura de números). O helper `abrirGrupos` (em `tests/e2e/grupos.ts`) agora também clica em "Mostrar mais"; `mostrarTudo` só clica em "Mostrar mais".

## Bordas

- entrada: passo sem duração não tem trilho e a célula diz "não registrada"; lista vazia no filtro de erros diz "Nenhum passo com erro" (tests/e2e/passos-trilho-controles.spec.ts, TC-1 e TC-6)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere os Passos da execução 77 com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/passos-trilho-controles.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-trilho-controles.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/passos-trilho-controles.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-trilho-controles.spec.ts tests/e2e/passos-grupos.spec.ts tests/e2e/passos-tabela.spec.ts tests/e2e/spans.spec.ts tests/e2e/total-handoff.spec.ts --max-failures=3; }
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
