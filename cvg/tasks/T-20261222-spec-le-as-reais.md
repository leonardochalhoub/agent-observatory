---
id: T-20261222-spec-le-as-reais
title: "A aba Spec mostra as specs de hoje no formato novo"
titulo: "Spec lê as reais"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/lib/spec.ts
  - src/components/Spec.tsx
  - src/components/spec.css
  - tests/unit/spec-fixture.ts
  - tests/unit/spec-lida.spec.ts
  - tests/e2e/spec-na-tela.spec.ts
creates_paths: []
source_note: "tarefa 264 folha spec-le-as-reais"
created: 2026-12-24T08:40:00Z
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
    - tests/unit/spec-fixture.ts
    - tests/unit/spec-lida.spec.ts
    - tests/e2e/spec-na-tela.spec.ts
signed_off: true
signed_off_by: supervisor:Teresa
signed_off_at: 2026-12-24T08:46:47Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b0047763bd6d78259324dc4e5e85ed0c74a666525ab08452d4adf760b6274d80
accepted_by: leochalhoub
accepted_at: 2026-12-24T08:53:00Z
accepted_tier: 1
accepted_attempt_id: f9bc7b5a-323f-435b-bac3-ea3c9dfb3ec2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b0047763bd6d78259324dc4e5e85ed0c74a666525ab08452d4adf760b6274d80
acceptance_record_digest: sha256:98c810feac08575e1e88813f2a95a2e9305104dc012c22ae0b5d8e35a82e9639
---
Papel: worker Gil | especialista-telas; leia a definição dela e atue como tal.

# A aba Spec mostra as specs de hoje no formato novo

## Pedido do dono
- "Eu quero poder acessar a spec já nestes casos nesta tela, estruturado, formal, com citações, e mesmo depois de concluída" (23/12, 22h57)
- "essa está com problema http://localhost:4400/tarefas/264" (24/12, 2h05)

## O que está errado
Toda spec real sai como texto antigo ("Spec anterior ao formato de 23/12/2026."): o leitor `src/lib/spec.ts` recusa o que o conferidor da Factory aceita. A spec inventada dos testes era mais limpa que as reais. São quatro causas:

1. Depois das oito linhas da ficha vem uma linha `Como ler: …`, e a ficha inteira é recusada.
2. O anexo se chama `## Anexo técnico, para os agentes`, e só `## Anexo` é aceito.
3. Requisito no plural, `**DEVEM**` e `**NÃO DEVEM**`, e só o singular é aceito.
4. Um título `## …` dentro de um bloco de código do anexo é tomado como seção.

## Behavior
- **B-1** — O texto que vem depois da ficha completa (título e os oito campos) não recusa a spec: vira `abertura: Bloco[]` [pedido: "estruturado, formal, com citações"]
- **B-2** — O anexo é a última seção cujo título começa com a palavra `Anexo`; requisito com `**DEVEM**` ou `**NÃO DEVEM**` vale como o singular; `## ` dentro de bloco de código não abre seção [pedido: "Eu quero poder acessar a spec já nestes casos nesta tela"]
- **B-3** — O que já era recusado continua `livre`: linha estranha no meio da ficha, campo a mais ou a menos, `deve` minúsculo e a marca `<!-- formato: livre -->` [pedido: "estruturado, formal"]
- **B-4** — A tela mostra a abertura logo depois da ficha, antes da primeira seção, em 12 px e na cor discreta [pedido: "estruturado, formal"]
- **B-5** — O cabeçalho de uma fonte mostra o trecho entre crases como código, sem a crase crua, dentro do requisito e na lista da seção [pedido: "com citações"]

