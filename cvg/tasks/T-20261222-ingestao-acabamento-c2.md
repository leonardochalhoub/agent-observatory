---
id: T-20261222-ingestao-acabamento-c2
title: "Ingestão: caminho inteiro com Copiar, tipo nos avisos e leitor de tela só na troca"
titulo: "Ingestão: acabamento"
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
  - src/components/Fontes.tsx
  - src/components/fontes.css
  - src/i18n/fontes.json
creates_paths: []
source_note: "F18a ingestao-acabamento"
created: 2026-12-24T11:47:16Z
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
accepted_at: 2026-12-24T12:28:54Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T12:11:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3d152cdd0463b6a7f2f217d3d2a0df32c503fcab634d2501f0cda69b93dd389f
accepted_tier: 1
accepted_attempt_id: 7f14b07f-b984-41ff-9058-94be0ec28624
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3d152cdd0463b6a7f2f217d3d2a0df32c503fcab634d2501f0cda69b93dd389f
acceptance_record_digest: sha256:e599e2afabd8e0aa030f01d56df2b307bbb40bf9f13123f91515b79a41944b55
---
Papel: worker Dora | especialista-telas.

# Ingestão, acabamento: caminho inteiro com Copiar, tipo nos avisos, leitor de tela só com a troca de situação, comando copiável, e a lista de como o painel lê mais estreita

## Pedido do dono
"o Designer deu 9,1: caminho do arquivo aparece inteiro com botão Copiar; o tipo aparece nos dois motivos; só a troca de situação fica em aria-live; npm run start em letra de código com Copiar; Como o painel lê com no máximo 720 px; novo passo 4".

Sobre a tela entregue pela folha B (`ingestao-clara`, já no branch): esta folha (E) ajusta o que a nota do Designer pediu. Base: origin/painel-v1. Effort S. Sem commit.

## Behavior
- **B-1** — Exemplos dos avisos: o caminho do arquivo aparece INTEIRO (sai a função `curto` de `Fontes.tsx`), em letra de código de 12 px, com `overflow-wrap: anywhere`. Cada linha tem um botão "Copiar" que copia `arquivo:linha`. O botão tem 24 × 24 no mínimo e 44 px de altura abaixo de 1200 px [pedido: "caminho do arquivo aparece inteiro com botão Copiar"]
- **B-2** — Avisos dos tipos `novo` e `consumo`: depois do título, sempre o nome em `<code>`; quando o nome é null, "sem tipo" (ES "sin tipo", EN "no type"). Os outros tipos (quebrada, nao-abriu, incoerente) não levam tipo [pedido: "o tipo aparece nos dois motivos"]
- **B-3** — O único elemento com `role="status"` ou `aria-live` da página é um elemento só para leitor de tela, com a situação SEM o contador: em dia, "Tudo em dia."; nas outras, a frase da situação (sem o "há N segundos"). A frase visível com o contador fica fora dele. Só a troca de situação é anunciada [pedido: "só a troca de situação fica em aria-live"]
- **B-4** — Na parada, a frase é "Para voltar a ler, feche o painel e abra de novo com {comando}." com `npm run start` em `<code>` e um botão "Copiar" que copia `npm run start` [pedido: "npm run start em letra de código com Copiar"]
- **B-5** — `[data-testid="fontes-como"] ul` com `max-width: 720px`, nos dois `ul` que há dentro do bloco [pedido: "Como o painel lê com no máximo 720 px"]
- **B-6** — Passo 4 da lista do caminho (`fontes-caminho`, `ol`): "Substitui senhas e chaves conhecidas por um aviso" (ES "Sustituye contraseñas y claves conocidas por un aviso", EN "Replaces known passwords and keys with a notice") [pedido: "novo passo 4"]. A cor da fonte sem novidade NÃO muda.

## Onde mexer (arquivo e função)
1. `src/components/Fontes.tsx`: B-1: troca `curto(e.arquivo)` por `e.arquivo` no `<code>`, com `title` removido ou igual ao caminho, e adiciona o botão "Copiar" por linha (`navigator.clipboard.writeText(`${e.arquivo}:${e.linha}`)`). B-2: no `<p>` do título, `a.nome !== null ? <code>{a.nome}</code> : t("sem tipo")` só para `tipo` `novo` e `consumo`. B-3: o `<p role="status">` com `Icone` e `texto` sai; entra um `<p className="sr-only" role="status">` com `t(...)`: "Tudo em dia." em dia; senão a frase, sem o contador. A frase visível segue fora de `role`. B-4: a frase de parada com `{comando}` e `<code>npm run start</code>` e o botão "Copiar". B-5: `max-width: 720px` nos `ul` de `fontes-como` (no CSS).
2. `src/components/fontes.css`: B-1: `code` de 12 px, `overflow-wrap: anywhere`; botão de cópia com `min-width: 24px; min-height: 24px`, e em `@media (max-width: 1199px)` com `min-height: 44px`. B-5: `[data-testid="fontes-como"] ul { max-width: 720px }` (ou a regra equivalente na classe `fontes-textos`).
3. `src/i18n/fontes.json`: chaves novas: "sem tipo", "Para voltar a ler, feche o painel e abra de novo com {comando}.", "Substitui senhas e chaves conhecidas por um aviso" (com ES e EN da seção Behavior) no lugar de "Troca senhas e chaves conhecidas por um aviso". "Copiar" já existe em `src/i18n/traces.json`: NÃO duplicar a chave.

