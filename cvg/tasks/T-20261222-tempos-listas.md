---
id: T-20261222-tempos-listas
title: "Listas de horas por origem"
titulo: "horas e custos por parcela"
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
  - tests/unit/lista-dados.spec.ts
  - tests/e2e/listas.spec.ts
  - src/server/lista.ts
  - src/components/Lista.tsx
  - src/components/Dashboard.tsx
  - src/components/TempoDosAgentes.tsx
creates_paths: []
source_note: "F18a tempos-listas"
created: 2026-12-27T10:59:05Z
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
accepted_at: 2026-12-27T14:39:05Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/listas.spec.ts
    - tests/unit/lista-dados.spec.ts
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-27T14:19:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:eca125574425f558ecb1adec3c5c89b689abbc6e0fd18eac2e324ab5e3d78cf8
accepted_tier: 1
accepted_attempt_id: b0e81b96-bd6c-44ed-8120-dfe7a3ad9d62
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:eca125574425f558ecb1adec3c5c89b689abbc6e0fd18eac2e324ab5e3d78cf8
acceptance_record_digest: sha256:c5595ab92b4535f2f414e55cee61768292ab803b9c5f51a7a0455f76b33625fc
---
Papel: worker Paula | task-architect.

## Pedido do dono
- **P1** · Leo, 27/12/2026: [pedido: "As listas que abrem de cada parte."]
- **R-6** · Spec 380: [pedido: "ter a mesma soma do cartão, no mesmo período e factory."]
- **A-5** · Spec 380: [pedido: "cada lista reproduz a soma da sua parte."]

## Goal
Fazer listas de horas e seus links no cartão refletirem exatamente horas inteiras e custos em centavos da parcela correspondente, para os mesmos filtros e período, reutilizando a conta existente sem recalcular no navegador.

## Context
A conta e o rateio por origem/factory foram aprovados no servidor na tarefa 380. Preservar a fonte geral atual de horas do cartão; mudar os links das parcelas para abrir suas listas correspondentes não implica trocar essa fonte por fontes independentes. A prova A-5 inicial está em `~/.local/state/obs-f18a/380/listas-A5.patch`. Na base com #684, LT-2/4/5 passaram; LT-3 e LT-15 reproduziram os endereços antigos dos links. A lista legada `bots` continua compatível com `conversas`, e `todas` com `total`. O detalhe sem vínculo tem lista global, sem filtro de factory. Tempo aberto continua sem link.

No código reaproveitado, LT-3 expôs a condição antiga em TempoDosAgentes.tsx que suprime o link de conversas quando há factory, mesmo com zero real. B-1/B-4 exigem o link quando o cartão tem número. A prova A-5 distingue o texto singular “sem dado” de zero e continua a conferir os valores e filtros quando há número.
Ajuste pendente no código reposto: em Dashboard.tsx, `listas.conversas` usa `/lista/horas?parte=conversas&${qs}` também com factory escolhida, preservando a factory na URL; o patch já monta esse endereço. Em TempoDosAgentes.tsx, passe `lista={listas.conversas}` ao bloco de conversas e retire `daFactory ? undefined :` desse prop. O valor null continua sem link pelo BlocoDeTempo, e zero real continua com link.

O executor trabalha no patch e não roda `npm run build` ou Playwright. A compilação e as telas são responsabilidade do eval da Factory, que tem acesso às fontes necessárias.

## Behavior
- **B-1** [pedido: "As listas que abrem de cada parte."] Cada parcela com lista tem link próprio: agentes, conversas, total e semVinculo; destino mantém período e demais filtros aplicáveis. O link do detalhe sem vínculo deve ser acionável de forma independente quando ele está dentro de conversas.
- **B-2** [pedido: "As listas que abrem de cada parte."] Os aliases legados `bots` e `todas` continuam aceitos e equivalem a `conversas` e `total`.
- **B-3** [pedido: "ter a mesma soma do cartão, no mesmo período e factory."] A lista aceita `dia`, `semana`, `mes` e `intervalo`, preservando `de`/`ate` quando aplicável e mantendo os valores exibidos pela conta do cartão.
- **B-4** [pedido: "As listas que abrem de cada parte."] O link semVinculo nunca propaga `factory`; tempo aberto não tem link. Valores sem atividade e zero seguem os estados do cartão.
- **B-5** [pedido: "cada lista reproduz a soma da sua parte."] Lista e cartão apresentam as mesmas horas inteiras e custo em centavos para a mesma parcela. Preço ausente permanece indisponível, sem virar zero; custo zero permanece zero.
- **B-6** [pedido: "As listas que abrem de cada parte."] Reusar a fonte geral atual de horas; não criar conta por parcela no navegador nem exigir endpoint ou fonte separada para cada origem.

