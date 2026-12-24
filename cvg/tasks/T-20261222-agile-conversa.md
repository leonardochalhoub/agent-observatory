---
id: T-20261222-agile-conversa
title: "A conversa inteira de cada tarefa do Orca fica guardada no painel"
titulo: "Guardar no painel a conversa inteira de cada tarefa"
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
  - src/server/db.ts
  - src/server/adapters/orca.ts
  - src/server/watch.ts
  - src/app/api/ingest/route.ts
  - src/components/Ingest.tsx
  - src/lib/idioma.ts
creates_paths:
  - src/server/agile/conversas.ts
  - src/app/api/agile/historias/[n]/route.ts
  - src/i18n/agile.json
  - tests/unit/conversas.spec.ts
  - tests/unit/conversas-fixture.ts
  - tests/e2e/ingestao-conversas.spec.ts
source_note: "F18a agile-conversa"
created: 2026-12-24T04:30:11Z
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
accepted_at: 2026-12-24T04:47:23Z
evidence_refs: []

tests:
  paths:
    - tests/unit/conversas.spec.ts
    - tests/unit/conversas-fixture.ts
    - tests/e2e/ingestao-conversas.spec.ts
signed_off: true
signed_off_by: dono:item-249:e3433
signed_off_at: 2026-12-24T04:31:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a82144c9a954452703e3b801109b9280b081aaeb106c240d46120f8777ad83f8
accepted_tier: 1
accepted_attempt_id: 2ec82d15-097d-4e5a-a050-23a32edbbf9e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a82144c9a954452703e3b801109b9280b081aaeb106c240d46120f8777ad83f8
acceptance_record_digest: sha256:1243fd3c13b801bfe9033c66d78f42b509b99d7518356733c44b784482fc005c
---
Papel: worker Davi | especialista-dados-ts; leia a definição dela e atue como tal.

# A conversa inteira de cada tarefa do Orca fica guardada no painel

## Pedido do dono
"eu quero uma outra coisa. factory do observatory. Toda Tarefa PRECISA ter uma visão Exatamente como no Jira. Nome da tarefa, seus comentários, story points. Precisamos criar uma aba de Agile, onde seja possível ter essa visão de Product Management. Nesta aba podem existir Épicos, e dentro dos épicos, histórias. Quero isso bem completo" (23/12). Depois: "Comentários podem ser adicionados".

O dono aprovou a spec da aba em 23/12, às 18h34. Esta é a primeira das oito tarefas da aba: traz os dados. As telas vêm nas próximas.

## Behavior
- **B-1** — A conversa inteira de cada tarefa do Orca entra no banco do painel: quem criou, os comentários, as perguntas, as mudanças de situação, as edições e as ligações, também além dos 50 acontecimentos que o Orca entrega por vez. A tarefa mexida há menos tempo entra primeiro [pedido: "Nome da tarefa, seus comentários, story points"]
- **B-2** — Depois da primeira vez, só entra o que é novo. Tarefa sem novidade não gera nenhum pedido ao Orca; com novidade, o pedido parte de onde a cópia parou. O comentário novo chega em segundos, avisa a tela, e esta leitura nunca segura a leitura das tarefas [pedido: "Quero isso bem completo"]
- **B-3** — Se o Orca falha no meio, o que já chegou fica, as outras tarefas entram e a volta seguinte continua dali, sem repetir. Na terceira falha da mesma volta ela para. O log leva só a contagem e o código do erro [pedido: "Quero isso bem completo"]
- **B-4** — Segredo escrito num comentário não entra no banco: passa antes pela mesma limpeza do resto do painel [pedido: "seus comentários"]
- **B-5** — `GET /api/agile/historias/<n>` devolve a tarefa com a conversa pronta para a tela: autor, hora, pergunta com as opções e a escolhida, situação, edição e ligação. Número que o Orca nunca mostrou dá 404; o que não é número dá 400 [pedido: "Toda Tarefa PRECISA ter uma visão Exatamente como no Jira"]
- **B-6** — O banco passa à versão 8 com uma tabela nova, comentada em português coluna por coluna. Nada do que já existe muda, e nenhuma fonte é relida [pedido: "Quero isso bem completo"]
- **B-7** — A página de Ingestão ganha um cartão que diz quantos comentários e quantas tarefas já estão no painel e, durante a leitura, até onde ela foi, em português, espanhol e inglês, com o número no padrão de cada um. Sem tarefa do Orca, o cartão não aparece [pedido: "seus comentários"]

## Onde mexer (arquivo e função)
1. `src/server/db.ts`: no fim de `SCHEMA`, exatamente esta tabela; `VERSION` passa a 8, com um comentário dizendo que a versão 8 é esta tabela e que nada do que já existe muda. Nada mais neste arquivo.

