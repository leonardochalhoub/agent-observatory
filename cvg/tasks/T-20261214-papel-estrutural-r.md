---
id: T-20261214-papel-estrutural-r
title: "Papel estrutural no grafo, no cartão e na aba Tabela"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/lib/papel.ts
  - src/server/papel.ts
  - src/server/metrics.ts
  - src/components/Graph.tsx
  - src/components/AgentCard.tsx
  - src/components/Tabela.tsx
  - tests/unit/papel.spec.ts
  - tests/unit/papel-ingestao.spec.ts
  - tests/unit/tabela-a.spec.ts
  - tests/unit/tabela-b.spec.ts
  - tests/e2e/cartao-papel.spec.ts
  - tests/e2e/grafo-tela.spec.ts
creates_paths:
  - tests/unit/papel-estrutural-r.spec.ts
  - tests/e2e/papel-estrutural-r.spec.ts
tests:
  paths:
    - tests/unit/papel-estrutural-r.spec.ts
    - tests/e2e/papel-estrutural-r.spec.ts
    - tests/unit/papel.spec.ts
    - tests/unit/papel-ingestao.spec.ts
    - tests/unit/tabela-a.spec.ts
    - tests/unit/tabela-b.spec.ts
    - tests/e2e/cartao-papel.spec.ts
    - tests/e2e/grafo-tela.spec.ts
source_note: "degrau seguinte (Sonnet 5.5 low): mesma folha, evals redesenhados sobre o painel-v1 atual"
created: 2026-12-14T19:30:00Z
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
signed_off_at: 2026-12-14T19:33:56Z
accepted: false
accepted_by: (none)
accepted_at: (none)
signed_off_sig: hmac-sha256-v3:705d1b9b:62299420a6feefca076fe5d0f7541d3e6428bd603ad8f882d8cd8e3cf9fff139
---

# "Papel estrutural no grafo, no cartão e na aba Tabela"

> **Why:** na execução "Terminar o E2E da Escola Sem Diploma" o nó de cima (supervisor) mostra "papel: worker", os três de baixo mostram "papel: não declarado", e o cabeçalho diz "1 supervisor, 3 workers". O papel saiu do campo `role` (que é o especialista) e não da posição no grafo.

---

## Goal

Cada nó e cada cartão de agente (nó, hover e foco) mostram um papel estrutural em negrito (supervisor, worker, sub-worker, agente, executor ou juiz), igual ao que o cabeçalho de contagem usa. O especialista fica numa linha própria, com o catálogo. Pronto quando o Exit Check passa, sem falha nova contra a base.

---

## Context

- `src/lib/papel.ts`: `candidatos()` hoje põe papel a partir de `kind`/`role` (bot → worker; subagente → subagente; juiz/supervisor/executor do banco). Papel deixa de vir daí.
- `src/server/metrics.ts` (`runTree`): já sabe juízes (`role === "judge"`), filhos de delegação (`spawn`, sem juízes) e a raiz. É aqui que o papel é calculado, por posição.
- `src/components/Graph.tsx` (`card`, `build`, cabeçalho `graph-header`): hoje o título é o nome, a linha "papel:" vem de `PapelLinhas`, e o cabeçalho usa `1 supervisor` fixo e `nodes.length - judges - 1` para workers.
- `src/components/Tabela.tsx` (`celulas`, `COLUNAS`): a coluna Papel usa o `role` (que é o especialista).
- `src/components/AgentCard.tsx`: `PapelLinhas` com "papel:" e nome em negrito.
- Papel por posição, uma regra só (função pura `papelDaPosicao` em `src/lib/papel.ts`), na ordem de precedência:

| Situação | Papel |
|---|---|
| juiz (`role` de juiz, aresta "avalia") | juiz |
| executor do cvg (`kind` fabrica_role, `role` executor) | executor |
| raiz da execução com filhos | supervisor |
| raiz sem filhos (execução de um agente só) | agente |
| filho de supervisor (filho da raiz) | worker |
| filho de worker (filho de não-raiz) | sub-worker |
| sem pai de delegação e fora da raiz (participou ou recebeu a tarefa) | worker |

- Subagente (`subagente`) deixa de ser papel: um filho de delegação recebe worker ou sub-worker pela posição.
- A coluna `papel` do banco deixa de ser fonte: `runTree` recalcula a cada leitura. Não há mais "não declarado" para papel.
- Especialista: continua vindo das fontes estruturadas (1 subagent_type, 2 Converge/Fábrica, 3 registro do medidor, 4 role do banco como nome de bot ou subagente). Só o especialista pode ser "não declarado".
- Cabeçalho: `cabecalho(papeis)` puro, em `src/lib/papel.ts`. Forma: `1 <papel da raiz>, N workers, M juízes`; sub-workers só entram quando há pelo menos um ("K sub-workers", depois de workers e antes de juízes). Papel da raiz vem da própria tabela (supervisor ou agente, ou executor). Sem a raiz com filhos, o cabeçalho diz "1 agente, 0 workers, 0 juízes".
- Sem papel na janela "ver a fonte": o papel é a posição, não uma fonte numerada. O título em negrito é texto puro, sem botão.
- Os testes já estão escritos e commitados (lista em `tests:`): faça o código passar neles, sem alterá-los.
- Fixtures sintéticas: nada de banco real em teste (regra da folha). Nomes de bot e de especialista nos testes são inventados, e o único exemplo de texto real vem do dono só como referência.

