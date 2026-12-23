---
id: T-20261222-ultimas-operacoes
title: "FinOps: as últimas operações, com filtros e Ver tudo"
titulo: "Últimas operações no FinOps"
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
  - src/components/Finops.tsx
  - src/app/globals.css
  - tests/e2e/finops-barras.spec.ts
  - tests/e2e/finops-dias.spec.ts
  - tests/e2e/finops-eixos.spec.ts
  - tests/e2e/finops-grafico.spec.ts
  - tests/e2e/finops-kpis.spec.ts
  - tests/e2e/finops-leve.spec.ts
  - tests/e2e/finops-nomes.spec.ts
  - tests/e2e/finops-sem-lista.spec.ts
  - tests/e2e/finops-sobras.spec.ts
  - tests/e2e/finops-tabela.spec.ts
  - tests/e2e/finops-tabelas.spec.ts
  - tests/e2e/finops-topo.spec.ts
  - tests/e2e/grafico-interativo.spec.ts
  - tests/e2e/procedencia.spec.ts
  - tests/e2e/qualidade-filtros.spec.ts
  - tests/e2e/reconexao.spec.ts
  - tests/e2e/sobras-dados.spec.ts
creates_paths:
  - src/components/UltimasOperacoes.tsx
  - src/components/operacoes.css
  - tests/e2e/ultimas-operacoes.spec.ts
source_note: "F18a ultimas-operacoes"
created: 2026-12-23T10:19:44Z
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
accepted_at: 2026-12-23T10:50:58Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/ultimas-operacoes.spec.ts
signed_off: true
signed_off_by: supervisor:Dora
signed_off_at: 2026-12-23T10:23:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4e44384ae6097ce81b4716c73d4a3f445aa4ec0fa7eec8f4643e28c8b9ae4bc1
accepted_tier: 1
accepted_attempt_id: faedda00-4b7e-48d4-988e-408a917cc4d0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4e44384ae6097ce81b4716c73d4a3f445aa4ec0fa7eec8f4643e28c8b9ae4bc1
acceptance_record_digest: sha256:d2db22f112aefed86ec903f3c1939fd302cd519a4ff15375a4f0b0aca40af7ca
---

Papel: worker Zeca | especialista-telas; leia a definição dela e atue como tal.

# FinOps: as últimas operações num card, com filtros e "Ver tudo"

## Pedido do dono
"o FinOps estão com os gráficos bem feios, e as tabelas muito longas. adicione lógica de botão com n últimas operações, e clicar se quiser ver tudo, com filtros* no card. […] deixa-los lindos e profissionais, úteis" (22/12). A lista, os filtros e as contas já existem em `src/lib/operacoes.ts` e em `/api/finops?more=operacoes`. Falta a tela: hoje há só "Por agente", uma tabela sem data, sem filtro e sem como chegar à execução.

## Behavior
- **B-1** — No lugar da tabela "Por agente", logo depois das barras, entra o card "Últimas operações" (`finops-operacoes`): as **10 mais recentes**, com Quando ("10/12 11:59"), Operação, Projeto, Modelo, Tokens e "Equivalente em API". O nome da operação é um link para a execução (`/?run=<id>`), e cada número tem a própria fonte. Os blocos de baixo ("Mais números" e "Qualidade do dado") ficam a 16 px do card de cima, como os outros (hoje, 4) [pedido: "n últimas operações"]
- **B-2** — Os filtros ficam no card e valem juntos: Buscar (título ou projeto), Ordem (Mais recentes, Mais caras, Nome (A–Z)), Projeto, Papel, Modelo, Cobrança e "Só com custo calculado". Um seletor só existe quando há mais de uma opção no período, e a caixa só quando falta custo em alguma linha. "Limpar filtros" só aparece com algum filtro, volta tudo e devolve o foco à busca [pedido: "com filtros* no card"]
- **B-3** — Embaixo, a conta: "10 de 3.324 · ≈ US$ 3.095,24 no período"; com filtro, "10 de 716 · ≈ US$ 412,10 neste filtro · ≈ US$ 3.095,24 no período". Quando falta custo, diz quantas: "(2 sem custo calculado)". Com um modelo escolhido, a linha, a soma e a fonte são só a parte daquele modelo, e a dica do modelo diz os outros que a operação usou [pedido: "úteis"]
- **B-4** — Os botões 10, 25 e 50 dizem quantas mostrar. "Ver tudo (3.324)" abre a lista inteira no próprio card, em páginas de 50, com Anterior e Próxima, e "← Voltar às 10 primeiras". Esc também volta; com texto na busca, Esc só limpa a busca. O foco vai para o botão que ficou no lugar do que foi usado [pedido: "clicar se quiser ver tudo"]
- **B-5** — Ordem, quantidade e filtros seguem de um período para o outro. O que foi escolhido e não existe no novo período não filtra nada [pedido: "úteis"]
- **B-6** — A lista é pedida uma vez por carga da página, com a `foto` dela. Enquanto vem: "Carregando…". Se falhar: "Não foi possível carregar as operações." com "Tentar de novo", e o resto da página continua. Período sem execução: "Nenhuma execução neste período.". Filtro sem resultado: "Nenhuma operação passa nesses filtros." [pedido: "úteis"]
- **B-7** — Abaixo de 900 px, cada operação tem duas linhas: o nome e o valor; embaixo, data, projeto, modelo e tokens. Faltando largura, encolhe primeiro o projeto. Nada sai do card, nome longo corta com reticências e fica inteiro no `title`, números à direita, alvos de 44 px, e o axe não acusa nada nos dois temas [pedido: "lindos e profissionais"]

