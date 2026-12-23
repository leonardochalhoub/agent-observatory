---
id: T-20261222-tema-novo
title: "Tema claro e escuro: um interruptor com sol e lua, e a escolha fica guardada"
titulo: "Interruptor de tema com escolha guardada"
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
  - src/components/ThemeButton.tsx
  - src/app/layout.tsx
  - tests/e2e/casca.spec.ts
  - tests/e2e/controles-tipografia.spec.ts
  - tests/e2e/menu-390.spec.ts
  - tests/e2e/tokens-tema.spec.ts
  - tests/e2e/visual-geral.spec.ts
creates_paths:
  - src/lib/tema.ts
  - src/components/tema.css
  - tests/e2e/tema-novo.spec.ts
source_note: "F18a tema-novo"
created: 2026-12-23T10:59:02Z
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
accepted_at: 2026-12-23T11:30:42Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tema-novo.spec.ts
    - tests/e2e/casca.spec.ts
    - tests/e2e/menu-390.spec.ts
signed_off: true
signed_off_by: supervisor:Paula
signed_off_at: 2026-12-23T11:04:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:99377624bfeb0f5b33ce6f5905c1fe12f977140a8f1eab11fbe84af66c2e6490
accepted_tier: 1
accepted_attempt_id: 9b0cf312-e8d1-4b74-9a26-42f8f511b9bf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:99377624bfeb0f5b33ce6f5905c1fe12f977140a8f1eab11fbe84af66c2e6490
acceptance_record_digest: sha256:226634898e158b9229ec0984d891a3c050d82e801339f00f943bc40b651d46e0
---
Papel: worker Nico | especialista-telas; leia a definição dela e atue como tal.

# O botão "Tema" vira um interruptor com sol e lua, e a escolha fica guardada

## Pedido do dono
"melhore o ícone design do toggle dark e light mode" (22/12). O botão de hoje é a palavra "Tema", que não diz em qual modo a página está. E a escolha se perde: cada aba é uma página nova, que volta ao tema do sistema. O desenho é direção do Designer (22/12).

## Behavior
- **B-1** — No lugar do botão "Tema" fica um `<button role="switch">` com nome acessível "Modo escuro" e `aria-checked` verdadeiro no escuro. Área de 52 × 44 px, sem texto. Dentro, um trilho de 52 × 28 com um pino redondo de 22 a 3 px da borda de fora: claro = pino à esquerda com sol; escuro = pino à direita com lua. Sol e lua também ficam gravados nas pontas do trilho [pedido: "melhore o ícone design do toggle dark e light mode"]
- **B-2** — Borda do trilho, ícone do pino e ícones gravados têm contraste de 3:1 ou mais nos dois temas [pedido: "melhore o ícone design"]
- **B-3** — A escolha vale ao recarregar e nas outras páginas, e o servidor já entrega a página no tema escolhido, sem piscar [pedido: "toggle dark e light mode"]
- **B-4** — Até o primeiro clique o painel segue o sistema, e continua seguindo se ele mudar com a página aberta. Depois do clique, a escolha vence [pedido: "toggle dark e light mode"]
- **B-5** — O pino desliza em 150 ms; para quem pede menos movimento, ele muda de lugar sem deslizar. Nada mais na barra se move [pedido: "melhore o ícone design do toggle"]

## Onde mexer (arquivo e função)
- `src/lib/tema.ts` (novo): o nome do cookie, `obs-tema`, o tipo `"light" | "dark"` e a leitura do valor: qualquer outro valor conta como "não escolheu". O prefixo existe porque os cookies de `localhost` valem para todas as portas, e outros sites do computador usam `tema`
- `src/app/layout.tsx`: vira `async`, lê o cookie com `cookies()` de `next/headers`, põe `data-theme` no `<html>` só quando há escolha e passa a escolha ao `ThemeButton`. A página já é `force-dynamic`
- `src/components/ThemeButton.tsx`: só a função `ThemeButton`; `Abas` fica como está. O clique troca `document.documentElement.dataset.theme` e grava o cookie (`path=/`, um ano, `samesite=lax`). `aria-checked` vem de `useSyncExternalStore`: observa a preferência do sistema e o atributo `data-theme`, e no servidor usa a escolha salva
- `src/components/tema.css` (novo, importado pelo `ThemeButton`): o desenho. `globals.css` não muda: a regra `header.top button` dele perde para `header.top button.tema`

