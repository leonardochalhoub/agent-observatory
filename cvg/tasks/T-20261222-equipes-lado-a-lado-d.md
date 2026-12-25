---
id: T-20261222-equipes-lado-a-lado-d
title: "Tokenomics: a factory ao lado de equipes de 3, 8 e 20 pessoas, e o risco de contratar"
titulo: "Tokenomics: a factory ao lado de equipes de 3, 8 e 20 pessoas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-equipe-conta, T-20261222-equipe-unidades-c2]
supersedes: (none)

touches_paths:
  - config/tokenomics.json
  - tests/fixtures/tokenomics-config.json
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
creates_paths:
  - src/lib/corrida.ts
  - src/components/tokenomics/corrida.tsx
  - src/components/tokenomics/risco.tsx
source_note: "tarefa 295, folha 5 (equipes-lado-a-lado) da spec de tokenomics v5: R-15 a R-19 e R-21, anexos G, H e I (descontos e valores refeitos), e a amostra (blocos 2 e 3) com REVISAO_DESIGNER_F96"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "folhas equipe-conta e equipe-na-tela aceitas em painel-v1 (src/lib/equipe.ts, a chave equipe da config e a linha da equipe em src/app/tokenomics/page.tsx, depois do Engenheiro N vezes)"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-25T08:49:33Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3198c43d4e449dc398a0f604dea4c028cff89fd47b75177ea793db10b4707718
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T08:57:36Z
accepted_tier: 1
accepted_attempt_id: 77d70d73-986e-4998-99ca-0ef1259298ac
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3198c43d4e449dc398a0f604dea4c028cff89fd47b75177ea793db10b4707718
acceptance_record_digest: sha256:99a3466f389be67b2039fffc985751bfc0a7893e184918e40e2093ccec50f7c1
---

Papel: worker Lia | especialista-telas.

# Tokenomics: a factory ao lado de equipes de 3, 8 e 20 pessoas, e o risco de contratar

## Pedido do dono
"todo valor em reais com a unidade ao lado"
"essa parte não está legal"
"equipes de 3, 8, ou 20 pessoas"
"o estimado para uma equipe de N pessoas e papéis"
"a engenharia agêntica é mais barata"
"Existe um prejuízo na questão contratação humana, por mais motivos"
"Diferente de contratar pessoas que podem não se adequar a empresa"

