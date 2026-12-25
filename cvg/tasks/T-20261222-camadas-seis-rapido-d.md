---
id: T-20261222-camadas-seis-rapido-d
title: "Tokenomics: seis itens do bloco inteiros na primeira tela, e o aquecimento dos níveis das camadas"
titulo: "Camadas: seis itens na tela e aquecimento dos níveis"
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
  - src/components/tokenomics.css
  - src/server/runtime.ts
creates_paths: []
source_note: "F18a camadas-seis-rapido: CSS de duas colunas, fila da hora e aquecimento dos níveis"
created: 2026-12-25T11:26:11Z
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

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-25T12:21:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c6efb5acaf88b18f077d2d0416e232536356de08cab9ecab8bc30ce550f7775a
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T12:36:36Z
accepted_tier: 1
accepted_attempt_id: 3384478b-f305-41b8-bbb0-1e6bbbffd0a7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c6efb5acaf88b18f077d2d0416e232536356de08cab9ecab8bc30ce550f7775a
acceptance_record_digest: sha256:62edf8e34b100d7b419b35d3912bd5e2957eba232919ca63deb8b69f45777882
---
Papel: worker Davi | especialista-telas.

# Tokenomics: seis itens do bloco inteiros na primeira tela, e o aquecimento dos níveis das camadas

## Pedido do dono
- "você mostra poucos números, gráficos interativos, especialmente em relação a números reais in and out que temos a cada layer até o mais granular." (pedido do dono, 24/12/2026)
- "você fez um conteúdo bom, mas dá pra melhorar." (pedido do dono, 24/12/2026)

Fonte: a spec `SPEC_F92_TOKENOMICS_CAMADAS.md` (fora do repositório), R-10 (cada passo em até 1 segundo), A-5 e A-6 (pelo menos seis linhas sem rolar o bloco). A folha `T-20261222-camadas-primeiro-e` (já no `painel-v1`) deixou esses dois pontos abertos. Os números da cena são inventados.

## Behavior
- **B-1** — Na aba Tokenomics, no bloco "O que entra e o que sai": em 1272 × 649 e em 984 × 662, com o topo de `#camadas` no alto da tela, pelo menos 6 itens `.camadas-item` ficam inteiros na janela (`top >= 0` e `bottom <= innerHeight`; visível em parte não conta). Em 390 px a lista continua com uma coluna e nada rola para o lado. A ordem de leitura e o teclado (Enter, Esc, foco) não mudam. A regra para 760 px ou mais é `@media (min-width: 760px) { .camadas-lista { grid-template-columns: repeat(2, minmax(0, 1fr)); } }`, e o botão `button.camadas-linha` só tira o `max-width` nesse mesmo bloco se a medida pedir (ver Open Questions). Os parágrafos (`.camadas p`) seguem com `max-width: 42ch`. [pedido: "você mostra poucos números"] Prova: CM-4 (e2e), CM-1 e CM-3 (já existentes), e TH-12, TE-10 e TA-3 (largura e contraste da aba, sem quebrar).
- **B-2** — `GET /api/tokenomics/camadas` responde na hora o que já foi calculado: a rota entra em `DA_HORA` de `src/server/runtime.ts`, e assim sai da fila da hora (`naHora`). Com a resposta guardada, o pedido não espera a conta nova, mesmo que o banco tenha mudado depois. [pedido: "gráficos interativos"] Prova: CS-3 (até 500 ms e hora de antes do pedido) e CS-4 (banco mudado, resposta calculada antes do pedido, até 500 ms) em `tests/integration/camadas-aquecimento.spec.ts`.
- **B-3** — Ao ligar, o aquecimento (`aquece` com `OITO`, em `src/server/runtime.ts`) calcula sozinho: o nível `tudo` dos períodos `dia`, `semana` e `mes`, e o nível `f<id>` de cada factory declarada (`donasDe(db).declaradas`) em `semana` e em `mes`. Os endereços saem de uma função pura exportada, `urlsDeCamadas(ids: string[]): string[]`, e são iguais aos que a tela pede: `periodo` antes de `camada`, sem `factory`, na forma `/api/tokenomics/camadas?periodo=semana&camada=fpadaria`. Os três `tudo` vêm primeiro, depois as factories na ordem da declaração. Os endereços do aquecimento entram depois dos dez de `OITO` e também na fila da hora. [pedido: "dá pra melhorar"] Prova: CA-1 a CA-3 (`tests/unit/camadas-aquecimento.spec.ts`, eval_1), CS-1 e CS-2 (controle) em `tests/integration/camadas-aquecimento.spec.ts`, e CM-5 (e2e: a tela pede com essa mesma forma).

