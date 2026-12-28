---
id: T-20261222-worker-terminou-respondeu-c2
title: "WORKER terminou e respondeu sem resultado informado"
titulo: "rótulo localizado para resposta final sem despacho Orca"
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
  - src/server/adapters/claude-code.ts
  - src/server/estados.ts
  - src/server/estado.ts
  - src/lib/idioma.ts
creates_paths:
  - src/i18n/estado-worker.json
  - tests/unit/worker-terminou-respondeu.spec.ts
source_note: "F18a worker-terminou-respondeu"
created: 2026-12-28T08:28:26Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "Teste focal transportado separadamente em 9bb2700194 sobre e4e753cf6."
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-28T08:44:06Z
evidence_refs: []

tests:
  paths:
    - tests/unit/worker-terminou-respondeu.spec.ts
signed_off: true
signed_off_by: supervisor:Otávio
signed_off_at: 2026-12-28T08:35:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:43c585840e736347405a61f6359a69b097c03cfddafaf7293dba1df20c293f36
accepted_tier: 1
accepted_attempt_id: 34a082f8-670e-43d5-95c1-2c2d235c4981
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:43c585840e736347405a61f6359a69b097c03cfddafaf7293dba1df20c293f36
acceptance_record_digest: sha256:fda895d2b4542e447304d70a38f18044e07d9bc1732ea0eef7ac9221f4726bdc
---
Papel: worker Lia | task-architect.

## Pedido do dono
“WORKER sem despacho do Orca cujo end_turn final normalizado possui texto de resposta não vazio”: “Terminou e respondeu” / “Terminó y respondió” / “Finished and replied”, motivo “Resultado não informado” / “Resultado no informado” / “Result not reported”, preserve categoria sem-resultado e precedências, sem afirmar sucesso, qualquer modelo. Interrompido, falho, sem fim, sem texto e texto só em turno anterior seguem iguais.

## Goal
Ajustar a classificação/localização do estado de WORKER sem despacho Orca para distinguir fim com texto de resposta de resultado ausente, sem inferir sucesso e sem alterar casos vizinhos.

## Context
A causa delimitada é: `claude-code.ts` grava `end_turn` como `done`, `estados.ts` trata turno fechado como respondeu, e `calcularEstado` em `estado.ts` devolve `sem-resultado` sem prova. A condição de resposta deve derivar de texto não vazio no próprio `end_turn` final normalizado; não basta o booleano amplo `respondeu`, um turno anterior com texto ou somente o fechamento do turno. Crie `src/i18n/estado-worker.json` com as duas chaves em português e os valores em espanhol e inglês do Pedido do dono. Importe esse catálogo em `src/lib/idioma.ts` e registre-o em `TEXTOS`, usado por `traduz`. A função pura de estado não recebe parâmetro de idioma. Não adicionar resultados de investigação ou dados reais à árvore pública. Alterar somente o necessário no caminho de estado relacionado.

Base de produto: `e4e753cf6` de `origin/painel-v1`. Aplique separadamente o teste já transportado em `9bb2700194` antes de executar a folha. Preserve seu conteúdo.

## Ciclo anterior

- causa: o teste ficou verde com quatro arquivos de produto modificados, mas o commit `38fec33b7` registrou três e omitiu `src/server/estados.ts`. A etapa de estágio silenciava erros de `git add` e validava apenas os caminhos presentes. A causa específica da omissão não foi registrada.
- correcao: exigir a lista exata de arquivos de produto no índice e no commit, bloquear erros de estágio e repetir o teste focal em árvore limpa do commit.
- skill: task-spec, com conferência independente do conteúdo do commit e da prova focal.

