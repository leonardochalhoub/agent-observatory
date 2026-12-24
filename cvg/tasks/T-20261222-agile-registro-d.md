---
id: T-20261222-agile-registro-d
title: "Aba Agile: servidor dos épicos e das histórias (GET /api/agile)"
titulo: "Agile: registro, pontos e rota"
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
  - vitest.config.ts
  - src/server/factories.ts
  - src/server/quadro.ts
  - src/server/respostas-worker.ts
creates_paths:
  - src/server/agile/registro.ts
  - src/server/agile/pontos.ts
  - src/server/agile/arvore.ts
  - src/app/api/agile/route.ts
  - tests/unit/agile-registro.spec.ts
  - tests/unit/agile-pontos.spec.ts
  - tests/unit/agile-factory-epico.spec.ts
  - tests/unit/agile-arvore.spec.ts
  - tests/integration/agile-api.spec.ts
source_note: "F18a agile-registro-d"
created: 2026-12-24T10:25:50Z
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
accepted_at: 2026-12-24T10:30:43Z
evidence_refs: []

tests:
  paths:
    - tests/unit/agile-registro.spec.ts
    - tests/unit/agile-pontos.spec.ts
    - tests/unit/agile-factory-epico.spec.ts
    - tests/unit/agile-arvore.spec.ts
    - tests/integration/agile-api.spec.ts
signed_off: true
signed_off_by: supervisor:Júlia
signed_off_at: 2026-12-24T10:26:57Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f4f95cf9508a824e3d254db25580d93f0f5954432a809e7393a2d0530c237913
accepted_tier: 1
accepted_attempt_id: 0083a526-fe31-438d-b942-12929b600592
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f4f95cf9508a824e3d254db25580d93f0f5954432a809e7393a2d0530c237913
acceptance_record_digest: sha256:b0dad210014fea8ed9132e570e1d8050abd46550fc676aa26acb404b8e4e24fe
---
Papel: worker Davi | especialista-dados-ts.

# Aba de épicos: servidor (registro, pontos, árvore e rota GET /api/agile)

## Pedido do dono
A aba de épicos mostra, por factory, os épicos e as histórias (as tarefas do Orca). Este contrato é só o servidor: lê o registro que a Factory escreve (só leitura), calcula pontos, dá a factory pelo épico e entrega a árvore pronta em `GET /api/agile`. A tela, a busca e a barra são outro contrato e não dividem arquivo com este.

Regra que vale para tudo: nenhum teste lê o registro real. Cada caso usa pasta inventada ("Loja Aurora", "Horta", `loja-aurora`).

Trechos da spec aprovada pelo dono, palavra por palavra:

> Uma linha por fato, e o arquivo só cresce: vale a última linha de cada campo.
>
> Linha que não é JSON, sem `chave` ou `numero` válidos, ou com pontos fora da escala: pula e conta em `avisos`.
>
> Última linha sem quebra no fim e ilegível: ainda está sendo escrita, espera a próxima leitura.
>
> `tipo` desconhecido é de uma Factory mais nova: pula, sem contar.
>
> O arquivo só é lido de novo quando muda de tamanho ou de hora.
>
> História que aponta para épico que não existe: sem épico.
>
> Duas leituras juntas não duplicam nada.
>
> `sigla`: a do registro. Sem ela, as três primeiras letras do id, em maiúsculas.
>
> Nenhum teste lê o registro de verdade. `OBS_AGILE` aponta para uma pasta inventada
>
> Tarefa com épico de uma factory e SUPERVISOR de outra conta na do épico em Factories, Tarefas, Desempenho e Agile. Sem épico, conta como hoje.
>
> A situação **DEVE** ser a mesma que o quadro do Dashboard mostra para aquela tarefa.
>
> A aberta **DEVE** mostrar os estimados, ou os medidos até agora quando já passaram da estimativa.
>
> Cada número de pontos **DEVE** dizer se é medido ou estimado, e por quê.
>
> Tarefa cancelada **NÃO DEVE** entrar em conta nenhuma, e **DEVE** ficar recolhida no épico dela.
>
> `comecouEm` é a primeira vez em andamento em `item_evento`
>
> O texto dos comentários não vem: só a quantidade, contada em `item_evento` com `tipo = 'commented'`, uma leitura para todas.
>
> As linhas vêm na ordem de D8.
>
> Factory sem nenhuma história não aparece. Épico só com canceladas aparece com '–'.
>
> Se o registro dos épicos faltar ou tiver linha estragada, a aba **DEVE** dizer isso e mostrar o resto.
>
> `GET /api/agile`, sem parâmetro: outro valor na consulta é ignorado.
>

