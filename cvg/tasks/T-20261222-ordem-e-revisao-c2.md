---
id: T-20261222-ordem-e-revisao-c2
title: "Ordem sua e Revisão guardadas no servidor, com as rotas e o quadro que as lê"
titulo: "Guardar a ordem e a Revisão"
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
  - src/server/agile/registro.ts
  - src/server/runtime.ts
  - src/server/quadro.ts
  - src/server/tarefas.ts
  - vitest.config.ts
creates_paths:
  - src/lib/ordem.ts
  - src/server/painel-arquivo.ts
  - src/app/api/quadro/ordem/route.ts
  - src/app/api/quadro/revisao/route.ts
source_note: "F18a ordem-e-revisao"
created: 2026-12-24T13:13:41Z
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
accepted_at: 2026-12-24T13:28:23Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-24T13:21:54Z
signed_off_sig: hmac-sha256-v3:705d1b9b:61978e07b70f403121838a7d69946710460bd360ffc58bb494e3419d2d5e34c0
accepted_tier: 1
accepted_attempt_id: 27d0f6b2-893f-4c7c-bb52-978d5425e7fa
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:61978e07b70f403121838a7d69946710460bd360ffc58bb494e3419d2d5e34c0
acceptance_record_digest: sha256:34358bbbc386bef8097646445fa33fa0ce64a7cdb2d4d8c2162ad1844863ead1
---
Papel: worker Ivo | especialista-dados-ts; leia a definição dele e atue como tal.

# Ordem do quadro: a conta, o arquivo, as rotas e o que o quadro e a lista recebem

## Pedido do dono
"alterar sua ordem de prioridade" (23/12): a ordem que o dono monta no quadro tem de valer para o servidor, para os dois quadros e para a fila. "retirando a tarefa do quadro" e "coloca uma tag de Revisão na tarefa" (23/12): tirar uma tarefa do quadro põe a tag Revisão, e a tarefa continua guardada. Esta folha cobre a conta, o arquivo, as rotas e o que o quadro e a lista recebem (R-4, R-5, R-7, R-15, R-18, R-21, R-22). Arrastar na tela, o botão de tirar, a página da tarefa e a fila da Factory ficam fora.

Contrato privado completo (não vai para o repositório): `~/.local/share/agent-observatory-specs/SPEC_F61_ORDEM_DO_QUADRO.md`, seções 4, 5 e anexos A, B, C, D e H. A decisão sobre "Desfazer" está no fim deste corpo.