```sql
CREATE TABLE IF NOT EXISTS item_evento (
  -- Cada acontecimento de uma tarefa do Orca: criada, comentada, mudou de situação, editada, ligada. Cópia só para leitura; o original fica no Orca.
  item TEXT NOT NULL, -- uid da tarefa no Orca; é o que a identifica, porque o número é só o que se vê
  numero INTEGER NOT NULL, -- número da tarefa, o mesmo que o dono vê (249)
  evento TEXT NOT NULL, -- identificador do acontecimento no Orca (e3263), único entre todas as tarefas
  ordem INTEGER NOT NULL, -- a parte numérica do identificador, que cresce com o tempo: ordena sem comparar texto
  em TEXT NOT NULL, -- quando aconteceu, em UTC, no formato ISO 8601
  tipo TEXT NOT NULL, -- made, commented, status, edited, linked ou wait_ended, como o Orca escreve
  quem TEXT NOT NULL, -- quem fez: owner (o dono), orca (o sistema) ou o id do bot
  dados TEXT NOT NULL, -- o conteúdo em JSON, já sem segredos; pode ter dado pessoal, por isso nunca sai do computador
  PRIMARY KEY (item, evento)
);
```

2. `src/server/adapters/orca.ts`:
   - `OrcaItem` ganha quatro campos opcionais, preenchidos em `itemDoOrca`: `prontoQuando` (`doneMeans`), `notaFinal` (`closeNote`), `ultimoEvento` (`lastEventId`), os três `string | null`, e `prs: PrDoOrca[]`, dos links `kind: "pr"`.
   - `export interface PrDoOrca { ref: string; numero: number; titulo: string | null; estado: string | null; url: string | null }` e `export function prDoOrca(v: unknown): PrDoOrca | undefined`: lê o objeto `pr` de um link (`ref`, `number`, `title`, `state`, `url`). Sem `ref` ou sem `number` inteiro não é pull request. `url` só quando começa com `http://` ou `https://`; outro endereço vira `null`.
   - `OrcaState` ganha `bots?: Record<string, string>` (id do bot → nome), que `readOrca` preenche com o `bot list` que já faz. Em `mergeOrca`, o bot que o Orca não mostra mais continua, com o nome antigo; e a chave `bots` só existe quando há algum.
   - A leitura do histórico de situações (`historicoDoItem`, `comHistorico`, `conservaHistorico`), que a leitura completa já faz para a aba Desempenho, fica como está: não a mude nem a reaproveite aqui.
   - `export function ordemDoEvento(id: unknown): number | undefined`: `e3263` dá 3263; qualquer outro formato, ou mais de 15 dígitos, dá `undefined`.
   - `export interface EventoDoOrca { id: string; ordem: number; em: string; tipo: string; quem: string; dados: Record<string, unknown> }` e `export async function acontecimentosDoItem(bin: string, numero: number, depois?: string): Promise<{ uid: string | undefined; eventos: EventoDoOrca[]; proximo: string | undefined }>`: roda `bot item show <numero> --json`, mais `--after <depois>` quando ele vem, pelo mesmo `run` das outras leituras. A resposta traz `item`, `events` (`id`, `at` em milissegundos, `kind`, `actor`, `data`) e, se há mais, `nextCursor`. `quem` é o `botId` quando `actor.kind` é `bot`, senão o próprio `actor.kind`. Acontecimento sem id, hora ou tipo é pulado.

3. `src/server/agile/conversas.ts` (novo). Exporta quatro coisas:
   - `lerConversas(db: Db, bin: string, parou?: () => boolean): Promise<boolean>`: lê o que falta e devolve se entrou algo novo. A lista de tarefas vem de `meta.orca` (`items`). Falta ler a tarefa que não está `gone`, tem `ultimoEvento` e cuja `ordem` é maior que a maior já guardada. Uma por vez, da maior `updatedAt` para a menor. Cada página entra numa transação só dela, com `INSERT OR IGNORE`, e os `dados` passam por `redactJson`. O próximo pedido usa o `nextCursor`; se ele não avança, a tarefa acaba ali. Resposta com `uid` de outra tarefa é falha e nada dela entra. Com três falhas na volta, para. No fim, havendo falha, uma linha: `leitura das conversas: N não lidas (<código>); a próxima leitura tenta de novo`. Se o Orca anuncia um acontecimento e não o entrega, a tarefa não é pedida de novo a cada volta: só quando ele anunciar outro, ou depois de o painel reiniciar.
   - `resumoDasConversas(db: Db): { tarefas: number; comentarios: number; faltam: number }`: as tarefas que não estão `gone` e têm `ultimoEvento`; os comentários guardados; e quantas dessas tarefas ainda não estão completas.
   - `historia(db: Db, numero: number): Historia | null`: a tarefa com a conversa, na ordem de `ordem`; `null` quando o Orca nunca mostrou esse número.
   - os tipos, exatamente estes:

```ts
export interface Autor { tipo: "dono" | "orca" | "bot"; nome: string | null } // nome só no bot; null quando ninguém sabe mais quem é
export interface Pergunta { texto: string; opcoes: string[]; escolhida: number | null } // posição da opção escolhida; null sem resposta ou com resposta livre
interface Base { id: string; em: string; autor: Autor } // id é o do Orca (e3263)
export type Acontecimento =
  | (Base & { tipo: "criada"; estado: string | null })
  | (Base & { tipo: "comentario"; texto: string; perguntas: Pergunta[]; responde: { id: string; perguntas: string[] } | null; imagens: number })
  | (Base & { tipo: "situacao"; de: string | null; para: string | null; nota: string | null })
  | (Base & { tipo: "edicao"; campo: "titulo" | "descricao" | "pronto_quando"; de: string | null; para: string | null })
  | (Base & { tipo: "ligacao"; alvo: "execucao" | "pr"; ref: string; titulo: string | null });
export interface Historia {
  numero: number; titulo: string; descricao: string | null; prontoQuando: string | null; estado: string | null; bot: string;
  criadaEm: string | null; comecouEm: string | null; atualizadaEm: string | null; terminadaEm: string | null; // comecouEm: a primeira vez em andamento
  notaFinal: string | null; pergunta: OrcaItem["pergunta"]; espera: OrcaItem["espera"];
  prs: PrDoOrca[]; // os da tarefa e os de cada despacho dela, cada ref uma vez
  conversa: { completa: boolean; comentarios: number; doDono: number; acontecimentos: Acontecimento[] }; // completa: a cópia vai até o ultimoEvento
}
```

   Como cada `kind` do Orca vira acontecimento, em `historia`:
   - `made`: `criada`, com `data.status`.
   - `status`: `situacao`, com `data.from`, `data.to` e `data.note`.
   - `commented`: `comentario`, com `data.text` e o tamanho de `data.images`. Com `data.ask`, as perguntas são `ask.questions` (`prompt` e `options[].label`), e o `texto` é `ask.context`, porque `data.text` só repete as perguntas. Com `data.answers` (o id do comentário que perguntou), `responde` traz esse id e o texto das perguntas, e a pergunta lá atrás ganha a `escolhida`: a resposta tem uma linha `<pergunta> → <opção>` para cada uma, ou, quando a pergunta é uma só, pode ser a resposta inteira igual à opção. A comparação é da linha inteira: "Sim" não vale para "Sim, amanhã".
   - `edited`: uma `edicao` para cada campo de `data.fields` que é `title`, `description` ou `doneMeans`, nesta ordem. `de` e `para` só no título; nos outros dois, `null`, porque os textos são longos.
   - `linked`: uma `ligacao` para cada texto de `data.links` que começa com `dispatch:` ou `pr:`. O `titulo` é o do despacho (por `ref` ou `latest`) ou o do pull request, e `null` quando não se conhece.
   - `wait_ended`, automação e qualquer tipo novo ficam só na cópia, sem aparecer na história.
   - Autor: `owner` é o dono, `orca` é o Orca, e o resto é um bot, com o nome tirado de `meta.orca.bots`.

4. `src/server/watch.ts`: a leitura das conversas é uma tarefa à parte, chamada depois de cada leitura completa e de cada leitura leve do Orca, sem que nenhuma das duas espere por ela. Só uma volta por vez; se for chamada durante uma volta, faz mais uma no fim. Chama `changed([])` quando entrou algo. Uma falha vira uma linha no log, só com o código, e nunca derruba os laços. Atualize o comentário que explica os laços.
5. `src/app/api/agile/historias/[n]/route.ts` (novo): como `src/app/api/tarefas/[n]/route.ts`. `n` com 1 a 15 dígitos; o resto é `badRequest()`.
6. `src/app/api/ingest/route.ts`: a resposta de `ingestStatus` ganha `conversas`, com o `resumoDasConversas`. Não mexa em `metrics.ts`.
7. `src/components/Ingest.tsx`: um cartão `<section className="card" data-testid="ingest-conversas">` entre `ingest-kpis` e `ingest-problemas`, com `<h2>Conversas das tarefas</h2>`, a frase `1.102 comentários em 251 tarefas do Orca.` e, só quando falta alguma, um segundo parágrafo `muted`: `Lendo agora: 239 de 251 tarefas.` Singular quando é um só. Números com `int()`. O componente da página chama `useIdioma()`, para o cartão trocar de língua na hora. O resto da página continua como está: ela é traduzida em outra tarefa.
8. `src/i18n/agile.json` (novo), exatamente este, e somado a `TEXTOS` em `src/lib/idioma.ts` (só o `import` e a soma):

