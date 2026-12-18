---
id: T-20261217-numeros-sem-sublinhado-c2
title: "Número com fonte sem sublinhado em repouso"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/app/globals.css
  - src/components/Provenance.tsx
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T22:00:00Z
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
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-18T00:04:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:af7eb59d1eb5a95820711c59ee87a3f71ba0f9a265c5e046441dcceb78a40b3f
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-18T00:39:13Z
accepted_tier: 1
accepted_attempt_id: 331d5556-c4d7-4aaa-9037-f25125c7c269
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:af7eb59d1eb5a95820711c59ee87a3f71ba0f9a265c5e046441dcceb78a40b3f
acceptance_record_digest: sha256:3dd3878fd0724e00eed13209ac0002fe4951336ac9d158c6e5b7b80f75cdb731
---


# "Número com fonte sem sublinhado em repouso"

> **Why:** A revisão do Designer (F6, item 12) achou ruído no sublinhado pontilhado em todo número com fonte: a tela inteira parece link. O número é um botão (`button.num`, componente `Num` de `Provenance.tsx`); o sublinhado vem da regra `button.num` de `globals.css`. Protótipo descartável provou que duas regras de CSS e o atributo `title` bastam.

---

## Ciclo anterior

- causa: o ciclo 1 (Haiku 5.5 high, 3b1883d) acertou o código, mas o aceite foi reprovado porque o NS-1 media o sublinhado com o mouse parado onde o clique da aba tinha caído: na Tabela a 1440 um número fica embaixo do ponteiro e o hover o sublinha (teste instável por posição do mouse, não defeito do código)
- correcao: `abreTela` (`tests/e2e/telas.ts`) termina com `page.mouse.move(0, 0)`, commitado antes do bind do c2; o código do c1 serve de referência (mesmas duas mudanças de `globals.css` e `Provenance.tsx`)
- skill: teste que mede estilo sem hover tira o mouse da tela antes de medir; o helper comum faz isso (lição F6a em `fabrica-licoes`)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Tirar o sublinhado do número com fonte em repouso, mostrá-lo só em hover e foco (com o anel de 2 px que já existe), manter o cursor pointer e pôr "Fonte" no `title`. Pronto quando eval_1 e eval_2 passam.

## Context

Só `src/app/globals.css` e `src/components/Provenance.tsx`.

1. Em `globals.css`, a regra `button.num` troca `text-decoration: underline dotted` por `text-decoration: none` (o `text-underline-offset: 3px` fica). Logo depois, uma regra `button.num:hover, button.num:focus-visible { text-decoration: underline; }`. O anel de foco de 2 px vem da regra global `:focus-visible` e não muda; o cursor pointer vem da regra `button` e não muda.
2. Em `Provenance.tsx`, o `<button className="num">` do componente `Num` ganha `title="Fonte"`. O clique, o `aria-description` e o `onKeyDown` não mudam.
3. Não edite testes; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 12:
sublinhado só em hover e foco
o número é um botão com foco visível (anel de 2 px) e cursor pointer
a palavra Fonte no title
O clique continua abrindo a fonte, e os e2e de proveniência continuam verdes.

## Behavior

- **B-1** [pedido: "sublinhado só em hover e foco"] — THEN em repouso, nenhum número com fonte (`button.num`) visível das 7 telas tem `text-decoration-line` diferente de `none`, nos dois tamanhos e nos dois temas.
- **B-2** [pedido: "sublinhado só em hover e foco"] — THEN com o mouse sobre o número ou com o foco do teclado nele, o sublinhado aparece, e o foco mostra um anel sólido de 2 px.
- **B-3** [pedido: "o número é um botão com foco visível (anel de 2 px) e cursor pointer"] — THEN todo `button.num` visível tem `cursor: pointer`.
- **B-4** [pedido: "a palavra Fonte no title"] — THEN todo `button.num` visível tem `title` igual a `Fonte`.
- **B-5** [pedido: "O clique continua abrindo a fonte"] — THEN o clique (ou Enter) no número abre o painel de fonte, e os e2e de proveniência seguem verdes.

## Testes por comportamento

B-1: `tests/e2e/numeros-sem-sublinhado.spec.ts` (NS-1). B-2 e B-5: NS-3 (Execuções e FinOps). B-3 e B-4: NS-2. B-5: também `tests/e2e/procedencia.spec.ts` e `tests/e2e/visual-geral.spec.ts`, que rodam na conferência (fora do eval, por peso: o eval soma cerca de 4 min no total).

Base (mensagens medidas): NS-1 `Execuções 1440 light: número com sublinhado em repouso` (usd "≈ US$ ..." underline); NS-2 `Execuções 1440 light: title` (title=""); NS-3 falha em `toHaveCSS("text-decoration-line", "none")` (recebeu underline). `procedencia` e `visual-geral` passam na base (guardas).

Migração dos e2e antigos: nenhuma contradição achada. A suíte completa (426 e2e, com `procedencia` e `visual-geral`) rodou verde contra um protótipo descartável fora da árvore, com esta mesma mudança de CSS e do `title`; nenhum teste antigo precisou mudar.

## Bordas

- entrada: n/a — só CSS e um atributo; sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O
- real: n/a — dados fictícios nos testes; o supervisor confere as telas no navegador com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/numeros-sem-sublinhado.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/numeros-sem-sublinhado.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/numeros-sem-sublinhado.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/numeros-sem-sublinhado.spec.ts tests/e2e/tema.spec.ts tests/e2e/casca.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 100
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida: NS-1 a NS-3 e a `procedencia` verdes.

## Anti-Patterns

- Nenhuma cor fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos dois blocos escuros.
- Não mude o tamanho, a cor nem o fundo do número; só o sublinhado e o `title`.
- Não mexa na moldura da página (`.shell > main`): é a terceira folha.

## Do-Not-Touch

- tests/
- src/app/layout.tsx
- src/components/Graph.tsx
- .cvg/
- factory/

## Open Questions

(none)