## Behavior
- **B-1** (R-5): com a lista guardada, a coluna sai com os números da lista primeiro, na ordem dela, e depois os outros na regra de hoje. Subir, descer, tarefa nova, filtro ligado e faixa de épico seguem a tabela A da spec (O-1 a O-7) [pedido: "alterar sua ordem de prioridade"]
- **B-2** (R-4): a ordem é uma só. A tarefa guarda o lugar quando muda de coluna; em Revisão ela sai da conta e volta como primeira se era a mais alta; número que não está na coluna é ignorado (O-8 a O-12) [pedido: "alterar sua ordem de prioridade"]
- **B-3** (R-5, R-6 no servidor): `aplicaTopo` põe o trecho na frente, na ordem dele, e mantém o resto da lista; `aplicaAutomatica` tira só os números dados (O-13, O-14) [pedido: "alterar sua ordem de prioridade"]
- **B-4** (R-7): a ordem e a Revisão vêm do arquivo `painel.jsonl`; sobrevivem a reinício (outro carregamento do módulo lê a mesma lista e a mesma versão) (P-1 a P-4) [pedido: "alterar sua ordem de prioridade"]
- **B-5** (R-21): o arquivo só cresce: as linhas de antes ficam byte a byte; a linha de ordem e a de tag têm o formato da spec; a pasta nasce 0700 e o arquivo 0600 (P-5, P-9, P-10) [pedido: "coloca uma tag de Revisão na tarefa"]
- **B-6** (R-21): sem permissão ou com arquivo só de leitura, a gravação lança erro e o arquivo fica igual (P-11, P-12) [pedido: "coloca uma tag de Revisão na tarefa"]
- **B-7** (R-15, R-18): na Revisão vale a última linha de cada tarefa: `posta: false` devolve ao quadro, e a hora de saída é a da última linha posta (P-8) [pedido: "retirando a tarefa do quadro"]
- **B-8** (R-7): linha estragada não conta e não apaga nada: meia linha no fim fica onde está, a próxima começa numa linha nova; linha de tipo ou versão desconhecidos, ou com dado errado, é pulada (P-6, P-7) [pedido: "alterar sua ordem de prioridade"]
- **B-9** (R-7): depois de gravar, as respostas prontas (fila normal e fila da hora) são marcadas como mudadas e cada tela aberta é avisada uma vez; sem respostas prontas (linha à parte), não quebra (A-1, A-2) [pedido: "alterar sua ordem de prioridade"]
- **B-10** (R-1, R-2, R-6): `POST /api/quadro/ordem` com `{"topo": [...]}` ou `{"automatica": [...]}`, e `POST /api/quadro/revisao` com `{"tarefa": n, "posta": b}`, gravam, respondem `{ "versao": n }` e avisam uma vez; a versão só cresce (R-1, R-2, R-6) [pedido: "coloca uma tag de Revisão na tarefa"]
- **B-11** (R-3, R-21): origem que não é `http://127.0.0.1:<PORT>` ou `http://localhost:<PORT>`, origem ausente, outra porta ou `Content-Type` que não é JSON: 403, arquivo byte a byte igual, sem aviso (R-3) [pedido: "coloca uma tag de Revisão na tarefa"]
- **B-12** (R-4): corpo inválido: 400, arquivo igual, sem aviso. Na ordem: chave única, lista de 1 a 2.000 inteiros positivos sem repetir. Na Revisão: `tarefa` inteiro positivo e `posta` booleano (R-4) [pedido: "alterar sua ordem de prioridade"]
- **B-13** (R-5): falha ao gravar: 500, arquivo igual, sem aviso (R-5) [pedido: "alterar sua ordem de prioridade"]
- **B-14** (R-15): tarefa em Revisão sai de `cartoes` e do `total` da coluna; a coluna diz quantas há em Revisão (`revisao`); `quadro.ordem` traz `{ versao, lista }` (Q-1) [pedido: "retirando a tarefa do quadro"]
- **B-15** (R-4, R-18): os cartões seguem a lista guardada, com a conta aplicada depois da regra de hoje; quem volta da Revisão cai no lugar que tinha (Q-2) [pedido: "alterar sua ordem de prioridade"]
- **B-16** (R-15): a lista de Tarefas traz `revisao`: a hora em que saiu do quadro, ou `null` (Q-3) [pedido: "coloca uma tag de Revisão na tarefa"]
- **B-17** (legado): sem arquivo, o quadro fica como hoje: `ordem` com versão 0 e lista vazia, `revisao` 0 em toda coluna (Q-4) [pedido: "alterar sua ordem de prioridade"]
- **B-18** (R-22): a `OBS_AGILE` dos testes aponta para uma pasta temporária do sistema; gravar por ela não muda o `factory.jsonl` real e não cria `painel.jsonl` lá (T-1, T-2) [pedido: "coloca uma tag de Revisão na tarefa"]

## Onde mexer (arquivo e função)
1. `src/lib/ordem.ts` (novo, puro, sem servidor, banco ou React):
   - `aplicaOrdem(natural: readonly number[], lista: readonly number[]): number[]`: devolve os números de `lista` que estão em `natural`, na ordem de `lista`, e depois o resto de `natural` na ordem dele. `natural` já vem sem quem está em Revisão.
   - `aplicaTopo(lista, trecho): number[]`: devolve `[...trecho, ...lista sem os de trecho]`.
   - `aplicaAutomatica(lista, numeros): number[]`: devolve `lista` sem os de `numeros`.
2. `src/server/painel-arquivo.ts` (novo): `export interface Painel { versao: number; lista: number[]; revisao: Map<number, string> }`; `lePainel(): Painel` (sem arquivo: versão 0, sem criar nada); `gravaOrdem(acao: { topo } | { automatica }): number` (calcula com `aplicaTopo` ou `aplicaAutomatica` e acrescenta a linha `tipo: "ordem"`, com `moveu` = último do trecho, ou `null` na automática); `gravaRevisao(tarefa, posta): number` (acrescenta a linha `tipo: "tag"`). As duas são síncronas e devolvem a versão nova. Versão = linhas boas de tipo conhecido. Se o arquivo não termina em quebra de linha, a gravação põe uma antes. Falha: lança erro.
3. `src/server/agile/registro.ts` (touch): trocar `const pasta` por `export const pasta`. Mais nada.
4. `src/server/runtime.ts` (touch): `export function avisaGravacao(): void`. Chama `runtime()`, depois `prontas?.mudou()`, `naHora?.mudou()` e `listeners.forEach((l) => l([]))`.
5. `src/app/api/quadro/ordem/route.ts` (novo): `export async function POST(request: Request)`. Ordem: origem (`http://127.0.0.1:${PORT}` ou `http://localhost:${PORT}`, `PORT` padrão 4317), `Content-Type` (aceita parâmetros), corpo. Depois `gravaOrdem` e `avisaGravacao()`, só se gravou. Erro de gravação: 500.
6. `src/app/api/quadro/revisao/route.ts` (novo): o mesmo esquema, com `gravaRevisao`.
7. `src/server/quadro.ts` (touch): `Quadro` ganha `ordem: { versao, lista }`, lido de `lePainel()`. `Coluna` ganha `revisao: number`. Quem está em Revisão sai de `cartoes` e de `total`, e conta em `revisao` da coluna em que cairia. Depois do `.sort(ordem)` (regra de hoje), a coluna passa por `aplicaOrdem(natural, lista)`, com `natural` sem a Revisão. Sem arquivo, o resultado não muda.
8. `src/server/tarefas.ts` (touch): `Tarefa` ganha `revisao: string | null`, preenchido em `tarefasDoOrca` com a hora de `lePainel().revisao`. Nenhuma regra do Dashboard muda (D7: o Dashboard continua contando a tarefa).

