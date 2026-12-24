---
id: T-20261222-letra-na-imagem
title: "A imagem da arquitetura sai com a letra da tela"
titulo: "A imagem da arquitetura sai com a letra da tela"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/foto.ts
creates_paths:
  - tests/e2e/letra-na-imagem.spec.ts
source_note: "F18a letra-na-imagem"
created: 2026-12-24T01:18:08Z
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
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T01:42:41Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/letra-na-imagem.spec.ts
signed_off: true
signed_off_by: supervisor:Vitória
signed_off_at: 2026-12-24T01:22:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:cc145ab29b048783c6d2b0f49a9e890050b561eff4909c37e4dd607024efa41f
accepted_tier: 1
accepted_attempt_id: 48dcb8c5-e6af-407d-8251-e1de19c883c6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cc145ab29b048783c6d2b0f49a9e890050b561eff4909c37e4dd607024efa41f
acceptance_record_digest: sha256:3aa31bfe9e92276260d89d866becdb9d2b6fd57aad900b47ed05927b918ab716
---
Papel: worker Otto | especialista-telas; leia a definição dela e atue como tal.

# A imagem da arquitetura sai com a letra da tela

## Pedido do dono
"Eu quero que tenha uma forma bonita na UI para exportar a arquitetura como snapshot do momento, como está na tela, dark ou light mode, com as cores originais do momento" (23/12). Hoje a imagem sai com a letra reserva do navegador: o texto quebra em outro lugar, a caixa do SUPERVISOR cresce e cobre as pontas das setas de retorno.

## Behavior
- **B-1** — A imagem baixada usa a letra da tela, e cada caixa tem na imagem o tamanho que tem na tela, também com nome comprido [pedido: "como está na tela"]
- **B-2** — Se o arquivo da letra não vier, a imagem ainda baixa, e o motivo vai para o console: a letra nunca some calada [pedido: "como está na tela"]

## Onde mexer
Só a função `fonte` de `src/components/foto.ts`, duas linhas:
1. O endereço da regra é relativo à folha de estilo, não à página: `../media/….woff2`, lido a partir de `/tarefas/206`, vira `/media/…` e dá 404. Busque `new URL(url[1]!, r.parentStyleSheet?.href ?? location.href)`.
2. Com `!resposta.ok`, antes do `return null`: `console.error("a letra da página não entrou na imagem", resposta.status, resposta.url)`.

## Armadilhas
- A letra já é escolhida certo (`carregada`) e já vai como `data:`; o que falta é só o endereço. Não reescreva a função.
- Não crie aviso na tela, não mexa nos testes, em outro arquivo nem em outra função, e não instale nada.

## Context
O teste já está no repositório: `tests/e2e/letra-na-imagem.spec.ts` (LI-1 e LI-2), com o apoio `tests/e2e/imagem.ts`.

## Goal
Quem baixa a imagem vê a mesma arquitetura que estava na tela: mesma letra, mesmas quebras de linha, setas inteiras.

## Mensagens esperadas na base
- **eval_1**: passa: o conserto não muda nenhum tipo.
- **eval_2**: os dois falham, cada um pelo seu motivo. LI-1 em "a letra é buscada no endereço em que está": esperava `[]` e recebeu `404 /media/….woff2`. LI-2 em "o motivo no console": nada foi dito.

## Rótulos
- nenhum texto novo na tela

## Bordas
- entrada: nomes compridos, em que outra letra muda a quebra de linha (tests/e2e/letra-na-imagem.spec.ts, eval_2)
- legado: o botão, as etapas e o resto da imagem continuam iguais (tests/e2e/imagem-arquitetura.spec.ts, no fechamento)
- colisao: n/a — a função só lê, e não guarda nada
- tempo: n/a — nada aqui depende de hora
- falha: o arquivo da letra responde 503 (tests/e2e/letra-na-imagem.spec.ts, eval_2)
- real: a página de uma tarefa, onde o endereço errado aparece (tests/e2e/letra-na-imagem.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck
}
# eval_2: a letra dentro da imagem de verdade, no navegador
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/letra-na-imagem.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 20
  - id: eval_2
    description: "a letra da tela dentro da imagem, as caixas do mesmo tamanho e o aviso no console quando a letra não vem (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Vitória | agentspec:architect:genai-architect
- worker: Otto | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
