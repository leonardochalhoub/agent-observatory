---
id: T-20261222-agentes-lista-c2
title: "Aba Agentes: a lista (308, parte 2)"
titulo: "Lista de agentes (308)"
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
  - src/components/MaisPaginas.tsx
  - src/i18n/casca.json
  - src/lib/idioma.ts
  - src/server/respostas-worker.ts
creates_paths:
  - src/lib/agentes.ts
  - src/components/Agentes.tsx
  - src/components/agentes.css
  - src/app/agentes/page.tsx
  - src/i18n/agentes.json
source_note: "F18a agentes-lista"
created: 2026-12-25T06:34:39Z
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
accepted_at: 2026-12-25T07:53:29Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Yolanda
signed_off_at: 2026-12-25T07:44:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d6d5426560ad3b832ea36611cea2995415966433e131e4c83aa7241cd340d498
accepted_tier: 1
accepted_attempt_id: fd225c8f-6d43-417e-b3ad-6bf54c294040
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d6d5426560ad3b832ea36611cea2995415966433e131e4c83aa7241cd340d498
acceptance_record_digest: sha256:cdb6cab2e809bba47f5d821de568fbda01be1c74885f4787a98817551aac163c
---
Papel: worker Lina | especialista-telas; leia a definição dela e atue como tal.

# A lista de agentes na aba Agentes (308, parte 2)

## Pedido do dono
eu quero em algum lugar ter um ranking de agentes, com dados diversos. pode ficar numa aba dentro de ... junto de Performance e Ingestão. Quero saber quais agentes temos, lista ordenada com filtro que pegue até metadados. Quero saber quais papéis são mais chamados, ranking de supervisor com especialista tal, ranking de worker especialista tal , tokens processados, modelos usados, temperaturas, custos. tudo sobre nossos agentes

(dono, 24/12, perto das 21h20, chat do Professor.)

Esta folha é a lista: o menu, a página `/agentes`, a linha-resumo, a tabela com ordem e busca, os filtros de factory e período, o ao vivo e os três idiomas. Os três rankings e o detalhe do agente são a parte 3 (`agentes-rankings`), e só serão escritos depois do pedido do dono.

## Dependência
Depende da conta por agente (`agentes-conta`, em aceitação): `src/server/agentes.ts` e `src/app/api/agentes/route.ts` precisam estar no `painel-v1` quando a folha for assinada. Os testes desta folha não dependem dela em tempo de execução: a e2e troca `/api/agentes` por dados inventados (`page.route`), e a unitária só importa o tipo `LinhaDoAgente`. O `tsc` (eval_1), porém, só passa com a conta no `painel-v1`.

