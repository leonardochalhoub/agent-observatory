---
id: T-20261221-spans-entrada-saida-c2
title: "Cada passo de um trace entrega a entrada e a saída literais, por papel, sem segredo e com corte de 32 KiB"
titulo: "Entrada e saída literais de cada passo do trace"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/spans.ts
creates_paths:
  - src/app/api/runs/[id]/spans/[passo]/io/route.ts
  - tests/unit/spans-io.spec.ts
source_note: "F15a folha 1b: entrada e saída literais dos passos (função spanIo e rota /io)"
created: 2026-12-21T23:00:00Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T01:11:16Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-22T01:18:28Z
evidence_refs: []

tests:
  paths:
    - tests/unit/spans-io.spec.ts
acceptance_record_digest: sha256:cb5f6e9ce1cf5c5679910b611a2f8dce92d12f60a154e2659b833f063fb4da19
signed_off_sig: hmac-sha256-v3:705d1b9b:fb9b6a813ced280263891531295e1302ec73b043a4a1e49b949ece8486b2e090
accepted_tier: 1
accepted_attempt_id: 65fc9bbc-5913-428e-9b37-daea1b327ce1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fb9b6a813ced280263891531295e1302ec73b043a4a1e49b949ece8486b2e090
---

Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Entrada e saída literais de cada passo do trace

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — `src/server/spans.ts` exporta `spanIo(db, root, passo)`: para o passo (`a<run>` agente, `m<usage>` modelo, `f<evento>` ferramenta, `e<evento>` contexto, `j<run>` julgamento; só dígitos sem zero à esquerda) de um run da árvore de `root` devolve `{ kind, input: IoMessage[], output: IoMessage[], veredito?, semLigacao? }`; passo malformado, inexistente ou de fora da árvore devolve `undefined` [pedido: "a Entrada literal Clara, e o output, de todas as atividades de todos os agentes"]
- **B-2** — `IoMessage` é `{ role, name, text, truncated, cutAtBytes, segredos, fonte }`: `role` é o papel da mensagem (`system`/`developer`/outro nome do contexto, `context` para contexto sem nome ou `blob`; `user`; `assistant`; `thinking`; `tool` para resultado; `tool_call` para chamada, com `name` = a ferramenta); `text` literal (whitespace e HTML intactos); `segredos` = quantas marcas `[REDIGIDO:` o texto tem; `fonte` = `arquivo:linha` do evento [pedido: "Entrada literal Clara"]
- **B-3** — Modelo (`m`): entrada = contexto, mensagens `user` e resultados de ferramenta entre a chamada anterior (inclusive) e esta; saída = `thinking`, `assistant` e chamadas de ferramenta entre esta (inclusive) e a próxima; mesma regra de janela e de instante único do `spanDetail`. Execução que não é do Claude Code, ou instante repetido: `input` e `output` vazios e `semLigacao: true` (nunca inventado). Ferramenta (`f`): entrada = a chamada, saída = o resultado pareado por `ref` no mesmo run (ou vazia). Agente (`a`): entrada = a 1ª mensagem `user`, saída = a última `assistant`. Contexto (`e`): entrada vazia, saída = o conteúdo carregado. Julgamento (`j`, só de run com julgamento): entrada = o pedido (a 1ª `user` do run do juiz), saída vazia, `veredito` `{ verdict, passes, judgeType }`; o agente `a` de um juiz também traz `veredito` [pedido: "o output, de todas as atividades de todos os agentes"]
- **B-4** — Todo texto passa por `redact` de novo e é cortado em 32768 caracteres: acima disso `text` tem 32768, `truncated` true e `cutAtBytes` 32768; texto que o ingest já cortou (`truncated` do evento) também marca `truncated` true e `cutAtBytes` 32768; senão `truncated` false e `cutAtBytes` null. O tamanho original não é guardado hoje: o aviso diz o corte, não "N KiB omitidos" (decisão: guardar o tamanho exige coluna nova e reingestão) [pedido: "Entrada literal Clara"]
- **B-5** — `GET /api/runs/<id>/spans/<passo>/io` (arquivo novo `src/app/api/runs/[id]/spans/[passo]/io/route.ts`, no molde de `.../[passo]/route.ts`) responde `spanIo` em JSON, 400 com id inválido e 404 quando `undefined`. `spanDetail` e a rota antiga não mudam [pedido: "de todas as atividades de todos os agentes"]

