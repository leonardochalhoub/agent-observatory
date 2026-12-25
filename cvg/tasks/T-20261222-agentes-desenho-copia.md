---
id: T-20261222-agentes-desenho-copia
title: "Desenho da aba Agentes: rankings acima, linha enxuta e começo sem rolar (308, parte 4)"
titulo: "Desenho da aba Agentes (308)"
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
  - src/lib/agentes.ts
  - src/components/Agentes.tsx
  - src/components/Rankings.tsx
  - src/components/AgenteDetalhe.tsx
  - src/components/agentes.css
  - src/components/agentes-rankings.css
  - src/lib/idioma.ts
creates_paths:
  - src/i18n/agentes-desenho.json
source_note: "F18a agentes-desenho"
created: 2026-12-25T09:20:43Z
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
accepted_at: 2026-12-25T15:39:59Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Yolanda
signed_off_at: 2026-12-25T15:30:20Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f3c1c44f9c6602c882cd16f43e94a480e4507bf269873a1f8ed90d15ec88ee4c
accepted_tier: 1
accepted_attempt_id: 608d236c-2c7a-44f0-889c-31acf5e04eff
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f3c1c44f9c6602c882cd16f43e94a480e4507bf269873a1f8ed90d15ec88ee4c
acceptance_record_digest: sha256:cc64bbdfe0009d466c1bbd14c5d86015048b9b98b3506e9fb49244f7aed2789d
---
Papel: worker Lina | especialista-telas; leia a definição dela e atue como tal.

# Desenho da aba Agentes: rankings acima, linha enxuta e começo sem rolar (308, parte 4)

## Pedido do dono
tudo sobre nossos agentes. Quero saber quais papéis são mais chamados, ranking de supervisor com especialista tal, ranking de worker especialista tal, tokens processados, modelos usados, temperaturas, custos.

(dono, 24/12, chat do Professor.)

Pedido do Designer (nota 5,5 na tela real, 25/12, com dados reais fora do repositório): os rankings ficam acima da lista, como na amostra aprovada (top 5 com "Ver todos"; a 390, top 3 e um ranking por vez); a lista abre recolhida em quatro linhas; modelos e temperaturas sem número (são chamadas de modelo, não de agente); a linha enxuta em dois andares; o nome do modelo legível; a faixa de período numa linha; "N execuções sem especialidade" é botão que filtra. Medida de começo: A-7 da spec, com 30 agentes.

Esta folha muda só a apresentação. A conta (`GET /api/agentes`) e os rankings puros (`src/lib/rankings.ts`) não mudam.

## Dependência
Depende da lista e dos rankings já no `painel-v1` (folhas `agentes-lista-c2` e `agentes-rankings-c2`). Os testes da lista e dos rankings que contam linhas ou leem textos mudam nesta folha, no mesmo commit: LS-6 mede a primeira linha (e não a quarta), RK-6 escolhe o ranking de workers antes de medir a 390.

## Como fazer: o código já está pronto, não reescreva
O código desta folha é o protótipo aprovado nos testes, e a SUPERVISORA o coloca na pasta de trabalho no começo da tentativa (8 arquivos em `src/`, visíveis em `git status`). **Não edite, não reescreva, não reformate e não "melhore" nada dele.** Confira com `git status` que os arquivos estão lá, rode o `eval_1` e encerre. Se os arquivos ainda não estiverem lá, espere até 60 segundos e confira de novo; não escreva o código você mesmo. As seções abaixo descrevem o que o protótipo já faz: não são lista de coisas a escrever.

