---
id: T-20261214-pensamento-vazio-r
title: "Pensamento sem texto vira passo no histórico, com a frase do provedor"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: [T-20261214-detalhe-chamadas]
supersedes: (none)

touches_paths:
  - src/server/adapters/claude-code.ts
  - src/server/adapters/codex.ts
  - src/server/detail.ts
  - src/lib/detalhe.ts
  - tests/e2e/detalhe.spec.ts
  - tests/unit/pensamento-vazio.spec.ts
  - .claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md
creates_paths: []
tests:
  paths:
    - tests/unit/pensamento-vazio.spec.ts
    - tests/e2e/detalhe.spec.ts
source_note: "folha pensamento-vazio (dono, 2026-12-14): E-HISTUI vermelho"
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
signed_off_at: 2026-12-15T00:04:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:38e7093c889dd0031fa580e7e0754893667ee9916cb0eef14cb63a082f007bc1
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T00:09:57Z
accepted_tier: 1
accepted_attempt_id: 50267c12-3fc6-43ba-8b02-e6e8085efa10
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:38e7093c889dd0031fa580e7e0754893667ee9916cb0eef14cb63a082f007bc1
acceptance_record_digest: sha256:faff9819b1c2f708ca901e96f0d71004a8560d47c54ffbf492fa12d97186e643
---

# "Pensamento sem texto vira passo no histórico, com a frase do provedor"

> **Why:** o texto do pensamento vem omitido por padrão nos modelos atuais da Anthropic, então o bloco chega com texto vazio. O adapter descarta todo evento sem corpo (`if (body)` em `claude-code.ts` e `codex.ts`), e por isso nenhum passo de pensamento chega à aba "Entrada e saída". O E-HISTUI (`tests/e2e/detalhe.spec.ts`) fica vermelho.

---

## Goal

O passo de pensamento entra no histórico do agente mesmo sem texto, com a frase "pensamento · texto omitido pelo provedor" e os tokens de pensamento quando a fonte os registrou. Nunca se inventa texto de pensamento. O E-HISTUI fica verde. Pronto quando o Exit Check passa, sem falha nova contra a base.

---

## Context