## Behavior
- **B-1** — O botão dos três pontos lista três cartões, nesta ordem: Desempenho, Ingestão e Agentes. Agentes abre `/agentes`. O rótulo do botão vira "Mais páginas: Desempenho, Ingestão e Agentes" (e "{pagina}. Mais páginas: Desempenho, Ingestão e Agentes" nas páginas de dentro). A frase do cartão é "Quem são, quanto trabalham e quanto custam." [pedido: "junto de Performance e Ingestão"]
- **B-2** — `/agentes` tem o título "Agentes", o controle de factory do topo (o `FactoryNoTopo` que as outras abas já usam, com `?factory=`) e os botões de período do FinOps (Dia, Semana, Mês, 6 meses, e o intervalo com De e Até). O padrão é Mês. A página lê `GET /api/agentes` com `period`, `from`, `to` e `factory`. Erro do servidor mostra a falha com nova tentativa, nunca uma lista vazia nem zero [pedido: "tudo sobre nossos agentes"]
- **B-3** — A linha-resumo diz: "N agentes · N chamados · N nunca chamados · N execuções sem especialidade". Os agentes são as linhas com especialidade; as execuções sem especialidade são a soma das chamadas das linhas `semEspecialidade`. As contagens usam as chaves de plural de `agentes.json`. [pedido: "Quero saber quais agentes temos"]
- **B-4** — Uma linha por especialidade e papel, incluindo o catálogo que nunca foi chamado (chamadas 0, zero provado; D1). O papel vem em maiúsculas com o nome da Factory (SUPERVISOR, WORKER, SUB-WORKER, AGENTE, JUIZ). Papel nulo mostra "sem dado". [pedido: "quais papéis são mais chamados"]
- **B-5** — Colunas, nesta ordem: Agente (especialidade, num botão no cabeçalho da linha, que abre o detalhe na parte 3; abaixo, papel · catálogo de origem, "sem dado" se nulo); Chamadas (número, e abaixo "N tarefas"); Tokens (total; abaixo, "entrada · saída · cache", com cache = escrita curta + escrita longa + leitura); Custo (`usd(nanoUsd, semPreco)` de `format.ts`, "≈ US$ …", com "parcial (N sem dado)" quando há chamada sem preço; abaixo, "equivalente em API, não cobrança"); Modelos (nome do modelo em negrito, e abaixo as temperaturas); Tempo mediano (mediana em minutos com `minutos` de `format.ts`, tempo em segundos ÷ 60); Última vez (`dataCurta`). [pedido: "tokens processados"]
- **B-6** — Estado vazio. Quando a linha tem chamadas 0 (nunca chamado), Tokens, Custo, Modelos, Temperaturas, Tempo e Última vez mostram "nunca chamado"; Chamadas mostra 0. Quando tem chamadas e o valor é nulo, mostra "sem dado". Nunca mostra zero nem traço no lugar de falta. [pedido: "custos"]
- **B-7** — Tempo: com 10 casos ou mais, mostra a mediana e abaixo "p90 … · p99 … · N casos"; com 2 a 9 casos, mostra a mediana e abaixo "maior … · N casos", sem p90 nem p99; com 1 caso, "maior … · 1 caso". A mediana vem sempre primeiro. Singular e plural pelas chaves "{n} caso" e "{n} casos". [pedido: "tudo sobre nossos agentes"] (regra dos números do dono, 24/12 19h30)
- **B-8** — Ordem: o cabeçalho clicável (Agente, Chamadas, Tokens, Custo, Modelos, Tempo mediano, Última vez) e o seletor "Ordenar por" (todos os campos de `CAMPOS`: nome, papel, catálogo, chamadas, tarefas, tokens, entrada, saída, cache, custo, modelos, temperaturas, mediana, p90, p99, casos, última vez). Um campo novo começa em "maior primeiro" nos números e em "A a Z" nos textos; o segundo clique no mesmo campo inverte o sentido. Valor nulo fica sempre no fim, nos dois sentidos. Empate, nos dois sentidos, segue a ordem do servidor: chamadas maior primeiro; nomeados antes; depois especialidade e papel; nunca chamado por último. É a ordem da lista `LINHAS` que a conta devolve. [pedido: "lista ordenada com filtro"] (R-4; A-3)
- **B-9** — As linhas `semEspecialidade` ficam ao fim da tabela, depois de uma linha grossa, uma por papel, com "⚠ sem especialidade" e "falha de registro". Não entram na ordem dos agentes nem na contagem de agentes; entram no total de custo e de tokens (B-15). Recolhida a lista, não aparecem (B-14). (D4; R-8) [pedido: "tudo sobre nossos agentes"]
- **B-10** — Busca "Buscar" (campo type search): enquanto digita (evento de entrada, sem enviar), mostra só as linhas em que todas as palavras aparecem, sem acento e sem caixa, em: especialidade, papel, catálogo, modelo, temperatura, factory, projeto, número e título de tarefa; a linha sem especialidade casa com "sem especialidade". A contagem diz "N de M agentes". Sem resultado: "Nenhum agente com esse texto.". (R-5; A-3) [pedido: "filtro que pegue até metadados"]
- **B-11** — Ao vivo: a página usa a mesma pílula "ao vivo" das outras abas (`AoVivo`, com Pausar e Retomar), e o dado vem por `useBusca(url, versaoAoVivo)` de `data.ts`, como em Desempenho e Tarefas. Pausada, a página não busca. Com o ponteiro ou o foco dentro da lista, a atualização espera: não troca a ordem nem as linhas, e aplica quando eles saem. (R-10) [pedido: "com dados diversos"]
- **B-12** — Três idiomas: todo texto de tela sai de `src/i18n` (chaves novas em `agentes.json`, e as frases do menu em `casca.json`); números pelas funções de `format.ts` (`int`, `usd`, `minutos`, `dataCurta`, `contagem`); o papel em maiúsculas nos três idiomas; o modelo em negrito. Texto só em português não passa no teste de idioma. (D6; R-10) [pedido: "tudo sobre nossos agentes"]
- **B-13** — Larguras: a 390 a lista vira cartões (`li.cartao-agente`, um por linha), com as mesmas informações (nome, papel · catálogo, chamadas, tokens, custo, modelos, tempo e última vez) e "nunca chamado" nos casos de zero; de 601 a 984 a tabela tem seis colunas e a última vez vai abaixo do custo; a partir de 985, sete colunas. (A-7) [pedido: "tudo sobre nossos agentes"]
- **B-14** — Começo da página: a 1272 × 649 o título, os filtros, a linha-resumo, a busca e as primeiras quatro linhas cabem sem rolar a página. A lista começa com quatro linhas de agentes; "Ver a lista inteira (N)" mostra todas e "Recolher" volta às quatro. Recolhida, não mostra a linha sem especialidade (B-9). Ao digitar na busca, a lista abre inteira. O cabeçalho da tabela fica fixo ao rolar a caixa. (A-7) [pedido: "lista ordenada"]
- **B-15** — Total: com a lista aberta, uma linha diz o total das linhas mostradas: chamadas, tokens e custo, somados de todas as linhas da conta (inclusive a sem especialidade); chamada sem preço fica fora do custo e é contada à parte ("N sem dado de custo fora da soma"). Mesmo período e mesma factory do FinOps dão o mesmo número: conferido na prévia, depois do merge. (R-9; A-6) [pedido: "custos"]
- **B-16** — Rota na linha à parte: `GET /api/agentes` está em `ROTAS` de `src/server/respostas-worker.ts` (`["/api/agentes", agentes]`, com `import { GET as agentes } from "@/app/api/agentes/route"`). Toda rota de `src/app/api` que passa a Request para `reply` está em `ROTAS` (RW-1). Sem a linha, a rota responde 500 no servidor e a página não carrega [pedido: "tudo sobre nossos agentes"]