## Behavior
- **B-1** — Rankings acima da lista: na ordem da página, a faixa de período, os rankings, a busca e a lista. A 1272 e a 984 as três tabelas (papéis, supervisores, workers) ficam lado a lado, na mesma faixa de altura. A 390 mostra um ranking por vez, escolhido por três botões com o título, e cada um traz três linhas. Um seletor "Medir por" com Chamadas, Tokens e Custo (R-6) ordena as três tabelas pela mesma medida, e a frase de abertura sai da seção. Cada tabela tem cinco linhas posicionadas (390: três); a linha sem especialidade fica no fim, sem posição, fora dessa conta. "Ver todos (N)" aparece quando há mais de cinco (390: mais de três) e mostra a tabela inteira. [pedido: "tudo sobre nossos agentes"]
- **B-2** — Lista recolhida: a lista abre com quatro linhas de agente. "Ver a lista inteira (N)" mostra todas e "Recolher" volta às quatro. Digitar na busca abre a lista inteira e esconde "Ver a lista inteira". [pedido: "tudo sobre nossos agentes"]
- **B-3** — Modelos e temperaturas sem número na lista: a coluna Modelos traz até dois nomes de modelo, e "+N" se houver mais; temperaturas são só os nomes. Os números de chamada de modelo ficam no detalhe, com a unidade "chamada de modelo" (singular e plural). [pedido: "modelos usados, temperaturas"]
- **B-4** — Linha enxuta em dois andares. Tokens: o total em cima; embaixo, "entrada · saída · cache" abreviado (mil, mi, bi), numa linha, com o rótulo "entrada · saída · cache" no cabeçalho. Custo: só "≈ US$ …" na linha; "equivalente em API" aparece uma vez, no cabeçalho. Conta da abreviação: 1.110 tokens viram "1,1 mil"; 999.999 viram "1 mi", não "1000 mil" (AD-1, AD-2). [pedido: "tokens processados"]
- **B-5** — Nome do modelo legível: `modeloCurto` de `format.ts` em todo modelo da lista e do detalhe. `claude-haiku-5-5` vira "Haiku 5.5"; nenhum "claude-" fica na tela. [pedido: "modelos usados"]
- **B-6** — Faixa de período compacta: Dia, Semana, Mês, 6 meses, De e Até numa linha só a 1272 e a 984 (cerca de 44 px de altura), sem rótulos em cima dos campos. A 390 a faixa ocupa no máximo duas linhas. [pedido: "tudo sobre nossos agentes"]
- **B-7** — "N execuções sem especialidade" é botão no resumo, com estado (aria-pressed). Ligado, a lista mostra só a linha sem especialidade; desligado, volta ao normal. Fora do filtro, essa linha fica à parte, no fim da lista. [pedido: "tudo sobre nossos agentes"]
- **B-8** — Começo (A-7 da spec): com 30 agentes, a 1272 × 649 e a 984 × 662 a primeira linha de agente cabe inteira na janela; a 390 × 844 o ranking escolhido, a busca e o 1º cartão (nome e chamadas) ficam visíveis sem rolar, as datas não passam da margem e os três botões dos rankings e o botão de sentido ficam numa linha cada (D-3, D-9). [pedido: "tudo sobre nossos agentes"]
- **B-9** — Três idiomas e largura: textos novos em `src/i18n/agentes-desenho.json`; a abreviação usa as unidades do idioma (pt mil, mi, bi; es mil, M, MM; en K, M, B) e o decimal do idioma (AD-3). A página não rola na horizontal a 390, 984 nem 1272. [pedido: "tudo sobre nossos agentes"]

## Context
- Abreviação: `abreviaTokens(n, unidades, local)` em `src/lib/agentes.ts` (nova). Abaixo de mil, o número inteiro; de mil em diante, uma casa decimal; se o arredondamento chegar a 1000 de uma unidade, sobe para a seguinte.
- Nome do modelo: `modeloCurto` já existe em `src/components/format.ts` (usada em `UltimasOperacoes` e `Tabela`). Não duplicar.
- Filtro do sem especialidade: estado local em `Agentes.tsx`; a conta não muda.
- Testes medem posição com `boundingBox` e contam linhas com `tbody tr`; a fixture de 30 agentes está em `tests/fixtures/agentes-desenho.ts`.

