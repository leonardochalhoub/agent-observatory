---
id: T-20261214-tabela-nome-c2
title: "Coluna Nome na aba Tabela: asserção de Especialista na posição nova"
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
  - tests/e2e/papel-estrutural-r.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/papel-estrutural-r.spec.ts
source_note: "tabela-nome-c2 (dono, 2026-12-14): ciclo novo; a coluna Nome desloca Especialista na aba Tabela"
created: 2026-12-14T21:00:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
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
signed_off_at: 2026-12-14T20:57:18Z
accepted: false
accepted_by: (none)
accepted_at: (none)
signed_off_sig: hmac-sha256-v3:705d1b9b:74529b16eb1b306924c99bc82b7f1277c81477141a85e848783b6aa9ef8544a3
---

# "Coluna Nome na aba Tabela, com o mesmo título que o nó do grafo mostra"

> **Why:** regra do dono: não pode haver agente sem nome. Na execução "Terminar o E2E da Escola Sem Diploma" os workers têm título ("Auth callback orphan…", "Caminho do aluno e2e…", "E2E do caminho do aluno"), mas a aba Tabela mostra só "worker", porque não tem coluna de nome.

---

## Goal

A aba Tabela ganha a coluna Nome, logo depois de Papel. O texto dela sai da mesma função que o nó do grafo usa para o título. Pronto quando o Exit Check passa, sem falha nova contra a base.

---

## Context

- `src/components/Graph.tsx` (`build`, linha `fullName`): juiz é `n.layer === 0` e `n.name` igual a "judge" (qualquer caixa) vira `avaliador <modelo>` ou `avaliador sem modelo registrado`; senão vale `n.name`. A linha do nó usa `firstLine(fullName(n))` e o `title` do nó é `fullName(n)`.
- `src/components/Tabela.tsx`: `COLUNAS` (papel, especialista, modelo, ...), `celulas(no, agora)` e `ordenar`. A célula de papel de juiz usa `nomeDoJuiz` (que é outro texto: "juiz <nome>").
- `src/components/format.ts`: `firstLine`.
- Nome do nó vem de `src/server/metrics.ts` (`name`, já com o fallback do servidor: nome, título, papel ou id externo). Nada muda no servidor.
- Testes de coluna: `tests/unit/tabela-b.spec.ts` (linha que confere as duas primeiras colunas) precisa mudar para papel, nome, especialista.
- Fixtures sintéticas: nada de banco real em teste. Nomes e modelos nos testes são inventados.

---

## Ciclo anterior

- causa: o ciclo 1 (`T-20261214-tabela-nome`, commit 72e90df) passou nos evals, mas a conferência limpa achou um vermelho novo: `tests/e2e/papel-estrutural-r.spec.ts` (aba Tabela) lia Especialista em `thead th` nth(1). A coluna Nome entra entre Papel e Especialista, então o índice passa a ser 2. O arquivo não estava em `touches_paths`, então o worker do ciclo 1 não podia mudá-lo.
- correcao: o arquivo entra em `touches_paths` e `tests.paths`; a asserção de posição de Especialista passa a nth(2). Nenhuma outra asserção muda. O código do ciclo 1 não muda.
- skill: lição para a fabrica-licoes (não editada aqui, a pedido do coordenador): coluna nova em cabeçalho desloca asserções por índice; antes do bind, listar em touches todo teste que lê índice de coluna (`grep -rn "thead th" tests/`).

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
- **B-2** [pedido: "Ela usa o mesmo título que o nó do grafo mostra, vindo da mesma função, sem segunda regra."] — `tituloDoNo({ name, model, juiz })` em `src/lib/titulo.ts` é a única regra do título (o `fullName` de hoje, movido para lá). `Graph.tsx` passa `juiz: n.layer === 0`; `Tabela.tsx` passa `juiz: no.papel === "juiz"`. A linha do nó e a célula Nome usam `firstLine(tituloDoNo(...))`.
- **B-3** [pedido: "O juiz mostra o nome que o nó dele mostra"] — juiz com `name` "judge" (qualquer caixa) e modelo "claude-x" vira "avaliador claude-x"; sem modelo, "avaliador sem modelo registrado". Juiz com outro nome mostra esse nome.
- **B-4** [pedido: "O texto longo é cortado com reticências, e o nome completo aparece no title ou no hover."] — `cortaNome(texto, 60)`: até 60 caracteres fica igual; acima disso, 59 caracteres e "…" (total de 60). A célula Nome leva `title` com o nome completo (`Celula.completo`). O nó do grafo não muda de corte.
- **B-5** [pedido: "A coluna é ordenável como as outras."] — `ordenar(linhas, "nome", dir)` usa `localeCompare` em pt-BR; nome ausente fica sempre por último em asc e desc; empates mantêm a ordem de entrada (sort estável). O botão do cabeçalho segue `aria-sort` como as outras colunas.
- **B-6** [pedido: "Um teste confere que o Nome da linha é igual ao título do nó correspondente."] — E2E: para cada linha da aba Tabela, a célula Nome (texto ou `title`) é igual ao `title` do `[data-testid="node"]` de mesmo `data-external-id`, no caso de fixture com nomes de até 60 caracteres.
- **B-8** [pedido: "Acrescente a coluna Nome, logo depois de Papel."] — `tests/e2e/papel-estrutural-r.spec.ts` (aba Tabela): a coluna Especialista é `thead th` nth(2), depois de Papel e Nome. Asserção única mudada; o resto do arquivo fica.
- **B-7** [pedido: "O texto longo é cortado com reticências"] — o cabeçalho Nome e as células seguem `aria-sort` e `data-coluna` do padrão da tabela; `tests/unit/tabela-b.spec.ts` passa a esperar `["papel", "nome", "especialista"]` nas duas primeiras colunas. Só essa asserção muda; as outras de tabela-b ficam.