## Context
- Dados: `LinhaDoAgente`, `TokensDaLinha` e `Apoio` de `src/server/agentes.ts` (conta). A tela importa só o tipo (`import type`); nenhum código do servidor entra no cliente.
- Rota: `GET /api/agentes?period&from&to&factory` → `{ rows, catalogoLido }` (`src/app/api/agentes/route.ts`, conta). Período que não existe é 400.
- Medida do tempo: `Medida` de `src/lib/medidas.ts` (segundos; `p90` e `p99` são `null` com menos de 10 casos).
- Formatação: `int`, `usd`, `minutos`, `dataCurta`, `contagem`, `numero` em `src/components/format.ts`. Nenhum formato novo.
- Ao vivo: `AoVivo` (`src/components/AoVivo.tsx`), `useBusca` e `useLiveCalmo` (`src/components/data.ts`).
- Factory: `useFactory()` e `enderecoDaFactory` (`src/components/FactoryNoTopo.tsx`), já no layout.
- Período: os botões e os rótulos do FinOps (`src/components/Finops.tsx`); as chaves "Período", "Dia", "Semana", "Mês", "6 meses", "Filtros", "De", "Até" já estão em `principal.json` e `finops.json` e são reusadas (não entram em `agentes.json`).
- Textos já existentes reusados: "Agentes", "Chamadas", "Tarefas", "Tokens", "Custo", "Papel", "Buscar", "Recolher", "Factory", "sem dado", "Filtros". Só o que falta entra em `agentes.json`.
- O componente de tela usa `"use client"` como os outros, e a página `src/app/agentes/page.tsx` só o monta (como `src/app/finops/page.tsx`).

## Ciclo anterior

- causa: quatro erros do teste da tela e a rota fora do ROTAS
- correcao: testes corrigidos; código do c1 volta por repor-patch
- skill: task-spec

## Goal
Quem abre `/agentes` vê quais agentes existem, quantas vezes cada um foi chamado, o que consome e quanto custa (com o estado quando falta dado), e acha qualquer um digitando um pedaço do que sabe, nos três idiomas e nas três larguras.