## Behavior
- **B-1** — As suas factories e as equipes de 3, 8 e 20 pessoas, para as mesmas tarefas do período, aparecem lado a lado, com prazo (em meses e em dias úteis), custo do período, custo por tarefa e quantas vezes o custo da equipe é o da factory. A conta vem de `linhaEquipe` e de `custoFabrica`. Os números de tela têm a conta ao lado em `tests/e2e/tokenomics-lado-a-lado.spec.ts` [pedido: "equipes de 3, 8, ou 20 pessoas"]
- **B-2** — A diferença sai em faixa, com a palavra "estimativa": "de {a} a {b} vezes mais (estimativa)", com a e b arredondados (`faixaVezes`, do menor e do maior provável das três). E, com o exagero de 10 na equipe de 8, "mais de {n} vezes" (`comExagero`, corta para baixo). O texto não usa a palavra "superior" [pedido: "o estimado para uma equipe de N pessoas e papéis"]
- **B-3** — Uma régua de data abre no último dia do período e mostra, no dia escolhido, quantas tarefas cada equipe teria entregue e quanto teria gasto. As setas andam 1 dia, PgUp e PgDn andam 7, Home e End vão às pontas. O `aria-valuetext` diz a data e as equipes, com o modelo fixo da seção "Onde mexer" [pedido: "equipes de 3, 8, ou 20 pessoas"]
- **B-4** — Tarefas no dia = parte inteira de N × parte, e reais = o menor entre o custo do período e os meses pagos × custo do mês, pelo anexo I: a rampa é de 6 meses (x²/12 até x = 6, x − 3 depois), o primeiro mês de contratação não paga, e a conta é a do provável [pedido: "o estimado para uma equipe de N pessoas e papéis"]
- **B-5** — Quando termina: o primeiro dia corrido em que a equipe entrega todas as tarefas (`diasParaTerminar`). Esse dia já mostra todas, e a tela diz a data dele [pedido: "equipes de 3, 8, ou 20 pessoas"]
- **B-6** — Ao lado da factory parada, o texto diz quanto a equipe de 8 custa num mês sem tarefa ("R$ 174 mil por mês sem tarefa") e que a factory parada não gasta token [pedido: "a engenharia agêntica é mais barata"]
- **B-7** — Três cartões: "Quando não dá certo", "Até começar a render" e "Quando alguém sai", com título, e de cada lado uma coluna: "Pessoa" à esquerda com o traço tracejado, "Factory" à direita com o traço cheio. O número sai em 24 px, uma frase, e a fonte embaixo com link. Acima dos cartões, o título "Contratar tem risco; aqui o risco é medido". Os textos são os da amostra, e os números fixos vêm de `config/tokenomics.json` (chave `lado`) [pedido: "Existe um prejuízo na questão contratação humana, por mais motivos"]
- **B-8** — Nos cartões não há eixo nem barra entre unidades diferentes. Cada número tem a fonte embaixo, com link [pedido: "Existe um prejuízo na questão contratação humana, por mais motivos"]
- **B-9** — O texto fala do risco de contratar e não diminui pessoas: não usa "superior", nem "falham". Embaixo, uma linha diz "O que a conta não prova: qualidade, decisão e cuidado com gente." [pedido: "Diferente de contratar pessoas que podem não se adequar a empresa"]
- **B-10** — Com menos de 10 tarefas, o bloco avisa que é pouco para comparar (`poucoParaComparar`). Com 10 ou mais, o aviso não aparece [pedido: "equipes de 3, 8, ou 20 pessoas"]
- **B-11** — Sem registro do risco medido (a resposta não traz `risco`), o lado da factory dos três cartões diz "sem dado", e nunca zero [pedido: "Existe um prejuízo na questão contratação humana, por mais motivos"]
- **B-12** — A equipe montada entra como quarta linha, "montada", só depois que a pessoa muda a equipe (D12). Com o Júnior a mais na de 8, ela custa R$ 183.356 por mês e termina em 27/01/2028. Sem mudança, a linha não existe [pedido: "o estimado para uma equipe de N pessoas e papéis"]
- **B-13** — Acima de 400 tarefas, cada ponto do gráfico vale mais de uma, e a legenda diz quantas (`pontos`) [pedido: "equipes de 3, 8, ou 20 pessoas"]
- **B-14** — Prazo e custo são barras em eixos separados, cada uma a partir de zero, com o fim do eixo em número redondo acima da maior faixa (`eixo`: 48 meses e R$ 4.000.000 nos dados de teste). A barra é o provável; a faixa, um traço fino; a estimativa aparece tracejada e com a palavra "estimativa" [pedido: "o estimado para uma equipe de N pessoas e papéis"]
- **B-15** — No celular de 390 px nada rola para o lado, e os cartões ficam um embaixo do outro. Em 1272 px, lado a lado. No escuro, o tracejado e o cheio continuam separados [pedido: "essa parte não está legal"]
- **B-16** — Todo "R$" de `#b6a` e `#b6b` diz a unidade logo depois: "por mês", "por ano", "no período" ou "por tarefa" [pedido: "todo valor em reais com a unidade ao lado"]

