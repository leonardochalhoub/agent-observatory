---
id: T-20261222-como-medido
title: "Como trabalhamos: a medida lida no servidor e a regra dos selos"
titulo: "Como medido"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths: []
creates_paths:
  - src/lib/como.ts
  - src/server/agile/como.ts
  - src/app/api/agile/como/route.ts
  - tests/unit/como-selos.spec.ts
  - tests/unit/como-leitura.spec.ts
source_note: "SPEC_F81_COMO_TRABALHAMOS.md, anexo A-F, folha 1 (como-medido)"
created: 2026-12-24T15:28:27Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "base 944aa3b2 (painel-v1 local está atrás: confirmar no bind)"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
accepted: true
evidence_refs: []

tests:
  paths:
    - tests/unit/como-selos.spec.ts
    - tests/unit/como-leitura.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-24T15:45:54Z
signed_off_sig: hmac-sha256-v3:705d1b9b:cdde28e3e99e4beb257aa9ca41736b3a8893fcc87e66d02c2344b3e4d1aead1d
accepted_by: leochalhoub
accepted_at: 2026-12-24T15:51:19Z
accepted_tier: 1
accepted_attempt_id: edc6752d-34f0-49bf-8c46-8437a7d9ace1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cdde28e3e99e4beb257aa9ca41736b3a8893fcc87e66d02c2344b3e4d1aead1d
acceptance_record_digest: sha256:38a78365158e8cc051bc35b76c72a75cdc4d89fd22d89fc9f3c71b17b49a95d4
---
Papel: worker Hugo | task-architect; a folha é lida pelo executor de tipos e unidade (`especialista-dados-ts`).

# Como trabalhamos: a medida lida no servidor e a regra dos selos

## Pedido do dono
"https://agilemanifesto.org/ essa é uma referência para nós. tente fazer um storytelling mostrando que seguimos todo o indicado. Pesquisa na internet sobre cultura DevOps também" (23/12, chat do Professor). E: "eu quero todas ao vivo, com opção de pausar" (23/12, chat do Tech Lead). E: "toda a UI precisa estar de acordo com o padrão numérico" (23/12).

