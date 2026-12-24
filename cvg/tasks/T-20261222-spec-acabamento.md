---
id: T-20261222-spec-acabamento
title: "Acabamento da aba Spec: código, índice, citações e celular"
titulo: "Acabamento da aba Spec"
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
  - src/lib/spec.ts
  - src/server/spec.ts
  - src/components/Spec.tsx
  - src/components/spec.css
  - src/app/tarefas/[numero]/page.tsx
  - tests/unit/spec-lida.spec.ts
  - tests/e2e/spec-na-tela.spec.ts
creates_paths: []
source_note: "tarefa 264 folha spec-acabamento"
created: 2026-12-24T09:15:00Z
tags: []
owner: (none)
priority: P1
severity: bug
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
accepted: true
evidence_refs: []

tests:
  paths:
    - tests/unit/spec-lida.spec.ts
    - tests/e2e/spec-na-tela.spec.ts
signed_off: true
signed_off_by: supervisor:Teresa
signed_off_at: 2026-12-24T09:36:16Z
signed_off_sig: hmac-sha256-v3:705d1b9b:95c960b5df57243c8c65b9426daa7f29e1ae7d048a2d2d9b1e1d39a8e8388e5d
accepted_by: leochalhoub
accepted_at: 2026-12-24T09:46:06Z
accepted_tier: 1
accepted_attempt_id: bd98c4c0-7471-44d9-987c-9dc5c12e1573
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:95c960b5df57243c8c65b9426daa7f29e1ae7d048a2d2d9b1e1d39a8e8388e5d
acceptance_record_digest: sha256:6ced59a1f380c64331012a4bfdabc051b75204f933e342bba24961ad800f7130
---
Papel: worker Gil | especialista-telas; leia a definição dela e atue como tal.

# Acabamento da aba Spec: código, índice, citações e celular

## Pedido do dono
- "Eu quero poder acessar a spec já nestes casos nesta tela, estruturado, formal, com citações, e mesmo depois de concluída" (23/12, 22h57)
- "essa está com problema http://localhost:4400/tarefas/264" (24/12, 2h05)

## O que está errado
A aba já abre as specs de hoje. O Designer deu 8,9 pelas fotos com dados de verdade; com os oito pontos abaixo, 9,3. Os quatro primeiros são defeitos que as fotos mostraram, os outros quatro são dele.

## Behavior
- **B-1** — Código dentro do negrito aparece como código, sem a crase crua, inclusive no nome de um grupo de requisitos [pedido: "estruturado, formal, com citações"]
- **B-2** — O que está entre três crases vira um bloco de código, com os espaços e as linhas como foram escritos, em letra fixa e com rolagem própria: no anexo, na spec de antes do formato e nas partes. Sem a cerca do fim, o resto do texto é código e nada some [pedido: "estruturado, formal"]
- **B-3** — O número do requisito fica na linha do texto sem aumentar a altura dela, e o alvo dele tem 24 × 24 px, ou 44 × 44 abaixo de 900 px, sem cobrir os selos de cima e de baixo [pedido: "essa está com problema"]
- **B-4** — Em "Citada por", os links ficam a 8 px um do outro, sem vírgula, com alvo de 24 × 24 px, ou 44 × 44 abaixo de 900 px [pedido: "com citações"]
- **B-5** — O título da spec só aparece no documento quando é diferente do título da tarefa, que já está no alto da página [pedido: "estruturado, formal"]
- **B-6** — O índice marca a seção em leitura, com barra de 3 px à esquerda, peso 600 e `aria-current="location"`. Abaixo de 1100 px, "Seções (9)" é um botão de 44 px com borda e seta [pedido: "Eu quero poder acessar a spec"]
- **B-7** — O selo de citação tem ▾ fechado e ▴ aberto; aberto, ganha um anel de 2 px no lugar do sublinhado [pedido: "com citações"]
- **B-8** — Na ficha, os pontos aparecem como no resto do painel: o número num círculo tracejado e a palavra ao lado, "8 pontos" ou "1 ponto" [pedido: "estruturado, formal"]

## Onde mexer
**A. `src/lib/spec.ts`**
- Tipo novo, exportado: `BlocoSpec = Bloco | { tipo: "codigo"; texto: string }`. Em `LeituraSpec`, `anexo` e o `blocos` do caso `livre` passam a `BlocoSpec[]`.
- Função nova, exportada: `blocosComCodigo(texto): BlocoSpec[]`. Percorre as linhas; a que começa com três crases abre ou fecha o código e não aparece. Fora do código, `blocos(...)` como hoje; dentro, um só `{ tipo: "codigo", texto }` com as linhas juntas por `\n`, sem `trim`. Fim do texto com a cerca aberta: o que sobrou é código.
- Use essa função no anexo e nos dois casos `livre`. As seções 1 a 9 e a abertura continuam com `blocos`.

**B. `src/server/spec.ts`**: o `blocos` de `Parte` usa `BlocoSpec` e `blocosComCodigo`.

