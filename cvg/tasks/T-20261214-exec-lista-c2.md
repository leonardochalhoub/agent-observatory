---
id: T-20261214-exec-lista-c2
title: "Lista de execuções legível"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []
supersedes: T-20261214-exec-lista

touches_paths:
  - src/server/label.ts
  - src/server/metrics.ts
  - src/components/Runs.tsx
  - src/app/globals.css
  - tests/unit/exec-lista.spec.ts
  - tests/e2e/exec-lista.spec.ts
creates_paths:
  - src/server/label.ts
source_note: "Pedido do dono, folha exec-lista."
created: 2026-12-14T03:28:06Z
tags: [v1]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T03:52:41Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-14T03:54:18Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:2f702c30eba12d68032f08ec23a0bc6b10e56c181b3b27d6637b3eaae092e063
accepted_tier: 1
accepted_attempt_id: 4ebbb922-a0e9-434f-becd-379e75fe7f1a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2f702c30eba12d68032f08ec23a0bc6b10e56c181b3b27d6637b3eaae092e063
acceptance_record_digest: sha256:b3fb0069b92540b855baa2030d723b4f12f9dabc057a9c11b1596bf830e44da6
---

# "Lista de execuções legível"

> **Why:** a lista mostra UUIDs e nomes de pasta; o dono não acha o grafo com workers e juízes.

---

## Goal

Lista com nome legível, projeto curto, selos, busca e filtro "Só com workers". Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

`src/server/metrics.ts` (`listRuns`, `runTree`, `redact`) serve `/api/runs`; `src/components/Runs.tsx` desenha a lista (`openable` decide o que é listado e não muda). Os testes já estão escritos (`tests/unit/exec-lista.spec.ts`, `tests/e2e/exec-lista.spec.ts`).

---

## Ciclo anterior

- causa: o nome saía da limpeza de texto livre (tags, preâmbulo, cabeçalhos), gramática aberta; 12 reprovações, uma borda por rodada.
- correcao: desenho trocado; o texto não é limpo nem reescrito e o código de limpeza sai.
- skill: fabrica-licoes, "texto livre não se limpa com regras".

---

## Critério do juiz

Bloqueia: dado errado, perdido ou duplicado, e segredo exposto. Aparência do texto do nome (marcação, preâmbulo, `#`, texto longo ou feio) é `obs`, não bloqueia.

---

## Pedido do dono

"Hoje a lista mostra UUIDs e nomes de pasta. Entrega: nome legível (título/tarefa; projeto curto), supervisor com selos de nº de workers, juízes e >200k, busca, filtro 'só com workers' (ligado por padrão se a spec pedir), ordenação por data, 30 visíveis e resto recolhido. O dono quer achar rápido o grafo com workers e juízes."

Ciclo c2: "nome = título já registrado na fonte (título da sessão / assunto do despacho); sem título, a primeira linha não vazia do 1º pedido, cortada em 80 caracteres, sem reescrever; sem pedido, 'Codex' ou 'Claude' + projeto + data e hora."

---

## Behavior

- **B-1** [pedido: "nome = título já registrado na fonte"] — `src/server/label.ts` exporta `labelOf({name,title,source,startedAt}, primeiroPedido, repo)` e `repoOf(cwd, project)`. Regra única: (1) título registrado na fonte: `name` (título dado à sessão) e depois `title` (título da sessão, descrição do subagente, título da tarefa); na fonte `fabrica` o `name` é o papel e só `title` vale; "Home" (pasta) e valor com UUID (identificador) não são título. (2) Sem título, a primeira linha não vazia do 1º pedido, sem os espaços das pontas, como foi escrita. (3) Sem pedido, "Codex", "Claude" ou "Fábrica" (a fonte) + " · " + repo + " · " + data e hora de São Paulo (sem hora: sem o trecho). Nos três casos: redige (`redact`, o texto inteiro antes) e corta em 80 caracteres. `repoOf`: `/orca/workspaces/<repo>/` → repo; `/.orca/bots/<b>` → "bot b"; `/cvg-wt-` ou `/cvg-judge-` → "cópia temporária"; senão última pasta do cwd; sem cwd, project; vazio, "não registrado".
- **B-2** [pedido: "supervisor com selos de nº de workers, juízes e >200k"] — `listRuns` devolve em cada item `label`, `repo`, `workers`, `judges`, `over200k`, contados sobre os mesmos nós de `runTree` (juízes = `role` judge; workers = os demais menos a raiz; over200k = agentes, juízes inclusive, com contexto máximo acima de 200000). 1º pedido = a primeira mensagem do usuário pelo instante; no Codex, a mensagem é contexto injetado, e não pedido, quando (sem os espaços das pontas) começa com `<environment_context>`, `<user_instructions>`, `<INSTRUCTIONS>` ou `# AGENTS.md instructions` E termina com o fecho `</environment_context>`, `</user_instructions>` ou `</INSTRUCTIONS>`. Só as pontas são olhadas, de propósito: o miolo não é interpretado. Medido no banco real: o Codex manda o contexto em mensagem própria (443 de 443 nesse formato, nenhuma com pedido junto); mensagem que mistura contexto e pedido e termina em fecho não existe na fonte e é `obs`. A lista mostra `label` (link), `repo`, fonte, data e, só quando maior que zero, os selos "N worker(s)", "N juiz(es)", "N acima de 200k".
- **B-3** [pedido: "busca"] — campo `type="search"` com rótulo "Buscar": procura em label, repo, branch e tarefa, sem diferenciar acento nem caixa, sobre todos os itens antes do corte dos 30. `data-testid="run-count"` mostra "X de Y execuções" com filtro ativo ("Y execuções" sem). Sem resultado: "Nenhuma execução com esse filtro."
- **B-4** [pedido: "filtro 'só com workers'"] — caixa "Só com workers", desmarcada por padrão (a spec do produto não pede ligada); marcada, mostra só `workers > 0`.
- **B-5** [pedido: "ordenação por data"] — a tela ordena por `startedAt`, mais recente primeiro; sem data vai para o fim.
- **B-6** [pedido: "30 visíveis e resto recolhido"] — cada item tem `data-testid="run-item"`; 30 visíveis e o resto em `details` "Mais N itens".

---

## Bordas

- entrada: busca vazia mostra tudo, sem resultado avisa (eval_1); `?run` continua só com `openable` (tests/e2e/grafo-tela.spec.ts)
- legado: n/a — sem mudança de banco; tudo é calculado na leitura
- colisao: nomes repetidos se distinguem pela data na linha; "Home" e UUID não são título (eval_1)
- tempo: ordem por data e hora de São Paulo no nome de reserva (eval_1)
- falha: n/a — sem I/O novo; falha da busca de dados segue no aviso existente
- real: prévia com o banco real, vista do Windows (tests/e2e/exec-lista.spec.ts e conferência da prévia)

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4 B-5 B-6
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run tests/unit/exec-lista.spec.ts && npx playwright test exec-lista grafo-tela --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de exec-lista
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 120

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
  timeout_minutes: 20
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
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha.

---

## Anti-Patterns

- **Não limpe nem reescreva texto livre.**
- **Não mude os testes já escritos; corrija o código.**
- **Só dado sintético em fixtures.**
- **Não faça commit, push nem remoto.**

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
