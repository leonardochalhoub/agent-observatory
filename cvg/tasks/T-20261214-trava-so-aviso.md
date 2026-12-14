---
id: T-20261214-trava-so-aviso
title: "Trava de contexto só avisa: nenhum agente é bloqueado"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - hooks/context_guard.py
  - tests/test_context_guard.py
  - README.md
creates_paths: []
source_note: "(none)"
created: 2026-12-14T11:53:48Z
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
signed_off_at: 2026-12-14T11:54:47Z
accepted: true
accepted_by: converge-loop
accepted_at: 2026-12-14T11:56:57Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:4c9f7378125f6627009570bed5816a79d73fac588c999a506d98efcf69fc8368
accepted_tier: 1
accepted_attempt_id: a759be0b-66ef-4eb0-8ef3-07e429056a2d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4c9f7378125f6627009570bed5816a79d73fac588c999a506d98efcf69fc8368
acceptance_record_digest: sha256:886b488788857e19d82d7e8ad0c040d0eb5fe63fd467cfc85cc59754e9397acd
---

# "Trava de contexto só avisa: nenhum agente é bloqueado"

> **Why:** o dono decidiu que o contexto de supervisores e workers pode crescer quando necessário; a trava vira aviso.

---

## Pedido do dono

"o contexto de supervisores e workers pode crescer quando necessário" e "mude a trava para só avisar (manter os avisos de 160k e 200k: preparar HANDOFF como segurança), sem bloquear nenhum agente".

---

## Goal

`hooks/context_guard.py` nunca mais bloqueia ferramenta nenhuma: sai sem `permissionDecision` em todo caso. Continuam os avisos: a partir de 160k (faixas de 10k) e a partir de 200k (preparar HANDOFF como segurança, sem parar). Pronto quando `python3 -m unittest discover -s tests -p 'test_context_guard.py'` passa com os testes atualizados para o contrato novo.

---

## Context

Antes: a partir de 200k o hook negava `Agent`, `Task`, `Workflow`, `CronCreate` e `RemoteTrigger`. Agora o contrato é só aviso. A medida (CLI sem `--hook`), a detecção de papel (subagente, worker Orca, executor do cvg loop), o fail-open e os avisos de 160k continuam como estão. O texto do aviso acima de 200k muda: diz que o contexto pode crescer, que nada é bloqueado e que a passagem (HANDOFF) é só segurança. O README descreve a regra antiga e deve refletir a nova.

---

## Behavior

- **B-1** — GIVEN supervisor ou worker com contexto de 200000 ou mais WHEN o PreToolUse é de `Agent`, `Task`, `Workflow`, `CronCreate` ou `RemoteTrigger` THEN a saída tem `additionalContext` com "200k" e "HANDOFF", diz que o contexto pode crescer e que nada é bloqueado, e NÃO tem `permissionDecision`. [pedido: "o contexto de supervisores e workers pode crescer quando necessário"]
- **B-2** — GIVEN supervisor ou worker com contexto de 200000 ou mais WHEN o PreToolUse é de qualquer ferramenta (Bash, Write, Edit, Read, Agent) THEN o resultado é só aviso, sem `permissionDecision`. [pedido: "sem bloquear nenhum agente"]
- **B-3** — GIVEN supervisor ou worker entre 160000 e 199999 WHEN o hook roda THEN o aviso de 160k é mantido, nas mesmas faixas de 10k de hoje, sem bloqueio. [pedido: "manter os avisos de 160k e 200k"]
- **B-4** — GIVEN qualquer contexto, papel ou evento WHEN o hook responde THEN nenhuma saída contém `permissionDecision` (nem `deny`, nem `allow`), e `hooks/context_guard.py` não contém a palavra `permissionDecision`. [pedido: "sem bloquear nenhum agente"]
- **B-5** — GIVEN a CLI de medida e o fail-open WHEN usadas como hoje THEN o comportamento não muda (testes de medida e de falha aberta continuam passando). [pedido: "mude a trava para só avisar"]

## Bordas

- entrada: payload do hook sem `tool_name` ou com `transcript_path` inválido: silêncio, exit 0 (`test_fails_open`).
- legado: transcript antigo com linhas quebradas ou sidechain: medida continua ignorando (`test_ignores_sidechain_synthetic_and_broken_lines`).
- colisao: n/a — o hook não guarda nomes nem caminhos entre chamadas, então não há colisão possível.
- tempo: n/a — a regra não depende de data, fuso ou janela.
- falha: transcript sumido ou JSON inválido no stdin: silêncio (`test_fails_open`).
- real: n/a — motivo: verificado fora da folha, pelo supervisor, com o hook instalado em `~/.claude/hooks` e um transcript real acima de 200k.

---

## Success Criteria

```bash
# eval-1: os testes do contrato (atualizados para só avisar) passam
eval_1() {
  python3 -m unittest discover -s tests -p 'test_context_guard.py'
}
# eval-2: o hook não tem mais bloqueio nem permissionDecision
eval_2() {
  ! grep -q 'permissionDecision' hooks/context_guard.py && ! grep -q 'BLOCKED_TOOLS' hooks/context_guard.py
}
# eval-3: o script só importa a stdlib
eval_3() {
  python3 -c 'import ast,sys; t=ast.parse(open("hooks/context_guard.py").read()); m={(n.module if isinstance(n,ast.ImportFrom) else a.name).split(".")[0] for n in ast.walk(t) if isinstance(n,(ast.Import,ast.ImportFrom)) for a in n.names}; sys.exit(bool(m-set(sys.stdlib_module_names)))'
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: testes do contrato (só aviso) passam
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: nenhum permissionDecision nem lista de bloqueio no script
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 5
  - id: eval_3
    description: script só com stdlib
    runnable: bash
    check_type: deterministic
    verifies: [B-5]
    terminal: true
    expected_duration_sec: 5

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [code, tests, docs]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: [hooks/context_guard.py, tests/test_context_guard.py, README.md]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

---

## Exit Check

```bash
eval_1 && eval_2 && eval_3
```

---

## Rollback Plan

(none — mudança de regra em arquivos versionados; reverter é `git revert` do commit)

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't devolver `permissionDecision` em caso nenhum** — a regra do dono é não bloquear agente. Aviso é `additionalContext`.
- **Don't remover os avisos de 160k e 200k** — o HANDOFF continua sendo a segurança.
- **Don't mexer na medida nem na detecção de papel** — fora do escopo desta mudança.

---

## Do-Not-Touch

- .cvg/
- cvg/ (exceto este spec)
- factory/
- skills da fábrica (`~/fabrica-uso/skills`, `~/fabrica`)

---

## Open Questions

(none — this task is fully specified)