## Context
Esta folha é uma só (decisão do coordenador). Oito arquivos de produto, dentro do limite de doze da casa. Para ela, os seis contratos já commitados em `fa0cc2a9` na branch `leonardochalhoub/arrasta-cartoes` (`cvg/tasks/T-20261224-ordem-e-revisao-*.md`) são o detalhamento e não devem ser usados como seis folhas. Os testes desta folha já estão no repositório (`fa0cc2a9`):
- Novos: `tests/unit/ordem-conta.spec.ts` (14 testes), `tests/unit/ordem-arquivo.spec.ts` (12), `tests/unit/ordem-aviso.spec.ts` (2), `tests/unit/ordem-rotas.spec.ts` (6), `tests/unit/ordem-quadro.spec.ts` (4), `tests/unit/ordem-pasta-testes.spec.ts` (2).
- Ajustado: `tests/integration/server.ts` (`OBS_AGILE` numa pasta temporária que não existe).
- Dados inventados: "Loja Aurora", tarefas 101 a 104. Horas com a conta ao lado (São Paulo é UTC-3). Nenhum dado real nos testes.
- A folha B (`ec2b6366`) já põe `OBS_AGILE` numa pasta temporária em `tests/e2e/app.ts`. Esta folha não mexe em e2e nem em tela.

## Ciclo anterior

- causa: o teste P-12 apagava a pasta e a limpeza mexia nela de novo
- correcao: o teste limpa uma vez só; o código do ciclo 1 volta
- skill: factory-licoes

## Goal
A ordem e a Revisão são guardadas só pelo painel, valem no servidor e nos quadros, e as tarefas em Revisão saem do quadro e voltam no mesmo lugar, sem nenhum teste tocar a pasta real.

## Mensagens esperadas na base
Medido em 24/12 nos lotes de teste: 40 de 40 testes novos vermelhos pelo motivo previsto (módulo ou função inexistente; em T-1 e T-2, `OBS_AGILE` aponta para `tests/fixtures/agile-sem-registro`, dentro do repositório, e T-2 para antes de gravar). Os 14 arquivos antigos de `eval_2` estão verdes na base: medidos 100 testes em 13 deles, em 50 s (o `agile-registro.spec.ts` não foi medido à parte).

## Rótulos
- texto novo: nenhum (esta folha não tem tela)

## Bordas
- entrada: lista vazia, número repetido, zero, negativo, decimal, texto, chave dupla, JSON inválido e lista de 2.001 itens (tests/unit/ordem-rotas.spec.ts, eval_1); origem errada, sem origem, outra porta e outro tipo (tests/unit/ordem-rotas.spec.ts, eval_1); coluna com um ou dois cartões e coluna vazia (tests/unit/ordem-conta.spec.ts, eval_1)
- legado: sem arquivo, versão 0 e lista vazia, sem criar nada (tests/unit/ordem-arquivo.spec.ts, eval_1); sem arquivo, o quadro fica como hoje (tests/unit/ordem-quadro.spec.ts, eval_1); número inexistente ou de tarefa cancelada é ignorado (tests/unit/ordem-conta.spec.ts, eval_1); `charset` no `Content-Type` vale (tests/unit/ordem-rotas.spec.ts, eval_1)
- colisao: duas gravações seguidas, a última vale (tests/unit/ordem-arquivo.spec.ts, eval_1); duas abas, a segunda se acerta na leitura seguinte
- tempo: dois movimentos seguidos gravados um de cada vez, na ordem (tests/unit/ordem-arquivo.spec.ts, eval_1); a hora da linha não decide a ordem, a lista decide (tests/unit/ordem-arquivo.spec.ts, eval_1); a resposta atrasada não muda o que outra gravação guardou (tests/unit/ordem-rotas.spec.ts, eval_1)
- falha: meia linha no fim (tests/unit/ordem-arquivo.spec.ts, eval_1); arquivo só de leitura e pasta sem permissão (tests/unit/ordem-arquivo.spec.ts, eval_1); servidor com a gravação falha: 500, sem aviso (tests/unit/ordem-rotas.spec.ts, eval_1); sem respostas prontas na linha à parte, o aviso não quebra (tests/unit/ordem-aviso.spec.ts, eval_1)
- real: a pasta real do registro não muda e não ganha `painel.jsonl` (tests/unit/ordem-pasta-testes.spec.ts, eval_1); a medida com os cartões de hoje não é desta folha (sem tela)

