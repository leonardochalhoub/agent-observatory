---
id: T-20261222-tempo-real-traducao-359
title: "Traduções de tempo real para 359"
titulo: "Tempo real em três idiomas"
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
  - src/i18n/detalhe.json
creates_paths:
  - tests/unit/tempo-real-traducao359.spec.ts
source_note: "F18a tempo-real-traducao-359"
created: 2026-12-27T03:09:07Z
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
    - tests/unit/tempo-real-traducao359.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker traducao | agentspec:architect:genai-architect.

## Pedido do dono
O dono pediu: "inverta exclusivamente a adição de Início real/Decorrido nesse catálogo para obter base sem as duas chaves" e "escreva prova focal que usa a entrada real de i18n e exige traduções em ES e EN para ambos". O item 359 cita a spec v3, cujo R-5 requer que a tela e a exportação usem os rótulos de tempo real nos três idiomas.

## Goal
Restaurar no catálogo `src/i18n/detalhe.json` as traduções ES e EN dos rótulos `Início real` e `Decorrido`, com prova focal que percorre a entrada real de i18n.

## Context
A base desta folha é `ed0000c0`. As duas entradas foram removidas isoladamente em um commit anterior desta worktree para reproduzir o estado vermelho sem alterar outras traduções. O teste focal já chama `traduz` e espera os valores da entrada anterior: `Inicio real` / `Real start` e `Transcurrido` / `Elapsed`. Como as chaves estão ausentes, a implementação atual devolve o texto original em ES e EN. A rodada oficial deve repor somente essas duas entradas no catálogo; não há mudança de comportamento nem alteração de registro de aceite.

## Behavior
- **B-1** [pedido: "exige traduções em ES e EN para ambos"] `src/i18n/detalhe.json` contém `Início real` com `Inicio real` em ES e `Real start` em EN, e `Decorrido` com `Transcurrido` em ES e `Elapsed` em EN.
- **B-2** [pedido: "usa a entrada real de i18n"] `tests/unit/tempo-real-traducao359.spec.ts` define os idiomas ES e EN e chama `traduz` para cada um dos dois rótulos; os quatro resultados são valores literais exatos, não asserts de presença.
- **B-3** [pedido: "Não modifique outras traduções"] A alteração de catálogo se limita às duas entradas e o teste não cria catálogo alternativo, fixture de tradução ou fallback que passe sem o catálogo real.

## Bordas
- entrada: [pedido: "usa a entrada real de i18n"] (eval_1) testar `traduz` com ES e EN sobre os rótulos reais do detalhe.
- legado: [pedido: "exige traduções em ES e EN para ambos"] (eval_1) preservar exatamente os quatro valores esperados já existentes no candidato.
- colisao: [pedido: "para ambos"] (eval_1) os dois rótulos devem permanecer chaves distintas com sua própria tradução.
- tempo: [pedido: "rótulos de tempo real"] (eval_1) não alterar formatação ou cálculo de tempos; validar somente os textos.
- falha: [pedido: "A base deve ficar vermelha"] (eval_1) a base sem as chaves falha nas expectativas de ES e EN, e adicionar somente as duas entradas torna a prova verde.
- real: [pedido: "Não modifique outras traduções nem publique"] (eval_1) usar o catálogo da aplicação e limitar a escrita ao catálogo autorizado, sem dados reais.

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-traducao359.spec.ts --maxWorkers=1
}
```
Na base, a prova deve falhar porque `traduz` devolve as chaves originais sem os pares no catálogo. Com as duas entradas repostas, os dois casos e quatro valores devem passar.

## Exit Check
`eval_1` passa com duas entradas de catálogo exatas; `git diff -- src/i18n/detalhe.json` não contém alterações a outras chaves e a prova usa `traduz` da aplicação.

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: traducao | agentspec:architect:genai-architect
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
