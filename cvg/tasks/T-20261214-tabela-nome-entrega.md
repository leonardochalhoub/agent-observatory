---
id: T-20261214-tabela-nome-entrega
title: "Coluna Nome na aba Tabela: entrega do código pronto no painel-v1"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Tabela.tsx
  - tests/unit/tabela-nome.spec.ts
  - tests/unit/tabela-b.spec.ts
  - tests/e2e/tabela-nome.spec.ts
  - tests/e2e/papel-estrutural-r.spec.ts
creates_paths: []
tests:
  paths:
    - tests/unit/tabela-nome.spec.ts
    - tests/unit/tabela-b.spec.ts
    - tests/e2e/tabela-nome.spec.ts
    - tests/e2e/papel-estrutural-r.spec.ts
source_note: "tabela-nome-entrega (dono, 2026-12-14): folha de entrega; o código está no tip 330a7b1 e o merge do origin/painel-v1 entra nesta folha"
created: 2026-12-14T22:45:00Z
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
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T22:46:47Z
accepted: false
accepted_by: (none)
accepted_at: (none)
signed_off_sig: hmac-sha256-v3:705d1b9b:bb01380b5c5d076792b424603a536ccd0a0f320b295626edd2718546bbcdb88e
---

# "Coluna Nome na aba Tabela, com o mesmo título que o nó do grafo mostra"

> **Why:** regra do dono: não pode haver agente sem nome. A aba Tabela mostra só "worker" enquanto não tem coluna de nome. O código já está no tip 330a7b1 (folha tabela-nome e tabela-nome-c2, estacionadas por tempo, não por código). Esta folha entrega: merge do painel-v1 (PR 59 e PR 65), conferência limpa e PR.

---

## Goal

A aba Tabela tem a coluna Nome logo depois de Papel, com o mesmo título que o nó do grafo mostra. O branch fica em dia com `origin/painel-v1` (merge sem conflito de código) e a conferência limpa não tem vermelho novo contra a base.

---

## Context

- Ponto de partida: tip `330a7b1`. O `origin/painel-v1` tem commits novos (PR 59, papel estrutural, mexe na coluna Papel; PR 65, detalhe). O merge é o único conflito esperado, em `factory/runs.jsonl` (união das linhas dos dois lados).
- `src/lib/titulo.ts` (`tituloDoNo`): única regra do título; `Graph.tsx` e `Tabela.tsx` chamam.
- `src/components/Tabela.tsx`: `COLUNAS` (papel, nome, especialista, ...), `celulas(no, agora)`, `ordenar`, `cortaNome`.
- `tests/e2e/papel-estrutural-r.spec.ts`: Especialista é `thead th` nth(2), depois de Papel e Nome (correção do ciclo 2).
- Fixtures sintéticas: nada de banco real em teste.

---

## Ciclo anterior

- causa: tabela-nome (ciclo 1) e tabela-nome-c2 pararam no limite duro (106 min contra 35 estimados; c2 com 79 min). A estimativa não contava a conferência (duas suítes completas com cadeado, cerca de 30 min), e a máquina estava sobrecarregada. Não foi o código.
- correcao: esta folha entra como S, com a conferência e a espera pelo cadeado dentro da estimativa do `folha.py inicio`; o merge do painel-v1 é a primeira ação.
- skill: n/a nesta folha (lição de medição vai no relatório).

---

## Pedido do dono

- "não pode haver agente sem nome."
- "Acrescente a coluna Nome, logo depois de Papel."
- "Ela usa o mesmo título que o nó do grafo mostra, vindo da mesma função, sem segunda regra."
- "A coluna é ordenável como as outras."
- "O texto longo é cortado com reticências, e o nome completo aparece no title ou no hover."
- "O juiz mostra o nome que o nó dele mostra ('avaliador …')."
- "Um teste confere que o Nome da linha é igual ao título do nó correspondente."

---

## Behavior

- **B-1** [pedido: "Acrescente a coluna Nome, logo depois de Papel."] — `COLUNAS` tem `{ id: "nome", rotulo: "Nome" }` logo depois de `papel` e antes de `especialista`. A tabela renderiza essa coluna no cabeçalho e nas linhas (`td[data-coluna="nome"]`).
- **B-2** [pedido: "Ela usa o mesmo título que o nó do grafo mostra, vindo da mesma função, sem segunda regra."] — `tituloDoNo({ name, model, juiz })` em `src/lib/titulo.ts` é a única regra do título. `Graph.tsx` passa `juiz: n.layer === 0`; `Tabela.tsx` passa `juiz: no.papel === "juiz"`. A linha do nó e a célula Nome usam `firstLine(tituloDoNo(...))`.
- **B-3** [pedido: "O juiz mostra o nome que o nó dele mostra ('avaliador …')."] — juiz com `name` "judge" (qualquer caixa) e modelo "claude-x" vira "avaliador claude-x"; sem modelo, "avaliador sem modelo registrado". Juiz com outro nome mostra esse nome.
- **B-4** [pedido: "O texto longo é cortado com reticências, e o nome completo aparece no title ou no hover."] — `cortaNome(texto, 60)`: até 60 caracteres fica igual; acima disso, 59 caracteres e "…" (total de 60). A célula Nome leva `title` com o nome completo. O nó do grafo não muda de corte.
- **B-5** [pedido: "A coluna é ordenável como as outras."] — `ordenar(linhas, "nome", dir)` usa `localeCompare` em pt-BR; nome ausente fica sempre por último em asc e desc; empates mantêm a ordem de entrada. O botão do cabeçalho segue `aria-sort` como as outras colunas.
- **B-6** [pedido: "Um teste confere que o Nome da linha é igual ao título do nó correspondente."] — E2E `tests/e2e/tabela-nome.spec.ts` (TN-1): para cada linha da aba Tabela, a célula Nome (`title` ou texto) é igual ao `title` do `[data-testid="node"]` de mesmo `data-external-id`.
- **B-7** [pedido: "A coluna é ordenável como as outras."] — `tests/unit/tabela-b.spec.ts` espera `["papel", "nome", "especialista"]` nas três primeiras colunas; só essa asserção muda; as outras de tabela-b ficam.
- **B-8** [pedido: "Acrescente a coluna Nome, logo depois de Papel."] — `tests/e2e/papel-estrutural-r.spec.ts`: a coluna Especialista é `thead th` nth(2), depois de Papel e Nome. Asserção única; o resto do arquivo fica.