## Context
- Fonte única: a spec F93 da Factory (fora do repositório), seções 4 (R-15 a R-19, R-21), 5 (A-8, A-9 e A-10, só o que é do lado da factory e dos cartões), anexo G (a corrida, os cartões e as fontes), anexo I (descontos e valores refeitos, que valem sobre A-8 e A-9) e a amostra `amostras/tokenomics-centavo-equipes.html`, blocos 2 e 3, com a direção de `REVISAO_DESIGNER_F96.md`. Só leitura.
- Os textos dos cartões e das frases de bloco são os da amostra. Não reescrever.
- Os números de A-8 e A-9 da spec saem de horas e tokens reais. Eles NÃO entram aqui: os testes usam 12 tarefas inventadas (`DADOS_LADO`, em `tests/e2e/tokenomics-dados.ts`), e cada número tem a conta ao lado, feita antes com `src/lib/equipe.ts`.
- A conta das equipes vem de `src/lib/equipe.ts` (folha equipe-conta). A tela da equipe e o Engenheiro N vezes vêm da folha equipe-na-tela. Esta folha entra depois do Engenheiro N vezes e não muda o bloco da equipe.
- O registro do risco medido (folha risco-medido) ainda não existe. Por isso o lado da factory dos cartões diz "sem dado" (B-11). Quando o registro chegar, a folha dele liga o número.
- Números de tela: cada um sai de `corrida.ts` ou da config, e não de texto escrito à mão. Textos com número usam `{lugares}`.
- Repositório público: nenhum dado real, nome de projeto, tarefa ou caminho pessoal em texto, config, teste ou fixture. As fontes da config são as da spec (CLT art. 445, Zhou e Mockus, Gallup, Novo Caged), com link, data e página.

## Goal
Existe `src/lib/corrida.ts`, com a conta pura (prazo, custo, tarefas por dia, termina, vezes, pontos e eixo). Existem `src/components/tokenomics/corrida.tsx` (o bloco "lado", com as três equipes, a factory, as barras, a régua e a quarta linha) e `src/components/tokenomics/risco.tsx` (os três cartões, com "sem dado" no lado da factory). A página mostra os dois blocos depois do Engenheiro N vezes. Os testes de `tests/unit/corrida.spec.ts` (CS-1 a CS-14) passam, a regressão TK-12 com a chave `lado` passa, e os testes de `tests/e2e/tokenomics-lado-a-lado.spec.ts` (LA-1 a LA-8) passam no servidor compilado.

## Onde mexer (arquivo e função)
- `src/lib/corrida.ts` (novo). Só funções puras, sem disco, sem rede e sem DOM. Exporta, com estes nomes e assinaturas (`Cenario` e `EquipeCfg` vêm de `src/lib/equipe.ts`):
  - `custoFabrica(cfg: EquipeCfg, usd: number, cambio: number, dono: Cenario): Cenario`: `usd × cambio + seuTempoReais(cfg, dono[i])`, para i = 0, 1, 2.
  - `uteisAte(uteisDoPeriodo: number, diasDepois: number): number`: `uteisDoPeriodo + diasDepois × 252 ÷ 365`.
  - `ponto(args: { N, u, bruto, custoMes, custoTotal, diasMes }): { tarefas: number; reais: number; parte: number; contratando: boolean }`. Com `x = max(0; u ÷ diasMes − 1)`, `e = x²/12` se `x < 6`, senão `x − 3`; `parte = min(1; e × 11/12 ÷ bruto)` (0 se `bruto` não for positivo); `tarefas = parte inteira de N × parte`; `reais = min(custoTotal; x × custoMes)`; `contratando = u ÷ diasMes < 1`.
  - `diasParaTerminar(args: { uteisDoPeriodo, N, bruto, custoMes, custoTotal, diasMes }): number | null`: o primeiro inteiro `d` de 0 a 3650 com `ponto(...).parte ≥ 1`, com `u = uteisAte(uteisDoPeriodo, d)`. `null` se `bruto` não for positivo ou se não achar.
  - `linhaEquipe(cfg: EquipeCfg, eq: Equipe, args: { H: Cenario | null; dono: Cenario; N: number; uteisDoPeriodo: number; fabrica: Cenario }): { pessoas: number; prazo: Prazo | null; custoMes: Cenario; porTarefa: number | null; termina: number | null; motivo: string | null; vezes: Cenario | null }`. Usa `contaEquipe`. `porTarefa = custo[provável] ÷ N` (`null` se N = 0 ou sem prazo). `termina = diasParaTerminar` com `bruto` = `prazo.linhas[0].meses[provável]`, `custoMes[provável]` e `custo[provável]`. `vezes = [custo[baixo] ÷ fabrica[alto]; custo[provável] ÷ fabrica[provável]; custo[alto] ÷ fabrica[baixo]]`. Sem prazo, `porTarefa`, `termina` e `vezes` são `null`, e `motivo` vem de `contaEquipe`.
  - `faixaVezes(provaveis: number[]): { de: number; ate: number }`: `round(menor)` e `round(maior)`.
  - `comExagero(vezes: number, fator: number): number`: `floor(vezes ÷ fator)`.
  - `pontos(N: number): { vale: number; quantos: number }`: `vale = max(1; ceil(N ÷ 400))`, `quantos = ceil(N ÷ vale)`.
  - `poucoParaComparar(N: number): boolean`: `N < 10`.
  - `eixo(maior: number, passo: number): number`: `(floor(maior ÷ passo) + 1) × passo`. O passo é 12 para meses e 1.000.000 para reais.
  - Comentário no topo: as fórmulas acima e a fonte de cada uma (anexos G e I da spec; lei; hipótese nossa onde for o caso).
