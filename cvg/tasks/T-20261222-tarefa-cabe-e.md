---
id: T-20261222-tarefa-cabe-e
title: "A página da tarefa cabe na tela, com o rodapé"
titulo: "Tarefa cabe na tela"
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
  - src/lib/tarefa-cabe.ts
  - src/components/Graph.tsx
  - src/components/Detail.tsx
  - src/app/globals.css
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - src/i18n/spec.json
  - src/lib/idioma.ts
creates_paths:
  - src/lib/tarefa-cabe.ts
  - src/i18n/spec.json
source_note: "SPEC_F64 folha tarefa-cabe"
created: 2026-12-24T04:40:00Z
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
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Teresa
signed_off_at: 2026-12-24T05:51:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d20606de34328ac34bcb4705632edd33871ff24dad80984b1cd03648e3b45258
accepted_by: leochalhoub
accepted_at: 2026-12-24T06:19:25Z
accepted_tier: 1
accepted_attempt_id: 8c6c25ca-8831-417d-99b5-d4f72ad351b9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d20606de34328ac34bcb4705632edd33871ff24dad80984b1cd03648e3b45258
acceptance_record_digest: sha256:720aac375d05a21a22f692edd7d0ace471148fecde2ee11eeb1101a86b876502
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# A página da tarefa cabe na tela, com o rodapé

## Pedido do dono
"essas páginas também podem caber numa tela, com o footer" (23/12, 23h48). A medida de referência é a tela do dono: 1272 × 649 com zoom de 150%, com a foto da arquitetura da tarefa.

