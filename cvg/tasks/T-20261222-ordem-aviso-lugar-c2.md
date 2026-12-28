---
id: T-20261222-ordem-aviso-lugar-c2
title: "Aviso de ordem no cabeçalho da coluna"
titulo: "aviso no cabeçalho"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Quadro.tsx
  - src/components/QuadroAgile.tsx
  - src/components/quadro.css
creates_paths: []
source_note: "F18a ordem-aviso-lugar"
created: 2026-12-28T06:06:46Z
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
accepted_at: 2026-12-28T08:05:04Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Aline
signed_off_at: 2026-12-28T07:35:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:69f92e41bc861e1d26f8b5b2a22f622b765947f003a070ecc6fa4b5e426be11b
accepted_tier: 1
accepted_attempt_id: 7bd4adc6-ba5f-4884-91b0-f4902da4606b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:69f92e41bc861e1d26f8b5b2a22f622b765947f003a070ecc6fa4b5e426be11b
acceptance_record_digest: sha256:a874f95acd63a09cf0ff1021d46726d4523eef7e8f53f4f805954b8d41b6b2f5
---
Papel: worker Lia | task-architect.

## Pedido do dono
Encaixar o aviso no cabeçalho da coluna, sem flutuar: entre Filtrar e o robô no celular, em linha própria no computador. No celular, Desfazer passa de 24 para 44 px de altura, como o botão do robô. O teste mede as caixas: o aviso não cruza título, filtro nem botão, nos três idiomas, a 390 e 1272 px.

## Ciclo anterior

- causa: A foto a 390 px mostrou título partido quando o aviso abriu
- correcao: Título e contagem juntos na primeira linha, com largura do conteúdo e sem quebrar palavras. Aviso na linha dos controles sem mudar a coluna do título. A prova cobre cinco colunas, três idiomas, aviso aberto e fechado, em 390 e 1272 px.
- skill: especialista-telas

## Goal
Posicionar o aviso de retorno da ordenação dentro do cabeçalho da coluna segundo o pedido literal e garantir uma área de toque de 44 px de altura para Desfazer em telas móveis.

## Context
O quadro já renderiza o selo de retorno da ordenação, o filtro e o controle do robô no cabeçalho da coluna. O teste focal existente em `tests/e2e/ordem-por-coluna.spec.ts` cobre idiomas e larguras, mas precisa verificar a geometria das caixas para o aviso, título, filtro e botão; o botão Desfazer hoje tem altura móvel de 24 px.

## Behavior
- **B-1** [pedido: "Encaixar o aviso no cabeçalho da coluna, sem flutuar: entre Filtrar e o robô no celular, em linha própria no computador."] O aviso fica no fluxo do cabeçalho, sem posicionamento flutuante; no celular fica entre Filtrar e o controle do robô e, no computador, ocupa sua própria linha.
- **B-2** [pedido: "No celular, Desfazer passa de 24 para 44 px de altura, como o botão do robô."] A caixa de Desfazer tem pelo menos 44 px de altura em viewport móvel, alinhada à altura de toque do botão do robô.
- **B-3** [pedido: "O teste mede as caixas: o aviso não cruza título, filtro nem botão, nos três idiomas, a 390 e 1272 px."] A prova focal mede caixas de layout nos três idiomas, em 390 e 1272 px, e falha caso o aviso se sobreponha ao título, ao filtro ou ao botão.
- **B-4** [pedido: "O teste mede as caixas"] A prova valida dimensões/posições renderizadas, não apenas presença ou texto, e mantém as verificações funcionais existentes de ordenação e desfazer.

## Bordas
- entrada: [pedido: "Encaixar o aviso no cabeçalho da coluna"] (eval_1) o aviso de retorno aparece dentro do cabeçalho da coluna que tem ordenação desfeita.
- legado: [pedido: "Desfazer passa de 24 para 44 px de altura"] (eval_1) manter funcionamento de Desfazer e elevar sua caixa móvel a pelo menos 44 px.
- colisao: [pedido: "o aviso não cruza título, filtro nem botão"] (eval_2) nenhuma caixa de aviso cruza as caixas do título, filtro ou controle do robô nas larguras e idiomas requeridos.
- tempo: [pedido: "em linha própria no computador"] (eval_2) a 1272 px o aviso fica em linha própria no fluxo do cabeçalho, sem sobreposição; a 390 px mantém a posição entre filtro e robô.
- falha: [pedido: "sem flutuar"] (eval_2) o aviso não usa posicionamento que o retire do fluxo do cabeçalho nem cobre alvos clicáveis.
- real: [pedido: "O teste mede as caixas"] (eval_2) executar a prova Playwright focal existente com a interface renderizada e medir bounding boxes, sem fixtures de dados reais.

## eval_1
```bash
eval_1() {
  npx tsc --noEmit
  npx vitest run tests/unit/quadro-ordem.spec.ts --maxWorkers=1
}
```
Confere tipos e a unidade de ordem/Desfazer. Concluir em até 2 minutos; falhas ficam visíveis no terminal e contam como falha.

## eval_2
```bash
eval_2() {
  npm run build
  npx playwright test tests/e2e/ordem-por-coluna.spec.ts -g OA-LUGAR
}
```
O build deve rodar fora do flock. A prova focal OA-LUGAR mede as caixas nas combinações dos três idiomas e das larguras 390 e 1272 px, incluindo altura de Desfazer no celular; saída de erros deve permanecer visível.

## Success Criteria
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/ordem-aviso.spec.ts && npx vitest run tests/unit/ordem-aviso.spec.ts --maxWorkers=1
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/ordem-por-coluna.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ordem-por-coluna.spec.ts -g OA-LUGAR
}
```
- `eval_1` valida o aviso usando o arquivo unitário real e para no primeiro erro.
- `eval_2` compila antes de adquirir o lock E2E e executa somente OA-LUGAR; erros ficam visíveis.
- As medições confirmam ausência de cruzamento do aviso com título, filtro e botão nos três idiomas a 390 e 1272 px; Desfazer tem ao menos 44 px no celular.

## Exit Check
```bash
eval_1 && eval_2
```

## DOD
- Os critérios acima passam no checkout de implementação.
- A entrega lista os arquivos tocados e registra eventual falha de validação sem ocultá-la.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos e unidade de ordem/Desfazer preservam o comportamento existente"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-4]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Build e prova de caixas OA-LUGAR em três idiomas e duas larguras"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/Quadro.tsx, src/components/QuadroAgile.tsx, src/components/quadro.css, tests/unit/ordem-aviso.spec.ts, tests/e2e/ordem-por-coluna.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Aline | agentspec:architect:genai-architect
- worker: Lia | task-architect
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