**C. `src/components/Spec.tsx`**
- `Trechos`: o negrito passa o próprio texto por `pedacos` e `Trechos` de novo. O nome do grupo (`h3`) também.
- `BlocoDaSpec` e `Blocos` recebem `BlocoSpec`; o código sai como `<pre className="spec-codigo" tabIndex={0}><code>…</code></pre>`.
- `CitadaPor`: o parágrafo ganha a classe `spec-citada`; os links perdem a classe `spec-numero` e as vírgulas.
- `Spec` recebe `tarefa: string` (o título no alto da página) e passa a `Documento`, que mostra o `h2` `spec-titulo` só quando `ficha.titulo.trim() !== tarefa.trim()`.
- O índice vira um componente só dele, `Indice`, com o próprio estado: rolar a página não pode redesenhar o documento. As duas listas (fixa e recolhida) usam o mesmo estado. A seção em leitura é a última cujo alto já passou de 96 px do alto da janela; antes disso, a primeira. Clicar num link marca a seção na hora. No fim da página, onde as últimas seções não chegam ao alto, vale a que foi escolhida no índice, se estiver à vista, ou a última. Ouça `scroll` (passivo) e `resize`, com uma medida por quadro (`requestAnimationFrame`), e desligue tudo ao sair.
- Pontos: dentro do `dd`, `<span data-testid="spec-pontos">` com o número em `<span className="spec-circulo">` e o resto do texto de `t("{n} pontos")` ou `t("{n} ponto")`, que já existem na tabela. O texto lido fica "8 pontos".

**D. `src/components/spec.css`** (só tokens; sem animação)
- `.spec-numero`: em linha (`inline`), porque o respiro vertical de um elemento em linha aumenta o alvo sem aumentar a linha. `padding: 4px 2px; margin: 0 -2px; white-space: nowrap`. Abaixo de 900 px: `padding: 14px 12px; margin: 0 -8px 0 -12px`, sem `min-height`, e o `p` do requisito com 14 px embaixo.
- `.spec-citada`: `flex` com quebra e `column-gap: 8px`; cada link centrado, mínimo de 24 × 24, e 44 × 44 abaixo de 900 px.
- `.spec-selos`: vão de 10 px. `.spec-selo::after`: `"▾"`, e `"▴"` com `aria-expanded="true"`, em 10 px. Aberto: `box-shadow: 0 0 0 2px var(--color-subtle), 0 0 0 4px var(--color-ink)`, sem sublinhado.
- `.spec-circulo`: 24 × 24, borda de 1.5px tracejada em `--color-muted`, raio de 50%, 12 px, peso 600.
- `.spec-codigo`: 12 px, linha de 18, `white-space: pre`, `overflow-wrap: normal`, `overflow-x: auto`, respiro 8 × 12, fundo `--color-canvas`, borda `--color-border`.
- `.spec-indice summary`: `inline-flex`, altura de 44 px com a borda dentro (`border-box`), 14 px dos lados, borda de 1 px em `--color-control-border`, sem o triângulo do navegador, e `::after` com `"▾"`, ou `"▴"` quando aberto. `.spec-indice a`: borda esquerda de 3 px transparente, para o texto não andar; com `aria-current`, `--color-ink` e peso 600.

**E. `src/app/tarefas/[numero]/page.tsx`**: uma linha só, `tarefa={t.titulo}` em `<Spec …>`, entre `alvo` e `resumo`. Nada mais nesse arquivo: outra folha mexe nele.

**F. Testes:** já escritos neste contrato. Não editar para passar.

## Bordas
- entrada: cerca de código sem fim, com o resto do texto (tests/unit/spec-lida.spec.ts, SL-12)
- legado: a parte de uma tarefa antiga, com bloco de código (tests/unit/spec-lida.spec.ts, SL-13)
- colisao: título da spec igual ao da tarefa não se repete, e diferente aparece (tests/e2e/spec-na-tela.spec.ts, SN-17 e SN-2)
- tempo: n/a — nenhuma conta de data ou de relógio muda
- falha: n/a — as mensagens de falha da aba não mudam (SN-11 continua)
- real: 60 citações da mesma fala a 390 e a 1248 px, e a última seção no fim da página (tests/e2e/spec-na-tela.spec.ts, SN-18 e SN-19)

## Goal
A aba Spec fica pronta: nada cru na tela, índice que diz onde se está, e alvos de toque no celular.

## Context
- O texto da spec sai sempre como texto do React: nunca HTML, e nenhum link nasce dele.
- Repositório público: toda spec de teste é inventada; nenhum título ou texto de spec real.
- Outra folha da mesma tarefa mexe em `page.tsx`, `tarefa.css` e `spec.json`: não encoste nos dois últimos.

## Mensagens esperadas na base
- eval_1: `npm run typecheck` passa; em `spec-lida.spec.ts` falham SL-12 e SL-13.
- eval_2: falham SN-17, SN-18, SN-19 e SN-20; SN-2, SN-4, SN-5, SN-7, SN-8, SN-9, SN-10 e SN-15 passam antes e depois.

## Success Criteria

```bash
# eval_1: tipos, leitor e textos (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/spec-lida.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: a tela compilada
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build > /tmp/acab-build.txt 2>&1 || { tail -40 /tmp/acab-build.txt; git checkout -q -- next-env.d.ts; false; } || return 1
  git checkout -q -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/spec-na-tela.spec.ts -g "SN-2:|SN-4|SN-5|SN-7|SN-8|SN-9|SN-10|SN-15|SN-17|SN-18|SN-19|SN-20"
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, o leitor com os blocos de código e a tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "a aba Spec compilada: código, alvos, índice, selos, pontos e o que já funcionava"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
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
- supervisor: Teresa | agentspec:architect:genai-architect
- worker: Gil | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- `dangerouslySetInnerHTML`, biblioteca de Markdown ou link montado com texto da spec
- estado da seção em leitura dentro de `Documento`; cor fixa em `.tsx`; editar um teste para passar
- copiar título ou texto de spec real para o repositório

## Do-Not-Touch
- `src/lib/tarefa.ts`, `src/app/globals.css`, `src/app/tarefas/[numero]/tarefa.css`, `src/i18n/spec.json`
- `tests/e2e/app.ts`, `tests/unit/spec-fixture.ts`

## Open Questions
(none)