## Behavior
- **B-1** — Na página da tarefa, a 1272 × 649 com zoom de 150%, a página não rola, não há barra de rolagem e o rodapé aparece inteiro no fim da janela. Sem rodapé, a caixa sobe até o fim da janela [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-2** — A altura da caixa da arquitetura é a conta de `caixaDaTarefa` (`src/lib/tarefa-cabe.ts`), com a altura da janela, o topo da caixa, o rodapé e as medidas da legenda. A caixa arredonda para baixo e nunca fica abaixo de 377 px [pedido: "essas páginas também podem caber numa tela"]
- **B-3** — A legenda vai para o primeiro lugar que serve: na barra (com 16 px de folga), no pé (se sobrarem 340 px de desenho) ou fora. "Fora" fica escondida no CSS, nunca fora do documento, e a imagem baixada continua com ela [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-4** — O painel do agente começa na linha dos números e termina junto com a caixa. Quem rola é o painel, por dentro; a página não rola [pedido: "essas páginas também podem caber numa tela"]
- **B-5** — O trilho "Arquitetura | Spec" fica na linha dos números, à direita, com 32 px de altura. Sem spec, o Resumo ocupa a aba Spec, e o rótulo Spec mostra o círculo tracejado de falta (`data-falta="true"`) [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-6** — Abaixo de 900 px de largura a página não usa a conta: rola como hoje, e o trilho ocupa a linha toda, com 44 px [pedido: "essas páginas também podem caber numa tela"]
- **B-7** — A página da execução não muda: ela usa o mesmo `Graph`, sem a propriedade `cabe`, e segue com a altura e a legenda de hoje. Os testes K-2, K-4, L-6 e IA-1 são a guarda [pedido: "essas páginas também podem caber numa tela"]
- **B-8** — Com a legenda na barra, ela fica entre os botões e "Baixar imagem", sem cobrir botão nenhum (8 px ou mais de folga), em português e em espanhol: em `src/app/globals.css`, na regra `.tarefa-cabe .legenda[data-lugar="barra"]`, `right` = 8 da barra + 152 do botão + 12 = 172 px, e 188 px em `:lang(es)`. Motivo: com `right: 8px` a legenda ficava por cima do botão e ele não recebia o clique (IA-5 e CB-3) [pedido: "essas páginas também podem caber numa tela"]

## Onde mexer (arquivo e função)
- novo: `src/lib/tarefa-cabe.ts`, função `caixaDaTarefa({ janela, topo, rodape, livreNaBarra, larguraLegenda })`, que devolve `{ caixa, legenda }` com `legenda` em `"barra" | "pe" | "fora"`. Constantes: borda do grupo 1, margem 16, bordas da caixa 2, linha dos botões 35, legenda no pé 34, desenho mínimo 340, folga da barra 16. A conta, nesta ordem:
  1. `A = floor(janela − topo − 1 − 16 − rodape)`
  2. se `livreNaBarra ≥ larguraLegenda + 16`: `barra`, `caixa = max(A, 377)`
  3. senão, se `A − 71 ≥ 340`: `pe`, `caixa = A`
  4. senão: `fora`, `caixa = max(A, 377)`
- `src/components/Graph.tsx`: propriedade nova `cabe` (só a página da tarefa passa). Com ela, a altura vem de `caixaDaTarefa` e a legenda ganha `data-lugar="barra|pe|fora"` (`data-testid="graph-legend"`, que já existe). Sem `cabe`, o `ajusta` atual segue como está. O enquadramento de abertura só roda depois que a altura está pronta.
- `src/app/tarefas/[numero]/page.tsx` e `tarefa.css`: passa `cabe`; trilho `data-testid="tarefa-trilho"` com as abas "Arquitetura" e "Spec" (`role="tab"`); o Resumo (`tarefa-resumo`) passa para a aba Spec; o rótulo Spec leva `data-falta="true"` sem spec.
- `src/app/globals.css`: o lugar da legenda ("barra" e "pe") e o "fora" escondido, só com a classe da página da tarefa; cores só por token `var(--...)`.
- `src/components/Detail.tsx` (painel do agente, `data-testid="painel-agente"`): começa na linha dos números, termina com a caixa, rola por dentro. Sticky sai nesta página.
- `src/i18n/spec.json` (novo): os textos novos, com `"Spec": ["Spec", "Spec"]`; sem repetir chave de outro JSON. Importe a tabela em `src/lib/idioma.ts` (só a linha do import e a de `TEXTOS`) e crie `tests/fixtures/idioma/spec.arquivos` no formato dos outros `.arquivos` (arquivo de tela já listado em outro não se repete; pode ficar vazio se o teste aceitar).

## Bordas
- entrada: as sete linhas da tabela da conta, a folga exata da barra, o pé com 340 px exatos e a janela baixa (tests/unit/tarefa-cabe.spec.ts, CB-1 a CB-6; tests/e2e/tarefa-cabe.spec.ts, CB-1)
- legado: a página da execução segue como está, com K-2, K-4, L-6 e IA-1 (eval_2)
- colisao: a 984 × 662 a legenda fora não cobre nenhum nó, e o trilho não corta a faixa de números a 984 (tests/e2e/tarefa-cabe.spec.ts, CB-4; tests/e2e/tarefa-pagina.spec.ts, TP-6)
- tempo: se algo acima da caixa muda de altura depois de montada, a caixa refaz a conta e a base fica no lugar; sem rodapé, a caixa sobe até a base (tests/e2e/tarefa-cabe.spec.ts, CB-2 e CB-8)
- falha: abaixo de 900 px a conta não roda, a página rola e nada quebra; sem resumo, a aba Spec não mostra nada vazio (tests/e2e/tarefa-cabe.spec.ts, CB-7)
- real: no servidor compilado (`start()`), a tarefa de um supervisor cabe a 1272 × 649 e o painel do agente respeita a caixa (tests/e2e/tarefa-cabe.spec.ts, CB-1 e CB-5)

## Context
- A conta e a tabela de casos estão fechadas na folha F64 (anexo I). Não refazer; os testes de `tests/unit/tarefa-cabe.spec.ts` são as sete linhas dela, com as bordas.
- Decisões do coordenador que valem para esta folha: 23 (trilho na linha dos números, à direita), 26 (três lugares da legenda), 27 (desenho mínimo de 340), 28 (só a página da tarefa muda), 31 (conteúdo com no máximo 1280 px).
- Fora desta folha (é da `um-supervisor-por-vez`): o seletor de supervisor, "Ver todos", "Expandir tudo" e "Recolher tudo", a montagem só do que está à vista, e os testes TP-2, TP-5, TP-7, AT-1 a AT-4, IA-6 e IA-7. A frase da tarefa em andamento (decisão 30) também não entra aqui: a conta só recebe o topo.
- Testes antigos ajustados nesta folha: TP-1 (altura mínima de 560 para 540), TP-4 (o resumo abre pela aba Spec) e TP-6 (a 390 px, o limite do primeiro grupo sobe de 100 para 150, porque o trilho de 44 px entra no celular; a 984 px, de 60 para 100, porque a linha das abas desce (tabela do anexo I: topo 213)).
- Textos e cores: texto novo entra no JSON de `src/i18n`; cor só por token.
- Repositório público: nenhum dado real, nome de projeto, caminho pessoal ou conversa nos arquivos deste contrato e dos testes.

## Ciclo anterior

- causa: a legenda na barra cobria o botao Baixar imagem
- correcao: right 172 px e 188 em espanhol, e a CB-3 confere folga e clique
- skill: Legenda posta por cima de barra se prova com clique no vizinho

## Goal
A tela do dono (1272 × 649, zoom de 150%) mostra a tarefa com a arquitetura, a legenda, o trilho e o rodapé sem rolar a página. A página da execução e as telas de 390 e 984 px ficam como estão.

## Mensagens esperadas na base
- eval_1 falha por falta do módulo `src/lib/tarefa-cabe.ts` (vitest: não consegue carregar `../../src/lib/tarefa-cabe`). Vermelho confirmado em 24/12, pelo motivo previsto.
- eval_2 falha por falta de `tarefa-trilho`, `painel-agente` e `data-lugar` na tela. As guardas K-2, K-4, L-6 e IA-1 devem passar na base.

## Success Criteria

```bash
# eval_1: tipos e a conta, em unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/lib/tarefa-cabe.ts && npm run typecheck && npx vitest run tests/unit/tarefa-cabe.spec.ts && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts
}
# eval_2: a tela, nas medidas do dono e nas guardas (cada arquivo sozinho, com o lock)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && { npm run build >/dev/null 2>&1 || { git checkout -q -- next-env.d.ts; false; }; } && git checkout -q -- next-env.d.ts && test -f tests/e2e/tarefa-cabe.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-cabe.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-pagina.spec.ts -g "TP-(1|4|6):" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/imagem-arquitetura.spec.ts -g "IA-(1|5):" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cabecalho-compacto.spec.ts -g "K-(2|4):" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-layout.spec.ts -g "L-6 "
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a conta da caixa, em unidade: as sete linhas, a folga, o pé e a janela baixa"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a tela do dono 1272 × 649 com zoom 150%: sem rolagem, rodapé no fim, legenda, painel, trilho, Spec, 390 e 984; e as guardas da execução"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 90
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
- worker: Bia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar K-2, K-4, L-6 ou IA-1, ou mudar a página da execução para passar por `cabe`
- número fixo de altura (560, 600 etc.) no lugar da conta
- trazer o seletor de supervisor, "Ver todos" ou "Expandir tudo" para esta folha
- cor fixa em `.ts` ou `.tsx`; texto novo sem chave em `src/i18n`
- legenda "fora" tirada do documento: ela fica escondida no CSS

## Do-Not-Touch
- `src/lib/caixa.ts`, `src/lib/foto.ts` (a imagem lê `.legenda > li` dentro da caixa)
- `tests/e2e/app.ts`, `tests/e2e/imagem.ts`, `tests/e2e/rodape.spec.ts`, `tests/e2e/imagem-arquitetura.spec.ts`, `tests/e2e/cabecalho-compacto.spec.ts`, `tests/e2e/grafo-layout.spec.ts`
- tarefas de `um-supervisor-por-vez`: TP-2, TP-5, TP-7, AT-1 a AT-4, IA-6, IA-7

## Open Questions
- Painel do agente: a premissa é o `Detail` aberto por clique no nó (como AT-3). Se o painel for outro componente, o seletor `painel-agente` vai nele, sem mudar o teste.
- Trilho: a premissa é a da resposta 6 e da decisão 23. A aba Spec mostra só o Resumo nesta folha; a spec completa é da folha `spec-na-tela`, que não está na base.
- TP-6 a 390 px: o limite de 150 assume o trilho de 44 px entrando entre o título e o primeiro grupo. Se o trilho não entrar ali, volta para 100.
- Pé com a janela de cinco tipos: não há fixture de cinco tipos no e2e; essa linha é provada só na unidade (CB-1, terceira linha).