## Contexto

Base: `origin/painel-v1` em `daf4d6d5`. Confira antes de editar: o nome do ref remoto é `origin/painel-v1`.

Já existem: `src/server/tarefas.ts` (`tarefasDoOrca(db)`, `Tarefa` com `numero`, `titulo`, `estado`, `bot`, `atualizadaEm`, `terminadaEm`, `despachos`, `pergunta`, `espera`), `src/server/etapas.ts` (`etapasPorTarefa(db): Map<number, Etapa[]>`, `Etapa` com `tamanho` "XS"|"S", `minutos`, `aceita`), `src/server/desempenho.ts` (`lerFatos()` → `{ fatos, semArquivo, ilegiveis }`, fatos com `fato`, `tarefa`, `hora`), `src/server/factories.ts` (`factoryDaTarefa(t, dona)` perto da linha 311, `lerDeclaracao()`, `SEM_FACTORY`, `SEM_NOME`), `src/server/quadro.ts` (`colunaDe` privada perto da linha 121, devolve `Posicao` com `coluna`, `esperaVoce`; `null` = cancelada; `IdColuna` = planejada|andamento|esperando|erro|concluida), `src/server/runtime.ts` (`reply(make, pesada?)`), `src/server/respostas-worker.ts` (`ROTAS`, um `Map` de caminho → rota), tabela `item_evento` (`numero`, `tipo`, `em` ISO UTC, `dados` JSON texto).

Não existe ainda: `OBS_AGILE`, `src/server/agile/registro.ts`, `pontos.ts`, `arvore.ts` e `src/app/api/agile/route.ts`. A pasta `src/server/agile/` já tem `conversas.ts` (outra entrega): não mexa nele. `src/app/api/agile/historias/[n]` já existe: não colide com `src/app/api/agile/route.ts`.

### Registro (só leitura)
Arquivo: `factory.jsonl` na pasta de `OBS_AGILE`, ou `~/.local/share/factory/agile` se a variável não existir. Quem escreve é a Factory; o painel nunca escreve. Uma linha por fato; campo que não veio fica como estava.

| `tipo` | Campos |
|---|---|
| `factory` | `id` (o de `factories.yaml`), `sigla` (3 letras) |
| `epico` | `chave` (`EP-n`), `factory` (id declarado ou `sem-factory`), `nome`, `objetivo`, `pronto_quando`, `cor` (uma das oito: terracota, petroleo, ocre, ameixa, oliva, ardosia, rosa, pedra) |
| `historia` | `numero` (o da tarefa no Orca), `epico` (`EP-n` ou `null`), `pontos` (1, 2, 3, 5, 8, 13 ou 21), `origem` (`medido` ou `estimado`), `porque` |

Protótipo de referência (antes deste contrato, não conferido; use como rascunho). O núcleo de leitura:

```ts
const guardados = new Map<string, { versao: string; lido: Lido }>();
function le(nome: string): Lido {
  const caminho = join(pasta(), nome);
  try {
    const s = statSync(caminho);
    const versao = `${s.size}:${s.mtimeMs}`;
    const g = guardados.get(caminho);
    if (g?.versao === versao) return g.lido;
    const lido = leArquivo(caminho);
    guardados.set(caminho, { versao, lido });
    return lido;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "ENOENT" ? vazio() : { ...vazio(), falhou: true };
  }
}
function leArquivo(caminho: string): Lido {
  const lido = vazio();
  const linhas = readFileSync(caminho, "utf8").split("\n");
  // sem a quebra no fim, a última linha ainda pode estar sendo escrita: se não dá para ler, espera a próxima vez
  const meia = linhas.at(-1) === "" ? -1 : linhas.length - 1;
  linhas.forEach((linha, i) => {
    if (!linha.trim()) return;
    const motivo = entra(lido, linha);
    if (motivo && i !== meia) lido.estragadas += 1;
  });
  return lido;
}
```

Corte: o protótipo lê também `painel.jsonl` e um tipo `etapa`. Não entram aqui: `painel.jsonl` é de uma entrega futura.

Interface que este contrato exporta (nomes exatos, os testes importam):