- `config/tokenomics.json`: ACRESCENTAR a chave `lado`, e não mexer nas chaves `times`, `cambio`, `fontes`, `fotos` e `equipe`:
  - `contratar: {dias: 90, fonte: {titulo: "CLT, art. 445, parágrafo único", url: "https://juridico.ai/leis/clt/art-445/", consulta: "2026-12-24"}}`
  - `render: {meses: "6 a 7", grande: "12", fonte: {titulo: "Zhou e Mockus, Developer Fluency, 2010", url: "https://web.eecs.utk.edu/~audris/papers/fluency.pdf", pagina: 2, consulta: "2026-12-24"}}`
  - `sair: {salarios: "½ a 2", rotatividade: "33,64%", fontes: [{titulo: "Gallup, 2019", url: "https://www.gallup.com/workplace/247391/fixable-problem-costs-businesses-trillion.aspx", consulta: "2026-12-24"}, {titulo: "Novo Caged, 2025", url: "https://agenciagov.ebc.com.br/noticias/202601/novo-caged-brasil-encerra-2025-com-saldo-positivo-de-1-27-milhao-de-empregos-formais", consulta: "2026-12-24"}]}`
- `tests/fixtures/tokenomics-config.json`: copiar `config/tokenomics.json` depois de editar, para o TK-12 passar. Mais nada.
- `src/components/tokenomics/corrida.tsx` (novo). Raiz `<div data-bloco="lado">`. Recebe a configuração, a conta da página (N, H, dono, período, factory), e `montada` (a equipe da folha equipe-na-tela, só se mudou; senão `null`). Monta:
  - uma linha por equipe com `data-linha="3"`, `"8"` e `"20"`, a linha da factory com `data-linha="factory"` e, só se `montada` não for `null`, `data-linha="montada"`;
  - duas barras por linha, `data-barra="prazo"` e `data-barra="custo"`, com `data-max` = `eixo(maior faixa, passo)`;
  - a régua: `input type="range"` com `min="0"`, `max` = `diasParaTerminar` da equipe de 3, `value="0"`, e `aria-valuetext` pelo modelo abaixo; setas e PgUp/PgDn por `onKeyDown` (PgUp/PgDn ±7, com `preventDefault`);
  - a frase do topo, com o `{N}` e a faixa de vezes.
  - Modelo do `aria-valuetext`: `"{data}: as factories entregaram as {N}; {partes}"`, com `partes` = as equipes já terminadas, em uma só frase ("já terminou a de X" ou "já terminaram a de X, a de Y e a de Z", com " e " antes da última), seguida de uma frase por equipe ainda em andamento ("a de {p} tem {n} tarefa" ou "tarefas", separadas por "; "). A data sai por extenso em pt-BR, "24 de dezembro de 2026".
  - Quando todas as equipes já terminaram, a frase vira "já terminaram a de 3, a de 8 e a de 20".
  - Os números têm `data-*` para o teste: a régua tem `min`, `max`, `value`.
  - A factory no dia: sempre `N` tarefas e o custo do período; "termina" é o último dia do período.