## Armadilhas
- A cor da fonte sem novidade não muda (já é `data-marca="nota"`, cinza).
- "Copiar" já existe em outra tabela: reutilize a chave, não copie.
- O `role="status"` antigo da frase sai; não pode haver dois.
- A tela a 1272 × 649: a dica da parada fica mais alta com o botão. A caixa da tabela e da quarta fonte tem que caber em 649 (AC-6).
- Sem build nem Playwright agora.

## Bordas
- entrada: aviso sem nome (`novo` com nome null) e aviso sem exemplo (`exemplos: []`) (tests/e2e/fontes-acabamento.spec.ts, AC-2; `exemplos: []` sem teste ainda)
- legado: a frase com o contador que estava em `role="status"` (tests/e2e/fontes-acabamento.spec.ts, AC-3)
- colisao: n/a — a página não tem estado compartilhado com outra aba
- tempo: a troca para parada anuncia a nova frase (tests/e2e/fontes-acabamento.spec.ts, AC-3)
- falha: n/a — a área de transferência negada só deixa de copiar
- real: 1272 × 649 e 390 px (tests/e2e/fontes-acabamento.spec.ts, eval_2)

## Ciclo anterior

- causa: AC-3 contava o aviso de idioma da barra e AC-2 não dizia qual parágrafo
- correcao: os dois testes corrigidos; o código do ciclo 1 volta
- skill: teste de role=status se limita ao main

## Goal
O Designer tira 9,1 da tela: o caminho inteiro se copia, o tipo aparece nos dois avisos que têm tipo, o leitor de tela só anuncia a troca de situação, e o comando da parada se copia.

## Success Criteria

```bash
# eval_1: typecheck, e as três suítes de idioma e estáticas (um arquivo por vez)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: compila sob o lock do e2e, depois a tela (o arquivo novo também sozinho)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  flock /tmp/agent-observatory-e2e.lock npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/fontes-acabamento.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/fontes-acabamento.spec.ts tests/e2e/fontes-avisos.spec.ts tests/e2e/fontes-situacoes.spec.ts tests/e2e/fontes-tela.spec.ts tests/e2e/fontes-cabe.spec.ts tests/e2e/sobras-dados.spec.ts -g "AC-|A-6|R-12|A-1|A-3|A-5|SD-" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e as suítes de idioma e estáticas (idioma, idioma-principal, static)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-6]
    terminal: true
    expected_duration_sec: 180
  - id: eval_2
    description: "a tela: caminho inteiro com Copiar (AC-1), tipo nos avisos (AC-2), aria-live (AC-3), comando da parada (AC-4), 720 px e passo 4 (AC-5), 1272 × 649 com parada (AC-6), 390 px (AC-7)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 45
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

## Context
- Testes, sem commit: `tests/e2e/fontes-acabamento.spec.ts` (AC-1 a AC-7, casos novos). Ajustados porque quebram com o acabamento: `tests/e2e/fontes-avisos.spec.ts` (A-6, caminho agora inteiro), `tests/e2e/sobras-dados.spec.ts` (SD-1, caminho inteiro e sem `title`), `tests/e2e/fontes-situacoes.spec.ts` (R-12, `npm run start` em `<code>`), `tests/e2e/fontes-tela.spec.ts` (PASSOS, passo 4 novo).
- Passos da lista: ficam em `fontes-caminho` (`ol`), não em `fontes-como`. O `max-width` de B-5 vale para os `ul` dentro de `fontes-como`.
- Lista de eval_2: cada arquivo novo roda sozinho também, porque o Playwright sai 0 se um dos arquivos existir (memória da Factory).
- Não alterar: `tests/integration/ingestao-fora.spec.ts`, a cor da fonte sem novidade.

## Dúvidas para o coordenador (não decidi)
- "novo passo 4": o passo está na lista do caminho (`ol`), não no bloco "Como o painel lê". Se o pedido era o bloco, B-6 muda de lugar; o teste AC-5 lê a `ol` do caminho.
- "o tipo aparece nos dois motivos": li como `novo` e `consumo` (os dois que têm tipo). Confirme.
- "Copiar" vem de `src/i18n/traces.json`: confirme que o carregador junta todas as tabelas de `src/i18n` para `fontes.json` usar a mesma chave.
- Tipos conferidos por leitura, não pelo `npm run typecheck` desta rodada: o typecheck está no eval_1, para o worker.

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Dora | especialista-telas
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