## Success Criteria

```bash
# eval_1: typecheck e os seis arquivos de unidade novos (conta, arquivo, aviso, rotas, quadro e pasta de testes)
# eval_2: os antigos que importam quadro, tarefas e registro (até 2 min, sem tela)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail &&
  npm run typecheck 2>&1 | tail -40 &&
  timeout 120 npx vitest run tests/unit/ordem-conta.spec.ts tests/unit/ordem-arquivo.spec.ts tests/unit/ordem-aviso.spec.ts tests/unit/ordem-rotas.spec.ts tests/unit/ordem-quadro.spec.ts tests/unit/ordem-pasta-testes.spec.ts --maxWorkers=2 2>&1 | tail -40
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail &&
  timeout 120 npx vitest run tests/unit/agile-arvore.spec.ts tests/unit/agile-factory-epico.spec.ts tests/unit/agile-registro.spec.ts tests/unit/caminho-dados.spec.ts tests/unit/desempenho-na-hora.spec.ts tests/unit/espera-do-github.spec.ts tests/unit/estados-ligacao.spec.ts tests/unit/filtro-na-coluna.spec.ts tests/unit/quadro.spec.ts tests/unit/situacao.spec.ts tests/unit/supervisor-que-volta.spec.ts tests/unit/tarefa-arquitetura.spec.ts tests/unit/tarefas-do-orca.spec.ts tests/unit/tarefas-numeros.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos sem erro, e os seis arquivos de unidade novos passam (conta, arquivo, aviso, rotas, quadro e pasta de testes)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15, B-16, B-17, B-18]
    terminal: true
    expected_duration_sec: 150
  - id: eval_2
    description: "os 14 arquivos antigos que importam quadro, tarefas e registro seguem verdes (sem tela)"
    runnable: bash
    check_type: deterministic
    verifies: [B-9, B-14, B-15, B-16, B-17]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 150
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

## Arquivos

Touches (arquivos existentes; o `tests/integration/server.ts` já foi alterado em `fa0cc2a9`):
- `src/server/agile/registro.ts`
- `src/server/runtime.ts`
- `src/server/quadro.ts`
- `src/server/tarefas.ts`
- `vitest.config.ts` (infraestrutura de teste: `OBS_AGILE` vira pasta temporária)

Creates (produto, 4 arquivos):
- `src/lib/ordem.ts`
- `src/server/painel-arquivo.ts`
- `src/app/api/quadro/ordem/route.ts`
- `src/app/api/quadro/revisao/route.ts`

Creates (testes, 6 arquivos, já no repositório em `fa0cc2a9`; ninguém os altera nesta folha):
- `tests/unit/ordem-conta.spec.ts`
- `tests/unit/ordem-arquivo.spec.ts`
- `tests/unit/ordem-aviso.spec.ts`
- `tests/unit/ordem-rotas.spec.ts`
- `tests/unit/ordem-quadro.spec.ts`
- `tests/unit/ordem-pasta-testes.spec.ts`

Total fora de `tests/`: 9 (8 de produto e `vitest.config.ts`), dentro do limite de 12.

## Desfazer

A spec manda: "Desfazer" é um `topo` com os cartões da coluna que estavam na lista, na ordem de antes. Esta folha segue exatamente isso, com `aplicaTopo` como escrito. Nenhuma regra nova. Pergunta em aberto para o dono, que a spec não responde: como `topo` mantém na lista o cartão movido, desfazer não volta à posição exata quando esse cartão não estava na lista antes. Se o dono quiser a posição exata, é decisão dele, e não entra nesta folha.

## Papéis
- supervisor: Helena | agentspec:architect:genai-architect
- worker: Ivo | especialista-dados-ts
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
