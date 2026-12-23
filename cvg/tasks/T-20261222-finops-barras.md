---
id: T-20261222-finops-barras
title: "FinOps: modelos e projetos em barras, e os agentes do mais caro ao mais barato"
titulo: "Modelos e projetos em barras"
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
  - src/components/DiaADia.tsx
  - src/server/metrics.ts
  - tests/unit/finops-leve.spec.ts
  - tests/e2e/finops-dias.spec.ts
  - tests/e2e/finops-tabelas.spec.ts
  - tests/e2e/reconexao.spec.ts
  - tests/e2e/procedencia.spec.ts
creates_paths:
  - src/lib/barras.ts
  - src/components/Barras.tsx
  - src/components/barras.css
  - tests/unit/barras.spec.ts
  - tests/e2e/finops-barras.spec.ts
source_note: "F18a finops-barras"
created: 2026-12-23T08:00:19Z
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
accepted_at: 2026-12-23T08:22:35Z
evidence_refs: []

tests:
  paths:
    - tests/unit/barras.spec.ts
    - tests/unit/finops-leve.spec.ts
    - tests/e2e/finops-barras.spec.ts
    - tests/e2e/finops-dias.spec.ts
    - tests/e2e/finops-tabelas.spec.ts
signed_off: true
signed_off_by: supervisor:Dora
signed_off_at: 2026-12-23T08:00:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:43f44957415067697664a03001862c798ad5489e8ba5c6e67a3528a96a06240b
accepted_tier: 1
accepted_attempt_id: afe50a80-2084-476d-b432-d4c609198900
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:43f44957415067697664a03001862c798ad5489e8ba5c6e67a3528a96a06240b
acceptance_record_digest: sha256:5d5def28f99786b9ab9f0aa1fe4854f663aeca39da0b13c9008118176ced4563
---
Papel: worker Fio | especialista-telas; leia a definição dela e atue como tal.

# FinOps: modelos e projetos em barras, e os agentes do mais caro ao mais barato

## Pedido do dono
"o FinOps estão com os gráficos bem feios, e as tabelas muito longas. [...] deixa-los lindos e profissionais, úteis" (22/12). E: "até agora o finops continua feio, mesmo depois da minha spec" (22/12, 17:55). Os gráficos do dia a dia já mudaram. Faltam as tabelas longas: hoje a de projeto tem 51 linhas em ordem alfabética, e a de agente mostra as 10 primeiras do alfabeto, não as mais caras.

