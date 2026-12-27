---
id: T-20261222-tempos-cartao
title: "Horas e custos por origem"
titulo: "Separar e reconciliar horas e custos por origem e listas"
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
  - src/components/Dashboard.tsx
  - src/components/TempoDosAgentes.tsx
  - src/components/dashboard.css
  - src/i18n/principal.json
  - src/server/dashboard.ts
  - src/lib/tempos.ts
  - src/server/lista.ts
  - src/components/Lista.tsx
  - tests/e2e/dashboard-tres-tempos.spec.ts
  - tests/e2e/listas.spec.ts
creates_paths: []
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/dashboard-tres-tempos.spec.ts
    - tests/e2e/listas.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Paula | task-architect.

## Pedido do dono
- **P1** · Leo, 27/12/2026: "eu pedi modificação aqui, precisa constar quantidade de horas e custos dos agentes separados dos bots e conversas. Antes estava só o total com as outras conversas, agora o total está apenas nos agentes, e zerado nos outros. conserte."
- **P3** · Revisão 2, decisão D8: "Para horas e custos, uma conversa só ganha Factory com vínculo comprovado. Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."
- **Evidência visual** · `14.png`: com factory selecionada, agentes trabalhando mostram 644 h e custo; “fora das factories” aparece como traço e “só no total”.

## Goal
O cartão e as listas exibem horas e custos por origem com a mesma conta reconciliada, respeitando factory, período, vínculo comprovado e estados sem dados/preço.

## Context
A spec 380 v1 define A-1 a A-6. A Revisão 2 (imagem `14.png`) mostra 644 h e custo de agentes com factory selecionada, enquanto fora das factories aparece como traço e “só no total”. A API `dashboard.origens` já está estável no branch. A-5 migra a prova de `66aaa3a7`; a lista deve extrair/reusar só a conta do período, sem calcular comparativo anterior nem refazer toda a resposta do dashboard. Medição local informada: dashboard inteiro levou 47,8 s a frio e 11,4 s na segunda chamada sob carga. Custo por origem pode usar `metricasPorGrupo` e evitar repetir o recorte de duração aberta de `resumoPorFactory`, desde que preserve a indicação de preços ausentes. A prova A-6 é manual, dirigida e com dados reais, incluindo lista; a nota Designer fica para o dono.

## Behavior
- **B-1** [pedido: "quantidade de horas e custos dos agentes separados dos bots e conversas"] O cartão sempre mostra agentes, fora das factories e total, cada parte com horas e custo; tempo aberto/parado fica separado e fora da soma. Reusar a API estável de `dashboard.origens`.
- **B-2** [pedido: "uma conversa só ganha Factory com vínculo comprovado"] Sem factory, agentes inclui todo trabalho de agentes e conversas inclui bots e conversas entre bots. Com factory, conversas vinculadas incluem somente vínculo comprovado com tarefa dela; parcela global sem vínculo fica nomeada e fora do total daquela factory. Soma das factories mais sem vínculo reconcilia com o agregado global.
- **B-3** [pedido: "Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."] Mostrar sempre agentes, inclusive quando a factory não tem conversas. Diferenciar zero real, período sem dados, sem vínculo e custo sem preço com texto em PT/ES/EN. Na semana real, maioria das conversas não tem tarefa e nenhuma tem tarefa de factory; não mostrar só traço nem confundir esses estados.
- **B-4** [pedido: "o total está apenas nos agentes, e zerado nos outros. conserte."] A conta reconciliada é única; parcelas não se sobrepõem e fecham com o total em horas inteiras e centavos para Dia, Semana, Mês e intervalo. Conversas do total incluem vinculadas e sem vínculo sem arredondar duas vezes; ratear globalmente entre factories e sem vínculo, inclusive frações de hora/centavo.
- **B-5** [pedido: "quantidade de horas e custos"] As listas usam os mesmos blocos e a mesma conta das parcelas, inclusive custo. Links e lista somam cada parte pela mesma conta, com quatro parâmetros novos e legado mantido. Em `src/server/lista.ts` e `src/components/Lista.tsx`, reservar somente caso horas e parâmetros de horas; não alterar sessões nem linhas Agentes.
- **B-6** [pedido: "separados dos bots e conversas"] Traduzir rótulos e estados em `src/i18n/principal.json` para PT/ES/EN, seguindo formatação existente. Em `src/components/dashboard.css`, limitar mudanças aos seletores da faixa Tempo dos agentes; sem CSS global.