## Onde mexer
**A. `src/lib/spec.ts`** (o `import` de `./tarefa` fica como está):
- `LeituraSpec`, caso `spec`: ganha `abertura: Bloco[]`, devolvida como `blocos(abertura.join("\n"))`.
- `lerFicha` passa a devolver `{ ficha, abertura: string[] }`. Linha vazia: entra na abertura só se ela já começou. Linha que não é título nem campo: vai para a abertura somente se o título já veio, os oito campos já estão preenchidos e ela não começa com `- **`; senão, `return null` como hoje.
- `requisito`: a regex do verbo vira `/\*\*(NÃO )?DEVEM?\*\*/`.
- `noFormato`: uma variável `cerca` alterna a cada linha que começa com três crases; `## ` só abre seção quando `!cerca`.
- `noFormato`: o anexo é a última parte quando o título casa `/^Anexo\b/`.

**B. `src/components/Spec.tsx`** (e `spec.css` só se o respiro pedir; só tokens `var(--...)`):
- Em `Documento`, logo depois do `dl` `spec-ficha`, quando `abertura.length > 0`: `<div data-testid="spec-abertura" className="spec-cabeca"><Blocos blocos={abertura} /></div>`. Letra de 12 px, cor discreta, e o respiro até a primeira seção igual ao que há hoje entre a ficha e ela.
- O cabeçalho de uma fonte (`cabeca`) passa por `pedacos` (de `@/lib/tarefa`) e `Trechos`, nos dois lugares: `spec-citacao` dentro do requisito e `spec-fonte` na lista da seção. A classe `spec-cabeca` continua nos dois.

**C. Testes:** já escritos neste contrato. Não editar para passar.

## Bordas
- entrada: linha solta no meio da ficha, campo a mais, ficha com 7 linhas e `deve` minúsculo continuam `livre` (tests/unit/spec-lida.spec.ts, SL-2)
- legado: spec marcada `<!-- formato: livre -->` continua com o aviso de formato anterior (tests/unit/spec-lida.spec.ts, SL-3; tests/e2e/spec-na-tela.spec.ts, SN-10)
- colisao: n/a — só leitura de texto e desenho; nada escreve e a busca da tela não muda
- tempo: n/a — nenhuma conta de data ou de relógio muda
- falha: texto fora do formato vira `livre`, sem erro (tests/unit/spec-lida.spec.ts, SL-2)
- real: as quatro causas, cada uma sozinha, e o servidor compilado lendo a spec inventada com a cara das reais (tests/unit/spec-lida.spec.ts, SL-2c; tests/e2e/spec-na-tela.spec.ts, SN-16)

## Goal
A aba Spec abre as specs de hoje como documento: ficha, "Como ler", seções e anexo.

## Context
- O leitor é puro: tudo sai como texto (pedaços de `src/lib/tarefa.ts`), nunca HTML nem link.
- Repositório público: toda spec de teste é inventada; nenhum título ou texto de spec real.
- A fixture `specTexto()` também serve a `tests/unit/quadro.spec.ts` e `tests/integration/spec-lida.spec.ts`: eles voltam a passar com a mudança de A, sem edição.

## Mensagens esperadas na base
- eval_1: `npm run typecheck` passa; em `spec-lida.spec.ts` falham SL-1, SL-2c (os cinco casos), SL-4 e SL-10.
- eval_2: SN-7, SN-10 e SN-16 falham com "a spec inventada saiu do formato".

## Success Criteria

```bash
# eval_1: tipos e leitor (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/spec-lida.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: a tela compilada
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build > /tmp/le-build.txt 2>&1 || { tail -40 /tmp/le-build.txt; git checkout -q -- next-env.d.ts; false; } || return 1
  git checkout -q -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/spec-na-tela.spec.ts -g "SN-7|SN-10|SN-16"
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, o leitor com as quatro causas e as recusas que continuam, e a tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a aba Spec compilada: abertura, cabeçalho com código, spec antiga e servidor de verdade"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 240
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
- aceitar qualquer linha na ficha; cor fixa em `.tsx`
- copiar título ou texto de spec real para o repositório

## Do-Not-Touch
- `src/server/spec.ts`, `src/app/api/tarefas/[n]/spec/route.ts`, `src/lib/tarefa.ts`, `src/app/globals.css`
- `tests/e2e/app.ts`, `tests/unit/quadro.spec.ts`, `tests/integration/spec-lida.spec.ts`

## Open Questions
(none)
