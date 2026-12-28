---
id: T-20261222-linhagem-setas-387
title: "Linhagem: setas e prova de origem"
titulo: "Contrato setas linhagem"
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
  - src/components/Linhagem.tsx
  - src/components/linhagem.css
  - src/i18n/linhagem.json
  - tests/e2e/linhagem-setas.spec.ts
creates_paths: []
source_note: "F18a linhagem-setas-387"
created: 2026-12-28T02:51:05Z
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
accepted_at: 2026-12-28T06:07:07Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/linhagem-setas.spec.ts
signed_off: true
signed_off_by: supervisor:Heitor
signed_off_at: 2026-12-28T05:32:38Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a97fd84bbf89a4e2052fba7340da0be3595d101681003abf8a416fd0770048b3
accepted_tier: 1
accepted_attempt_id: be2d67db-c1ee-43fd-86c2-3c2a5b8fc66e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a97fd84bbf89a4e2052fba7340da0be3595d101681003abf8a416fd0770048b3
acceptance_record_digest: sha256:10ba008400e297ca16b57441b6ad8fcc7694325ad6603144ed7df0a679681121
---
Papel: worker Nina | especialista-telas.

## Pedido do dono
- P1 · item 387: "painel-v1 atual, folha XS ou S única: a 390 px Origem nos dois temas com altura automática mínimo 44 px, padding vertical 8 px, entrelinha 16 px e quebra de caminho longo sem cortar prova; a 1272 px cada vão de 184 px tem traço 2 px entre bordas centrado nos cartões laterais, ponta na chegada, rótulo 4 px acima; nas duas larguras e três idiomas corrigir pontuação com prova de origem. O valor vem de… ."
- A medição do protótipo deve ser feita por WORKER antes da assinatura em entrega separada; painel-v1 e pedido de troca no fim, fotos pelo dono.

## Goal
Aprimorar somente a apresentação das setas, do rótulo de origem e da pontuação da frase de proveniência em Linhagem, mantendo prova de origem legível nas larguras e temas definidos.

## Context
Esta folha XS implementa os três ajustes de apresentação de Linhagem sobre a base `painel-v1`. O escopo de escrita de produto abrange `src/components/Linhagem.tsx`, `src/components/linhagem.css` e `src/i18n/linhagem.json`. Os testes de navegador já comitados são provas de somente leitura.

O patch `prototipo-9670366b.patch` é referência privada da medição já concluída pelo WORKER. Ele permanece no acervo privado de provas da folha. A conferência da implementação usa os evals deste contrato.

## Behavior
- **B-1** [pedido: "a 390 px Origem nos dois temas com altura automática mínimo 44 px, padding vertical 8 px, entrelinha 16 px"] Em viewport de 390 px, o rótulo Origem tem altura automática e mínimo de 44 px, padding vertical de 8 px e entrelinha de 16 px nos temas claro e escuro.
- **B-2** [pedido: "quebra de caminho longo sem cortar prova"] Caminhos longos quebram em linhas e mantêm toda a prova de origem visível, sem recorte ou overflow horizontal.
- **B-3** [pedido: "a 1272 px cada vão de 184 px tem traço 2 px entre bordas centrado nos cartões laterais, ponta na chegada, rótulo 4 px acima"] Em viewport de 1272 px, cada vão de 184 px entre cartões laterais contém traço de 2 px alinhado ao centro vertical dos cartões, ponta de seta na chegada e rótulo posicionado 4 px acima do traço.
- **B-4** [pedido: "nas duas larguras e três idiomas corrigir pontuação com prova de origem"] A pontuação da frase de proveniência fica correta em pt, es e en, a 390 e 1272 px, preservando literalmente o texto “O valor vem de…”.
- **B-5** [pedido: "painel-v1 atual"] Mudanças ficam restritas à folha de linhagem-setas e à apresentação descrita; não alterar GiroCompleto, `giro.css`, `giro.json` ou `giro.ts`.

## Bordas
- entrada: Em 390 px, medir altura mínima/automática, padding e entrelinha do rótulo Origem nos dois temas. [pedido: "a 390 px Origem nos dois temas com altura automática mínimo 44 px, padding vertical 8 px, entrelinha 16 px"] (eval_2)
- legado: Caminhos curtos e longos mantêm a prova completa visível sem alterar origem ou conteúdo. [pedido: "quebra de caminho longo sem cortar prova"] (eval_2)
- colisao: Cada seta usa o vão correto, centralizada entre as bordas dos cartões, sem invadir cartões vizinhos. [pedido: "cada vão de 184 px tem traço 2 px entre bordas centrado nos cartões laterais"] (eval_2)
- tempo: Medir 390 e 1272 px, em pt, es e en, para a pontuação de proveniência. [pedido: "nas duas larguras e três idiomas corrigir pontuação com prova de origem"] (eval_2)
- falha: Caminho longo não é truncado, encoberto nem causa overflow horizontal. [pedido: "quebra de caminho longo sem cortar prova"] (eval_2)
- real: A medição privada do protótipo pelo WORKER já foi concluída. A mesma geometria é conferida no produto pelo eval_2. As fotos ficam a cargo do dono. [pedido: "medir e provar protótipo por WORKER antes de assinar em entrega separada"] (eval_2)

