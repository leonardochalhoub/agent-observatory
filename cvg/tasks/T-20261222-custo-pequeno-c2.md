---
id: T-20261222-custo-pequeno-c2
title: "Custo pequeno com todas as casas e temperatura 5.6"
titulo: "Custo pequeno"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/format.ts
  - src/lib/temperature.ts
  - tests/e2e/app.ts
  - tests/e2e/cartao.spec.ts
  - tests/e2e/finops-tabela.spec.ts
  - tests/e2e/procedencia.spec.ts
  - tests/unit/custo-acabamento.spec.ts
  - tests/unit/temperatura.spec.ts
creates_paths: []
source_note: "F15b custo-pequeno"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-22T17:33:20Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T15:59:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:38cc051524b38483ca67e80143a70d29a57b430a2912084779d1a71ef2656010
accepted_tier: 1
accepted_attempt_id: 698d9170-f1d0-48b8-8267-bddc07212f91
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:38cc051524b38483ca67e80143a70d29a57b430a2912084779d1a71ef2656010
acceptance_record_digest: sha256:8da180cf9c6d51cde64f1461d149ca29c1942d8be2fc56b421969939e8d1bccf
---
Papel: worker Fio | claude-best-practices-specialist; leia a definição dela e atue como tal.

# Custo pequeno com todas as casas e temperatura dos modelos 5.6

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — `dolar()` em `src/components/format.ts`: zero e valores a partir de 1 centavo seguem com 2 casas; entre zero e 1 centavo, 2 algarismos significativos, sem zeros à direita e com no mínimo 2 casas. Exemplos: 0,00001 vira "US$ 0,00001"; 0,00022 vira "US$ 0,00022"; 0,0012 vira "US$ 0,0012"; 0,005 vira "US$ 0,005"; 0,00996 vira "US$ 0,01"; 0 vira "US$ 0,00". O texto "<0,01" deixa de existir; `usd()` e `signed()` herdam a regra e nenhum outro número muda [pedido: "as estatísticas"]
- **B-2** — `src/lib/temperature.ts`: `claude-opus-5-6` usa a regra do Opus 5.5 ("fixa · parâmetro removido pela API") e `claude-sonnet-5-6` a do Sonnet 5.5 ("1,0 · padrão fixo da API"); os outros modelos não mudam [pedido: "as estatísticas"]

## Context
Os testes que esperavam "<0,01" já foram migrados para a regra nova: `tests/e2e/app.ts` (`usd`), `cartao.spec.ts`, `finops-tabela.spec.ts`, `procedencia.spec.ts` e `tests/unit/custo-acabamento.spec.ts`; `tests/unit/temperatura.spec.ts` ganhou o caso 5.6. A temperatura dos 5.6 foi lida nos guias oficiais de migração do Opus 5.6 e do Sonnet 5.6, seção "Sampling parameters return an error".

## Ciclo anterior

- causa: Do-Not-Touch herdado negava src/lib/*; o settlement recusou a edição de temperature.ts mesmo com o eval verde
- correcao: tirei src/lib/* do Do-Not-Touch (mkspec.py faz isso quando a folha toca src/lib)
- skill: fabrica-licoes: Do-Not-Touch herdado do modelo nega src/lib/*; folha que toca src/lib deve tirá-lo, senão CHECK_PATH_POLICY=FAIL com eval verde

## Goal
O custo de uma chamada barata aparece inteiro, e o painel mostra a temperatura certa dos modelos 5.6.

## Mensagens esperadas na base (medidas antes do bind)
- `custo-acabamento.spec.ts` falha com `expected [ '≈ US$ <0,01', … ] to deeply equal [ '≈ US$ 0,0012', … ]`; `temperatura.spec.ts` falha com `expected { text: '1,0 · padrão da API', … } to deeply equal { text: '1,0 · padrão fixo da API', … }`; `cartao.spec.ts` falha com `Expected pattern: /^\s*≈\sUS\$\s0,00012…/` e `Received string: "≈ US$ <0,01"`; `finops-tabela.spec.ts` CR-1 falha com `Expected substring … +US$ 0,001 (100 tokens) …` contra `+US$ <0,01`

## Rótulos
- "<0,01" desaparece de toda tela; o resto dos rótulos não muda

## Bordas
- entrada: zero, 0,00001, 0,00996 e 0,01 (custo-acabamento.spec.ts)
- legado: valores a partir de 1 centavo seguem com 2 casas (custo-acabamento.spec.ts, procedencia.spec.ts)
- colisao: n/a — função pura de formatação
- tempo: n/a — sem dado temporal
- falha: n/a — sem I/O
- real: n/a — fixtures sintéticas; a prévia mostra o custo pequeno de chamadas reais

## Success Criteria

```bash
# eval_1: unidade, tipos e as telas que mostram custo
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/custo-acabamento.spec.ts tests/unit/temperatura.spec.ts tests/unit/static.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao.spec.ts tests/e2e/finops-tabela.spec.ts tests/e2e/procedencia.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "formatação do custo pequeno, temperatura dos 5.6 e telas que mostram custo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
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
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
