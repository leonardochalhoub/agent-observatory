---
id: T-20261214-trava-aviso-seguir-c2
title: "Teste do aviso de 200k no README e frase do README corrigida"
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
  - tests/test_context_guard.py
  - README.md
creates_paths: []
source_note: "(none)"
created: 2026-12-14T12:50:00Z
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
signed_off_at: 2026-12-14T12:46:28Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-14T12:49:27Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:aee9018adf2cba4366bedd0ababa587eadfdb24a2ded1b6a0ec9e7b9987620f3
accepted_tier: 1
accepted_attempt_id: 39e8139a-76bd-4fc1-82b9-0c6aee1493eb
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:aee9018adf2cba4366bedd0ababa587eadfdb24a2ded1b6a0ec9e7b9987620f3
acceptance_record_digest: sha256:e5a504f281072f9caacb3ae92659c2a5dd81977871ceacf2b80d57e766f072fa
---

# "Teste do aviso de 200k no README e frase do README corrigida"

> **Why:** o juiz Codex reprovou o ciclo 1 (`T-20261214-trava-aviso-seguir`) com `CHECK_VERIFY=REFUTED`: o diff depois do bind não tinha teste, porque os testes foram commitados antes do bind e ficam fora da base do juiz. O juiz também achou "diz para grave" estranho em português.

---

## Papéis
- supervisor: Ada | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Iris | agentspec:python:code-reviewer

## Pedido do dono

"o contexto pode crescer quando necessário" e "o aviso deve dizer para gravar HANDOFF como segurança e seguir a folha". "Mude só o texto, com teste."

---

## Ciclo anterior

- causa: o juiz (`T-20261214-trava-aviso-seguir`, base `f447335`) viu só o diff depois do bind e reprovou por "sem teste"; os testes do ciclo 1 foram commitados antes do bind (`6becd20`), fora da base. A frase do README, "diz para grave HANDOFF", também saiu estranha (obs).
- correcao: um teste do README entra no diff pós-bind, e a frase do README vira "diz: grave HANDOFF como segurança e siga a folha".
- skill: nenhuma (a regra de base do juiz já está em `fabrica-licoes`; o caso fica como lição).

---

## Context

O ciclo 1 já mudou `hooks/context_guard.py` e o `README.md` (commit `381219a`, cherry-pick do loop). Este ciclo cobre o que faltou para o juiz: um teste pós-bind que lê o README e a frase corrigida. O hook fica como está.

---

## Goal

O README descreve o aviso de 200k com o mesmo texto do hook, e um teste no pacote lê o README e falha se a linha sumir ou voltar a dizer "diz para grave". O código do hook não muda neste ciclo. Pronto quando a suíte passa com o teste novo.

---

## Behavior

- **B-1** — GIVEN o `README.md` WHEN o teste `test_readme_describes_the_200k_advice` lê o arquivo THEN a linha do aviso de 200k contém "grave HANDOFF como segurança e siga a folha" e "nada é bloqueado". [pedido: "o aviso deve dizer para gravar HANDOFF como segurança e seguir a folha"]
- **B-2** — GIVEN o `README.md` WHEN lido THEN não contém "diz para grave" nem "preparar a passagem". [pedido: "Mude só o texto, com teste."]
- **B-3** — GIVEN o código do hook e a suíte de hoje WHEN a suíte roda THEN todos os testes passam, inclusive o novo. [pedido: "Mude só o texto, com teste."]

## Bordas

- entrada: n/a — motivo: o teste lê um arquivo fixo do repositório, sem entrada externa.
- legado: n/a — motivo: nenhum arquivo antigo é lido; só o README atual.
- colisao: n/a — motivo: o teste não guarda nomes nem caminhos entre execuções.
- tempo: n/a — motivo: o texto não depende de data, fuso ou janela.
- falha: README ausente: o teste falha com erro de arquivo, não passa em silêncio (`test_readme_describes_the_200k_advice`).
- real: eval_3 lê o README real do repositório e confere a frase final.

---

## Success Criteria

```bash
# eval-1: a suíte inteira passa, inclusive o teste do README
eval_1() {
  python3 -m unittest discover -s tests -p 'test_context_guard.py'
}
# eval-2: o teste do README existe e passa sozinho (falha hoje: não existe)
eval_2() {
  grep -q 'def test_readme_describes_the_200k_advice' tests/test_context_guard.py &&
  python3 -m unittest discover -s tests -p 'test_context_guard.py' -k test_readme_describes_the_200k_advice
}
# eval-3: o README real tem a frase nova e não tem a frase estranha (falha hoje: tem "diz para grave")
eval_3() {
  grep -q 'grave HANDOFF como segurança e siga a folha' README.md && ! grep -q 'diz para grave' README.md
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: suíte inteira passa, inclusive o teste do README
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: teste do README existe e passa sozinho
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 10
  - id: eval_3
    description: README com a frase nova e sem "diz para grave"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 5

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [tests, docs]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: [tests/test_context_guard.py, README.md]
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

(none — mudança de texto e teste em arquivos versionados; reverter é `git revert` do commit)

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't mexer em `hooks/context_guard.py`** — o código já está certo neste ciclo; a mudança é o teste e o README.
- **Don't testar só a presença de string no código** — o teste lê o README do repositório, que é o que o dono lê.

---

## Do-Not-Touch

- .cvg/
- cvg/ (exceto este spec)
- factory/
- hooks/
- skills da fábrica (`~/fabrica-uso/skills`, `~/fabrica`)

---

## Open Questions

(none — this task is fully specified)