## eval_1
```bash
eval_1() {
  python - <<'PY'
from pathlib import Path
s = Path('cvg/tasks/T-20261222-linhagem-setas-387.md').read_text()
assert s.splitlines().count('## Behavior') == 1
assert all(f'**B-{i}**' in s for i in range(1, 6))
assert all(f'- {edge}:' in s for edge in ['entrada', 'legado', 'colisao', 'tempo', 'falha', 'real'])
assert all(name in s for name in ['GiroCompleto', 'giro.css', 'giro.json', 'giro.ts'])
print('contrato estrutural OK')
PY
}
```

## eval_2
```bash
eval_2() {
  npm run build && export PATH="$HOME/.local/state/obs-f18a/bin:$PATH" LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && flock /tmp/agent-observatory-e2e.lock sh -c 'npx playwright test tests/e2e/linhagem-setas.spec.ts && npx playwright test tests/e2e/linhagem.spec.ts --grep "LN-6"'
}
```
O arquivo `tests/e2e/linhagem-setas.spec.ts` já contém os três casos que cobrem B-1…B-5. Rodar somente `LN-6` de `tests/e2e/linhagem.spec.ts` como regressão de dimensões, temas e idiomas no mesmo lock. O build precede o lock e o Playwright usa o padrão de workers da pista atual.

## Success Criteria
- A 390 px, Origem tem altura automática de pelo menos 44 px, padding vertical de 8 px e entrelinha de 16 px nos dois temas. Caminhos longos quebram sem cortar a prova.
- A 1272 px, ambos os vãos de 184 px são atravessados por traço renderizado de 2 px, centrado nos cartões laterais, de borda a borda, com a ponta na chegada e o rótulo 4 px acima do traço.
- A frase de proveniência tem pontuação correta em pt, es e en nas duas larguras e mantém a prova de origem. Os três casos de navegador e a regressão LN-6 passam com os testes já comitados.

```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  python - <<'PY'
from pathlib import Path
s = Path('cvg/tasks/T-20261222-linhagem-setas-387.md').read_text()
assert all(f'**B-{i}**' in s for i in range(1, 6))
assert all(f'- {edge}:' in s for edge in ['entrada', 'legado', 'colisao', 'tempo', 'falha', 'real'])
assert all(name in s for name in ['GiroCompleto', 'giro.css', 'giro.json', 'giro.ts'])
print('contrato estrutural OK')
PY
}
eval_2() {
  npm run build && export PATH="$HOME/.local/state/obs-f18a/bin:$PATH" LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && flock /tmp/agent-observatory-e2e.lock sh -c 'npx playwright test tests/e2e/linhagem-setas.spec.ts && npx playwright test tests/e2e/linhagem.spec.ts --grep "LN-6"'
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Contrato tem seções, cinco behaviors, seis bordas e restrições de escopo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 2
  - id: eval_2
    description: "Build seguido dos três casos e2e de setas e teste vizinho de regressão; painel-v1 baseline"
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
  produce: [implementation]
  required_tools: [git, bash, playwright]
  timeout_minutes: 30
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
- supervisor: Leo | agentspec:architect:genai-architect
- worker: Lia | task-architect
- worker: Nina | especialista-telas
- juiz: Bruno | code-reviewer

## Rollback Plan
Reverter somente alterações da folha de linhagem-setas caso as medidas ou a legibilidade da prova não sejam atendidas.

## Observability Hooks
(none)

## Anti-Patterns
- Cortar, ocultar ou abreviar a prova de origem.
- Posicionar seta ou rótulo em relação ao viewport em vez das bordas e cartões especificados.
- Alterar arquivos GiroCompleto, `giro.css`, `giro.json` ou `giro.ts`.
- Alterar os testes de navegador para acomodar uma diferença de geometria, legibilidade ou pontuação.

## Do-Not-Touch
- GiroCompleto
- `giro.css`
- `giro.json`
- `giro.ts`
- Testes já comitados, execução gerada e arquivos de produto fora dos três listados em Context.

## Open Questions
(none)