---

## Tabela de casos (um teste por linha em `tests/unit/tabela-nome.spec.ts`)

| Caso | Esperado |
|---|---|
| supervisor com título | o título (`tituloDoNo`, `juiz: false`) |
| worker com título | o título |
| juiz | `avaliador <modelo>`, igual ao nó do juiz |
| agente sem título | o mesmo texto que o nó mostra para `name` vazio ou nulo (vazio, e a ordem é nula) |
| nome com mais de 60 caracteres | cortado em 60 com "…", com o nome completo no `completo` (title) |
| ordenação pela coluna Nome | ordem alfabética pt-BR estável; nulos por último em asc e em desc |

---

## Bordas

- entrada: `tests/unit/tabela-nome.spec.ts` ("agente sem título", "nome com mais de 60 caracteres")
- legado: n/a — nenhum dado novo é gravado; o nome é o campo `name` que o nó já usa hoje
- colisao: `tests/unit/tabela-nome.spec.ts` ("juiz")
- tempo: n/a — função pura, sem data nem relógio
- falha: `tests/unit/tabela-nome.spec.ts` ("ordenação pela coluna Nome")
- real: n/a — o banco real não entra no teste; a prévia com dado real sai depois do PR, fora do gate

---

## Papéis

- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nora | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Success Criteria

Checkout limpo precisa de `npm ci` antes. Os evals rodam `npm run build` antes do e2e. Cada arquivo de teste roda sozinho, com `test -f` antes. Suítes completas (e2e e vitest) rodam com `flock /tmp/agent-observatory-e2e.lock <comando>`.

```bash
# eval_1: o merge do origin/painel-v1 está no HEAD, sem marca de conflito, com typecheck verde
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  git fetch -q origin painel-v1 && git merge-base --is-ancestor origin/painel-v1 HEAD \
    && ! grep -rnE '^(<<<<<<<|=======|>>>>>>>)( |$)' src tests factory cvg \
    && npm run typecheck
}

# eval_2: B-1 B-2 B-3 B-4 B-5 (unitário da coluna Nome sozinho) e B-7 (colunas de tabela-b)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/unit/tabela-nome.spec.ts && npx vitest run tests/unit/tabela-nome.spec.ts && npx vitest run tests/unit/tabela-b.spec.ts
}

# eval_3: B-6 e B-8 (e2e da coluna Nome sozinho, com a asserção de Especialista na posição nova)
eval_3() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  test -f tests/e2e/tabela-nome.spec.ts && npm run build && npx playwright test tests/e2e/tabela-nome.spec.ts --max-failures=3 && npx playwright test tests/e2e/papel-estrutural-r.spec.ts --max-failures=3
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: merge do origin/painel-v1 no HEAD, sem marca de conflito, com typecheck verde
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: unitários da coluna Nome (casos da tabela), e colunas de tabela-b
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7]
    terminal: false
    expected_duration_sec: 300
  - id: eval_3
    description: e2e da coluna Nome igual ao título do nó, e a posição de Especialista
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6, B-8]
    terminal: true
    expected_duration_sec: 600

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: claude-haiku-5-5
    effort: medium
```

---

## Exit Check

```bash
# Prova final: só passa com os três evals verdes.
eval_1 && eval_2 && eval_3
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e voltar ao commit do bind. O merge do painel-v1 sai com `git reset --hard <commit do bind>` só no branch desta folha.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha, pelo `folha.py fim`, com `agentes` do Papéis acima e as notas de temperatura e modelo. Estimativa e teto vêm do `folha.py inicio`.

- **Key metric:** eval_1, eval_2 e eval_3 verdes na conferência limpa; vermelhos não passam da base.
- **Alert condition:** mesmo achado depois de corrigido, 10 min sem commit ou veredito, ou o teto do `folha.py progresso`.
- **Log tail:** saída de `npx vitest run` e `npx playwright test` no worktree do loop.

---

## Anti-Patterns

- **Não copie a regra do título.** Uma função só, em `src/lib/titulo.ts`; Graph e Tabela chamam.
- **Não afrouxe teste.** Só a asserção de colunas em `tests/unit/tabela-b.spec.ts` e a de Especialista em `papel-estrutural-r.spec.ts` mudam.
- **Não mude o servidor.** O nome já vem pronto em `name`.
- **Não leia banco real em teste.** Fixture sintética.

---

## Do-Not-Touch

- abas decisões e tokens do painel de detalhe (`src/components/Detail.tsx`), `src/components/Fields.tsx`, `src/components/Spans.tsx`: outro worker está nelas (workspace pollock).
- `src/server/`, `src/app/`, `tests/fixtures/`, `factory/` (exceto o merge), `cvg/` (exceto este spec), `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`, config do Orca.
- `main`: nada nesta folha toca a `main`.

---

## Open Questions

(none — this task is fully specified)