## Contrato de `src/components/UltimasOperacoes.tsx` (novo)
- `Escolhas`: `{ filtro: Filtro, ordem: Ordem, quantas: 10 | 25 | 50 }`; `ESCOLHAS`: sem filtro, "recentes", 10. Quem guarda é o `Finops`: trocar o período desmonta o card (B-5)
- Propriedades: `carrega: () => Promise<Operacao[]>`, `total: Metric`, `escolhas`, `muda`, `projeto: (k) => string` (o rótulo do filtro da página: em `Finops.tsx`, `projetoDe`) e `source: (recorte: { agent: string; model?: string }) => Source`
- `data-testid`: `finops-operacoes` (o card), `operacoes-soma` (a conta, com `aria-live="polite"`) e `operacoes-quantas` (os botões de quantidade)
- As contas são as de `src/lib/operacoes.ts`: `filtra`, `ordena`, `soma`, `opcoes` e `pagina`. Nenhuma se repete aqui

## Onde mexer (arquivo e função)
- `src/components/UltimasOperacoes.tsx` e `src/components/operacoes.css` (novos), o segundo importado pelo primeiro. As regras da tabela começam por `.finops .card.operacoes table`: o `globals.css` alinha à direita toda célula das tabelas do FinOps
- `src/components/Finops.tsx`: `<UltimasOperacoes key={data.foto} …>` no lugar de `tables`, que sai com o `remoto` de `Rows`. `resto` ganha "operacoes" e um segundo parâmetro para o que se soma ao recorte (`{ foto: data.foto }`). O `CappedRemoto` continua no `CostState`. `Row` perde `name`, que só a tabela por agente usava
- `src/app/globals.css`: `.finops details.recolhido { margin: 16px 0 0; }`. O `4px 0` de hoje anula o respiro de `.card + .card`
- O título do card começa na mesma altura dos outros (17 px da beirada de cima): a partir de 900 px, o botão "← Voltar às 10 primeiras", que divide a linha com ele, leva `margin-block: -8px`
- `usd(n)` vai sem o segundo parâmetro: com ele, o texto ganha "parcial (N sem dado)". Aqui a palavra "parcial" vem antes do valor, em cor fraca, com `title` "falta o custo de 3 chamadas", como nas barras

## Medidas e cores
Nenhuma cor nova, sem animação nem transição. Letra de 14 px, cabeçalho e detalhes de 12 px, 8 px de respiro nas células, linhas em `color-mix(in srgb, var(--color-muted) 20%, transparent)`. Tabela com `table-layout: fixed`: Quando 104 px, Projeto 18%, Modelo 13%, Tokens 120 px e Equivalente 156 px (cabe "≈ US$ 123.456,00"); a Operação fica com o resto.

## Context
Os testes já estão no repositório: `tests/e2e/ultimas-operacoes.spec.ts` (novo) e os que liam a tabela "Por agente" (`finops-barras`, `finops-dias`, `finops-leve`, `finops-nomes`, `finops-tabelas`, `finops-topo`, `reconexao` e `procedencia`). Outros nove só mudaram o endereço que fingem, para deixar passar o pedido novo da lista (`more=operacoes`). Leia o novo primeiro: diz o texto exato de cada estado. O servidor não muda.

## Goal
Quem abre o FinOps vê as últimas operações com data, modelo e custo, acha qualquer uma por busca ou filtro com a soma do que filtrou, e chega à execução com um clique.

## Mensagens esperadas na base (medidas em 23/12)
Falham 10 testes nas telas, por falta do que esta folha cria. Os outros 13 destes arquivos já passam e devem continuar passando. O `eval_1` para logo no começo, porque `src/components/UltimasOperacoes.tsx` ainda não existe.
- UO-1 a UO-8: não existe `finops-operacoes`
- D-10: a ordem dos blocos da página não tem `finops-operacoes`
- T-1: o nome legível é procurado em `finops-operacoes`, que não existe

## Rótulos
- texto novo: "Últimas operações", "Buscar", "Ordem", "Mais recentes", "Mais caras", "Nome (A–Z)", "Só com custo calculado", "Limpar filtros", "neste filtro", "no período", "sem custo calculado", "Ver tudo (N)", "← Voltar às N primeiras", "Anterior", "Próxima"

## Bordas
- entrada: busca que não acha nada, período vazio e lista menor que 10 (tests/e2e/ultimas-operacoes.spec.ts, eval_2)
- legado: o "ver a fonte" de cada número abre o recorte da operação, como na tabela que saiu (tests/e2e/ultimas-operacoes.spec.ts, eval_2)
- colisao: escolha de um período que não existe no outro não esconde tudo (tests/e2e/ultimas-operacoes.spec.ts, eval_2)
- tempo: a hora da operação é a do fuso do painel (tests/e2e/ultimas-operacoes.spec.ts, eval_2)
- falha: a lista que não carrega não derruba a página, e "Tentar de novo" a traz (tests/e2e/ultimas-operacoes.spec.ts, eval_2)
- real: com o servidor de verdade, as 10 primeiras e a soma batem com a API (tests/e2e/ultimas-operacoes.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e as contas da lista
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/components/UltimasOperacoes.tsx && npm run typecheck && npx vitest run tests/unit/operacoes.spec.ts tests/unit/finops-leve.spec.ts
}
# eval_2: o card e os testes que liam a tabela que saiu
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ultimas-operacoes.spec.ts tests/e2e/finops-nomes.spec.ts tests/e2e/finops-leve.spec.ts tests/e2e/finops-tabelas.spec.ts tests/e2e/finops-dias.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e as contas da lista (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 45
  - id: eval_2
    description: "o card: lista, filtros, soma, ver tudo, erro, vazio e celular (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 150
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
- supervisor: Dora | agentspec:architect:genai-architect
- worker: Zeca | especialista-telas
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
