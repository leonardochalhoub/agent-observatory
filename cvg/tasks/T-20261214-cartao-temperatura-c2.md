---
id: T-20261214-cartao-temperatura-c2
title: "Temperatura do modelo no cartão e no Detalhe, com fonte"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []

touches_paths:
  - src/components/AgentCard.tsx
  - src/components/Graph.tsx
  - src/components/Spans.tsx
  - src/lib/temperature.ts
  - tests/e2e/cartao-agente.spec.ts
creates_paths:
  - src/lib/temperature.ts
  - tests/unit/temperatura.spec.ts
  - tests/e2e/cartao-temperatura.spec.ts
tests:
  paths:
    - tests/unit/temperatura.spec.ts
    - tests/e2e/cartao-temperatura.spec.ts
    - tests/e2e/cartao-agente.spec.ts
source_note: "temperatura do cartão: a regra do provedor, com a fonte; nenhuma temperatura é gravada no log (Claude Code e Codex não a registram). Ciclo 2 de T-20261214-cartao-temperatura (c1 NO_OP, eval vácuo)."
created: 2026-12-14T14:40:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: claude
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T14:36:11Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1bc69492a7ed0453986d11aee761f4af4a93051a26ba09d1cb000b535665d1b8
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-14T15:04:27Z
accepted_tier: 1
accepted_attempt_id: 1a2f47f3-a498-42d7-a9b1-5b1bf9939b16
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1bc69492a7ed0453986d11aee761f4af4a93051a26ba09d1cb000b535665d1b8
acceptance_record_digest: sha256:4aea0a79c3247b383d1096521a22b59d239a2bf7489ad549f5186acdfaed317d
---

# "Temperatura do modelo no cartão e no Detalhe, com fonte"

> **Why:** o cartão mostra "temperatura: não registrado" para todo agente. O valor sai de uma regra do provedor, não do log, então a regra entra no código com a fonte dela.

---

## Goal

Cada cartão de agente (nó do grafo e cartão de hover/foco) e cada passo de modelo em Passos mostram "temperatura: <texto>" com a fonte da regra. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

- `src/components/Graph.tsx` (`card`, linha 44): hoje mostra `n.judgment?.judgeTemperature ?? NONE`. Esse número vem do ledger da Fábrica; passa a sair da regra do provedor, para juiz e agente.
- `src/components/AgentCard.tsx`: não mostra temperatura. Ganha a linha, com a fonte visível (é a forma de o teclado chegar nela: o cartão abre com o foco no nó).
- `src/components/Spans.tsx`: passo de modelo tem o botão "Detalhe" (`ToolDetail`). O span de modelo tem `name` = modelo (ou "modelo não registrado" sem modelo); o texto dele sai daí, sem tocar no servidor.
- Função pura nova em `src/lib/temperature.ts`. Não lê log, não chama API.
- Tabela (texto e fonte são exatos):

| Modelo | Texto | Fonte |
|---|---|---|
| claude-sonnet-5-5, claude-haiku-5-5 | 1,0 · padrão fixo da API | a API recusa outro valor (400) |
| claude-opus-5-5 | fixa · parâmetro removido pela API | a API recusa o parâmetro (400); não há valor público |
| outros claude-* | 1,0 · padrão da API | o Claude Code não envia temperatura |
| gpt-* / Codex | padrão do provedor · não ajustável no Codex | o config do Codex não tem chave de temperatura, só model_reasoning_effort |
| modelo desconhecido ou ausente | não registrado | (nenhuma) |

- Ordem das regras (a primeira que vale): modelo ausente ou só espaço → não registrado; provedor `codex` ou modelo que começa com `gpt-` → linha Codex; modelo exato `claude-sonnet-5-5` ou `claude-haiku-5-5` → linha 1; exato `claude-opus-5-5` → linha 2; começa com `claude-` → linha 3; o resto → não registrado. Modelo nunca é alterado (sem trim no valor devolvido).
- `tests/e2e/cartao-agente.spec.ts` linha 23 espera "temperatura: não registrado" no agente `tree-main`, cujo modelo é `claude-opus-5` (linha 3 da tabela). A expectativa passa a ser "temperatura: 1,0 · padrão da API". É a única mudança nesse arquivo.

Fora: nome, especialista, marca de mais de 200 mil de contexto, passos de outros tipos, `spans.ts`, `metrics.ts`, `ingest.ts`, a coluna `judge_temperature` do banco (continua gravada, só não vai ao cartão).

---

## Pedido do dono

Hoje o cartão de cada agente mostra "temperatura: não registrado". O dono disse: "você sabe qual temperatura está usando. Log isso e use", e "o mesmo para codex". Nem o Claude Code nem o Codex gravam a temperatura no log. O valor sai de uma regra do provedor e deve aparecer junto com a fonte dela.

---

## Behavior