- `src/components/tokenomics/risco.tsx` (novo). Raiz `<div data-bloco="risco">`, com o título, a frase, três `<article data-cartao="contratar|render|sair">`, cada um com `div[data-lado="pessoa"]` (traço tracejado, `border-left-style: dashed`) e `div[data-lado="factory"]` (traço cheio, `solid`), o número em `<b>` com 24 px, a frase e a fonte com link (`<a href>`). Sem `<svg>` e sem `.barra`. O lado da factory recebe `risco` (a resposta `risco`, hoje ausente) e mostra "sem dado" quando for `null`. Pessoa: "até 90 dias" (config), "R$ {x} mil nesse prazo (estimativa)" (`3 × custoPessoaMes(pleno, provável)`, com uma casa em mil), "6 a 7 meses" (config), "½ a 2 salários anuais" (config), "33,64%" (config).
- `src/app/tokenomics/page.tsx`: DUAS linhas depois do Engenheiro N vezes: `<section id="b6a"><Corrida .../></section>` e `<section id="b6b"><Risco .../></section>`, ambas filhas diretas de `.tk`. Nada mais muda na página.
- `src/components/tokenomics.css`: as classes dos dois blocos, com tokens `var(--...)` claros e escuros. Sem cor fixa em `.ts` ou `.tsx`. Breakpoint de 900 px para os cartões (um embaixo do outro abaixo disso) e de 560 px para as colunas da corrida.
- `src/i18n/tokenomics.json`: os textos novos nos três idiomas, com os mesmos `{lugares}`, sem repetir chave em outro arquivo. Os textos de cartão e de bloco são os da amostra.
- `tests/e2e/tokenomics-dados.ts`: acrescentar `DADOS_LADO` (já escrito nesta folha). Não mudar os outros exports.
- `tests/e2e/tokenomics-equipe.spec.ts` e `tests/e2e/tokenomics-historia.spec.ts`: TE-1 e TH-1 passam a esperar `["b1", "b2q", "b3", "b5", "b6", "b6a", "b6b", "b4", "b7", "b8"]` (já ajustados nesta folha).
- `tests/unit/tokenomics.spec.ts`: TK-12 espera a chave `lado` (já ajustado).
- `tests/fixtures/idioma/tokenomics-lado.arquivos` (já escrito): `corrida.tsx` e `risco.tsx`, para o teste de idioma procurar texto solto.
- Congelados, NÃO editar depois de escritos: `tests/unit/corrida.spec.ts` e `tests/e2e/tokenomics-lado-a-lado.spec.ts`. Se um teste estiver errado, escreva a dúvida na entrega; não afrouxe a asserção.

## Behavior (testes que provam)
- `tests/unit/corrida.spec.ts`, CS-1 a CS-14, cobrem B-1 a B-6, B-10, B-13 e B-14, com a conta de cada número escrita no comentário. CS-11 cobre a regra de não ler disco nem rede.
- `tests/e2e/tokenomics-lado-a-lado.spec.ts`, LA-1 a LA-8, cobrem B-1 a B-9 e B-11, B-12, B-14 e B-15 na tela, com a conta de cada número escrita no comentário.
- `tests/unit/tokenomics.spec.ts`, TK-12, cobre a chave `lado` na config e a fixture igual a ela.