```ts
// src/server/agile/registro.ts
export const ESCALA: readonly number[] = [1, 2, 3, 5, 8, 13, 21];
export const CORES = ["terracota", "petroleo", "ocre", "ameixa", "oliva", "ardosia", "rosa", "pedra"] as const;
export interface EpicoEscrito { chave: string; factory: string; nome: string; objetivo: string; prontoQuando: string; cor: string }
export interface PontosEscritos { valor: number; origem: "medido" | "estimado"; porque: string | null }
export interface HistoriaEscrita { numero: number; epico: string | null; pontos: PontosEscritos | null }
export type Aviso = { tipo: "sem-registro" } | { tipo: "linha-ilegivel"; n: number };
export interface RegistroLido {
  epicos: Map<string, EpicoEscrito>;
  historias: Map<number, HistoriaEscrita>;   // epico já resolvido: null se o épico não existe
  factories: Map<string, { id: string; sigla: string }>;
  avisos: Aviso[];
}
export function lerRegistro(): RegistroLido;

// src/server/agile/pontos.ts
export interface Medida { valor: number; s: number; xs: number; minutos: number; ajuste: "curtas" | "longas" | null }
export function medida(etapas: readonly Etapa[]): Medida | null;

// src/server/agile/arvore.ts
export interface EntradaAgile {
  tarefas: Tarefa[]; etapas: Map<number, Etapa[]>; fatos: Fato[];
  eventos: { numero: number; tipo: string; em: string; dados: Record<string, unknown> }[];
  registro: RegistroLido; declaradas: { id: string; nome: string }[];
  factoryDe: (t: Tarefa) => string; agora: Date;
}
export function montaArvore(e: EntradaAgile): Agile;   // pura
export function arvore(db: Db): Agile;                  // lê do banco e chama montaArvore
```

### Formato da resposta (contrato com a rota e com a tela)
`GET /api/agile`, sem parâmetro: outro valor na consulta é ignorado.

```ts
export interface Agile {
  factories: { id: string; nome: string; sigla: string }[];   // as declaradas com história, e `sem-factory` (sigla "AVU") no fim
  epicos: { chave: string; factory: string; nome: string; objetivo: string; cor: Cor }[];
  historias: {
    numero: number; chave: string; titulo: string;      // chave: "OBS-" + número (ver perguntas abertas)
    epico: string | null; factory: string;
    coluna: IdColuna | null; esperaVoce: boolean;       // null: cancelada
    bot: string;
    pontos: { valor: number; origem: "medido" | "estimado"; porque: string | null; etapas: { xs: number; s: number; minutos: number } | null } | null;
    comentarios: number;
    comecouEm: string | null; mexidaEm: string | null; terminadaEm: string | null;
  }[];
  avisos: { tipo: "sem-registro" | "linha-ilegivel"; n?: number }[];
}
```

## Regras (anexo técnico, em resumo fiel)

**Factory pelo épico (C.1).** `factoryDaTarefa(t, dona)` (em `src/server/factories.ts`) mantém a assinatura. Épico conhecido (a história do registro aponta para um `epico` que existe) e factory declarada (ou `sem-factory`): é essa. Senão, a regra de hoje (último SUPERVISOR; sem ele, `sem-factory`). Épico de factory não declarada não decide. Só esta função decide a factory; `factories()`, `quadro.ts` e `desempenho.ts` continuam chamando-a. O registro e a declaração são lidos uma vez por mudança de arquivo, não em cada chamada (a chamada acontece uma vez por tarefa: são 271).

**Situação (C.2).** `colunaDe` é exportada de `src/server/quadro.ts`, junto com o tipo `Posicao`, sem mudar o que devolve. `coluna` e `esperaVoce` da história saem dela; `null` = cancelada. Não escreva outra função de situação.

**Pontos estimados (C.3).** A última `estimativa` ou `revisao` da tarefa em `lerFatos()` com `pontos` na escala. `porque` = `razao` (estimativa) ou `motivo` (revisão). Sem ela, o `estimado` do registro. Sem os dois, `null`.

**Pontos medidos (C.4).** Sobre `etapasPorTarefa(db)`, só as aceitas. XS vale 1 e S vale 2. Soma → 1 → 1, 2 → 2, 3 → 3, até 6 → 5, até 14 → 8, até 29 → 13, acima → 21. A média de minutos por etapa aceita (somando as recusadas) abaixo de 10 desce um degrau; acima de 60, sobe um. Sem etapa aceita, não há medida. Tabela do protótipo (rascunho):