## Behavior
- **B-1** — `selos(m)` dá, para cada linha da régua do anexo C, o selo certo em três medidas inventadas: acima, no limite e abaixo do corte. Vale para os quatro grupos (valores, princípios, CALMS, DORA), e a lista vazia de projetos dá `nao` [pedido: "tente fazer um storytelling mostrando que seguimos todo o indicado"]
- **B-2** — Qualquer número `null` na conta dá `nao`; divisão por zero dá `nao`, nunca `NaN`. "Gente conversando" (valor 1) e "Falar direto" (princípio 6) nunca dão `sim`, só `parte` ou `nao` [pedido: "tente fazer um storytelling mostrando que seguimos todo o indicado"]
- **B-3** — `lerComo()` lê `como-trabalhamos.json` da pasta de `pasta()` (respeita `OBS_AGILE`) e devolve `{ estado: "ok", medida }` ou `{ estado: "sem-medida", motivo }` com `ausente`, `ilegivel` ou `versao` (versão diferente de 1). Arquivo acima de 1 MB é `ilegivel`. A última leitura fica guardada pela chave tamanho e data de escrita, e a troca de arquivo aparece na leitura seguinte [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-4** — Número ausente, negativo, infinito ou que não é número vira `null`. `periodo` ou `medidoEm` inválido é `ilegivel`. Cena sem um dos três idiomas sai; sem nenhuma cena, `historia` é `null` [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]
- **B-5** — A rota `GET /api/agile/como` responde 200 nos quatro casos (ok, ausente, ilegivel, versao), ignora a consulta, não usa o banco e não passa por `prontas.ts`. O arquivo é lido a cada pedido, com a guarda de tamanho e data de B-3 [pedido: "eu quero todas ao vivo, com opção de pausar"]

## Onde mexer (arquivo e função)
- novo: `src/lib/como.ts`. Exporta os tipos `Medida`, `Numero`, `RespostaComo` e `Selo` (`"sim" | "parte" | "nao"`), e `selos(m: Medida): { valores; principios; calms; dora }`. Sem React e sem `node:`.
- novo: `src/server/agile/como.ts`. Exporta `lerComo(): RespostaComo`. Usa `pasta()` de `src/server/agile/registro.ts` (só leitura, sem mudar o arquivo). Valida campo a campo, sem biblioteca, como `registro.ts`.
- novo: `src/app/api/agile/como/route.ts`. Exporta `GET(request)`, que devolve `Response.json(lerComo())` com status 200 e `export const dynamic = "force-dynamic"`. Sem `reply` do banco.

Forma do arquivo da medida (anexo B; quem escreve é `agile/como-trabalhamos.py`, fora do repo):

```ts
type Tres = { pt: string; es: string; en: string };
export type Numero = "historias" | "pararam" | "semParar" | "mudouNoMeio" | "reabertas" | "prontas" | "comentarios" | "perguntas" | "respostas" | "respostaMin" | "medianaMin" | "diasComODono" | "etapas" | "etapasAceitas" | "etapasRecusadas" | "entregas" | "projetos" | "diasComEntrega" | "madrugadaPct" | "ate400Pct" | "linhasMediana" | "checks" | "checksVerdes" | "comTime" | "licoes" | "agentes" | "tarefasPorVez";
export interface Medida {
  versao: 1; medidoEm: string; githubEm: string | null;
  periodo: { de: string; ate: string; dias: number };          // "2026-12-12", dias >= 1
  numeros: Record<Numero, number | null>;
  dora: { mudanca: { projeto: string; min: number }[]; frequencia: { projeto: string; porDia: number }[]; recuperacao: { casos: number; horas: number | null } };
  historia: { tarefa: number; abre: Tres; cenas: { em: string; titulo: Tres; texto: Tres }[]; nanoUsd: number | null } | null; // em: "2026-12-22T21:30", hora de Brasília
}
export type RespostaComo = { estado: "ok"; medida: Medida } | { estado: "sem-medida"; motivo: "ausente" | "ilegivel" | "versao" };
```

Régua dos selos (anexo C). `presenca = diasComODono / dias`; `mudancas = mudouNoMeio + reabertas`; `ritmo = entregas / dias`. Qualquer `null` na conta dá `nao`.

| Ideia | sim | parte | senão |
|---|---|---|---|
| valor 1, princípio 6 | nunca | `perguntas > 0`; `comentarios > 0` | nao |
| valor 2, princípio 3 | `ritmo >= 1` | `ritmo >= 1/7` | nao |
| valor 3 | `pararam > 0` e `presenca >= 0,8` | `pararam > 0` | nao |
| valor 4, princípio 2 | `mudancas > 0` | | nao |
| princípio 1 | `medianaMin <= 1440` | `<= 20160` | nao |
| princípio 4 | `presenca >= 0,8` | `>= 0,5` | nao |
| princípio 5 | `semParar / historias >= 0,5` | `>= 0,25` | nao |
| princípio 7 | `etapasAceitas > 0` | | nao |
| princípio 8 | `madrugadaPct <= 10` | `<= 33` | nao |
| princípio 9 | `checksVerdes / checks >= 0,9` | `>= 0,7` | nao |
| princípio 10, CALMS L | `ate400Pct >= 50` | `>= 10` | nao |
| princípio 11 | `comTime / historias >= 0,5` | `>= 0,25` | nao |
| princípio 12, CALMS C | `licoes > 0` | | nao |
| CALMS A, M, S | `checks > 0`; `etapas > 0`; `agentes > 0` | | nao |
| DORA mudança | todo projeto `min <= 1440` | todo `<= 10080` | nao |
| DORA frequência | todo projeto `porDia >= 1` | todo `>= 1/7` | nao |
| DORA recuperação | `casos >= 5` e `horas <= 24` | `casos >= 1` | nao |
| DORA falhas e conserto | nunca | nunca | nao |

Lista vazia de projetos é `nao`. Divisão por zero é `nao`, nunca `NaN`.

## Context
- O anexo A-F de `SPEC_F81_COMO_TRABALHAMOS.md` (fora do repo) é a fonte. Esta folha cobre só as partes 1 do anexo A e os itens B e C.
- Repositório público: a medida, a história e os nomes de projeto **não** entram no código, nos testes nem no PR. Os testes usam medida inventada, com projetos "Aurora" e "Boreal" e uma história de "catálogo de sementes".
- `pasta()` já existe e lê `OBS_AGILE` a cada chamada (os testes trocam a variável).
- `src/server/prontas.ts` e o banco não entram nesta leitura.
- Sem dependência de rede: a rota só lê o arquivo.

## Goal
`lerComo()` e a rota devolvem a medida do arquivo ou o motivo de não haver medida, sem zero inventado. `selos()` dá a cor de cada ideia pela régua do anexo C, sem `NaN` e sem "cumprido" sem número.

## Behavior (testes que provam)
- B-1 e B-2: `tests/unit/como-selos.spec.ts`. Uma linha da régua por caso, com acima, no limite e abaixo, e os casos de `null`, zero e lista vazia.
- B-3, B-4 e B-5: `tests/unit/como-leitura.spec.ts`. A rota é chamada como função `GET` com `OBS_AGILE` apontando para uma pasta temporária.

## Bordas
- entrada: arquivo ausente, vazio, pela metade, de 2 MB, com `versao: 2`, com número em texto, com `<b>` e aspas no texto da história (`como-leitura.spec.ts`).
- legado: medida sem o bloco `historia` vira `historia: null`, e a leitura segue (`como-leitura.spec.ts`).
- colisao: o arquivo é trocado entre duas leituras; a segunda leitura devolve o conteúdo novo (`como-leitura.spec.ts`).
- tempo: `periodo.dias` 0 ou negativo é `ilegivel`; `medidoEm` e `githubEm` passam como texto ISO sem conversão (`como-leitura.spec.ts`).
- falha: pasta sem permissão ou arquivo que não se lê não lança exceção e vira `sem-medida` com `ilegivel` (`como-leitura.spec.ts`).
- real: uma medida inventada com contagem de selos conhecida de antemão pela régua, escolhida no próprio teste. Nenhum número medido de verdade, nem da medida do dono (`como-selos.spec.ts`).

## Success Criteria

```bash
# eval_1: tipos, régua e leitura, em unidade (até 2 min). Cada arquivo sozinho, porque vitest com vários arquivos sai 0 se um existir.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && test -f src/lib/como.ts && test -f src/server/agile/como.ts && test -f src/app/api/agile/como/route.ts && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/como-selos.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/como-leitura.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/static.spec.ts 2>&1 | tail -40
}
# E2E=nenhuma: esta folha não muda tela.
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, régua dos selos (acima, limite, abaixo, null, zero) e leitura da medida (ausente, ilegível, versão, tamanho, campos, rota GET), em unidade; e as guardas de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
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
```

- `npm run typecheck` verde, sem erro de tipo novo.
- Os dois arquivos de unidade e o `static.spec.ts` verdes, cada um sozinho.
- Nenhum número real, nome de projeto ou caminho pessoal em `src/`.

## Papéis
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer


## Rollback Plan
Os três arquivos são novos e nada os importa ainda. Reverter é apagar os três e o diretório `src/app/api/agile/como/`. Nenhuma outra leitura muda.

## Observability Hooks
A rota responde 200 com `estado` no corpo. Quem quiser ver o motivo de "sem medida" lê o campo `motivo`. Nenhum log novo.

## Anti-Patterns
- Converter `null` em zero para a tela ficar cheia.
- Escrever `NaN` na régua quando a conta não tem divisor.
- Ler `OBS_AGILE` uma vez na inicialização: a leitura tem que valer a cada pedido.
- Importar `node:` ou React em `src/lib/como.ts`.
- Pôr número medido, história ou nome de projeto do dono em arquivo do repo.
- Mudar um teste para passar: as expectativas B-1 a B-5 são o contrato.

## Do-Not-Touch
- `src/server/agile/registro.ts`: só se lê `pasta()`; nada muda nele.
- `src/server/prontas.ts`, `src/server/db.ts`, `src/server/agile/arvore.ts`.
- `src/app/api/agile/route.ts` e `src/app/api/agile/historias/**`.
- Qualquer arquivo em `src/components/**`, `src/app/agile/**`, `src/i18n/**`, `src/lib/idioma.ts`: é da folha 2.

## Open Questions
1. O anexo não fixa o formato do erro `ilegivel` por versão diferente: aqui a rota devolve 200 com `motivo: "versao"` e não 4xx. A folha 2 consome esse `estado` como está.
2. "Tempo" em `periodo` é texto ISO; a conversão do ano para a tela fica na folha 2.
3. Esta folha é M (três caminhos de escrita). Os testes não contam como caminho de escrita porque são escritos antes do bind; confirmar com o supervisor antes da assinatura.
4. `[pedido: ...]` cita o texto mais próximo do dono; o item de números (D5 e R-9) é decisão nossa, não frase dele.
5. A régua usa `1/7` e `0,8` como números exatos do anexo C: confirmar se `ritmo` com ponto flutuante fica no corte (`1/7` arredondado).

## Mensagens esperadas na base
- eval_1 falha no `test -f src/lib/como.ts`: o módulo ainda não existe. Os testes de `como-selos` e `como-leitura` caem com "selos não exportado" ou "lerComo não exportado".
- `static.spec.ts` passa na base; continua verde depois.