A posição do pino e o ícone que ele mostra vêm do CSS, pelos mesmos três seletores de tema do `globals.css` (`:root`, `prefers-color-scheme: dark` com `:root:not([data-theme="light"])` e `:root[data-theme="dark"]`), e não do React: assim a página nasce certa mesmo antes do JavaScript.

## Medidas e cores
- Classes que os testes medem: `tema` no botão (mantenha `data-testid="tema"`), `tema-trilho`, `tema-pino`, `tema-sol` e `tema-lua` (nos `<svg>`, que são filhos diretos do trilho ou do pino, com `aria-hidden="true"`).
- Botão: sem borda, sem fundo, sem padding, `margin-left: auto` (já vem do `globals.css`). Trilho: raio 14, borda de 1 px `var(--color-control-border)`. Ícones: 14 × 14 px, traço 1.75 num `viewBox` de 24, `stroke: currentColor`, pontas redondas; os gravados a 6 px da ponta, na cor `var(--color-muted)`.
- Claro: trilho `#D5DCE3`, pino `#FFFFFF`, sol `#C25E00`. Escuro: trilho `#2A3541`, pino `#E8EEF2`, lua `#151C23`.
- O `globals.css` zera `transition` em tudo com `*`: a regra do pino precisa de uma classe para vencer.

## Context
Os testes já estão no repositório: `tema-novo.spec.ts` é novo, e `casca`, `visual-geral`, `menu-390`, `tokens-tema` e `controles-tipografia` foram ajustados ao nome, à altura e ao pino que desliza. Cor fixa em `.tsx` reprova (V5): as cores ficam no CSS.

## Goal
Um relance no canto da barra diz se a página está no claro ou no escuro, e a escolha não se perde ao trocar de aba.

## Mensagens esperadas na base (medidas em 23/12)
Falham 12, por falta do que esta folha faz. Os outros testes destes arquivos já passam e devem continuar passando.
- TN-1 a TN-7: não existe `switch` com o nome "Modo escuro"
- C7 e V3 (`casca`, `visual-geral`): o último foco da barra é "Tema", esperava "Modo escuro"
- C3 e MN-4: o botão tem 32 px de altura, esperava 44
- MN-1: o último item da barra a 390 px é "Tema", esperava "Modo escuro"

## Rótulos
- texto novo: "Modo escuro" (só para o leitor de tela)

## Bordas
- entrada: valor desconhecido no cookie não entra na página, e vale o tema do sistema (tests/e2e/tema-novo.spec.ts, eval_2)
- legado: os testes que põem `data-theme` direto no `<html>` continuam mandando no tema (tests/e2e/tokens-tema.spec.ts, eval_2)
- colisao: o cookie leva o prefixo do painel, para não ler o de outro site no mesmo `localhost` (tests/e2e/tema-novo.spec.ts, eval_2)
- tempo: o sistema muda de tema com a página aberta, antes e depois do primeiro clique (tests/e2e/tema-novo.spec.ts, eval_2)
- falha: sem JavaScript, a página chega no tema escolhido (tests/e2e/tema-novo.spec.ts, eval_2)
- real: n/a — nenhum dado real muda; os testes usam o servidor de teste

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/lib/tema.ts && npm run typecheck
}
# eval_2: o interruptor nas três janelas e nos dois temas, a escolha guardada e a barra inteira
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tema-novo.spec.ts tests/e2e/casca.spec.ts tests/e2e/menu-390.spec.ts tests/e2e/tema.spec.ts tests/e2e/tokens-tema.spec.ts tests/e2e/idioma.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o módulo do tema existe e tudo compila (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "o interruptor mostra e guarda o tema, com contraste, teclado e barra inteira (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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
- supervisor: Paula | agentspec:architect:genai-architect
- worker: Nico | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