## Behavior
- **B-1** [pedido: "WORKER sem despacho do Orca cujo end_turn final normalizado possui texto de resposta não vazio"] Somente WORKER sem despacho Orca com texto não vazio no próprio `end_turn` final normalizado recebe o rótulo `Terminou e respondeu` em PT, `Terminó y respondió` em ES e `Finished and replied` em EN. Texto apenas em turno anterior ou um `end_turn` sem texto, mesmo fechado, não conta.
- **B-2** [pedido: "Resultado não informado"] O motivo exibido é exatamente `Resultado não informado` em PT, `Resultado no informado` em ES e `Result not reported` em EN. Use `Resultado não informado` como chave no registro real de `TEXTOS` consumido pela interface. A função pura `calcularEstado` continua sem parâmetro de idioma. O motivo preserva o resultado como desconhecido.
- **B-3** [pedido: "preserve categoria sem-resultado"] O estado mantém a categoria `sem-resultado` apesar do rótulo de resposta.
- **B-4** [pedido: "precedências"] As precedências existentes continuam determinando o resultado nos casos em que outra condição tem prioridade.
- **B-5** [pedido: "qualquer modelo"] A regra não fica restrita ao parser ou identificador de um modelo; deve operar sobre os dados normalizados de WORKER.
- **B-6** [pedido: "Interrompido, falho, sem fim, sem texto e texto só em turno anterior seguem iguais"] Preservar exatamente as classificações existentes nesses cinco casos-limite.

## Bordas
- entrada: [pedido: "WORKER sem despacho do Orca cujo end_turn final normalizado possui texto de resposta não vazio"] (eval_1) somente texto não vazio no próprio `end_turn` final normalizado habilita o rótulo; texto anterior ou fechamento sem texto não conta.
- legado: [pedido: "Interrompido, falho, sem fim, sem texto e texto só em turno anterior seguem iguais"] (eval_1) cada caso anterior continua na classificação existente.
- colisao: [pedido: "preserve categoria sem-resultado"] (eval_1) rótulo de resposta não muda a categoria interna `sem-resultado`.
- tempo: [pedido: "precedências"] (eval_1) precedências existentes continuam prevalecendo diante de sinais concorrentes.
- falha: [pedido: "sem afirmar sucesso"] (eval_1) motivo localizado não é interpretado como prova de sucesso ou resultado conhecido.
- real: [pedido: "qualquer modelo"] (eval_1) fixture sintética cobre WORKER sem despacho Orca sem depender de nome de modelo específico nem conter dado real.

## eval_1
```bash
eval_1() {
  npx vitest run tests/unit/worker-terminou-respondeu.spec.ts --maxWorkers=1
}
```
O teste focal deve passar transcrições sintéticas pela ingestão e por `estadosDe`. Deve distinguir texto não vazio no próprio registro final `end_turn` de texto anterior, texto sem fim e fechamento sem texto, e proteger categoria, motivo e precedências. Registros antigos sem essa prova mantêm a classificação anterior. A localização deve ser verificada através do registro/lookup real de `TEXTOS` consumido pela interface; não exija idioma na função pura. Não execute nem inclua dados reais.

## Success Criteria
```bash
eval_1() {
  npx vitest run tests/unit/worker-terminou-respondeu.spec.ts --maxWorkers=1
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Texto não vazio no próprio end_turn final normalizado ativa rótulo localizado via TEXTOS e preserva sem-resultado; texto anterior/fechamento só não ativa"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 15
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/adapters/claude-code.ts, src/server/estados.ts, src/server/estado.ts, src/lib/idioma.ts, src/i18n/estado-worker.json]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Conferência do commit de implementação

- Antes do commit, confira a lista do índice com `git diff --cached --name-only` e exija os cinco arquivos de produto declarados em `touches_paths` e `creates_paths`. Qualquer erro de estágio ou divergência bloqueia a entrega.
- Depois do commit, confira com `git diff-tree --no-commit-id --name-only -r <commit>` que o commit de implementação contém exatamente os cinco arquivos de produto. Rode `eval_1` em uma árvore limpa desse commit, com o teste de `9bb2700194` no histórico. Verde na árvore de execução anterior ao commit é insuficiente.

## Papéis
- supervisor: Otávio | agentspec:architect:genai-architect
- worker: Lia | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter o commit de implementação e preservar o commit separado do teste. Estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste, inclusive a prova focal já transportada
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/i18n/arquitetura.json`, `src/server/label.ts`, `src/server/derive.ts`, todos os testes e os arquivos da folha 432.

## Open Questions
(none)
