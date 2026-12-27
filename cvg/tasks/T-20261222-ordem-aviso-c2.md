---
id: T-20261222-ordem-aviso-c2
title: "Aviso de ordem por coluna"
titulo: "aviso de ordem"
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
  - src/components/MoverCartao.tsx
  - src/components/Quadro.tsx
  - src/components/QuadroAgile.tsx
  - src/components/quadro.css
  - src/i18n/principal.json
creates_paths: []
source_note: "F18a ordem-aviso"
created: 2026-12-27T13:44:41Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: 375
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T21:28:02Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Aline
signed_off_at: 2026-12-27T21:02:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:967cfc5f7ce11d4619d16cc570fcb27a78025ad2fb300f34b44c8b5bcc9fd95b
accepted_tier: 1
accepted_attempt_id: cb14967a-cce5-4efb-8340-7bd59fd28684
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:967cfc5f7ce11d4619d16cc570fcb27a78025ad2fb300f34b44c8b5bcc9fd95b
acceptance_record_digest: sha256:defbac7b26bedbe9ce5fac20909ece82d898169316c7eb7101ad0f94d026dcd1
---
Papel: worker Lia | especialista-telas.

## Pedido do dono

"Ordem dos bots · Desfazer sem cobrir Filtrar, título ou contagem em 1272×649 e 390×844; desktop mantém altura da cabeça (sugestão entre número e ícone), celular ganha linha própria enquanto aberto; Desfazer com mesmo alvo do ícone. Robô indicador Ordem dos bots, fora de Tab, sem cursor de botão nem ação; pessoa botão. Celular com Sua ordem/Dos bots ao lado; no desktop só se couber. Três idiomas, ambos temas. A entrega 376 reserva os quadros, não toque no produto."

## Reposição do candidato provado

1. O SUPERVISOR repõe o patch aprovado no início da tentativa. Conferir com git status que os três arquivos chegaram: src/components/MoverCartao.tsx, src/components/quadro.css e src/i18n/principal.json. Se em 60 s não chegarem, parar e dizer. É proibido reimplementar o patch.
2. Conferir a remoção do posicionamento inline em MoverCartao.tsx, com o ref de foco preservado, e estas linhas exatas de quadro.css do candidato que a prova isolada verifica antes do laço:

```css
.quadro-coluna-cab > .quadro-total { grid-row: 2; justify-self: start; }
@media (max-width: 900px) { .quadro-selo .quadro-selo-volta button { min-width: 44px; min-height: 44px; margin: 0; padding: 0 8px; } }
@media (min-width: 901px) {
  .quadro-coluna-cab > .quadro-selo { grid-column: 2 / -1; grid-row: 2; }
  .quadro-coluna-cab .quadro-selo:has(.quadro-selo-volta) .quadro-selo-volta { left: auto; right: 100%; top: 50%; transform: translateY(-50%); margin-right: 4px; white-space: nowrap; padding: 2px 2px; gap: 1px; }
}
@media (max-width: 900px) {
  .quadro-coluna-cab:has(.quadro-selo-volta) > .quadro-selo { grid-area: 4 / 1 / auto / -1; justify-self: stretch; }
  .quadro-selo .quadro-selo-volta { position: static; width: max-content; max-width: 100%; }
}
```

3. Rodar o Exit Check sem alterar a prova.

## Ciclo anterior

- causa: teto no preparo do worktree histórico sem identidade para a revisão
- correcao: preservar o resultado da prova isolada e repor o mesmo patch no novo laço
- skill: skills/factory-licoes/SKILL.md

## Goal

Apresentar autoria e retorno da ordem por coluna sem sobreposição, com controles acessíveis e rótulos nos três idiomas, em temas claro/escuro e nos dois tamanhos indicados.

## Context

O aviso e o selo são compartilhados por Quadro e QuadroAgile. O teste OA-1 cobre Dashboard e Agile; CA-4, CA-5, CA-8 e CA-9 protegem regressões existentes do quadro.

## Behavior