```ts
const ATE: readonly (readonly [number, number])[] = [[1, 1], [2, 2], [3, 3], [6, 5], [14, 8], [29, 13]];
const CURTA = 10, LONGA = 60;
export function medida(etapas: readonly Etapa[]): Medida | null {
  const aceitas = etapas.filter((e) => e.aceita);
  if (!aceitas.length) return null;
  const xs = aceitas.filter((e) => e.tamanho === "XS").length;
  const s = aceitas.length - xs;
  const minutos = etapas.reduce((soma, e) => soma + e.minutos, 0) / aceitas.length;
  const base = ESCALA.indexOf(ATE.find(([ate]) => xs + 2 * s <= ate)?.[1] ?? 21);
  const passo = minutos < CURTA ? -1 : minutos > LONGA ? 1 : 0;
  const degrau = Math.min(Math.max(base + passo, 0), ESCALA.length - 1);
  return { valor: ESCALA[degrau]!, s, xs, minutos, ajuste: degrau === base ? null : passo < 0 ? "curtas" : "longas" };
}
```

**Qual vale (C.5).** Concluída ou cancelada: o medido do registro; senão o medido das etapas; senão o estimado. Aberta: o maior entre estimado e medido; no empate, estimado.

**Datas (C.6, da história).** `comecouEm` = menor `em` de `item_evento` com (`tipo = 'status'` e `dados.to = 'in_progress'`) ou (`tipo = 'made'` e `dados.status = 'in_progress'`); `mexidaEm` e `terminadaEm` = os da tarefa. A data de factory e de épico (menor começo, maior fim, "→ hoje", "não começou") é da tela: esta folha não a calcula.

**Ordem (C.7).** Factories: mais histórias primeiro, nome no empate, `sem-factory` no fim. Épicos: com história em andamento, esperando, por fazer e prontos; dentro do grupo, pela chave. Histórias: Em andamento, Esperando você, Esperando, Com erro, Planejada e Concluída; em cada uma, a mais recente primeiro. Canceladas por último (não está no anexo: suposição).

**Exclusões (C.8).** Factory sem nenhuma história não aparece. Épico só com canceladas aparece (a tela mostra "–"). Tarefa sem épico: `epico: null`, conta na factory dela (regra de hoje).

**Comentários.** Quantidade de `item_evento` com `tipo = 'commented'`, por `numero`, numa leitura só para todas. O texto nunca entra na resposta.

**Canceladas (R-11).** Ficam em `historias` com `coluna: null`; não entram em conta nenhuma de factory ou de pontos. Quem conta é a tela.

**Avisos (R-22).** `avisos` é o do registro, sem mudança. Registro ausente: `sem-registro`, todas as tarefas sem épico. Linhas estragadas: `linha-ilegivel` com a soma; o resto segue.

## Goal
O servidor entrega em `GET /api/agile` a árvore factory, épico e história, e a factory de uma tarefa passa a ser a do épico dela.