## Context
`spanDetail` (spans.ts) já pareia eventos e chamadas e devolve só `{ input, output }` com texto junto; a UI atual o usa e não muda. `spanIo` reaproveita as mesmas ideias com estrutura por papel. Eventos: `event(id, run_id, ts, type in message|tool_call|tool_result|context, name, ref, body, truncated, src_path, src_line)`. O corpo já vem redigido e cortado no ingest (`max_body_bytes`, 32768). `callSpans(db, runId)` e `epoch()` já existem em spans.ts/metrics.ts. A rota antiga `src/app/api/runs/[id]/spans/[passo]/route.ts` mostra `reply`, `runId`, `badRequest`.

## Ciclo anterior
- causa: o teste do contrato (tests/unit/spans-io.spec.ts, do supervisor) tinha parâmetros `m` implícitos (TS7006); o `npm run typecheck` do eval_2 falhava e o executor, que não pode editar o teste, ficou sem saída (STALLED, 3 falhas idênticas em 8 s). O código dele já passava os 8 testes
- correcao: o teste agora tipa o retorno do auxiliar (`Io`), e o supervisor passou `tsc --noEmit` com o teste no lugar e o código do c1 antes de assinar o c2
- skill: fabrica-licoes, Painel: rodar `npm run typecheck` com o teste novo no lugar na base (esperar só o erro de módulo ausente), e nunca devolver `any` de um auxiliar de teste; mais o estado velho em `.git/folha` que derrubava o fundo

## Goal
Todo passo de todo agente (supervisor, worker, sub-worker, juiz) tem a entrada e a saída literais, por papel, sem segredo, cortadas em 32 KiB, com a fonte, prontas para a página do trace.

## Mensagens esperadas na base (medidas antes do bind)
- `spans-io` SIO-1..SIO-8 falham na base com a asserção `AssertionError: spanIo exportada: expected 'undefined' to be 'function'`.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: passo malformado (`m01`, `m1x`, vazio, `x1`), inexistente ou de outra árvore devolve undefined (SIO-8, eval_1)
- legado: spanDetail e seus testes seguem verdes (tests/unit/span-detail.spec.ts, span-detail-run.spec.ts; eval_2)
- colisao: n/a — função pura de leitura
- tempo: n/a — sem relógio
- falha: Codex ou instante repetido: vazio com `semLigacao` (SIO-7, eval_1)
- real: n/a — a rota é conferida pelo supervisor na prévia com dado real, sem copiar texto

## Success Criteria

```bash
# eval_1: spanIo
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/spans-io.spec.ts && npx vitest run tests/unit/spans-io.spec.ts; }
# eval_2: guarda dos testes de passos e tipos
eval_2() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/spans-io.spec.ts && npx vitest run tests/unit/spans.spec.ts tests/unit/span-detail.spec.ts tests/unit/span-detail-run.spec.ts tests/unit/spans-campos.spec.ts tests/unit/abrir-trace.spec.ts && npm run typecheck; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "entrada e saída por papel, corte, segredo, fonte e passos inválidos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "guarda: spanDetail e testes de passos antigos, mais typecheck (cobre a rota)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/spans-io.spec.ts` ou qualquer outro teste
- mudar `spanDetail`, o tipo `Span`, `src/server/metrics.ts` ou `src/components/*`

## Do-Not-Touch
- `src/components/*`, `src/server/metrics.ts`, os testes

## Open Questions
(none)