Cobertura por eval (cada B-n tem pelo menos um `verifies`):
- B-1 a B-6, B-10, B-13 e B-14 → eval_1 (unidade). Tela: LA-1 a LA-4.
- B-7, B-8, B-9, B-11, B-12 e B-15 → eval_2 (tela).

## Bordas
- entrada: N = 0 não dá custo por tarefa nem NaN; H ausente deixa o prazo vazio com o motivo "sem horas" (eval_1: CS-6 e CS-9).
- legado: `times`, `cambio`, `fontes`, `fotos` e `equipe` continuam na config, e a chave nova não as troca (eval_1: TK-12 em tests/unit/tokenomics.spec.ts).
- colisao: um gerente a mais custa e não muda o prazo, porque o gerente não constrói (eval_1: CS-10).
- tempo: um dia corrido depois do período são 252 ÷ 365 de dia útil, e o mês tem 21 dias úteis da config, não 30 nem 22 (eval_1: CS-4b).
- falha: sem quem construa o prazo é vazio com o motivo "falta quem construa", não um prazo infinito; sem registro do risco, a factory diz "sem dado" (eval_1: CS-9; eval_2: LA-5).
- real: a conta não lê disco nem rede, e os testes usam dados inventados (eval_1: CS-11; eval_2: LA-1, com os números de DADOS_LADO).

## Rótulos
- N vezes

## Success Criteria

