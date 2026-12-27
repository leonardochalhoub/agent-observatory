---
id: T-20261222-proposta-reparo-395
title: "Reparo único da proposta Agile"
titulo: "reparo da proposta"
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
  - src/server/agile/proposta.ts
  - tests/unit/proposta-chamada-395.spec.ts
creates_paths: []
source_note: "F18a proposta-reparo-395"
created: 2026-12-27T11:17:45Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/proposta-chamada-395.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker chamada | especialista-dados-ts.

## Pedido do dono
"SISTEMA passa a dizer, em poucas linhas, cada regra do validador, com um exemplo mínimo inventado."
"Se a proposta for recusada, uma única segunda tentativa leva ao modelo o motivo da recusa; custo e duração somam as duas."
"a segunda tentativa acontece uma vez só, e nunca depois de falha de execução, ocupado ou cancelamento; o limite de tempo vale para o total."

## Goal
Melhorar aceitação real da proposta Agile com o validador vigente, mexendo apenas no executor em proposta.ts. A rota HTTP atual continua fazendo a validação de saída e mantém o contrato atual.

## Context
A primeira prova real falhou por referencia_ausente. Em proposta.ts o executor devolve a resposta ao chamador e proporDecomposicao já contém todo o validador aproveitável. Valide a primeira resposta estruturada no executor com a função existente, sem alterar as regras. A última resposta estruturada sempre volta ao chamador, que mantém 422 e o último motivo se ainda estiver inválida. O erro de decodificação/execução existente mantém seu tratamento, inclusive na segunda chamada e com o custo conhecido da primeira. Sem nova flag, ferramenta, configuração, sessão, integração ou chave. O argumento de sistema é construído internamente e spec, catálogo, trechos extraídos por trechosDa e correção só vão pelo stdin, como dados não confiáveis. É permitido incluir no stdin a lista exata de trechos, para o modelo copiar sem decidir fronteiras. Nenhuma mensagem de stderr, prompt ou conteúdo de item ganha log.

## Behavior
- **B-1** [pedido: "SISTEMA passa a dizer, em poucas linhas, cada regra do validador, com um exemplo mínimo inventado."] SISTEMA instrui esquema e campos obrigatórios não vazios, ids únicos, só reuso de épico existente pelo mesmo id e tipo, sem título de catálogo duplicado ignorando caixa e bordas, pai null para épico, história sem pai ou com épico proposto/existente e sub-história com história proposta/existente como pai, dependências por id conhecido sem ciclo, pontos na escala vigente, ordem inteira positiva única com dependências propostas antes dos dependentes e cada item citando ao menos um trecho inteiro literal, com caixa, espaços internos, acentos e pontuação. Trechos são linhas/frases sem espaço nas bordas, cada trecho precisa ser citado por história/sub-história e irmãos com o mesmo pai inclusive null não podem compartilhar trecho. Acrescente exemplo mínimo inventado com reuso, pai, referência literal e ordem. Oriente agrupar vários trechos numa história se forem da mesma responsabilidade, sem inventar requisitos. (eval_1)
- **B-2** [pedido: "Se a proposta for recusada, uma única segunda tentativa leva ao modelo o motivo da recusa; custo e duração somam as duas."] A primeira resposta estruturada reprovada que ainda tem orçamento dispara uma segunda chamada na mesma trava e diretório vazio. Envie código e motivo em campo separado no JSON stdin, também como dados não confiáveis. Nunca mais de duas chamadas. Devolva a última resposta para a rota manter o mesmo 422 se ambas rejeitadas. Some custos conhecidos sem inventar valor, inclusive se a segunda falhar. Duração total monotônica medida desde início, inclusive falhas. (eval_1)
- **B-3** [pedido: "a segunda tentativa acontece uma vez só, e nunca depois de falha de execução, ocupado ou cancelamento; o limite de tempo vale para o total."] Timeout total de 120 s para as duas chamadas e validação intermediária. A segunda recebe só o tempo restante. Sem orçamento após a primeira recusa, devolva a primeira resposta e custo; se cancelado antes da segunda ou enquanto uma chamada ocorre, falha tipada segura sem retry. Ocupado devolve 409 já existente sem segunda CLI nem fila. Erro de spawn, de stream ou decodificação externa não é recusa do validador. A primeira CLI não pode iniciar se o sinal já está cancelado. (eval_1)

## Bordas
- entrada: texto válido segue a forma JSON e dados não instruem o modelo.
- legado: rota e proposta pura preservam seus contratos.
- limite: um deadline, uma trava e duas chamadas no máximo.
- permissão: mesmos argumentos sem ferramentas e ambiente mínimo.
- falha: mantém erros fixos de execução e mantém última recusa estruturada.
- real: nove pedidos inventados em prova externa, após unidade; sem chamada real no eval.

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/proposta-chamada-395.spec.ts tests/unit/proposta-regra-395.spec.ts tests/unit/static.spec.ts --maxWorkers=2
}
```

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/proposta-chamada-395.spec.ts tests/unit/proposta-regra-395.spec.ts tests/unit/static.spec.ts --maxWorkers=2
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Prompt, reparo único, isolamento, deadline e regressão do validador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 1
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: [src/server/agile/proposta.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Beatriz | agentspec:architect:genai-architect
- worker: chamada | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter a folha; nenhum dado passa por migração.

## Observability Hooks
Prova externa registra número de tentativas, resultado, duração e custo por pedido sintético.

## Anti-Patterns
- Mudar o validador, os testes já preparados ou a rota; resetar orçamento entre chamadas; logar dados do modelo.

## Do-Not-Touch
- `src/app/api/agile/proposta/route.ts`
- `src/server/agile/arvore.ts`
- `src/server/teste-simples.ts`

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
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