---

## Pedido do dono

- "O papel é estrutural e é o mesmo do cabeçalho de contagem"
- "O papel nunca aparece como "não declarado"."
- "O especialista sai das fontes estruturadas da folha cartao-papel."
- "O campo `role` (por exemplo "Tech Lead Software Engineer") é especialista, não papel."
- "O título do nó volta a ser o papel em negrito."
- "A linha "papel:" sai do nó, para não repetir o dado."
- "A linha "especialista: <nome> (<catálogo>)" fica."
- "O cartão de hover e de foco segue a mesma regra."
- "Na aba Tabela, a coluna Papel usa o papel estrutural. O especialista ganha coluna própria."
- "Faltam testes que conferem que a contagem do cabeçalho e os papéis dos nós batem."
- "Mantenha os testes atuais de cartao-papel. Se alguma asserção deles contradiz a regra acima, mude e explique no PR."

---

## Behavior

- **B-1** [pedido: "O papel é estrutural e é o mesmo do cabeçalho de contagem"] — `papelDaPosicao({ juiz, executor, raiz, comFilhos, pai })` em `src/lib/papel.ts` é pura e devolve um dos seis papéis, na ordem da tabela do Context. `pai` é `"raiz"`, `"outro"` ou `null` (sem pai de delegação). Uma teste por linha da tabela em `tests/unit/papel-estrutural-r.spec.ts`, com fixture sintética. `runTree` calcula o papel de cada nó com ela.
- **B-2** [pedido: "O papel nunca aparece como"] — `Papel` não aceita nulo: `Node.papel` é sempre um dos seis; `papelRotulo` sem ramo "não declarado". Teste unitário percorre as situações da tabela e confere que nenhuma devolve nulo. E2E: nenhum "não declarado" no título do nó nem do cartão.
- **B-3** [pedido: "O especialista sai das fontes estruturadas da folha cartao-papel."] — `candidatos()` não produz papel. O role de bot, de subagente sem chamada e de sessão da Fábrica vira só especialista, na fonte que já tem. Teste em `tests/unit/papel.spec.ts`: bot com role "Líder sintético" dá especialista "Líder sintético (outro)" e papel nenhum na candidatura; "não declarado" só no especialista.
- **B-4** [pedido: "O título do nó volta a ser o papel em negrito."] — o nó (`Graph.tsx`, `card`) mostra o papel em `<strong>` como primeira linha, depois o nome, depois "especialista: <nome> (<catálogo>)" ou "especialista: não declarado". Nenhum texto "papel:" no nó. E2E em `tests/e2e/papel-estrutural-r.spec.ts`: o nó da raiz com filhos tem `strong` "supervisor"; o filho tem `strong` "worker"; "papel:" não aparece.
- **B-5** [pedido: "O cartão de hover e de foco segue a mesma regra."] — `AgentCard.tsx`: a primeira linha em negrito é o papel; o nome vem numa linha comum logo abaixo; sem "papel:"; a linha de especialista segue com o botão "ver a fonte" quando há fonte. E2E: hover no worker mostra `strong` "worker" e nenhum "papel:" no cartão.
- **B-6** [pedido: "Faltam testes que conferem que a contagem do cabeçalho e os papéis dos nós batem."] — o cabeçalho de `Graph.tsx` (`graph-header`) usa `cabecalho(papeis)` sobre os mesmos papéis dos nós. Teste unitário de `cabecalho` com fixture sintética (1 supervisor, 3 workers, 2 juízes, 1 sub-worker) e teste E2E que conta os títulos em negrito de cada papel e confere com o cabeçalho. Caso de um agente só: "1 agente, 0 workers, 0 juízes".
- **B-7** [pedido: "Mantenha os testes atuais de cartao-papel. Se alguma asserção deles contradiz a regra acima, mude e explique no PR."] — os testes de `tests/unit/papel.spec.ts`, `tests/unit/papel-ingestao.spec.ts` e `tests/e2e/cartao-papel.spec.ts` ficam. Só as asserções que dizem papel por role ("papel: subagente", "papel: worker" do bot, "papel: não declarado", "subagente") mudam. O PR lista cada mudança com o motivo.
- **B-8** [pedido: "para não repetir o dado."] — a linha "papel:" sai do nó e do cartão; a linha "especialista: <nome> (<catálogo>)" fica como está, com "não declarado" só quando o especialista não tem fonte. E2E em `tests/e2e/papel-estrutural-r.spec.ts`: nenhum "papel:" no nó nem no cartão; a linha de especialista aparece.

