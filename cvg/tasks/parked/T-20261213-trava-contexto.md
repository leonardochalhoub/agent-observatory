---
id: T-20261213-trava-contexto
title: "Trava de contexto: medir pelo transcript e avisar/bloquear por hook"
status: parked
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
blocked_reason: "teto de reprovações; substituído por T-20261213-trava-nucleo"
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-13T17:00:05Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:ad7b61e4cd566113d45969e464dd5c5492f148240636c1f1884b6048136c2a65
---

# "Trava de contexto: medir pelo transcript e avisar/bloquear por hook"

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
- **B-2** — `--hook` lê o JSON do hook no stdin e sempre sai com 0. Qualquer erro, entrada estranha ou medida ausente: não imprime nada (falha aberto). Nunca emite `permissionDecision: allow`. Saída: `{"hookSpecificOutput": {"hookEventName": ..., ...}}`.
- **B-3** — De 160000 a aviso: `additionalContext` em português citando 160k e HANDOFF. No PreToolUse só quando a chamada anterior (outro `message.id`) estava abaixo de 160000 ou em outra faixa de 10000, ou quando não há chamada anterior; no UserPromptSubmit sempre que >= 160000. UserPromptSubmit nunca bloqueia.
- **B-4** — A partir de 200000, PreToolUse de trabalho novo sai com `permissionDecision: deny` e motivo que manda fazer passagem (HANDOFF), diz que salvar, commitar e reportar continuam livres e que o sucessor se abre com prompt começando por `HANDOFF:`. Trabalho novo: ferramentas Agent, Task, Workflow, CronCreate, RemoteTrigger; e, em Bash, comando (na posição de comando, depois de atribuições, `nohup`, `timeout N`, `env`, `time`; separado por `; & | ( )` ou nova linha) `orca orchestration worker-start|dispatch`, `orca worktree create` com `--agent`, `orca terminal create|split` cujo `--command` começa por claude/codex/agy/grok, `cvg loop` sem `--estimate`, `cvg tasks new`, `cvg compose materialize`, `taskspec batch`, `claude -p|--print`, `codex exec`, `agy -p`, `grok -p`. Redirecionamentos (`<`, `>`, `>>`, `<<<`, `2>`, `>&`), com ou sem espaço, antes, no meio ou depois, não fazem parte do comando nem o escondem (o alvo do redirecionamento não é argumento); palavras do shell `if then else elif do while until { !` antes do comando são puladas. Texto entre aspas e corpo de heredoc não contam como comando. `$(...)`, `<(...)` e `>(...)` fora de aspas fazem parte do argumento do comando de fora (não o cortam) e o conteúdo também é analisado como comando; `$((...))` é aritmética. Opções do `timeout` (inclusive `-k N`, `-s SIG`) são puladas; `codex ... exec` e `claude ... -p` valem com opções globais antes. Comentário `#` fora de aspas é ignorado; `\\` no fim da linha junta linhas; `<<` entre aspas não abre heredoc; `<<-` aceita terminador indentado; `--agent=x` e `--command=x` valem como com espaço. Comando inválido (aspas sem fim, redirecionamento sem alvo) passa.\n\nFora do escopo, declarado e aceito (não é achado): comando escondido em `bash -c`, `eval`, `xargs`, `sudo`, `case`, variável, alias, função, crase, substituição dentro de aspas duplas ou script; a trava é cooperativa, não é fronteira de segurança.
- **B-5** — Todo o resto passa em qualquer contexto (Write, Edit, Read, git, gh, `orca orchestration send|ask|task-update`, `cvg verify|lesson|tasks accept`). Comando `orca` de B-4 cujo valor de `--spec` ou `--prompt` (separado ou com `=`) começa exatamente por `HANDOFF:` é o sucessor e passa; outro argumento ou outro comando não vale.
- **B-6** — Com `agent_id` no JSON, mede `<transcript_path sem .jsonl>/subagents/agent-<agent_id>.jsonl` (lá as linhas são sidechain e contam); se o campo existe mas é vazio, não é string ou o arquivo não existe, silêncio. Nunca usa o número do pai.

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
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
- **Don't bloquear por substring** — mensagem de commit citaria o comando. Analise a posição de comando.
- **Don't editar os testes** — são o contrato.

---

## Do-Not-Touch

- tests/
- cvg/
- .cvg/

---

## Open Questions

(none — this task is fully specified)