## Escopo
- `src/server/lista.ts`: somente função `horas` e seus parâmetros.
- `src/components/Lista.tsx`: somente horas e seus parâmetros.
- `src/components/Dashboard.tsx` ou `src/components/TempoDosAgentes.tsx`: somente parâmetros dos links do cartão, no arquivo que contém esses links.
- `tests/e2e/listas.spec.ts`.
- `tests/unit/lista-dados.spec.ts`: somente o caso B-5 de horas, atualizado para comprovar a equivalência dos aliases e a soma em horas e centavos.
Sem outros arquivos; não alterar a conta/rateio existente no servidor.

## Bordas
- entrada: [pedido: "As listas que abrem de cada parte."] (eval_2) LT-2 verifica rodapé das listas e horas do cartão em Dia, Semana, Mês e intervalo, nos mesmos recortes e dados.
- legado: [pedido: "aliases bots e todas"] (eval_2) aliases `bots` e `todas` continuam funcionando; filtros existentes permanecem compatíveis.
- colisao: [pedido: "semVinculo sempre global"] (eval_2) semVinculo é global e não carrega `factory`; conversas e total preservam seus recortes com factory.
- tempo: [pedido: "de/ate (a query usa ate sem acento)"] (eval_2) intervalo mantém `de`/`ate`; horas abertas seguem sem link e fora das parcelas fechadas.
- falha: [pedido: "preservar a fonte geral atual"] (eval_2) LT-3 cobre disponibilidade de links; LT-4 cobre “Ver a fonte” na fonte geral atual; LT-5 cobre estados sem dado, preço ausente e zero coerente.
- real: [pedido: "os quatro recortes do cartão — agentes, conversas, total e sem vínculo — devem abrir a lista correspondente"] (eval_2) LT-15 compara, pelo caminho normal, os quatro links e valores de horas/custo entre cartão e lista, com e sem factory e nos mesmos recortes do cartão; incluir TD-3 se os links atuais forem alterados.

## Success Criteria

```bash
eval_1() {
  npm run typecheck &&
  npx vitest run tests/unit/lista-dados.spec.ts tests/unit/dashboard-tempos-origem.spec.ts --maxWorkers=2
}

eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/listas.spec.ts tests/e2e/dashboard-tres-tempos.spec.ts -g "LT-[2345]:|LT-15:|TD-3 " --workers=1
}
```
A-5/R-6: `eval_1` e `eval_2` passam. LT-2, LT-3, LT-4, LT-5 e LT-15 passam com os mesmos recortes do cartão. SemVinculo não propaga factory, aliases permanecem aceitos e tempo aberto não tem link. A fonte geral do cartão permanece a atual.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "Tipo e testes unitários de listas e origem do dashboard"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-5, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Listas reproduzem horas e custos do cartão para os quatro recortes e mantêm aliases, filtros e fonte geral"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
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
eval_1 && eval_2
```

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Paula | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter as alterações desta folha se os quatro recortes deixarem de concordar entre cartão e lista, preservando as expectativas de regressão.

## Observability Hooks
(none)

## Anti-Patterns
- Refazer no navegador a conta ou o rateio já calculados no servidor.
- Fazer semVinculo herdar filtro de factory.
- Remover aliases legados ou criar links para tempo aberto.
- Substituir a fonte geral atual por fontes independentes por parte.

## Do-Not-Touch
- Qualquer arquivo fora do escopo declarado.
- Não editar produto nem testes durante a preparação deste contrato.
- Não assinar nem aguardar a tarefa 388; assinatura da supervisora ocorre depois da 388 em painel-v1.

## Open Questions
(none)