## Behavior
- **B-1** — "Por modelo" e "Por projeto" viram barras, no componente novo `Barras`, com os `data-testid` de hoje (`finops-tabela-model`, `finops-tabela-project`): as **5 de maior custo**, da maior para a menor, e "Outros (N)" com a soma do resto. Com 6 linhas ou menos, aparecem todas, sem "Outros" [pedido: "as tabelas muito longas"]
- **B-2** — Cada item (`li[data-barra]`) tem duas linhas. Em cima, o nome à esquerda e, à direita, o valor e a fatia do período: "≈ US$ 1.286,03 · 41,5%". Embaixo, a barra (`[data-trilha]`) na largura toda do card, com 8 px de altura. A maior ocupa a trilha inteira; as outras são proporcionais a ela, a partir de 0. A barra de "Outros" tem a mesma cor, a 45% de opacidade. A trilha é `aria-hidden`: o valor já está escrito [pedido: "gráficos bem feios"]
- **B-3** — Sem custo (`nanoUsd` nulo), o item vai para o fim, diz "custo não calculado" e a trilha fica vazia. Com parte sem custo (`missing > 0`), a palavra "parcial" vem antes do valor, em cor fraca, com `title` "falta o custo de 3 chamadas" (ou "1 chamada") [pedido: "úteis"]
- **B-4** — Modelo aparece como "Sonnet 5.5" (`modeloCurto`), e projeto com o rótulo do filtro (`projectLabels` sobre a mesma lista `projects`); nos dois, o nome técnico no `title`, e o nome que não cabe corta com reticências. O valor é um `Num` com a fonte de hoje. O de "Outros" é texto, com `title` "soma de 46 projetos; veja cada um em Ver todos" (ou "modelos") [pedido: "lindos e profissionais"]
- **B-5** — Embaixo das barras, um `details` fechado com a tabela de hoje (`Rows`, com "Equivalente em API" e "Total de tokens"), do maior custo para o menor. O botão diz "Ver todos (51)" quando há "Outros"; quando tudo já está à vista, diz "Ver como tabela". Aberta, a tabela rola dentro do card, como a do dia a dia (`scroll rola-dias`) [pedido: "as tabelas muito longas"]
- **B-6** — Modelo e projeto ficam lado a lado a partir de 900 px de janela, com a mesma altura, logo abaixo do dia a dia; no celular, um embaixo do outro. A ordem da página: dia a dia, modelo e projeto, forma de cobrança, agente, qualidade do dado [pedido: "lindos e profissionais, úteis"]
- **B-7** — "Por agente" abre pelos mais caros. Quem ordena é o servidor, antes de cortar as 30 primeiras: `byAgent` vem do maior custo para o menor, sem custo no fim e empate pela chave, e o `?more=agent` continua dali [pedido: "úteis"]
- **B-8** — O nome de quem o Orca despachou sem título próprio é o da tarefa. Hoje aparece a primeira linha do pedido ("Papel: worker Lia | …"), que é instrução, não nome: `tituloDoDespacho` passa a ignorar o título que começa pela palavra "Papel" [pedido: "úteis"]
- **B-9** — Período sem execução: cada card de barras diz "Nenhuma execução neste período.", sem lista e sem tabela [pedido: "úteis"]

## Contrato de `src/lib/barras.ts` (novo, funções puras)
- `porCusto(linhas)`: cópia do maior custo para o menor; nulo no fim; empate por `key` (`localeCompare`)
- `maiores(linhas, n = 5)`: `{ itens, outros }`. Até `n + 1` linhas, `itens` traz todas e `outros` é `null`. Acima disso, `itens` são as `n` primeiras de `porCusto` e `outros` é `{ n, nanoUsd, missing }`: quantas são, a soma dos custos conhecidos (`null` se nenhum é) e a soma dos `missing`
- `largura(valor, maior)`: de 0 a 100; nulo, zero ou `maior` 0 dá 0; o que tem custo dá pelo menos 0,5
- A fatia é a `fatia` de `src/lib/dias.ts`

## Onde mexer (arquivo e função)
- `src/lib/barras.ts` (novo): o contrato acima
- `src/components/Barras.tsx` (novo): o card. Recebe `id`, `titulo`, `plural` ("modelos", "projetos"), `linhas`, `total` (`data.total.nanoUsd`), `nome`, `source` e, em `children`, a tabela. A escala é o maior valor entre os itens **e** "Outros". Cada `Num` leva `field="usd"`, e a fatia fica num `span` com `data-testid="finops-fatia"`
- `src/components/barras.css` (novo), importado por `Barras.tsx`: o par (`.barras-par`), a lista, a linha, a trilha e a barra. A lista precisa de `grid-template-columns: minmax(0, 1fr)`: sem isso, um nome comprido alarga a página no celular. Regras que competem com `globals.css` começam por `.finops`
- `src/components/Finops.tsx`: `tables` fica com cobrança e agente; modelo e projeto passam para `<div className="barras-par">` com dois `Barras`, antes das tabelas. `Rows` ganha a opção de rolar dentro do card
- `src/server/metrics.ts`: `finops()`, em `byAgent`, com `porCusto`; e `tituloDoDespacho`
- `src/components/DiaADia.tsx`: só um atributo: a nota da leitura de cache (`span.nota`) ganha `data-testid="finops-nota-leitura"`, que o teste da procedência já procura

