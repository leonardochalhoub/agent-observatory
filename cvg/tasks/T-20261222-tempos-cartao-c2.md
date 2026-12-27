---
id: T-20261222-tempos-cartao-c2
title: "Horas e custos por origem"
titulo: "Separar horas e custos por origem no cartão"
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
  - src/components/Dashboard.tsx
  - src/components/TempoDosAgentes.tsx
  - src/components/dashboard.css
  - src/lib/idioma.ts
  - src/server/dashboard.ts
  - src/lib/tempos.ts
creates_paths:
  - src/i18n/tempos.json
source_note: "F18a tempos-cartao"
created: 2026-12-27T08:33:27Z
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
accepted_at: 2026-12-27T11:03:14Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-27T10:29:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e9ac097730185c4d64d39e6b668cdbd8acc23be56c9eeb743750407e7617e593
accepted_tier: 1
accepted_attempt_id: c8904985-3831-42ce-a46b-615b8fb6d596
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e9ac097730185c4d64d39e6b668cdbd8acc23be56c9eeb743750407e7617e593
acceptance_record_digest: sha256:c5d332d5028aeb5f53d539d3b20a239594b6ac6ba41f053210c0ffd6eac02f77
---
Papel: worker Paula | task-architect.

## Pedido do dono
- **P1** · Leo, 27/12/2026: "eu pedi modificação aqui, precisa constar quantidade de horas e custos dos agentes separados dos bots e conversas. Antes estava só o total com as outras conversas, agora o total está apenas nos agentes, e zerado nos outros. conserte."
- **P3** · Revisão 2, decisão D8: "Para horas e custos, uma conversa só ganha Factory com vínculo comprovado. Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."
- **Evidência visual** · `14.png`: com factory selecionada, agentes trabalhando mostram 644 h e custo; “fora das factories” aparece como traço e “só no total”.

## Ciclo anterior

- causa: TD-3 e TD-7 corrigidos no teste. O servidor arredonda cada factory isoladamente e perde custos conhecidos quando uma parcela não tem preço.
- correcao: Preservar o cartão guardado. Repartir horas e centavos uma vez por origem e factory, produzindo todas as vistas pela soma dos valores alocados. Manter custos das parcelas com preço; total com preço ausente continua indisponível.
- skill: especialista-dados-ts

## Goal
O cartão exibe horas e custos por origem com uma conta reconciliada, respeitando factory, período, vínculo comprovado e estados sem dados/preço. A reconciliação completa das listas permanece no escopo final e será entregue na folha tempos-listas após a 388.

## Context
A spec 380 v1 define A-1 a A-6. A Revisão 2 (imagem `14.png`) mostra 644 h e custo de agentes com factory selecionada, enquanto fora das factories aparece como traço e “só no total”. A API `dashboard.origens` já está estável no branch. R-6/A-5 (links e listas de cada parcela) ficam adiados integralmente para a folha tempos-listas, após a 388, sem reduzir o escopo final. Nesta folha preservam-se apenas links e parâmetros já existentes; novos itens sem lista equivalente podem aparecer como texto. Medição local informada: dashboard inteiro levou 47,8 s a frio e 11,4 s na segunda chamada sob carga. Custo por origem pode usar `metricasPorGrupo` e evitar repetir o recorte de duração aberta de `resumoPorFactory`, desde que preserve a indicação de preços ausentes. A prova A-6 é manual, dirigida e com dados reais do cartão; a nota Designer fica para o dono.

## Behavior
- **B-1** [pedido: "quantidade de horas e custos dos agentes separados dos bots e conversas"] O cartão sempre mostra agentes, fora das factories e total, cada parte com horas e custo; tempo aberto/parado fica separado e fora da soma. Reusar a API estável de `dashboard.origens`.
- **B-2** [pedido: "uma conversa só ganha Factory com vínculo comprovado"] Sem factory, agentes inclui todo trabalho de agentes e conversas inclui bots e conversas entre bots. Com factory, conversas vinculadas incluem somente vínculo comprovado com tarefa dela; parcela global sem vínculo fica nomeada e fora do total daquela factory. Soma das factories mais sem vínculo reconcilia com o agregado global.
- **B-3** [pedido: "Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."] Mostrar sempre agentes, inclusive quando a factory não tem conversas. Diferenciar zero real, período sem dados, sem vínculo e custo sem preço com texto em PT/ES/EN. Na semana real, maioria das conversas não tem tarefa e nenhuma tem tarefa de factory; não mostrar só traço nem confundir esses estados.
- **B-4** [pedido: "o total está apenas nos agentes, e zerado nos outros. conserte."] Fazer um único rateio global de horas e centavos por origem e factory, incluindo frações, e derivar dele todas as parcelas e recortes; assim, as parcelas não se sobrepõem e reconciliam com o total em horas inteiras e centavos para Dia, Semana, Mês e intervalo. Conversas do total incluem vinculadas e sem vínculo, sem arredondar duas vezes.
- **B-5** [pedido: "quantidade de horas e custos"] Preservar os links e parâmetros já existentes do cartão. Itens sem lista equivalente podem ser texto nesta folha; implementação e prova de links/listas por parcela, pela mesma conta inclusive custo, pertencem integralmente à folha tempos-listas após a 388 (R-6/A-5).
- **B-6** [pedido: "separados dos bots e conversas"] Traduzir rótulos e estados em `src/i18n/tempos.json` para PT/ES/EN, seguindo o modelo de `src/i18n/agile-tempo.json`; registrar a tabela em `src/lib/idioma.ts`. Textos que já existem em qualquer tabela continuam nas mesmas chaves, sem mover, editar ou duplicar. Se a redação precisar mudar, criar chave nova em `tempos.json` e anotar a chave antiga para conferência 405. Em `src/components/dashboard.css`, limitar mudanças aos seletores da faixa Tempo dos agentes; sem CSS global.