## Behavior
- **B-1** — `lerRegistro()` lê `factory.jsonl` da pasta de `OBS_AGILE` (ou o padrão). Vale a última linha de cada campo; campo que não veio fica como estava; `pontos: null` desfaz a medida [pedido: "Uma linha por fato, e o arquivo só cresce: vale a última linha de cada campo."]
- **B-2** — linha que não é JSON, sem `chave` válida (épico), sem `numero` válido (história), com `pontos` fora da escala, ou com `chave` fora do formato `EP-n`: pula e conta em `avisos` como `linha-ilegivel` [pedido: "Linha que não é JSON, sem `chave` ou `numero` válidos, ou com pontos fora da escala: pula e conta em `avisos`."]
- **B-3** — última linha sem quebra no fim e ilegível: está sendo escrita; espera e não conta [pedido: "Última linha sem quebra no fim e ilegível: ainda está sendo escrita, espera a próxima leitura."]
- **B-4** — `tipo` desconhecido pula sem contar [pedido: "`tipo` desconhecido é de uma Factory mais nova: pula, sem contar."]
- **B-5** — arquivo ausente: `avisos` com `sem-registro` e listas vazias. Releitura só quando muda de tamanho ou de hora [pedido: "O arquivo só é lido de novo quando muda de tamanho ou de hora."]
- **B-6** — história que aponta para épico que não existe: `epico: null` [pedido: "História que aponta para épico que não existe: sem épico."]
- **B-7** — duas leituras juntas não duplicam; a Factory escrevendo no meio: a meia linha espera e a seguinte entra [pedido: "Duas leituras juntas não duplicam nada."]
- **B-8** — `sigla`: a do registro; sem ela, as três primeiras letras do id em maiúsculas [pedido: "`sigla`: a do registro. Sem ela, as três primeiras letras do id, em maiúsculas."]
- **B-9** — `vitest.config.ts` define `test.env.OBS_AGILE` para `tests/fixtures/agile-sem-registro` (absoluto, por `fileURLToPath(new URL(…, import.meta.url))`; a pasta não precisa existir). Nenhum teste de unidade lê o registro real [pedido: "Nenhum teste lê o registro de verdade. `OBS_AGILE` aponta para uma pasta inventada"]
- **B-10** — tarefa com épico de uma factory e SUPERVISOR de outra conta na factory do épico, e a regra vale nas quatro rotas (`/api/factories`, `/api/tarefas`, `/api/desempenho`, `/api/agile`). Sem épico, conta como hoje [pedido: "Tarefa com épico de uma factory e SUPERVISOR de outra conta na do épico em Factories, Tarefas, Desempenho e Agile. Sem épico, conta como hoje."]
- **B-11** — situações: as seis saem como no quadro, pela `colunaDe`: planejada, andamento, esperando, esperando você (`esperaVoce` true), erro, concluída [pedido: "A situação **DEVE** ser a mesma que o quadro do Dashboard mostra para aquela tarefa."]
- **B-12** — pontos (C.5): concluída ou cancelada pelo medido do registro, senão medido das etapas, senão estimado; aberta pelo maior, empate estimado. Sem nada, `null`, nunca zero [pedido: "A aberta **DEVE** mostrar os estimados, ou os medidos até agora quando já passaram da estimativa."]
- **B-13** — cada número de pontos diz se é medido ou estimado, e por quê (`porque`) [pedido: "Cada número de pontos **DEVE** dizer se é medido ou estimado, e por quê."]
- **B-14** — canceladas: `coluna: null`, `esperaVoce: false`, na lista e fora das contas [pedido: "Tarefa cancelada **NÃO DEVE** entrar em conta nenhuma, e **DEVE** ficar recolhida no épico dela."]
- **B-15** — `comecouEm` pelo menor começo; `mexidaEm` e `terminadaEm` da tarefa [pedido: "`comecouEm` é a primeira vez em andamento em `item_evento`"]
- **B-16** — comentários: quantidade por tarefa; o texto nunca sai [pedido: "O texto dos comentários não vem: só a quantidade, contada em `item_evento` com `tipo = 'commented'`, uma leitura para todas."]
- **B-17** — ordem: histórias (C.7), factories (mais histórias, `sem-factory` no fim), épicos (grupo e chave); as linhas vêm na ordem de D8 [pedido: "As linhas vêm na ordem de D8."]
- **B-18** — factory sem história não aparece; épico só com canceladas aparece [pedido: "Factory sem nenhuma história não aparece. Épico só com canceladas aparece com '–'."]
- **B-19** — falha do registro: `avisos` diz o que faltou e a árvore mostra o resto; sem registro, todas sem épico [pedido: "Se o registro dos épicos faltar ou tiver linha estragada, a aba **DEVE** dizer isso e mostrar o resto."]
- **B-20** — `GET /api/agile` sem parâmetro; outro valor é ignorado; rota em `ROTAS` com `reply((db) => arvore(db), request)`. `SEIS` (aquecidas) não muda [pedido: "`GET /api/agile`, sem parâmetro: outro valor na consulta é ignorado."]

## Guardrails
- Não escreva no registro, nem crie ou apague nada na pasta dele.
- Nada do registro, texto de comentário ou caminho de pasta vai para log, erro ou resposta além do formato `Agile`. Aviso diz tipo e número, nunca o caminho completo.
- A conta de árvore é pura: nada de `Date.now()` fora de `agora`, nada de banco em `montaArvore`.
- Não mude a regra de factory fora de `factoryDaTarefa`; não mude `estimativaQueVale` em `desempenho.ts`.
- Se um teste antigo mudar de número, pare: um teste leu o registro real. Não troque o número esperado.