## Goal
Quem abre `/agentes` vê de primeira os papéis e os supervisores e workers que mais trabalham, a lista com a primeira linha de agente visível sem rolar, e uma linha que se lê em dois andares, nos três idiomas e nas três larguras.

## Mensagens esperadas na base (`painel-v1` com a lista e os rankings)
- `tests/unit/agentes-desenho.spec.ts`: cai no import de `abreviaTokens` (não exportada hoje). Os três casos caem com essa razão.
- `tests/e2e/agentes-desenho.spec.ts`: D-1 a D-9 caem: hoje os rankings estão abaixo da lista, a lista abre com oito ou mais linhas, e não há faixa, botão de sem especialidade nem abreviação.
- `tests/e2e/agentes-lista.spec.ts`: LS-6 cai (a primeira linha não cabe em 649 com os rankings acima); LS-1 a LS-5 e LS-7 seguem verdes.
- `tests/e2e/agentes-rankings.spec.ts`: RK-6 segue verde (só escolhe o ranking antes de medir).
- `tests/unit/idioma.spec.ts`: ID-1 cai porque `src/i18n/agentes-desenho.json` não existe.

## Rótulos
Chaves novas em `src/i18n/agentes-desenho.json` (exatamente as da fixture `tests/fixtures/idioma/agentes-desenho.json`): "mil", "mi", "bi", "equivalente em API", "{n} chamada de modelo", "{n} chamadas de modelo", "+{n}".
Reusadas, sem repetir a chave: "Ver todos ({n})" (`spec.json`), "Ver a lista inteira ({n})", "Recolher", "entrada · saída · cache", "{n} execuções sem especialidade", "Período", "De", "Até", os títulos dos rankings (`agentes-rankings.json`).

## Bordas
- entrada: a linha sem especialidade fica à parte e some no filtro (eval_2: D-8); abaixo de mil tokens o número sai inteiro (eval_1: AD-1)
- legado: n/a — a conta antiga não muda; a folha só muda a apresentação, e a lista de cinco linhas dos testes segue como está
- colisao: n/a — o botão do sem especialidade e a linha de agente não dividem nome nem caminho; nomes repetidos já estão cobertos na lista (LS-3)
- tempo: n/a — a tela não mostra tempo novo; a mediana já está coberta pela lista (LS-2)
- falha: n/a — a falha do servidor já está coberta pela lista (LS-7); esta folha não muda a rota
- empate: n/a — a ordem dos rankings não muda nesta folha
- real: n/a — as fotos da tela real ficam fora do repositório; a medida de começo usa dados inventados (B-8)

## Onde mexer (arquivo e função)
1. `src/lib/agentes.ts` (muda): acrescenta `abreviaTokens(n, unidades, local)` (B-4; AD-1 a AD-3).
2. `src/components/Agentes.tsx` (muda): ordem da página com os rankings acima da lista (B-1); faixa de período numa linha (B-6); lista recolhida (B-2, sem mudança de regra); linha enxuta com tokens abreviados e custo só em "≈ US$" (B-4); modelos sem número, até dois nomes com "+N", temperaturas só nomes (B-3); `modeloCurto` no modelo (B-5); botão "N execuções sem especialidade" com aria-pressed e filtro (B-7).
3. `src/components/Rankings.tsx` (muda): cinco linhas por ranking (390: três), "Ver todos (N)", um ranking por vez a 390 com três botões (B-1).
4. `src/components/AgenteDetalhe.tsx` (muda): "{n} chamada de modelo" ao lado de cada modelo e de cada temperatura (B-3).
5. `src/components/agentes.css` (muda): linha de dois andares, faixa de período numa linha, tabela de rankings lado a lado (B-1, B-4, B-6).
6. `src/components/agentes-rankings.css` (muda): três colunas a 984 e acima, um ranking por vez a 390, botões do seletor com 44 px (B-1).
7. `src/i18n/agentes-desenho.json` (novo): as oito chaves de `tests/fixtures/idioma/agentes-desenho.json`, com os mesmos valores (B-9).
8. `src/lib/idioma.ts` (muda): importa `agentes-desenho.json` e o espalha em `TEXTOS`, como as outras tabelas.