## Mensagens esperadas na base (`origin/painel-v1` de hoje, com os testes desta folha)
- `tests/unit/agentes-lista.spec.ts`: cai no import de `src/lib/agentes` (módulo não existe). Os 10 casos caem com essa mesma razão.
- `tests/unit/idioma.spec.ts` e `tests/unit/idioma-principal.spec.ts`: ID-1 cai porque `tests/fixtures/idioma/agentes.json` e o texto novo de `casca.json` não existem no `src/i18n` de hoje.
- `tests/unit/respostas-rotas.spec.ts`: RW-1 cai com `expected ['/api/agentes'] to deeply equal []` (a rota existe e chama `reply` com a Request, mas não está em `ROTAS`); RW-2 passa. Conferido contra `origin/painel-v1` em 25/12.
- `tests/e2e/agentes-lista.spec.ts`: LS-1 a LS-7 caem porque `/agentes` não existe (404).
- `tests/e2e/menu-da-barra.spec.ts`, `menu-390.spec.ts`, `casca.spec.ts` (C7), `visual-geral.spec.ts` (V3) e `barra-e-menu.spec.ts` (A-5): caem no rótulo novo e na contagem de três cartões.

## Rótulos
Chaves novas em `src/i18n/agentes.json` (exatamente as da fixture `tests/fixtures/idioma/agentes.json`; não crie outras sem pedir):
"nunca chamado", "Modelos", "Temperaturas", "Catálogo", "Última vez", "Tempo mediano", "Ordenar por", "Maior primeiro", "Menor primeiro", "A a Z", "Z a A", "Ver a lista inteira ({n})", "Nenhum agente com esse texto.", "{n} agente", "{n} agentes", "{n} chamado", "{n} chamados", "{n} nunca chamado", "{n} nunca chamados", "{n} execução sem especialidade", "{n} execuções sem especialidade", "{n} de {total} agentes", "Total das linhas mostradas: {chamadas} chamadas · {tokens} tokens · {custo}", "{n} sem dado de custo fora da soma", "⚠ sem especialidade", "falha de registro", "equivalente em API, não cobrança", "entrada · saída · cache", "Lista de agentes", "nome, modelo, tarefa…", "{n} tarefa", "{n} tarefas", "{n} caso", "{n} casos", "maior", "p90", "p99".
Em `src/i18n/casca.json`: "Mais páginas: Desempenho, Ingestão e Agentes", "{pagina}. Mais páginas: Desempenho, Ingestão e Agentes" e "Quem são, quanto trabalham e quanto custam." (as duas primeiras substituem as chaves "… Desempenho e Ingestão"; a frase é nova). "Agentes" já está em `principal.json`: não repita.
Papel: MAIÚSCULAS iguais nos três idiomas (são nomes da Factory; decisão desta folha, D6).

## Bordas
- entrada: linha sem especialidade, chamada sem preço e nunca chamado (eval_1: AL-7 e AL-8; eval_2: LS-2)
- legado: a busca pelo nome antigo do menu deixa de existir; `?factory=` inválido não derruba a página (eval_2: LS-1 e menu-da-barra A-7)
- colisao: a atualização ao vivo chega com a ordem e a busca já escolhidas; a lista só troca quando o ponteiro e o foco saem dela (eval_2: LS-4)
- tempo: 1, 4 e 66 casos dão as três formas de B-7 (eval_1: AL-8; eval_2: LS-2)
- falha: erro do servidor mostra a falha com nova tentativa, sem linha, sem zero (eval_2: LS-7)
- real: n/a — a soma de custo e tokens contra o FinOps do mesmo período é conferida na prévia, depois do merge, com cópia do banco; esta folha só prova com dados inventados (B-15)

## Onde mexer (arquivo e função)
1. `src/lib/agentes.ts` (novo): `CAMPOS` (a lista de campos de B-8), `ordena(linhas, campo, sentido)` (nulo no fim, empate pela ordem de entrada), `filtra(linhas, termo)` (palavras que todas casam, sem acento e sem caixa), `separa(linhas)` → `{ agentes, semEspecialidade }`, `tokensTotal(tokens)` (soma ou `null`), `exibe(linha, campo)` → `"nunca" | "sem" | "valor"`, `rotuloPapel(papel)` (maiúsculas ou `null`). Só importa o tipo de `src/server/agentes.ts`.
2. `src/components/Agentes.tsx` (novo): a página, com a tabela, os cartões a 390, a busca, a ordem, o total e o ao vivo (B-2 a B-15).
3. `src/components/agentes.css` (novo): só `var(--color-...)`, sem cor fixa (V5). Larguras de B-13 e B-14.
4. `src/app/agentes/page.tsx` (novo): `export default function Page() { return <Agentes />; }`, como `src/app/finops/page.tsx`.
5. `src/components/MaisPaginas.tsx` (muda): acrescenta Agentes em `PAGINAS` (href `/agentes`, frase "Quem são, quanto trabalham e quanto custam.", os traços do ícone de pessoas), e troca os dois rótulos "… Desempenho e Ingestão" para "… Desempenho, Ingestão e Agentes". `abaDe` em `ThemeButton.tsx` já lê `PAGINAS`: nada a mudar lá.
6. `src/i18n/agentes.json` (novo): as chaves de "Rótulos", com os mesmos valores da fixture.
7. `src/i18n/casca.json` (muda): as três chaves de "Rótulos" de casca (troca duas e acrescenta uma).
8. `src/lib/idioma.ts` (muda): importa `agentes.json` e o espalha em `TEXTOS`, como as outras tabelas.
9. `src/server/respostas-worker.ts` (muda): acrescenta `["/api/agentes", agentes]` ao mapa `ROTAS`, com `import { GET as agentes } from "@/app/api/agentes/route";` na ordem alfabética dos imports. Nada mais nesse arquivo (B-16; RW-1).