- Há uma implementação pronta no commit 2358b5c (`git show 2358b5c -- src`): reaproveite, aplicando sobre o código atual (detail.ts mudou desde então). Os testes já estão escritos: não os edite.
- `src/server/adapters/claude-code.ts` (`event()` e o `case "assistant"`): bloco `thinking` vira `event(i, "message", "thinking", text)`; `if (body)` descarta o vazio. `output_tokens_details.thinking_tokens` já é lido (linha de `reasoning`).
- `src/server/adapters/codex.ts` (`event()`, linha 61 e `reasoning` perto da linha 96): mesmo descarte para reasoning sem summary.
- `src/server/detail.ts` (`papelDo`, `agentDetail`): thinking já entra como `pensamento` se o evento existir.
- `src/lib/detalhe.ts`: `textoDoPasso` devolve "Não registrado pela fonte" quando não há texto. Passa a dar a frase nova para pensamento; a regra de "não registrado" fica para os outros papéis.
- Redação e corte: `src/server/redact.ts` (`redact`, `truncate`) e `MAX_BODY_BYTES = 32768` em `detail.ts`. Já valem para os passos; o pensamento com texto usa o mesmo caminho.
- Tokens de pensamento: o usage da mesma chamada (mesmo `message.id`) traz `output_tokens_details.thinking_tokens`. Grave `message.id` em `ref` do evento de pensamento para a leitura juntar com a chamada.
- Contrato do produto: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md` linha 80 diz "Pensamento vazio não gera corpo; a UI mostra 'Não registrado pela fonte'". Muda para o texto novo.
- Fixture: `tests/fixtures/make.ts` (F-SOLO) já tem bloco thinking com `thinking: ""` e thinking_tokens 40. Não mexer na fixture.

---

## Pedido do dono

- "O texto do pensamento vem omitido por padrão nos modelos atuais da Anthropic."
- "O passo de pensamento entra no histórico com o texto 'pensamento · texto omitido pelo provedor'"
- "e com os tokens de pensamento, se existirem"
- "Nunca invente texto de pensamento."
- "e com os tokens de pensamento, se existirem"
- "O E-HISTUI tem de ficar verde."
- "redacted_thinking: passo 'pensamento · protegido pelo provedor'"
- "Codex com reasoning: o mesmo tratamento, se o log trouxer o bloco."

---

## Behavior

- **B-1** [pedido: "O texto do pensamento vem omitido por padrão nos modelos atuais da Anthropic."] — bloco `thinking` com texto vazio vira evento de pensamento com corpo vazio (o descarte `if (body)` sai só para pensamento). Teste unitário chama `claudeCode.parseLine` com linha de assistant com bloco `thinking: ""`.
- **B-2** [pedido: "O passo de pensamento entra no histórico com o texto 'pensamento · texto omitido pelo provedor'"] — passo com papel `pensamento` e sem texto mostra exatamente "pensamento · texto omitido pelo provedor" (`textoDoPasso`, função pura em `src/lib/detalhe.ts`).
- **B-3** [pedido: "e com os tokens de pensamento, se existirem"] — o passo leva `tokens` = `thinking_tokens` da chamada de mesmo `ref`, ou `null` quando a fonte não tem o campo. Com número, a tela mostra "N tokens de pensamento"; sem número, a linha não aparece. Teste de caso com 40 e de caso sem campo.
- **B-4** [pedido: "Nunca invente texto de pensamento."] — bloco com texto: o texto é o do log, com a mesma redação de segredos e o mesmo corte de 32 KiB dos Passos (`truncate(redact(...), MAX_BODY_BYTES)`). Teste com texto contendo segredo sintético e texto de 40 KiB: sai redigido, cortado em no máximo 32768 bytes, `cortada: true`.
- **B-5** [pedido: "O E-HISTUI tem de ficar verde."] — `tests/e2e/detalhe.spec.ts` E-HISTUI: a linha 17 passa a esperar "pensamento · texto omitido pelo provedor" (era "Não registrado pela fonte"). Essa é a única mudança de asserção no arquivo; as outras ficam. Mudança pedida pelo dono, anotada no PR. O contrato `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md` linha 80 recebe a frase nova no mesmo commit.
- **B-6** [pedido: "redacted_thinking: passo 'pensamento · protegido pelo provedor'"] — `redacted_thinking` (bloco com `data` e sem texto) vira passo de pensamento com "pensamento · protegido pelo provedor". Teste unitário no parseLine.
- **B-7** [pedido: "Codex com reasoning: o mesmo tratamento, se o log trouxer o bloco."] — Codex: reasoning sem summary vira o mesmo passo de pensamento omitido, quando o log traz o bloco; reasoning com texto segue o caminho de B-4. Teste unitário no `codex.parseLine`. Se o log não traz o bloco, o caso fica sem passo (sem invenção).

---

## Tabela de casos (escrita antes do bind; um teste por linha em `tests/unit/pensamento-vazio.spec.ts`)

| Caso | Esperado |
|---|---|
| bloco com texto vazio | passo "pensamento · texto omitido pelo provedor" |
| bloco com texto | o texto, com a mesma redação de segredos e o mesmo limite de 32 KiB dos Passos |
| bloco sem tokens de pensamento | o passo, sem número de tokens |
| `redacted_thinking` | passo "pensamento · protegido pelo provedor" |
| Codex com reasoning | o mesmo tratamento, se o log trouxer o bloco |

---

## Bordas

- entrada: `tests/unit/pensamento-vazio.spec.ts` ("bloco com texto vazio", "bloco sem tokens de pensamento")
- legado: n/a — o evento antigo sem corpo continua não gravado; só pensamento novo entra. Não há migração de banco
- colisao: `tests/unit/pensamento-vazio.spec.ts` ("bloco com texto: segredo redigido e corte de 32 KiB")
- tempo: n/a — a leitura não depende de data nem fuso
- falha: `tests/unit/pensamento-vazio.spec.ts` ("redacted_thinking")
- real: n/a — conferência com log real vai na prévia depois do merge, fora do gate

---

## Papéis

- supervisor: Teo | agentspec:architect:genai-architect
- worker: Ivo | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Success Criteria

Checkout limpo precisa de `npm ci` antes. Os evals rodam `npm run build` antes dos testes.

```bash
# eval_1: B-1 B-2 B-3 B-4 B-6 B-7 (unitários do adapter e do texto do passo)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/unit/pensamento-vazio.spec.ts && npm run typecheck && npm run build && npx vitest run tests/unit/pensamento-vazio.spec.ts tests/unit/adapter.spec.ts
}

# eval_2: B-5 (E-HISTUI verde no navegador)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  npm run build && npx playwright test tests/e2e/detalhe.spec.ts --max-failures=2
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: unitários de pensamento vazio, com texto, sem tokens, protegido e Codex; e o adapter atual
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-7]
    terminal: true
    expected_duration_sec: 300
  - id: eval_2
    description: E-HISTUI do detalhe, com a aba Entrada e saída mostrando o passo de pensamento sem texto
    runnable: bash
    check_type: deterministic
    verifies: [B-5]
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
    effort: high
```

---

## Exit Check

```bash
# Prova final: só passa com os dois evals verdes.
eval_1 && eval_2
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e apagar o arquivo criado; voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha, pelo `folha.py fim`, com `agentes` do Papéis acima e as notas de temperatura e modelo.

- **Key metric:** eval_1 e eval_2 verdes na conferência limpa; vermelhos não passam da base.
- **Alert condition:** mesmo achado depois de corrigido, 10 min sem commit ou veredito, ou o teto do `folha.py progresso`.
- **Log tail:** saída de `npx vitest run` e `npx playwright test` no worktree do loop.

---

## Anti-Patterns

- **Não invente texto de pensamento.** Sem texto no log, a frase do provedor; nada gerado.
- **Não afrouxe o E-HISTUI.** Só a linha 17 muda, para a frase pedida.
- **Não mude a fixture.** `tests/fixtures/make.ts` fica como está.
- **Não mexa nas abas decisões e tokens.** Só a aba Entrada e saída.

---

## Do-Not-Touch

- abas decisões e tokens do painel de detalhe, os testes já escritos.
- `src/server/ingest.ts`, `src/server/db.ts`, `src/server/redact.ts` (só leitura), `tests/fixtures/`, `factory/`, `cvg/` (exceto este spec), `.claude/` (exceto o CONTRACT listado), `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`, config do Orca.

---

## Open Questions

(none — this task is fully specified)