---

## Tabela de casos (escrita antes do bind; um teste por linha em `tests/unit/tabela-nome.spec.ts`)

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
- real: n/a — conferência com o banco real vai na prévia depois do merge, fora do gate

---

## Papéis

- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nora | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Success Criteria

Checkout limpo precisa de `npm ci` antes. Os evals rodam `npm run build` antes do e2e. Cada arquivo novo de teste roda sozinho, com `test -f` antes.

```bash
# eval_1: B-1 B-2 B-3 B-4 B-5 B-7 (unitários: coluna, título compartilhado, juiz, corte, ordenação)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/unit/tabela-nome.spec.ts && npm run typecheck && npm run build && npx vitest run tests/unit/tabela-nome.spec.ts tests/unit/tabela-b.spec.ts
}

# eval_2: B-1 B-2 B-6 B-8 (e2e: a aba Tabela mostra a coluna Nome igual ao título do nó; e a posição de Especialista)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  test -f tests/e2e/tabela-nome.spec.ts && npm run build && test -f tests/e2e/papel-estrutural-r.spec.ts && npx playwright test tests/e2e/tabela-nome.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/papel-estrutural-r.spec.ts --max-failures=3
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: testes unitários da coluna Nome (casos da tabela), do título compartilhado, do juiz, do corte e da ordenação; e a asserção de colunas de tabela-b
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7]
    terminal: true
    expected_duration_sec: 300
  - id: eval_2
    description: e2e da aba Tabela com a coluna Nome, igual ao título do nó, e o e2e atual da Tabela
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-6, B-8]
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
# Prova final: só passa com os dois evals verdes.
eval_1 && eval_2
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e apagar os arquivos criados; voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha, pelo `folha.py fim`, com `agentes` do Papéis acima e as notas de temperatura e modelo. Estimativa e teto vêm do `folha.py inicio`.

- **Key metric:** eval_1 e eval_2 verdes na conferência limpa; vermelhos não passam da base.
- **Alert condition:** mesmo achado depois de corrigido, 10 min sem commit ou veredito, ou o teto do `folha.py progresso`.
- **Log tail:** saída de `npx vitest run` e `npx playwright test` no worktree do loop.

---

## Anti-Patterns

- **Não copie a regra do título.** Uma função só, em `src/lib/titulo.ts`; Graph e Tabela chamam.
- **Não afrouxe teste.** Só a asserção de colunas em `tests/unit/tabela-b.spec.ts` muda.
- **Não mude o servidor.** O nome já vem pronto em `name`.
- **Não leia banco real em teste.** Fixture sintética.

---

## Do-Not-Touch

- abas decisões e tokens do painel de detalhe (`src/components/Detail.tsx` nas abas decisões e tokens), `src/components/Fields.tsx`, `src/components/Spans.tsx`: outro worker está nelas, no workspace pollock.
- `src/server/`, `src/app/`, `tests/fixtures/`, `factory/`, `cvg/` (exceto este spec), `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`, config do Orca.

---

## Open Questions

(none — this task is fully specified)