- **B-1** [pedido: "Ordem dos bots · Desfazer sem cobrir Filtrar, título ou contagem em 1272×649 e 390×844"] Ao retornar uma coluna à ordem dos bots, mostrar o aviso “Ordem dos bots”. Em 1272×649, o aviso não aumenta a altura da cabeça. Em 390×844, enquanto aberto, o aviso ganha linha própria. O aviso e Desfazer não cobrem filtro, título ou contagem.
- **B-2** [pedido: "Desfazer com mesmo alvo do ícone"] O alvo acionável Desfazer mede pelo menos 44×44 px em celular e sua área é no mínimo equivalente à área acionável do ícone. Desfazer restaura a ordem humana anterior daquela coluna.
- **B-3** [pedido: "Robô indicador Ordem dos bots, fora de Tab, sem cursor de botão nem ação; pessoa botão."] Estado dos bots é indicador inerte com role img e nome acessível traduzido “Ordem dos bots” / “Orden de los bots” / “Bots order”, fora da sequência Tab e sem aparência ou cursor de botão. Estado da pessoa permanece botão acionável para retornar à ordem dos bots. O indicador não altera estado nem ordem.
- **B-4** [pedido: "Celular com Sua ordem/Dos bots ao lado; no desktop só se couber."] Em celular, mostrar “Sua ordem” e “Dos bots” (equivalentes em espanhol e inglês) lado a lado no estado correspondente e preservar espaço de filtro, título e contagem. Em desktop, esses rótulos podem ser omitidos se não couberem.
- **B-5** [pedido: "Três idiomas, ambos temas."] Rótulos, nomes acessíveis e aviso funcionam em português, espanhol e inglês, em temas claro e escuro, nas duas dimensões estabelecidas.

## Bordas

- entrada: OA-1 cobre os dois tamanhos, idiomas e temas, aviso, controle Desfazer, dimensões do alvo e ausência de sobreposição (eval_2).
- legado: CA-4 e CA-5 preservam retorno e falha/repetição de gravação; CA-8 preserva quantidade de cartões visíveis e rolagem; CA-9 preserva aviso legível dentro da tela. Seletor do robô usa role img e nome acessível traduzido (eval_2).
- colisao: OA-1 verifica filtro, título e contagem sem sobreposição com os controles em desktop e celular (eval_2).
- tempo: typecheck e build antecedem Playwright; flock envolve somente a execução Playwright. Limite 180 s para a bateria selecionada (eval_2).
- falha: CA-5 confere falha e nova tentativa de gravação sem apresentar estado falso; CA-4 confere retorno/Desfazer (eval_2).
- real: OA-1 cobre Dashboard e Agile; selecionar também T375-A-1 e CA-4/5/8/9. Não depende de fixture real nem de permissão especial do usuário (eval_2).

## eval_1

```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck
}
```

## eval_2

```bash
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return
  flock /tmp/agent-observatory-e2e.lock timeout 180 npx playwright test tests/e2e/ordem-por-coluna.spec.ts tests/e2e/cartao-arrasta.spec.ts -g 'OA-1|CA-4:|CA-5:|CA-8:|CA-9:|T375-A-1'
}
```

## Success Criteria

```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return
  flock /tmp/agent-observatory-e2e.lock timeout 180 npx playwright test tests/e2e/ordem-por-coluna.spec.ts tests/e2e/cartao-arrasta.spec.ts -g 'OA-1|CA-4:|CA-5:|CA-8:|CA-9:|T375-A-1'
}
```

O robô deve ser selecionado por role img e nome acessível traduzido, nunca como botão. Preservar fixtures e asserts; ajustar somente seletores/expectativas necessárias à semântica do indicador.

## Exit Check

```bash
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "Typecheck do contrato"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "Build e provas OA-1/T375-A-1/CA-4/5/8/9"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/MoverCartao.tsx, src/components/Quadro.tsx, src/components/QuadroAgile.tsx, src/components/quadro.css, src/i18n/principal.json, tests/e2e/ordem-por-coluna.spec.ts, tests/e2e/cartao-arrasta.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Open Questions

(none)

## Papéis
- supervisor: Aline | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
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
