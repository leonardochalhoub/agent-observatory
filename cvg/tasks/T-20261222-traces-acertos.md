---
id: T-20261222-traces-acertos
title: "Aba Traces: títulos iguais, cada número numa linha e a seta sem caixa"
titulo: "Acertos na tabela de Traces"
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
  - src/components/Traces.tsx
  - src/app/globals.css
creates_paths:
  - tests/e2e/traces-acertos.spec.ts
source_note: "F18a traces-acertos"
created: 2026-12-23T13:27:33Z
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
accepted_at: 2026-12-23T13:42:12Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/traces-acertos.spec.ts
signed_off: true
signed_off_by: supervisor:Bruna
signed_off_at: 2026-12-23T13:30:26Z
signed_off_sig: hmac-sha256-v3:705d1b9b:96e80faf0034202e74a1dec580432a743a6e7656587a388370d479d2270e7f1b
accepted_tier: 1
accepted_attempt_id: 9e20c040-7171-4835-9915-8de8888affae
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:96e80faf0034202e74a1dec580432a743a6e7656587a388370d479d2270e7f1b
acceptance_record_digest: sha256:fa57315d4fffdc59d4deaa31816447f9c3a67315128de92ab05821825b513a86
---

Papel: worker Iris | especialista-telas; leia a definição dela e atue como tal.

# Aba Traces: títulos iguais, cada número numa linha e a seta sem caixa

## Pedido do dono
"na tabela, coisas estão sendo cortadas no layout" (22/12). E: "eu quero a parte de traces e spans como uma aba, filtrável, útil" (22/12). A tabela já cabe na janela; com os dados de verdade sobraram três defeitos: os títulos das colunas aparecem em dois estilos e em duas alturas; "10 ferramentas" quebra em duas linhas; e o botão da seta, ao lado de "Ordem", é uma caixa de 44 px que encosta na linha de cima e fica cortada pelo cabeçalho.

## Behavior
- **B-1** — Todo título de coluna, com ou sem botão de ordem, tem 12 px, peso 500 e a cor `--color-muted`, começa onde o texto da coluna começa (8 px da borda da célula) e fica na mesma altura que os outros (se um título precisar de duas linhas a 984 px, vale o meio dele). Só o título da ordem atual tem peso 600 e a cor `--color-body`. Vale também para o complemento ("· duração", "· tokens") que aparece até 1100 px [pedido: "na tabela, coisas estão sendo cortadas no layout"]
- **B-2** — Em Atividade, "N spans" e "N ferramentas" ocupam uma linha cada, até 9.999 ferramentas, a 1248 e a 984 px, sem a tabela rolar para o lado [pedido: "na tabela, coisas estão sendo cortadas no layout"]
- **B-3** — O botão de sentido ("Inverter a ordem") é só a seta: borda e fundo transparentes. O fundo `--color-subtle` aparece ao passar o mouse, e o foco do teclado mantém o contorno. O alvo continua com 44 por 44 px [pedido: "filtrável, útil"]

## Onde mexer (arquivo e regra)
- `src/app/globals.css`:
  - `.traces-tabela th`: `font-size: 12px`, `font-weight: 500`, `line-height: 16px`, `color: var(--color-muted)`, `vertical-align: middle`. Hoje só `.traces-tabela th .ghost` tem estilo, e os títulos sem botão ficam com o do navegador (negrito)
  - `.traces-tabela th .ghost`: `padding: 0`, `font: inherit`, `color: inherit`. A regra `th[aria-sort] .ghost` (600 e `--color-body`) fica como está, depois desta
  - coluna 9 (Atividade): 116 px em toda largura (hoje 112, e 108 até 1100 px), com `padding-right: 0` no título e na célula. A coluna 8 (Estado) fica como está
  - `.traces-sentido`: `border-color: transparent; background: none`, e `.traces-sentido:hover` com `background: var(--color-subtle)`
- `src/components/Traces.tsx`, em `Linha`: a segunda linha de `trace-atividade` ("N ferramentas") ganha a classe `muted`, que nas células desta tabela já é 12 px

## Medidas e cores
A conta da largura: "4.459 ferramentas" a 12 px mede 107 px no navegador do teste. A coluna de 116 com 8 px só à esquerda dá 108. A 14 px o texto teria 118 e não caberia. Nenhuma cor, animação ou transição nova.

## Context
O teste já está no repositório: `tests/e2e/traces-acertos.spec.ts` (novo). Os testes antigos da tabela (`traces-cabe`, `traces-tabela`, `traces-layout`) já passam e devem continuar passando.

## Goal
A tabela de Traces parece uma peça só, e nenhum número muda de linha.

## Mensagens esperadas na base (medidas em 23/12)
Falham os 3 testes de `traces-acertos.spec.ts`; os outros já passam.
- TA-1: `Error: 1248: Agente`, com `"14px 500 rgb(63, 63, 70)"` onde se espera `"12px 500 rgb(63, 63, 70)"`
- TA-2: `Error: 1248`, com `"10 ferramentas em 2"` (e as de 724 e 4.459 também em 2 linhas) onde se espera `"… em 1"`
- TA-3: o botão de sentido parado tem borda `"rgb(113, 113, 122)"` e fundo `"rgb(255, 255, 255)"`, e se espera `"rgba(0, 0, 0, 0)"` nos dois

## Rótulos
- texto novo: nenhum

## Bordas
- entrada: 1, 10, 724 e 4.459 ferramentas (tests/e2e/traces-acertos.spec.ts, eval_2)
- legado: a tabela continua cabendo sem cortar nada, e a primeira linha não desce (tests/e2e/traces-cabe.spec.ts, eval_2)
- colisao: o título da ordem atual é o único em negrito, com o complemento apagado ao lado (tests/e2e/traces-acertos.spec.ts, eval_2)
- tempo: n/a — nenhuma conta de tempo muda
- falha: n/a — nenhum pedido de dado muda
- real: os números são os maiores vistos no painel do dono em 23/12 (tests/e2e/traces-acertos.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/traces-acertos.spec.ts && npm run typecheck
}
# eval_2: os títulos, a coluna Atividade, a seta, e a tabela que já cabia
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-acertos.spec.ts tests/e2e/traces-cabe.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/traces-layout.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a tabela compila (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "títulos iguais, números numa linha, seta sem caixa, e a tabela continua cabendo (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 110
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- supervisor: Bruna | agentspec:architect:genai-architect
- worker: Iris | especialista-telas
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