## Escopo
Arquivos de cartão: `src/components/Dashboard.tsx`, `src/components/TempoDosAgentes.tsx`, `src/components/dashboard.css` (somente seletores da faixa Tempo dos agentes) e `src/i18n/principal.json`; listas: `src/server/lista.ts`, `src/components/Lista.tsx`. `src/server/dashboard.ts` e `src/lib/tempos.ts` só se indispensável para reuso e fechamento aritmético. A faixa pode reorganizar responsivamente o total e o grupo sem vínculo, preservando a geometria aprovada quando couber, sem cortar texto, sobrepor outros elementos ou alterar CSS global.

## Bordas
- entrada: [pedido: "quantidade de horas e custos dos agentes separados dos bots e conversas"] (eval_2) cobrir filtro ausente/factory e Dia, Semana, Mês e intervalo em `tests/e2e/dashboard-tres-tempos.spec.ts`.
- legado: [pedido: "Antes estava só o total com as outras conversas"] (eval_2) preservar links e parâmetros legados junto dos quatro parâmetros novos em `tests/e2e/listas.spec.ts`.
- colisao: [pedido: "uma conversa só ganha Factory com vínculo comprovado"] (eval_2) conversa sem vínculo fica apenas na parcela global; conversa vinculada entra uma vez na factory comprovada; cobrir reconciliação global.
- tempo: [pedido: "quantidade de horas"] (eval_2) faixa/intervalo não duplica arredondamento e tempo aberto/parado não muda parcelas; A-5 lista e cartão usam mesma conta.
- falha: [pedido: "o total está apenas nos agentes, e zerado nos outros. conserte."] (eval_2) distinguir zero, período vazio, ausência de vínculo e custo sem preço; erro de preço não vira zero.
- real: [pedido: "Atividade sem vínculo pode ser apresentada separadamente, com seu próprio recorte explícito."] (n/a — A-6 é prova manual do dono com dados reais; avaliação do Designer pertence ao dono) conferir semana real agregada sem exibir dados pessoais.

## Success Criteria

```bash
eval_1() {
  npm run typecheck
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/dashboard-tres-tempos.spec.ts tests/e2e/listas.spec.ts tests/e2e/idioma-principal.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/aviso-no-canto.spec.ts -g "TD-|LT-[2345]:|LT-15:|IP-2:|PI-6:|QT-7:|AC-1:" --workers=1
}
```
A-1 a A-4: cartão separa origens, estados e tempo aberto em todos os recortes; parcelas e total fecham em horas e centavos. A-5: links/listas de cada parte reproduzem horas e custo pela mesma conta e preservam legado; não calcular comparativo anterior nem refazer a resposta completa do dashboard para exibir a conta de horas. A-6: prova manual dirigida com dados reais no cartão e na lista; nota Designer fica para o dono.
TD afetados: `TD-` e casos existentes `IP-2`, `PI-6`, `QT-7` e `AC-1`, pelos pontos de contato com a faixa, em `tests/e2e/dashboard-tres-tempos.spec.ts`. LT afetados: `LT-2`, `LT-3`, `LT-4`, `LT-5` e `LT-15` em `tests/e2e/listas.spec.ts`; `LT-15` prova A-5. O link do cartão de total usa `getByTestId("tempo-total").getByRole("link")`; o de sem vínculo usa `getByTestId("tempo-semVinculo").getByRole("link")`, semVinculo sem parâmetro factory.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck do branch sem erros"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-5, B-6]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "build e e2e TD-/LT-[2345]/LT-15/IP-2/PI-6/QT-7/AC-1 verificam separação, reconciliação, listas, idioma e layout"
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