```json
{
  "Conversas das tarefas": ["Conversaciones de las tareas", "Task conversations"],
  "{comentarios} em {tarefas} do Orca.": ["{comentarios} en {tarefas} de Orca.", "{comentarios} in {tarefas} from Orca."],
  "Lendo agora: {n} de {total}.": ["Leyendo ahora: {n} de {total}.", "Reading now: {n} of {total}."],
  "1 comentário": ["1 comentario", "1 comment"],
  "{n} comentários": ["{n} comentarios", "{n} comments"],
  "1 tarefa": ["1 tarea", "1 task"],
  "{n} tarefas": ["{n} tareas", "{n} tasks"]
}
```

## Armadilhas
- A leitura das conversas **não** entra em `ingestAll` nem na leitura leve: as tarefas não podem esperar por ela, e um teste antigo (`tests/integration/orca.spec.ts`) lista os comandos que as duas podem chamar.
- Cada `bot item show` é um processo de cerca de 110 MB: um por vez, nunca em paralelo.
- O número da tarefa e o cursor vão ao Orca como argumentos separados, sem shell.
- Nada de caminho, texto de comentário ou mensagem do erro no `console.error`: o log do painel é lido por outros.
- `raw.exec("BEGIN IMMEDIATE")` e `COMMIT` são síncronos: nenhum `await` entre um e outro.
- O teste ao vivo mede que a situação da tarefa chega **enquanto** as conversas ainda são lidas: um `await` no lugar errado o deixa vermelho.
- Não escreva em `~/.local/share`, não chame o Orca de verdade e não mude teste nenhum.

## Context
Os testes já estão no repositório: `tests/unit/conversas.spec.ts` (CV-1 a CV-12), com um `orca` de mentira em `tests/unit/conversas-fixture.ts`, e `tests/e2e/ingestao-conversas.spec.ts` (CI-1 a CI-3). Toda a fixture é inventada.

## Goal
Abrir qualquer tarefa no painel e ler a história dela inteira, na ordem, com quem disse o quê, sem voltar ao Orca.

## Mensagens esperadas na base (medidas em 23/12)
- `npm run typecheck`: `Cannot find module '../../src/server/agile/conversas'` e sete `implicitly has an 'any' type`, todos em `tests/unit/conversas.spec.ts`. Somem quando o arquivo novo existe com os tipos deste contrato.
- CV-1 a CV-9 e CV-12: `src/server/agile/conversas.ts existe: expected null not to be null`.
- CV-10: `expected { user_version: 7 } to deeply equal { user_version: 8 }`; CV-11, depois de 20 s: `as conversas começam depois das tarefas: expected false to be true`.
- CI-1, CI-2 e CI-3 (previstas; quem prova é o `bind`): `element(s) not found` em `getByTestId('ingest-conversas')`, no `toBeVisible` do título, no `toContainText` e no `toHaveText`. O cartão ainda não existe na página.

## Rótulos
- texto novo: "Conversas das tarefas", "comentários", "Lendo agora"

## Bordas
- entrada: número que não é número na rota, acontecimento sem id ou hora, endereço que não é http (tests/unit/conversas.spec.ts, eval_1)
- legado: banco da versão 7 com dados abre na 8 sem perder nem reler nada; Orca antigo sem último acontecimento não é lido (tests/unit/conversas.spec.ts, eval_1)
- colisao: o mesmo acontecimento pedido duas vezes entra uma vez só; resposta de outra tarefa não entra (tests/unit/conversas.spec.ts, eval_1)
- tempo: os acontecimentos saem na ordem do Orca, e a situação nova não espera a leitura das conversas (tests/unit/conversas.spec.ts, eval_1)
- falha: o Orca cai no meio de uma tarefa, ou está fora do ar (tests/unit/conversas.spec.ts, eval_1)
- real: 333 acontecimentos numa tarefa, como a maior que existe, e a tela nas janelas de 1248 e 390, nos dois temas (tests/unit/conversas.spec.ts e tests/e2e/ingestao-conversas.spec.ts, eval_1 e eval_2)

## Success Criteria

```bash
# eval_1: typecheck, a leitura das conversas, a história pronta, o banco da versão 8 e os vizinhos do Orca
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/conversas.spec.ts tests/unit/tarefas-do-orca.spec.ts tests/unit/orca-ritmo.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: o cartão da Ingestão, a página inteira e os comandos que a leitura do Orca pode chamar
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; npx vitest run tests/integration/orca.spec.ts tests/integration/guard.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ingestao-conversas.spec.ts tests/e2e/ingestao.spec.ts tests/e2e/ingest-escopo.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a conversa inteira, só o que é novo, a falha no meio, o segredo que não entra, a história pronta, as rotas e o banco da versão 8 (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "o cartão da Ingestão nos três idiomas e nos dois temas, a página como era, e os comandos do Orca (integração e e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-7]
    terminal: true
    expected_duration_sec: 170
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
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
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
