---
id: T-20261222-linhagem-foco
title: "Grafo interativo de linhagem com catálogo e foco"
titulo: "Linhagem: grafo, foco e lista"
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
  - src/components/Linhagem.tsx
  - src/components/linhagem.css
  - src/i18n/linhagem.json
  - tests/e2e/linhagem-grafo.spec.ts
  - tests/e2e/linhagem.spec.ts
  - tests/e2e/endereco.spec.ts
creates_paths: []
source_note: "F18a linhagem-foco"
created: 2026-12-27T23:21:57Z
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
accepted_at: 2026-12-28T00:25:42Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/linhagem-grafo.spec.ts
    - tests/e2e/linhagem.spec.ts
    - tests/e2e/endereco.spec.ts
signed_off: true
signed_off_by: supervisor:Heitor
signed_off_at: 2026-12-27T23:39:05Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b7691bd948b65c35f4ff4541054505188b4eb0535b61e3d67a2b5448041eeaf7
accepted_tier: 1
accepted_attempt_id: 0d04fff2-17b5-4236-87f7-2059719f6b97
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b7691bd948b65c35f4ff4541054505188b4eb0535b61e3d67a2b5448041eeaf7
acceptance_record_digest: sha256:20bdc95c36bf4a23f1a9491c33ab2c1dc6c8aa22cc671c3ead3f023b61bc6c7f
---
Papel: worker Bia | especialista-telas.

## Pedido do dono
- **P1** · Leo, 27/12/2026: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"
- **P2** · Leo, 27/12/2026: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"

## Goal
Na folha Linhagem, apresentar Grafo e Lista junto ao título, com fluxo de tabela e coluna comprovado, foco determinístico, layout desktop/celular e cobertura pt/es/en, mantendo parecer e filtros.

## Context
Base painel-v1. Usar a amostra `~/.local/share/agent-observatory-specs/amostras/revisao-2-linhagem.html` como referência de composição. Ler catálogo e mapa existentes; a regra que determina a primeira coluna deve ser explícita, estável e comprovada contra os dados reais. Desenhar setas somente onde os trechos estão comprovados. Lista deve apresentar o catálogo e relações correspondentes ao Grafo. Arquivo de mensagens é `src/i18n/linhagem.json`.

## Behavior
- **B-1** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] A página única apresenta o título “Linhagem”, o seletor “Tabela em foco” e o modo Grafo/Lista na mesma faixa próxima ao título, preservando os seletores `lineage-focus-select`, `lineage-view-mode` e `lineage-focus-table` usados pelos testes. Grafo põe a tabela em foco no centro, origens à esquerda e destinos à direita no desktop; no celular, as três colunas ficam em disposição vertical na ordem origem, foco, destino. Seletor de foco e modo têm altura de 36 px no desktop (1272 px) e 40 px no celular (390 px), seguindo o comentário de A-6.
- **B-2** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] Coluna selecionada destaca seu caminho comprovado, nos dois sentidos, e explica a formação; não inventar ligação nem seta sem prova no mapa.
- **B-3** [pedido: "implantar com qualidade 100% da revisão 2"] Regra determinística: percorrer tabelas na ordem recebida e colunas na ordem do esquema; aceitar somente par em que c.origem existe e contém prova, e exista relação do mapa sem laço (de != para), com prova, destino para a mesma tabela e o mesmo nome de coluna, cujo consumidor de seja outra tabela. Escolher o primeiro par elegível. No mapa atual é item_evento.evento, com percurso orca → item_evento.evento → mudanca_situacao. Se não houver par elegível, manter run ou a primeira tabela e declarar ausência de prova, sem inferir coluna nem seta. Trocar foco e retornar ao inicial funciona por ponteiro, toque e teclado.
- **B-4** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] Lista contém catálogo e mesmas relações, nomes e contagens do Grafo; preservar parecer e filtros.
- **B-5** [pedido: "implantar com qualidade 100% da revisão 2"] Desktop e celular acomodam tabela mais larga e mais ligada sem cortes ou sobreposições; todos os textos e estados têm cobertura em pt, es e en.

## Bordas
- entrada: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_1) Catálogo/mapa reais alimentam grafo e lista; primeira coluna reproduz regra determinística validada.
- legado: [pedido: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"] (eval_1) parecer e filtros existentes seguem preservados.
- colisao: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_2) foco central, origens/destinos em lados corretos, grafo/lista com relações iguais.
- tempo: [pedido: "implantar com qualidade 100% da revisão 2"] (eval_2) `npm run build` conclui antes do flock de Playwright.
- falha: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_2) nenhuma ligação inferida aparece; e2e cobre A-1 a A-4 e A-6 a A-8, além de LN-1 a LN-6 e EN-1.
- real: [pedido: "implantar com qualidade 100% da revisão 2"] (eval_1) tipos e unidade de linhagem verificam o catálogo real; (eval_2) A-7 comprova a regra e EN-1 cobre idioma. A-5 é aceite visual da prévia, a cargo do coordenador.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/linhagem.spec.ts --maxWorkers=1 && npx tsc --noEmit
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/linhagem-grafo.spec.ts tests/e2e/linhagem.spec.ts tests/e2e/endereco.spec.ts -g 'A-1|A-2|A-3|A-4|A-6|A-7|A-8|LN-1|LN-2|LN-3|LN-4|LN-5|LN-6|EN-1' --workers=1
}
```
- A-1 a A-4, A-6 a A-8, LN-1 a LN-6 e EN-1 passam conforme os casos filtrados no eval_2. A-6 segue os limites e a justificativa dos comentários do teste: faixa do título/controles até 28 px, distância entre controles até 24 px, grafo logo abaixo entre 0 e 28 px, alturas 36/40 px. A-5 é aceite visual da prévia pelo coordenador.
- eval_1 passa nos tipos e unidade de linhagem; cobertura comparada à base painel-v1 é conferida separadamente, sem rodar idioma-cobertura por causa da falha conhecida em topo.tsx fora deste escopo.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos e unidade de linhagem; cobertura de idioma comparada à base em conferência separada"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Build antes do flock e2e; casos A-1 a A-4, A-6 a A-8, LN-1 a LN-6 e EN-1"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
  timeout_minutes: 130
  sandbox_type: host
  output_artifacts: [src/components/Linhagem.tsx, src/components/linhagem.css, src/i18n/linhagem.json]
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
- supervisor: Heitor | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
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

DOD=COMPLETE