- **B-9** [pedido: "Na aba Tabela, a coluna Papel usa o papel estrutural. O especialista ganha coluna própria."] — `Tabela.tsx`: a célula Papel é `no.papel` (no juiz, "juiz" seguido do nome, como hoje); coluna nova `especialista` ("Especialista") logo depois de Papel, com `especialistaRotulo(no)` e ordem nula quando não há especialista. Testes: `tests/unit/tabela-a.spec.ts`, `tests/unit/tabela-b.spec.ts` e `tests/e2e/papel-estrutural-r.spec.ts`. A asserção de cabeçalho em `tests/e2e/grafo-tela.spec.ts` passa a contar o sub-worker.

---

## Bordas

- entrada: `tests/unit/papel-estrutural-r.spec.ts` ("tabela: uma linha por situação", "raiz sem filhos", "filho de raiz", "filho de não-raiz")
- legado: `tests/unit/papel-estrutural-r.spec.ts` ("banco com papel worker gravado numa raiz: runTree recalcula e devolve supervisor")
- colisao: `tests/unit/papel-estrutural-r.spec.ts` ("juiz vence executor e raiz", "executor vence supervisor", "role supervisor de bot não cria papel")
- tempo: n/a — a posição vem da árvore de arestas; sem data nem fuso
- falha: `tests/unit/papel-estrutural-r.spec.ts` ("sem pai de delegação e fora da raiz: worker, nunca não declarado")
- real: n/a — conferência com o banco real é local e vai na prévia depois do merge, fora do gate

---

## Papéis

- supervisor: Ceres | agentspec:architect:genai-architect
- worker: Vega | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Success Criteria

Checkout limpo precisa de `npm ci` antes; o eval roda typecheck e unitários, depois o e2e focado. Sem subshell: o shellcheck do gate acusa SC2030/SC2031 no `export` dentro de `( )`.

```bash
# eval_1: B-1 B-2 B-3 B-9 (tabela de papéis, cabeçalho, especialista e células da Tabela)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/unit/papel-estrutural-r.spec.ts && npm run typecheck && npm run build && npx vitest run tests/unit/papel-estrutural-r.spec.ts tests/unit/papel.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/tabela-a.spec.ts tests/unit/tabela-b.spec.ts
}

# eval_2: B-4 B-5 B-6 B-7 B-8 B-9 (nó, cartão, cabeçalho e aba Tabela no navegador)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  test -f tests/e2e/papel-estrutural-r.spec.ts && npm run build && npx playwright test papel-estrutural-r.spec.ts cartao-papel.spec.ts grafo-tela.spec.ts tabela-b.spec.ts --max-failures=2
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: tipos, testes unitários da tabela de papel, do cabeçalho, do especialista e das bordas
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-6, B-9]
    terminal: true
    expected_duration_sec: 300
  - id: eval_2
    description: e2e do nó, do cartão de hover e foco e do cabeçalho com os papéis, mais os testes atuais de cartao-papel
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 900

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
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
# Prova final: só passa com os dois evals verdes.
eval_1 && eval_2
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) ; voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha, pelo `folha.py fim`, com `agentes` do Papéis acima e as notas de temperatura e modelo.

- **Expected duration:** 35 min (mediana das últimas 5 folhas S aceitas); teto duro 70 min.
- **Key metric:** eval_1 e eval_2 verdes na conferência limpa.
- **Alert condition:** mesmo achado depois de corrigido, 10 min sem commit ou veredito, ou 70 min.
- **Log tail:** saída de `npx playwright test` e `npm test` no worktree do loop.

---

## Anti-Patterns

- **Não ponha papel no lugar do role.** O role é especialista; quem diz o papel é a posição na árvore.
- **Não afrouxe teste.** Só as asserções listadas em B-7 mudam, e cada mudança sai no PR com o motivo.
- **Não deixe "não declarado" no papel.** Só o especialista pode ser "não declarado".
- **Não leia banco real nem o medidor real em teste.** Fixture sintética.
- **Não mexa no cabeçalho com número fixo.** Ele sai dos mesmos papéis dos nós.

---

## Do-Not-Touch

- tests/ (já escritos antes do bind), factory/, cvg/ (exceto este spec), .claude/, src/server/adapters/, src/server/ingest.ts, src/server/db.ts, o painel de detalhe (src/components/Fields.tsx e Spans.tsx), scripts/, ~/fabrica, ~/fabrica-uso, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
