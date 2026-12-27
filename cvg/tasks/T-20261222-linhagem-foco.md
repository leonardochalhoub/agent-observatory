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
  - src/i18n/principal.json
creates_paths: []
source_note: "F18a linhagem-foco"
created: 2026-12-27T23:15:49Z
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
    - -
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Lina | task-architect.

## Pedido do dono
Leo pediu: "a linhagem não está legal, está feia. [Bot: Designer](bot:6f180c3d-3039-4558-932a-0007678f1829) ajude a melhorar, chame outros bots se precisar. Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks". Também autorizou: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2".

## Goal
Na página Linhagem, apresentar em uma folha o grafo de procedência de uma coluna, com tabela em foco, origens e destinos, e oferecer o catálogo equivalente em Lista. Preservar parecer e filtros existentes.

## Context
Base painel-v1 atual. A amostra `~/.local/share/agent-observatory-specs/amostras/revisao-2-linhagem.html` define a referência visual: cabeçalho Linhagem, seletor Grafo/Lista junto ao título, tabela central, origens e destinos em pistas laterais, controles de foco e fórmula, catálogo de relações na Lista. Renderizar desktop e celular, com pt, es e en. A primeira coluna precisa ser comprovada deterministicamente a partir dos dados do catálogo; não escolher por ordem casual nem inferir arestas. Só mostrar setas/trechos de ligação que o mapa atual comprova. Nenhuma função vizinha.

## Behavior
- **B-1** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] A folha Linhagem apresenta Grafo e Lista como modos da mesma página; o seletor fica junto ao título e a folha permanece única.
- **B-2** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] Grafo posiciona a tabela em foco no centro, origens à esquerda e destinos à direita; selecionar coluna real destaca somente seu caminho comprovado e informa como o valor é formado.
- **B-3** [pedido: "implantar com qualidade 100% da revisão 2"] A primeira coluna em foco é escolhida por regra determinística reproduzível a partir do catálogo real, e a validação comprova qual coluna foi escolhida; sem ordem não especificada ou dado inventado.
- **B-4** [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] Setas aparecem apenas nos trechos de relação que o mapa atual comprova; ligações ausentes ou ambíguas ficam sem seta.
- **B-5** [pedido: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"] A pessoa pode trocar tabela em foco e voltar ao início, usando mouse, toque e teclado; manter controles acessíveis.
- **B-6** [pedido: "implantar com qualidade 100% da revisão 2"] Lista apresenta o catálogo real de ligações com os mesmos nomes e relações do grafo.
- **B-7** [pedido: "implantar com qualidade 100% da revisão 2"] A página funciona em desktop e celular e todos os textos novos e estados estão traduzidos em pt, es e en; manter parecer e filtros preservados.

## Bordas
- entrada: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_1) Catálogo e mapa reais alimentam foco, colunas e ligações; a regra da primeira coluna é determinística e sua prova mostra o resultado esperado.
- legado: [pedido: "pode continuar tudo automaticamente sem mim, implantar com qualidade 100% da revisão 2"] (eval_1) parecer e filtros seguem presentes e operantes; Grafo/Lista não os substitui nem os apaga.
- colisao: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_1) tabela em foco central, origens à esquerda e destinos à direita; a Lista descreve as mesmas ligações e nomes.
- tempo: [pedido: "implantar com qualidade 100% da revisão 2"] (eval_1) build de produção termina com sucesso antes de adquirir flock de telas; validação não segura o flock durante o build.
- falha: [pedido: "Eu quero a linhagem gráfica, semelhante ao que existe no Unity Catalog do Databricks"] (eval_1) coluna ou aresta sem prova no mapa não ganha conexão nem seta; estado sem relação comunica ausência sem inventar procedência.
- real: [pedido: "implantar com qualidade 100% da revisão 2"] (eval_1) comprovar usando catálogo/mapa atuais, desktop e celular, pt/es/en; primeira coluna documentada pelo algoritmo determinístico e valores reais.

## eval_1
```bash
eval_1() {
  npm run build && flock -n /tmp/agent-observatory-screens.lock -c 'printf "screen validation gate acquired\\n"'
}
```
A compilação de produção precisa passar antes do flock de telas. A prova visual percorre catálogo real, Grafo e Lista em desktop e celular, nos três idiomas; confirma por regra e resultado a primeira coluna, só setas de trechos comprovados, parecer e filtros preservados.

## Success Criteria
```bash
eval_1() {
  npm run build && flock -n /tmp/agent-observatory-screens.lock -c 'printf "screen validation gate acquired\\n"'
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Build antes do flock; grafo/lista reais, primeira coluna determinística, setas comprovadas, parecer e filtros preservados em desktop/celular e pt/es/en"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 65
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 65
  sandbox_type: host
  output_artifacts: [src/components/Linhagem.tsx, src/components/linhagem.css, src/i18n/principal.json]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: Lina | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

DOD=COMPLETE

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