## Medidas e cores
Nenhuma cor nova: barra em `--serie-custo`, trilha em `color-mix(in srgb, var(--color-muted) 20%, transparent)` (`--color-border` é escura demais no tema claro: parece uma barra cheia), textos em `--color-strong`, "parcial" e a fatia na classe `muted`. Cantos de 2 px, 12 px entre itens, 4 px entre o texto e a barra. Sem animação nem transição.

## Context
Os testes já estão no repositório: `tests/unit/barras.spec.ts` e `tests/e2e/finops-barras.spec.ts` (novos), e os ajustados (`finops-leve` da unidade, `finops-dias`, `finops-tabelas`, `reconexao` e `procedencia`). Leia os dois novos primeiro: dizem o texto exato. Rode o unitário antes de escrever a tela. Nenhum número muda: `/api/finops` responde os mesmos valores, com os agentes em outra ordem.

## Goal
Quem abre o FinOps vê, sem ler tabela, quais modelos e projetos mais custam e quanto cada um pesa; e a lista de agentes começa por quem mais gastou, com nome de gente.

## Mensagens esperadas na base (medidas em 23/12)
Na unidade, `barras.spec.ts` nem carrega (falta `src/lib/barras.ts`), e falha o FLE-7 de `finops-leve.spec.ts`: os agentes vêm em ordem alfabética. Nas telas falham 9, por falta do que esta folha cria; os outros 15 já passam e devem continuar passando.
- BA-3 e BA-4: nenhum `li[data-barra]` nos dois cards (veio `[]`)
- BA-5: o botão diz "Mais 31 itens", e não "Ver todos (41)"
- BA-6: os custos de "Por agente" vêm fora de ordem (120.000 antes de 6.628.016.000)
- BA-7: a 1248, os dois cards ficam 751 px um abaixo do outro
- BA-8: o card vazio mostra o cabeçalho da tabela, e não "Nenhuma execução neste período."
- BA-9 e N-3: não existe `details > summary` no card de modelo
- D-10: a ordem dos blocos ainda é cobrança, modelo, agente, projeto

## Rótulos
- texto novo: "Outros (N)", "Ver todos (N)", "parcial", "custo não calculado", "Nenhuma execução neste período."

## Bordas
- entrada: custo nulo, custo parcial e lista vazia (tests/unit/barras.spec.ts, eval_1; tests/e2e/finops-barras.spec.ts, eval_2)
- legado: a tabela inteira, com os tokens e a fonte de cada número, continua a um clique (tests/e2e/finops-barras.spec.ts, eval_2)
- colisao: projeto chamado "Todos" ou sem nome usa o mesmo rótulo do filtro (tests/e2e/finops-barras.spec.ts, eval_2)
- tempo: n/a — nenhuma conta de tempo muda
- falha: n/a — a carga e o erro de `/api/finops` não mudam
- real: nome de projeto maior que o card não alarga a página a 390 px (tests/e2e/finops-barras.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck e unidade (o contrato de src/lib/barras.ts, a ordem dos agentes e o nome do despacho)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/barras.spec.ts && npm run typecheck && npx vitest run tests/unit/barras.spec.ts tests/unit/finops-leve.spec.ts
}
# eval_2: os casos de tela que a folha cria ou muda
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-barras.spec.ts tests/e2e/finops-dias.spec.ts tests/e2e/finops-tabelas.spec.ts tests/e2e/finops-nomes.spec.ts tests/e2e/finops-leve.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "ordem por custo, 5 maiores, soma de Outros, largura, agentes por custo e nome do despacho (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-7, B-8]
    terminal: true
    expected_duration_sec: 45
  - id: eval_2
    description: "as barras, Ver todos, os dois cards lado a lado e o que já cobria as tabelas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-9]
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
- supervisor: Dora | agentspec:architect:genai-architect
- worker: Fio | especialista-telas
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