## Onde mexer
1. `src/server/runtime.ts` (muda):
   - `DA_HORA` ganha `"/api/tokenomics/camadas"` (B-2).
   - Exportar `urlsDeCamadas(ids)` (B-3), função pura, sem `db`, que devolve os endereços na ordem acima, sem repetir.
   - Em `runtime()`, depois de montar `OITO`, ler `donasDe(db).declaradas` e passar os ids para `urlsDeCamadas`. Tudo isso entra em `aquece` com a fila `naHora`. `donasDe` roda no boot (`src/instrumentation.ts` chama `runtime()` ao ligar), não no primeiro pedido.
   - Se `donasDe` lançar, o servidor sobe e o aquecimento segue só com `OITO`. A mensagem de erro não vai ao log (ela pode citar caminho).
   - `OITO` continua com as dez entradas da lista atual, na mesma ordem.
2. `src/components/tokenomics.css` (muda): só a regra de duas colunas em `min-width: 760px` para `.camadas-lista` (e, se a medida pedir, `button.camadas-linha` com `max-width: none` no mesmo bloco). Nenhuma cor nova; nenhuma regra fora de `.camadas*` e `.tk .camadas`.
3. Testes (já commitados pelo supervisor, antes da assinatura): `tests/unit/camadas-aquecimento.spec.ts` (novo), `tests/unit/traces-na-hora.spec.ts` (TNH-2d ajustada para 13, com `OBS_FACTORIES` fixado em arquivo inexistente), `tests/integration/camadas-aquecimento.spec.ts` (novo) e `tests/e2e/tokenomics-camadas.spec.ts` (CM-4 e CM-5 acrescentados; CM-1 a CM-3 ficam como estão).

## Armadilhas
- A chave da resposta guardada é o endereço inteiro (`BASE + caminho + busca`). Outra ordem de parâmetros, ou um `factory=` a mais, não acha o aquecido e calcula de novo: CS-1 pega isso.
- A rota só sai da fila da hora se entrar em `DA_HORA` com o caminho exato (`reply` compara `pathname`). Sem isso, CS-3 e CS-4 esperam a conta e reprovam.
- `aquecidas[1]` (a tabela de Traces) e os índices de `TNH-2d` dependem de a lista nova vir depois das dez de `OITO`.
- A cena de integração fixa `OBS_FACTORIES` com sete factories. Sem isso, `donasDe` lê o `factories.yaml` da máquina e a cena muda de uma máquina para outra.
- `donasDe` tem custo na primeira chamada (a conta de donas, em `src/server/factories.ts`): por isso roda uma vez no boot, e não por pedido.
- `respostas-prontas.spec.ts` (RI-6) tem a sua cópia da lista de dez e não muda; mas as dezessete contas novas entram na fila antes do pedido das dez. Por isso ele roda na eval_2.
- A tela (`src/components/tokenomics/camadas.tsx`) é a referência: se a ordem dos parâmetros mudar lá, CM-5 reprova e o aquecimento deixa de bater. Não se muda a tela para casar com o servidor.

## Context
- A rota já está em `ROTAS` (`src/server/respostas-worker.ts`): a resposta sai da linha à parte. Esta folha não muda essa lista.
- O contrato anterior (`T-20261222-camadas-primeiro-e`, "Onde mexer" 3b) dizia que a rota não entra no aquecimento `OITO`. Esta folha reverte essa decisão (ver Open Questions).
- O mock do e2e de `/api/tokenomics/camadas` é o de `tests/e2e/tokenomics-camadas.spec.ts`, e não casa com `/api/tokenomics` (o regex da página não pega o endereço novo).
- Bloco e 760 px: a 2 colunas, cada item tem a mesma altura de hoje; o ganho vem de ter mais itens por linha da janela.