```bash
# eval_1: tipos (tsc) e a conta pura (corrida.spec.ts, um arquivo só) e a regressão TK-12 da config. Sem build, sem tela.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 90 npx tsc --noEmit 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/corrida.spec.ts --maxWorkers=2 2>&1 | tail -40 && timeout 20 npx vitest run tests/unit/tokenomics.spec.ts -t "TK-12" --maxWorkers=2 2>&1 | tail -40
}
# eval_2: as telas no servidor compilado, com os casos LA-1 a LA-8. Build antes e fora da trava; a trava só em volta do playwright.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-lado-a-lado.spec.ts -g "LA-[1-9] " 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-equipe.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-unidades.spec.ts -g "TE-1 |TH-1 |UN-" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (tsc) e a conta pura da comparação (corrida.spec.ts): equipes de 3, 8 e 20 contra a factory, faixa de vezes, régua do dia, termina, rampa, pontos, eixo e bordas; e a chave lado na config (TK-12)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-10, B-13, B-14]
    terminal: true
    expected_duration_sec: 110
  - id: eval_2
    description: "as telas (lado-a-lado, régua, cartões, equipe montada, 390 e 1272 px, escuro) no servidor compilado, com dados inventados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-11, B-12, B-14, B-15, B-16]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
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

## Rollback Plan
Apagar `src/lib/corrida.ts`, `src/components/tokenomics/corrida.tsx` e `src/components/tokenomics/risco.tsx`; tirar as duas seções `b6a` e `b6b` de `src/app/tokenomics/page.tsx`; tirar a chave `lado` de `config/tokenomics.json` e copiar de novo para `tests/fixtures/tokenomics-config.json`; tirar as classes de `src/components/tokenomics.css` e os textos de `src/i18n/tokenomics.json`. A página volta a mostrar o bloco da folha equipe-na-tela, sem comparação.

## Papéis
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Teo | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- copiar os números de A-8 e A-9 da spec (que são reais) para config, teste ou comentário
- escrever "superior" em texto, título ou aria-label
- trocar a rampa de 6 meses por uma reta de 6 meses sem o x − 3 depois, ou o mês de contratação por zero dias
- mostrar 174 mil, 61,6 mil ou qualquer número de tela escrito à mão, fora de `corrida.ts` ou da config
- arredondar o `aria-valuetext` ou a faixa de vezes antes da conta (arredonda só a tela, no fim)
- ligar a régua a `Math.round` no dia: o dia de término é o primeiro que chega a 1, e nele tem todas
- mexer em `tests/unit/corrida.spec.ts` ou em `tests/e2e/tokenomics-lado-a-lado.spec.ts` para passar

## Do-Not-Touch
- `src/lib/equipe.ts` (folha equipe-conta; esta folha só importa)
- `src/lib/tokenomics.ts`
- `src/server/tokenomics.ts`
- `src/server/risco.ts` (folha risco-medido, ainda não existe)
- `src/server/codigo.ts` (folha codigo-por-dia)
- `src/server/ingest-worker.ts` (folha codigo-por-dia)
- `src/lib/medidas.ts` (folha risco-medido)
- `src/components/tokenomics/equipe.tsx` (folha equipe-na-tela)
- `src/components/tokenomics/engenheiro.tsx` (folha equipe-na-tela)
- `src/components/tokenomics/como.tsx` (folha equipe-na-tela)
- `src/components/tokenomics/cena.tsx`
- `src/components/tokenomics/saiu.tsx`
- `src/components/tokenomics/autonomia.tsx`
- `src/components/tokenomics/onde.tsx`
- `tests/unit/equipe-conta.spec.ts` (congelado)
- `tests/unit/equipe-tela.spec.ts` (congelado)
- `tests/unit/tokenomics-equipe.spec.ts`
- `tests/unit/tokenomics-historia.spec.ts`
- `tests/e2e/tokenomics-equipe-tela.spec.ts` (congelado)
- `tests/e2e/app.ts` (harness)
- `tests/fixtures/tokenomics-amostra.html`
- `next-env.d.ts`

## Open Questions
- **Régua e prazo divergem em trabalho curto.** Com o anexo I, a régua chega a N em `x + 1` meses, e o prazo da tabela é `bruto × 12/11 + 4`. As duas contas batem só quando `x ≥ 6`, isto é, quando o bruto passa de 2,75 meses. Exemplo com dados inventados: a equipe de 8 com bruto de 0,47 mês tem prazo de 4,5 meses, mas a régua chega a N em 3,5. Os testes usam bruto acima de 2,75 e não pinam o caso. No período "desde 12/12" a conta fica na zona que bate; na semana, não. O produto segue o anexo I. Decisão pendente do coordenador.
- **Cartões com dado (R-22, A-10) ficam para a folha de risco medido.** Nesta folha, o lado da factory diz "sem dado" (B-11). A mediana, o p90, o p99 e a contagem saem de `src/lib/medidas.ts`, que a folha de risco cria.
- **Decisões nossas, sem pedido do dono, que o dono pode vetar:** (a) pontos: `ceil(N ÷ 400)` tarefas por ponto acima de 400; (b) eixo: próximo múltiplo acima da maior faixa, de 12 meses e de R$ 1 milhão; (c) "contratando" é o período até 1 mês de dias úteis; (d) o aviso de pouco para comparar vale abaixo de 10 tarefas; (e) o aria-valuetext tem o modelo da seção "Onde mexer".
- **Superfície de escrita.** São 15 caminhos (7 fora de `tests/`). Effort S foi pedido pelo coordenador, e `folha.py` aceita S. A tabela do compat dá até 2 caminhos para S. O coordenador decide se quebra a folha.
- **Tempo do typecheck.** O `tsc --noEmit` pode passar de 50 s. Se passar, o eval_1 cai por tempo, e a folha divide o typecheck.

## Ciclo anterior

- causa: os ciclos anteriores passaram o eval_1 e 50 dos 51 testes de tela; só o LA-8 falhou. Medido: em 390 px o input type="range" tem margem lateral de 2 px do navegador e, com width 100%, passa da caixa (scrollWidth 360, clientWidth 358).
- correcao: o código dos ciclos anteriores é posto na pasta no começo da tentativa. Acrescente margin: 0 na regra .tk .lado .regua input[type="range"] de src/components/tokenomics.css. Nada mais.
- skill: input range com width 100% precisa de margin 0.