## Testes
Os arquivos de teste já estão prontos e são a prova. Não altere os casos; se um estiver errado, pare e diga qual. Eles são colocados pela coordenação em:
- `tests/unit/agile-registro.spec.ts` (R-1 a R-9: leitura, avisos, pasta de teste)
- `tests/unit/agile-pontos.spec.ts` (P-1 a P-6: degraus, ajustes, recusadas)
- `tests/unit/agile-factory-epico.spec.ts` (F-1 a F-6 e R-8: factory pelo épico, regra antiga, `colunaDe`). F-3, F-4 e F-5 passam na base de propósito: são guarda da regra antiga.
- `tests/unit/agile-arvore.spec.ts` (AR-1 a AR-12: situações, pontos, datas, comentários, ordem, factories, épicos, avisos)
- `tests/integration/agile-api.spec.ts` (G-1 a G-3: formato, sem registro, parâmetro ignorado).

Cada número de teste tem a conta escrita no comentário ao lado. Datas são instantes UTC; o calendário de São Paulo é da tela.

## Bordas
- entrada: linha estragada, meia linha, tipo novo, épico inexistente, pontos fora da escala (R-2 a R-5; eval_1)
- legado: sem registro, a regra de hoje vale (F-5, G-2; eval_1 e eval_2); tarefa sem épico segue a factory de hoje (F-3; eval_1)
- colisao: a Factory escreve no meio da leitura (R-3, R-7; eval_1)
- tempo: releitura só por tamanho ou hora (R-1, F-6; eval_1); data de começo pelo menor `em` (AR-6; eval_1)
- falha: registro sem permissão ou estragado: aviso e a árvore com o resto (R-2, AR-12; eval_1)
- real: n/a — a prova com o dado real (confere-272.py na prévia) roda depois da tela entrar, fora desta folha

## Success Criteria

```bash
# eval_1: tipos e a unidade (os quatro arquivos de unidade, um por vez, sem outros testes)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/unit/agile-registro.spec.ts || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/agile-registro.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/agile-pontos.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/agile-factory-epico.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/agile-arvore.spec.ts 2>&1 | tail -40
}
# eval_2: regressão de factory (cinco testes antigos, um por vez) e a integração, com o servidor compilado
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  for f in tests/unit/factories.spec.ts tests/unit/quadro.spec.ts tests/unit/desempenho-factory.spec.ts tests/unit/tarefas-do-orca.spec.ts tests/unit/factories-periodo.spec.ts; do
    npx vitest run "$f" 2>&1 | tail -40 || return 1
  done
  npm run build 2>&1 | tail -40 || return 1
  npx vitest run tests/integration/agile-api.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e os quatro arquivos de unidade novos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-11, B-12, B-13, B-14, B-15, B-17, B-18, B-19]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "regressão de factory e a integração da rota no servidor compilado"
    runnable: bash
    check_type: deterministic
    verifies: [B-10, B-16, B-20]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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

## Perguntas abertas
- A chave `OBS-<número>`: o código atual não tem chave de tarefa; o anexo dá um exemplo com esse formato. Proposta: `OBS-` + número. Confirmar com o dono antes da tela usar a chave.
- Estimativa "última" (este contrato, anexo C.3) x "primeira" (`estimativaQueVale`, aba Desempenho): as duas abas podem mostrar pontos diferentes para a mesma tarefa. Decisão do dono.
- Revisão: o anexo fala em `razao`; a revisão guarda `motivo`. Usado `motivo` para revisão e `razao` para estimativa.
- Épico sem história: sem grupo na ordem (C.7 não diz); fica depois dos prontos, pela chave.
- Canceladas: por último na lista de histórias (suposição).
- `etapas` no retorno: preenchido sempre que há etapa aceita, mesmo quando o valor veio do registro.
- Épico sem `nome` ou `factory`, ou `cor` fora das oito: `linha-ilegivel` (suposição). Cor ausente em épico novo: `ocre` (suposição).
- Arquivo sem permissão de leitura: `sem-registro` (suposição).
- Harness e2e (`tests/e2e/app.ts`, `OBS_AGILE` no `lancar`) está FORA deste contrato, porque é da outra entrega. Sem ele, os testes de tela leem o registro real da máquina. Entrar antes de qualquer e2e.

## Papéis
- supervisor: Júlia | agentspec:architect:genai-architect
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