## Ciclo anterior

- causa: um teste antigo contava as contas do aquecimento e não foi ajustado na folha
- correcao: o teste antigo entrou no contrato
- skill: procurar testes que contam a lista que a folha aumenta

## Goal
Quem abre a aba Tokenomics vê seis itens do bloco inteiros na primeira tela, em 1272 × 649 e 984 × 662; e o nível `tudo` e o de cada factory já estão calculados quando a aba é aberta, com a resposta na hora.

## Rótulos
(nenhum texto novo: nenhuma chave em `src/i18n` muda nesta folha)

## Mensagens esperadas na base
- eval_1: `tests/unit/camadas-aquecimento.spec.ts` acusa `urlsDeCamadas is not a function` (CA-1 a CA-3), e `tests/unit/traces-na-hora.spec.ts` acusa TNH-2d com `expected [...] to have a length of 13 but got 10`. Medido na base com o vitest, em 15 casos: 4 falham, 11 passam. `tests/unit/tokenomics-aquecimento.spec.ts` (TK-A1) passa na base e tem de continuar passando.
- eval_2 (predito, não medido na base: o navegador e o servidor não rodaram nesta preparação): CM-4 falha em `toBeGreaterThanOrEqual(6)` (a lista de uma coluna mostra menos de seis itens inteiros); CS-1, CS-3 e CS-4 falham em `x-dados-de` maior ou igual ao pedido (sem aquecimento); CS-2 e CM-5 passam na base (são controles de forma).

## Bordas
- entrada: n/a — os ids vêm de `donasDe(db).declaradas`, que já valida o id da factory (`lerDeclaracao`, em `src/server/factories.ts`); sem teste nesta folha.
- legado: sem `factories.yaml`, a lista é só a dos três `tudo` (tests/unit/traces-na-hora.spec.ts, TNH-2d, com `OBS_FACTORIES` apontando para arquivo inexistente).
- colisao: `tudo` e `f<id>` são endereços diferentes; nenhum endereço sai duas vezes (tests/unit/camadas-aquecimento.spec.ts, CA-2).
- tempo: CS-3 e CS-4 medem até 500 ms no servidor de verdade, e a hora do cabeçalho é de antes do pedido (tests/integration/camadas-aquecimento.spec.ts).
- falha: n/a — se `donasDe` lançar no boot, o servidor sobe com `OITO` e sem as camadas, sem texto do erro no log; sem teste nesta folha (ver "Sem prova").
- real: n/a — factories, sessões e tarefas da cena são inventadas.

## Success Criteria