## Armadilhas
- A medida do começo é com 30 agentes, não com a fixture de cinco da lista: sem os 30, a página parece caber e não cabe.
- A linha sem especialidade não entra no top 5 nem no top 3 e não tem posição.
- "equivalente em API" só no cabeçalho do Custo: repetir na linha quebra D-6.
- Não escreva abreviação na mão; use `abreviaTokens` com as unidades do idioma.
- Cor: só token (`var(--color-...)`). Nenhum hex em `.ts` ou `.tsx`.
- Texto novo só em `src/i18n`: frase em português solta em `Agentes.tsx`, `Rankings.tsx` ou `AgenteDetalhe.tsx` não passa no teste de idioma.

## CSS de 390 (já está no protótipo)
```css
/* agentes.css */
.agentes-filtros .campos { width: 100%; gap: 8px; }
.agentes-filtros .campos label { flex: 1 1 0; min-width: 0; }
.agentes-filtros .campos input[type="date"] { width: 100%; min-width: 0; }
.agentes-busca select { max-width: 36%; }
.agentes-busca .sentido { white-space: nowrap; font-size: 13px; flex: 0 0 auto; }
/* agentes-rankings.css */
.rankings-seletor { display: flex; flex-wrap: nowrap; }
.rankings-seletor button { flex: 1 1 0; min-width: 0; padding: 0 4px; font-size: 12px; }
```


## Ciclo anterior
- causa: o executor refez partes do protótipo (título visível, nomes quebrando em duas linhas) e a primeira linha passou da janela em D-1 e D-2
- correcao: o contrato manda usar o protótipo sem reescrever; base nova do painel-v1
- skill: factory-licoes 094

## Success Criteria

```bash
# eval_1: tipos, a abreviação (unidade), os testes de lista e rankings (unidade), idioma e estáticos; até 2 min
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 && timeout 80 npm run typecheck 2>&1 | tail -40 && timeout 40 npx vitest run tests/unit/agentes-desenho.spec.ts tests/unit/agentes-lista.spec.ts tests/unit/agentes-rankings.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: o começo, a linha e os rankings no navegador nas três larguras, com o site compilado antes; a lista e os rankings (ajustados) no mesmo arquivo de execução; sem -g, porque os casos de menu já vermelhos no painel-v1 ficam fora
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && timeout 600 npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agentes-desenho.spec.ts tests/e2e/agentes-lista.spec.ts tests/e2e/agentes-rankings.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a abreviação dos tokens (unidades, arredondamento, decimal por idioma), a lista e os rankings (unidade), e os testes de idioma e estáticos (unidade e tipos)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-9]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "o começo nas três larguras com trinta agentes (1272 × 649, 984 × 662, 390 × 844), rankings acima e lado a lado, lista recolhida em quatro linhas, modelos sem número, modelo legível, faixa de período, filtro do sem especialidade, dois andares por linha, e os testes da lista e dos rankings ajustados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 25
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

## Do-Not-Touch
- src/server/agentes.ts
- src/app/api/agentes/route.ts
- src/server/respostas-worker.ts
- src/lib/rankings.ts
- src/components/format.ts
- src/components/data.ts
- src/components/AoVivo.tsx
- src/components/FactoryNoTopo.tsx
- src/components/MaisPaginas.tsx
- src/components/ThemeButton.tsx
- src/app/agentes/page.tsx
- src/i18n/agentes.json
- src/i18n/agentes-rankings.json
- src/i18n/spec.json
- src/i18n/tokenomics.json
- src/i18n/principal.json
- src/i18n/finops.json
- config/prices.json
- config/observatory.json
- os testes entram no commit da supervisora, antes da assinatura

## Papéis
- supervisor: Yolanda | agentspec:architect:genai-architect
- worker: Lina | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Open Questions
(none)