- **B-1** [pedido: "você sabe qual temperatura está usando. Log isso e use"] — `temperature(model, provider?)` em `src/lib/temperature.ts` é função pura e exportada: devolve `{ text, source }` com as cinco linhas da tabela e a ordem de regras do Context. Modelo ausente, vazio ou só espaço, ou desconhecido: `text` "não registrado", `source` `null`.
- **B-2** [pedido: "o mesmo para codex"] — agente ou juiz com provedor `codex` (ou modelo `gpt-*`) mostra "padrão do provedor · não ajustável no Codex", com a fonte da linha Codex. Vale também para o juiz: o `judgeTemperature` do ledger deixa de ir ao cartão (o texto do juiz vem só da regra).
- **B-3** [pedido: "você sabe qual temperatura está usando. Log isso e use"] — em `Graph.tsx` (`card`, usado pelo nó, pelo `judge-detail` e pelo texto de leitor de tela) a linha é "temperatura: <texto>", com `title` = fonte, e um `<span className="sr-only">` "fonte da temperatura: <fonte>". Em `AgentCard.tsx` a linha "temperatura: <texto>" fica visível e logo abaixo "fonte da temperatura: <fonte>" em `className="muted"`, acessível pelo teclado porque o cartão abre com o foco no nó. Sem fonte (não registrado), não há linha de fonte nem `title`.
- **B-4** [pedido: "você sabe qual temperatura está usando. Log isso e use"] — em Passos, o passo de modelo, ao abrir "Detalhe", mostra "temperatura: <texto>" e "fonte da temperatura: <fonte>" (o mesmo texto e a mesma fonte de B-3, com `temperature(s.name)`). Passo de outro tipo não ganha linha.
- **B-5** [pedido: "você sabe qual temperatura está usando. Log isso e use"] — nenhuma outra coisa do cartão muda: nome, especialista, "contexto máximo", a marca ">200k", "próprio", "com os filhos", "sem workers" e as colunas ficam como estão.

---

## Bordas

- entrada: eval_1 (modelo ausente, vazio, só espaço, `gpt-*` sem provedor, desconhecido; passo de modelo sem modelo em `name`)
- legado: n/a — função sem estado; o banco antigo só alimenta o modelo, que já existe
- colisao: eval_1 (`claude-sonnet-5-5-x` não casa com a linha 1; `claude-opus-5` não casa com a linha 2)
- tempo: n/a — a regra não depende de data ou fuso
- falha: n/a — função sem I/O; sem modelo não há erro, só "não registrado"
- real: eval_1 (fixtures sintéticas); a prévia com o banco real é conferida depois do merge, fora do gate

---

## Papéis

- supervisor: Ceres | agentspec:architect:genai-architect
- worker: Hermes | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o eval do c1 passava sem código. O `playwright test` com cinco nomes de arquivo ignora os que não existem (filtro regex que casa com os outros), e `npm test` não tem o teste novo; o loop saiu `NO_OP` ("already green on arrival") com 0 tentativas. O gate já tinha avisado ("ALL evals already pass") e a folha não parou.
- correcao: o eval chama cada arquivo novo em comando próprio que falha se ele não existir (`npx vitest run tests/unit/temperatura.spec.ts`; `npx playwright test cartao-temperatura.spec.ts`). Antes de assinar, o eval roda contra o base (sem código): tem que falhar. Escopo, Behavior e tabela são os do c1.
- skill: fabrica-licoes, "Eval vácuo: arquivo de teste novo ausente não pode passar" (ver a seção adicionada à skill neste ciclo).

---

## Success Criteria

Checkout limpo não tem build: o eval roda `npm run build` antes de qualquer teste. Cada arquivo de teste novo tem comando próprio, para que a ausência dele faça o eval falhar.

```bash
# eval_1: B-1 B-2 B-3 B-4 B-5
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run tests/unit/temperatura.spec.ts && npm test && npx playwright test cartao-temperatura.spec.ts --max-failures=2 && npx playwright test cartao-agente.spec.ts detalhe-abas.spec.ts span-kinds.spec.ts grafo-abertura.spec.ts juiz-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de cartao-temperatura c2 (build, tipos, unitários da tabela com arquivo obrigatório e e2e do cartão e do Detalhe)
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
  required_tools: [git, bash, node]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: haiku
    effort: medium
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e apagar `src/lib/temperature.ts`, `tests/unit/temperatura.spec.ts` e `tests/e2e/cartao-temperatura.spec.ts`; voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha, pelo `folha.py fim`.

---

## Anti-Patterns

- **Não apague nem afrouxe teste.** A única expectativa alterada é a de `cartao-agente.spec.ts` linha 23, que passa a dizer o novo texto.
- **Não mude os testes já escritos; corrija o código.**
- **Só dado sintético em fixtures** (modelos e provedores por `route` ou por `prepare`, nunca o banco real).
- **Não grave temperatura no log nem no banco.** O valor é da regra.
- **Não faça commit, push nem remoto** (o commit é do supervisor, por caminho explícito).

---

## Do-Not-Touch

- factory/, cvg/ (exceto o próprio spec), .claude/, ~/fabrica, ~/.claude, ~/.codex, config do Orca, `src/server/`, `scripts/`

---

## Open Questions

(none — this task is fully specified)