```bash
# eval_1: tipos e unidade. A lista do aquecimento (CA-1 a CA-3), TNH-2d e a guarda TK-A1 da lista OITO.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/camadas-aquecimento.spec.ts tests/unit/traces-na-hora.spec.ts tests/unit/tokenomics-aquecimento.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: servidor e tela. O build vem antes e fora da trava; a integração (aquecimento, na hora e a RI-6 da fila) roda com vitest;
# a trava do e2e só volta em volta do playwright: todos os CM (CM-1 a CM-5, o bloco inteiro), e TH-12 e TA-3 (largura e contraste, que o CSS atravessa).
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  timeout 420 nice -n 10 npx vitest run tests/integration/camadas-aquecimento.spec.ts tests/integration/respostas-prontas.spec.ts --maxWorkers=1 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-camadas.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-acertos.spec.ts tests/e2e/tokenomics-equipe.spec.ts -g "CM-|TH-12|TE-10|TA-3" --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: a lista de endereços do aquecimento (CA-1 a CA-3), a TNH-2d com as 13 entradas e a guarda da lista OITO (TK-A1)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "o servidor de verdade (aquecimento, resposta na hora, banco mudado, controles) e a tela (seis itens inteiros em 1272 e 984, a forma dos endereços, 390 px, largura e contraste da aba)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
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

## Sem prova
- Tempo do aquecimento e do primeiro clique com o banco real: a cópia real é medida pelo dono depois da implementação; o teste usa uma cena de sete factories e catorze sessões inventadas.
- Falha de `donasDe` no boot: o caminho de erro existe no código, mas não tem teste nesta folha.
- Dezenas de tarefas do Orca na cena: não há gerador pronto no helper de integração; a cena usa sessões. Ver Open Questions.
- Tema escuro e 984 px para a lista de duas colunas: só a conferência visual da prévia; TH-12 e TA-3 medem contraste e largura nos dois temas, mas não a posição dos itens.
- Ordem de leitura por linha em duas colunas: não há teste de leitura de tela; só o teclado (CM-2, existente).

## Anti-Patterns
- Nada de conversa, nome de projeto real, título de tarefa ou caminho pessoal em teste, contrato ou commit (o repositório é público).
- Não mudar `src/components/tokenomics/camadas.tsx` para casar com o servidor: a tela é a referência.
- Não aquecer `periodo=intervalo` nem nenhum endereço com `factory=`: fora do pedido da tela.
- Não tirar o `max-width` de `button.camadas-linha` sem medida que peça; não tirar o de `.camadas p` em nenhum caso.
- Não usar `>/dev/null 2>&1` em teste, tipos ou build: o eval mostra o fim da saída.
- Não editar CM-1 a CM-3, CS-1 a CS-4 ou CA-1 a CA-3 para passar; se uma delas falhar, o motivo vai no HANDOFF.

## Do-Not-Touch
- `src/server/prontas.ts` (`aquece`, `criaProntas`: só reuso)
- `src/server/factories.ts` (`donasDe`, `lerDeclaracao`: só reuso)
- `src/server/recorte.ts`
- `src/server/respostas-worker.ts` (a rota já está em `ROTAS`)
- `src/server/camadas.ts`
- `src/app/api/tokenomics/camadas/route.ts`
- `src/components/tokenomics/camadas.tsx`
- `src/instrumentation.ts`
- `src/server/metrics.ts`
- `src/server/pricing.ts`
- `src/i18n/tokenomics.json`
- `tests/unit/camadas-aquecimento.spec.ts`
- `tests/unit/traces-na-hora.spec.ts`
- `tests/unit/tokenomics-aquecimento.spec.ts`
- `tests/integration/camadas-aquecimento.spec.ts`
- `tests/integration/respostas-prontas.spec.ts`
- `tests/e2e/tokenomics-camadas.spec.ts`
- `tests/e2e/tokenomics-historia.spec.ts`
- `tests/e2e/tokenomics-acertos.spec.ts`
- `tests/e2e/tokenomics-equipe.spec.ts`
- `tests/unit/helpers.ts`
- `tests/e2e/app.ts`

## Open Questions
1. Reverte a decisão anterior (a rota não entrava em `OITO`): esta folha põe os níveis no aquecimento porque B-2 e B-3 o pedem. Confirmar com o coordenador antes da assinatura.
2. `button.camadas-linha` tem `max-width: 42ch` (regra B-6b, que fala de "item de texto"), e B-1 pede `max-width: none` nele em 760 px ou mais. O worker mede: se 42ch no botão já deixa seis itens inteiros, o limite fica. Só sai com a medida.
3. A cena da integração tem sete factories e catorze sessões, não "dezenas de tarefas" do Orca: não há gerador de tarefas no helper de integração. Se o coordenador quiser tarefas, é outra folha, ou um gerador em `tests/fixtures`.
4. TNH-2d sai de 10 para 13 entradas, por causa da lista nova. É ajuste da expectativa, feito já no commit do contrato, e não mudança de lógica.

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter `src/server/runtime.ts` e `src/components/tokenomics.css` ao `painel-v1`; a rota e a tela continuam como estão. Nenhum dado é alterado: nada de banco, nada de fonte.

## Observability Hooks
(none)