## Escopo
Arquivos do cartão: `src/components/Dashboard.tsx`, `src/components/TempoDosAgentes.tsx`, `src/components/dashboard.css` (somente seletores da faixa Tempo dos agentes), `src/lib/idioma.ts` e `src/i18n/tempos.json` (novo, no modelo de `src/i18n/agile-tempo.json`). `src/i18n/principal.json` está fora de touches e escopo. Textos existentes em qualquer tabela mantêm as mesmas chaves, sem mover, editar ou duplicar; redação nova exige chave nova em `tempos.json` e anotação da chave antiga para conferência 405. Listas e R-6/A-5 serão cobertas integralmente na folha tempos-listas após a 388. `src/server/dashboard.ts` e `src/lib/tempos.ts` só se indispensável para reuso e fechamento aritmético. A faixa pode reorganizar responsivamente o total e o grupo sem vínculo, preservando a geometria aprovada quando couber, sem cortar texto, sobrepor outros elementos ou alterar CSS global.

## Bordas
- entrada: [pedido: "quantidade de horas e custos dos agentes separados dos bots e conversas"] (eval_2) cobrir filtro ausente/factory e Dia, Semana, Mês e intervalo em `tests/e2e/dashboard-tres-tempos.spec.ts`.
- legado: [pedido: "Antes estava só o total com as outras conversas"] (eval_2) preservar a semântica dos mocks antigos sem `origens` como sem dado e manter os links/parâmetros existentes do cartão.
- colisao: [pedido: "uma conversa só ganha Factory com vínculo comprovado"] (eval_2) conversa sem vínculo fica apenas na parcela global; conversa vinculada entra uma vez na factory comprovada; cobrir reconciliação global.
- tempo: [pedido: "quantidade de horas"] (eval_2) faixa/intervalo não duplica arredondamento e tempo aberto/parado não muda parcelas; A-5/R-6 das listas é adiado integralmente para tempos-listas.
- falha: [pedido: "o total está apenas nos agentes, e zerado nos outros. conserte."] (eval_2) distinguir zero, período vazio, ausência de vínculo e custo sem preço; erro de preço não vira zero.
- real: [pedido: "Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."] (n/a — A-6 é prova manual do dono com dados reais; avaliação do Designer pertence ao dono) conferir semana real agregada sem exibir dados pessoais.

## Success Criteria

```bash
eval_1() {
  npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/revisao-idioma-aplicada.spec.ts tests/unit/dashboard-tempos-origem.spec.ts --maxWorkers=2 --testTimeout=30000
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/dashboard-tres-tempos.spec.ts tests/e2e/idioma-principal.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/aviso-no-canto.spec.ts -g "TD-|IP-2:|PI-6:|QT-7:|AC-1:" --workers=1
}
```
A-1 a A-4: cartão separa origens, estados e tempo aberto em todos os recortes; parcelas e total fecham em horas e centavos. A-3: preservar o custo conhecido das parcelas que têm preço, mesmo quando outra parcela não tem preço; o custo total que inclui parcela sem preço permanece ausente. R-6/A-5: lista de cada parcela reproduz horas e custo pela mesma conta e preserva legado; entrega integral adiada para tempos-listas após a 388, sem redução do escopo final. A-6: prova manual dirigida com dados reais no cartão; nota Designer fica para o dono.
TD afetados: `TD-` e casos existentes `IP-2`, `PI-6`, `QT-7` e `AC-1`, pelos pontos de contato com a faixa; os quatro casos antigos permanecem no comando de eval_2. Não há casos LT nesta folha; R-6/A-5 e sua prova completa pertencem à folha tempos-listas após a 388.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck do branch sem erros"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-6]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "build e e2e TD-/IP-2/PI-6/QT-7/AC-1 verificam separação, reconciliação, idioma e layout"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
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
eval_1
eval_2
```

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Paula | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- arquivos fora de `touches_paths`, exceto os dois testes declarados em `tests.paths`

## Open Questions
(none)
