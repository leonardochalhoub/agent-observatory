---
id: T-20261213-trava-papel
title: "Trava de contexto, leaf 1: medir, avisar e bloquear ferramentas de agente"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - hooks/context_guard.py
creates_paths: []
source_note: "(none)"
created: 2026-12-13T16:51:23Z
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
signed_off_at: 2026-12-13T17:13:16Z
accepted: true
accepted_by: converge-loop
accepted_at: 2026-12-13T17:14:29Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:e673d987e88ad88d0d529cdd576a6c9bfc3cfacb677f22b2e4c84bb6dfdbceb9
accepted_tier: 1
accepted_attempt_id: b02ff204-f6f4-445e-8bd6-a556640c3015
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e673d987e88ad88d0d529cdd576a6c9bfc3cfacb677f22b2e4c84bb6dfdbceb9
acceptance_record_digest: sha256:25689e529b46bb28f3a28db07c19272fa9363283ddc117af3bf17183949c24b3
---

# "Trava de contexto, leaf 1: medir, avisar e bloquear ferramentas de agente"

> **Why:** o limite de 200k por agente era só texto e sessões chegaram a 370k.

---

## Goal

`hooks/context_guard.py` (um arquivo, só stdlib) mede o contexto de uma sessão do Claude Code e serve de hook. Pronto quando `tests/test_context_guard.py` passa sem ser alterado.

---

## Context

Os testes em `tests/test_context_guard.py` são o contrato executável. Transcript é JSONL; linhas `type=assistant` têm `message.id` e `message.usage`. Várias linhas podem repetir o mesmo `message.id` (um bloco por linha). Transcripts têm dezenas de MB: leia de trás para a frente e pare cedo. Não toque em `~/.claude`.

---

## Behavior

- **B-1** — CLI `context_guard.py <transcript.jsonl>` imprime um inteiro: input_tokens + cache_read_input_tokens + cache_creation_input_tokens da última chamada (sem output), ignorando linhas `isSidechain`, modelo `<synthetic>` e linhas inválidas. Se um `system/compact_boundary` for posterior à última chamada, vale `compactMetadata.postTokens`. Uma chamada só vale se os três campos existem, são inteiros >= 0 e a soma é > 0; senão a linha é ignorada. Boundary sem `postTokens` inteiro posterior à última chamada: sem medida. Sem medida: nada no stdout, exit 1.
- **B-2** — `--hook` lê o JSON do hook no stdin e sempre sai com 0. Qualquer erro, entrada estranha ou medida ausente: não imprime nada (falha aberto); no PreToolUse, `tool_name` ausente, vazio ou que não é string é entrada estranha. Nunca emite `permissionDecision: allow`. Saída: `{"hookSpecificOutput": {"hookEventName": ..., ...}}`.
- **B-3** — De 160000 a aviso: `additionalContext` em português citando 160k e HANDOFF. No PreToolUse só quando a chamada anterior (outro `message.id`) estava abaixo de 160000 ou em outra faixa de 10000, ou quando não há chamada anterior; uma compactação posterior àquela chamada conta como a medida anterior (vale `postTokens`); no UserPromptSubmit sempre que >= 160000. UserPromptSubmit nunca bloqueia. A partir de 200000 o aviso manda fazer passagem, não abrir worker e diz que salvar, commitar e reportar continuam livres.
- **B-4** — A partir de 200000, PreToolUse das ferramentas `Agent`, `Task`, `Workflow`, `CronCreate`, `RemoteTrigger` (nome exato) sai sempre com `permissionDecision: deny` e motivo que manda fazer passagem (HANDOFF) e diz que salvar, commitar e reportar continuam livres.
- **B-5** — Nenhuma outra ferramenta é bloqueada, em nenhum contexto. `Bash` só recebe o aviso: o script NÃO analisa o texto do comando. Fora do escopo, decidido pelo dono do pedido (não é achado): worker aberto pelo Bash (`orca orchestration worker-start`, `cvg loop`, `codex exec`) não é bloqueado.
- **B-6** — Com `agent_id` no JSON, mede `<transcript_path sem .jsonl>/subagents/agent-<agent_id>.jsonl` (lá as linhas são sidechain e contam); se o campo existe mas é vazio, não é string ou o arquivo não existe, silêncio. Nunca usa o número do pai.
- **B-7** — O limite vale só para supervisor e worker, nunca para sessão interativa. No modo `--hook`, há aviso ou bloqueio somente se (a) o payload tem `agent_id` (subagente; vale B-6, mesmo que o pai seja sessão) ou (b) a primeira mensagem de usuário do transcript (primeira linha `type=user` sem `isMeta` e sem `isSidechain`; `message.content` string ou lista com blocos `text`) COMEÇA com `You are executing ONE Converge task` (executor do cvg loop), ou começa com `You are working inside Orca` e contém `You are a dispatched worker` (worker ou supervisor despachado). Só a primeira mensagem conta. Na dúvida: silêncio. B-3 e B-4 valem apenas nesses casos; a CLI de medida não muda. Fora do escopo declarado: chat interativo que atua como supervisor é sessão.

---

## Success Criteria

```bash
# eval-1: os testes do contrato passam
eval_1() {
  python3 -m unittest discover -s tests -p 'test_context_guard.py'
}
# eval-2: os testes não foram alterados e o script não importa nada fora da stdlib
eval_2() {
  git diff --quiet HEAD -- tests && python3 -c 'import ast,sys; t=ast.parse(open("hooks/context_guard.py").read()); m={(n.module if isinstance(n,ast.ImportFrom) else a.name).split(".")[0] for n in ast.walk(t) if isinstance(n,(ast.Import,ast.ImportFrom)) for a in n.names}; sys.exit(bool(m-set(sys.stdlib_module_names)))'
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: testes do contrato passam
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: testes intactos e só stdlib
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 5

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: [hooks/context_guard.py]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

---

## Exit Check

```bash
eval_1 && eval_2
```

---

## Rollback Plan

(none — arquivo novo)

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't usar exit 2 nem deixar exceção escapar no modo hook** — bloquearia a ferramenta. Capture tudo e saia com 0.
- **Don't analisar o comando do Bash** — está fora deste leaf.
- **Don't editar os testes** — são o contrato.

---

## Do-Not-Touch

- tests/
- cvg/
- .cvg/

---

## Open Questions

(none — this task is fully specified)