## Armadilhas
- Não crie chave nova que já exista (`Agentes`, `Chamadas`, `Tokens`, `Custo`, `Papel`, `Buscar`, `Recolher`, `sem dado`, `Dia`, `Mês`…): o teste de idioma acusa a repetição. Procure com `grep -rn '"<chave>"' src/i18n` antes de criar.
- Nada de zero no lugar de dado: tokens, custo, modelos, temperaturas, tempo e última vez de linha sem chamada são "nunca chamado"; de linha com chamada e valor nulo, "sem dado" (B-6).
- A ordem de empate é a do servidor, não a ordem alfabética (B-8). O teste AL-2 pega quem ordena só pelo campo.
- Números: `usd()` e `int()` vêm de `format.ts`; não escreva `toFixed` nem `toLocaleString` na mão.
- A busca não reordena a lista pelo texto: só filtra (B-10).
- Cor: só token (`var(--color-warn)` para o aviso, `var(--color-muted)` para o texto secundário). Nenhum hex em `.tsx` ou `.ts` (V5).
- Texto novo só em `src/i18n`: `src/components/Agentes.tsx` não pode ter frase em português solta (teste de idioma).

## Success Criteria

```bash
# eval_1: tipos e as funções puras da lista (unidade), com os testes de idioma e de estática; até 2 min no total (80 s de tipos, 40 s de unidade)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 && timeout 80 npm run typecheck 2>&1 | tail -40 && timeout 40 npx vitest run tests/unit/agentes-lista.spec.ts tests/unit/respostas-rotas.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: a tela e o menu no navegador, com o site já compilado (a compilação vem antes e fora da trava de telas); casos com -g; navegador até 3 min no total; a troca do rótulo do menu mexe no arquivo inteiro de menu-da-barra, por isso o tempo passa do teto (motivo escrito aqui)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && timeout 600 npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agentes-lista.spec.ts tests/e2e/menu-da-barra.spec.ts tests/e2e/menu-390.spec.ts tests/e2e/casca.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/barra-e-menu.spec.ts -g "LS-|A-1:|A-2:|A-4:|A-6:|BORDA colisao|BORDA tempo|C7:|V3:" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a lista pura (ordem com empate e nulo no fim, busca, separação dos sem especialidade, tokens, nunca chamado e sem dado, papel, data) e os testes de idioma e estáticos (unidade e tipos)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-12, B-16]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a tela e o menu no navegador: menu com três cartões, linha-resumo e linhas com a conta, ordem e busca, ao vivo com pausa, três idiomas, larguras de 1272, 984 e 390, erro do servidor"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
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
- `src/server/agentes.ts` e `src/app/api/agentes/route.ts` (são da conta, `agentes-conta`)
- `src/lib/medidas.ts` e `src/server/contas-tarefas.ts` (parte 1a, já no `painel-v1`)
- `src/components/format.ts` e `src/components/data.ts` (reusados, sem mudança)
- `src/components/AoVivo.tsx` e `src/components/FactoryNoTopo.tsx` (reusados)
- `src/components/ThemeButton.tsx` e `src/app/layout.tsx`
- `src/components/Finops.tsx` e `src/app/finops/page.tsx`
- `src/i18n/principal.json`, `src/i18n/finops.json` e `src/i18n/listas.json` (chaves reusadas; não edite)
- `src/server/papeis.ts` e `src/server/metrics.ts`
- `config/prices.json` e `config/observatory.json`
- `tests/` (os testes entram no commit da supervisora, antes da assinatura)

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
