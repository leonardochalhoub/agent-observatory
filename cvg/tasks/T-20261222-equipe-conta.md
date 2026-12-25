---
id: T-20261222-equipe-conta
title: "Tokenomics: custo da equipe por mês e prazo em conta pura"
titulo: "Equipe com custo por mês e prazo, em conta pura"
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
  - config/tokenomics.json
  - tests/fixtures/tokenomics-config.json
  - tests/unit/equipe-conta.spec.ts
  - tests/unit/tokenomics.spec.ts
creates_paths:
  - src/lib/equipe.ts
source_note: "tarefa 295, folha 1 (equipe-conta) da spec de tokenomics v5, com o anexo I (descontos da R-23)"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "base painel-v1; nenhuma outra folha da tarefa 295 precisa estar pronta"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
evidence_refs: []

tests:
  paths:
    - tests/unit/equipe-conta.spec.ts
    - tests/unit/tokenomics.spec.ts
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-25T03:53:58Z
signed_off_sig: hmac-sha256-v3:705d1b9b:dd0b9f81931b9d77a40e689ae1f2244a6638bc9dc3429e9571ed03447b73b104
---

Papel: worker Lia | especialista-dados-ts.

# Tokenomics: custo da equipe por mês e prazo em conta pura

## Pedido do dono
"Está falando de salários mensais ou anuais?"
"a conta deve ser Justa e correta, não ajudar time"
"a engenharia agêntica é mais barata"
"deve passar de 5 para 6,5 de 8 por dia útil"
"mais 1000 de Vale-Alimentação, Saúde Odonto, PPR, décimo terceiro salário, fgts"
"o estimado para uma equipe de N pessoas e papéis"
"salário 16000-18000 reais"
"traçar um baseline de custos dentro de uma equipe"

## Behavior
- **B-1** — Cada valor em dinheiro da equipe sai com a unidade na conta: a de 8 custa R$ 173.951 por mês e R$ 2.087.416 por ano; a de 3, R$ 77.571 por mês; a de 20, R$ 407.811 por mês. Os números vêm de `custoEquipeMes` e de `contaEquipe(...).custoAno` [pedido: "Está falando de salários mensais ou anuais?"]
- **B-2** — Os salários vêm da config, em faixa baixo, provável e alto por papel: Sênior ou Lead 16.000 / 17.000 / 18.000; Pleno 10.000 / 11.000 / 12.000; Júnior 4.000; Gerente de produto ou de projeto 12.000 / 15.000 / 18.000; Analista de projetos 8.000. A equipe de 3 soma [38.000, 43.000, 48.000]; a de 8, [86.000, 94.000, 102.000]; a de 20, [200.000, 218.000, 236.000] [pedido: "salário 16000-18000 reais"]
- **B-3** — Cada papel abre em nove itens, nesta ordem, cada um com o campo `de` (dono, lei, F2 a F6 ou hipótese): salário, 13º, terço de férias, FGTS, INSS da empresa, vale-alimentação, plano de saúde da família, odonto da família e PPR. O Lead provável soma R$ 30.103,08 [pedido: "mais 1000 de Vale-Alimentação, Saúde Odonto, PPR, décimo terceiro salário, fgts"]
- **B-4** — A equipe parte de 3, 8 ou 20 pessoas (`equipeDoConfig`), e `ajusta` muda um papel com + e −. Um Júnior a mais na de 8 leva o custo a R$ 183.355,52 por mês. Nenhum papel fica negativo [pedido: "traçar um baseline de custos dentro de uma equipe"]
- **B-5** — A hora útil é 6,5 de 8, na config (`horasUteisDia: 6.5`), e o mês tem 21 dias úteis (`diasMes: 21`) [pedido: "deve passar de 5 para 6,5 de 8 por dia útil"]
- **B-6** — O prazo sai de quem constrói: dias úteis = horas de pessoa ÷ (soma de `rende` × 6,5), e meses = dias úteis ÷ 21. Com os descontos zerados, a de 8 leva 100, 200 e 400 dias úteis para H = [3.068, 6.136, 12.272] e custa R$ 767.683,58, R$ 1.656.679,32 e R$ 3.555.982,98 no período. Sem quem construa, o prazo fica vazio com o motivo `falta quem construa` [pedido: "traçar um baseline de custos dentro de uma equipe"]
- **B-7** — `seuTempoReais(cfg, horas)` = horas × custo por mês do Lead provável ÷ (21 × 6,5). 50 horas valem R$ 11.026,77 [pedido: "a engenharia agêntica é mais barata"]
- **B-8** — N = [horas da equipe baixa ÷ horas suas alta; horas da equipe provável ÷ horas suas provável; horas da equipe alta ÷ horas suas baixa], e só mão na massa = [H baixo ÷ suas alta; H provável ÷ suas provável; H alto ÷ suas baixa]. Os dois usam horas brutas: os descontos não mudam nenhum dos dois. Dono com zero hora deixa os dois vazios [pedido: "o estimado para uma equipe de N pessoas e papéis"]
- **B-9** — Os descontos da R-23 são parâmetros da config, um por linha: férias por fator 12/11 (`descontos.ferias`, de "lei: CLT art. 130"); contratar, 1 mês no prazo sem pagamento (`descontos.contratar`, hipótese); rampa, 3 meses no prazo pagos (`descontos.rampa`, hipótese). `contaEquipe` devolve as linhas `trabalho`, `ferias`, `contratar` e `rampa`, cada uma com meses e custo por cenário, e o total é a soma delas. Com a equipe de 8 e os descontos da config, o provável dá 302,18 dias úteis e R$ 2.329.140,52 [pedido: "a conta deve ser Justa e correta, não ajudar time"]
- **B-10** — A espera entre tarefas não é número. A config a guarda como texto, `descontos.espera.texto` = "não descontada, sem fonte; isso favorece a equipe", e ela não entra em nenhuma linha do prazo nem do custo [pedido: "a conta deve ser Justa e correta, não ajudar time"]

## Context
- Fonte única: a spec F93 da Factory (fora do repositório), seções 4, 5 (A-1, A-2, A-3, A-4), anexo B (custo de uma pessoa), anexo C (prazo e N) e anexo I (descontos e valores refeitos). Só leitura.
- Referência de cálculo: os scripts de conta por fora da Factory, fora do repositório. Nenhum caminho deles entra aqui.
- Regra do repositório: nenhum dado real em teste, config, contrato ou commit. Por isso os testes usam horas de pessoa inventadas (ver "Onde mexer"). Os números de A-3 e A-4 com horas reais não entram aqui.
- Hoje a aba usa `prazo`, `folha` e `custoTime` de `src/lib/tokenomics.ts`, com os times antigos (`times`). Esta folha NÃO liga a aba à conta nova. A ligação é da folha da tela (ver "Open Questions").

## Goal
Existe `src/lib/equipe.ts`, com funções puras e a conta de custo, prazo, descontos e N, lendo a chave `equipe` de `config/tokenomics.json`. Os testes de `tests/unit/equipe-conta.spec.ts` passam, a regressão de `tests/unit/tokenomics.spec.ts` (TK-12, com a chave nova) passa, e nada mais da aba muda.

## Onde mexer (arquivo e função)
- `src/lib/equipe.ts` (novo). Exporta, com estes nomes e assinaturas:
  - tipos: `Cenario = [number, number, number]` (baixo, provável, alto); `Equipe = Record<string, number>` (quantas pessoas por id de papel); `EquipeCfg` (o tipo da chave `equipe`).
  - `equipeDoConfig(cfg, pessoas: number): Equipe`, a partir de `cfg.equipes`.
  - `ajusta(cfg, eq, papel: string, delta: 1 | -1): Equipe`, devolve um objeto novo, nunca abaixo de 0.
  - `itensPessoa(cfg, papel: string, i: 0 | 1 | 2): { id: string; valor: number; de: string }[]`, nove itens na ordem salario, decimo, terco, fgts, inss, vale, saude, odonto, ppr. Base = s + s÷12 + s÷36 (divisores da config). FGTS e INSS = taxa × base. Saúde e odonto = valor por pessoa × `familia`. PPR = s × `mesesPorAno` ÷ 12.
  - `custoPessoaMes(cfg, papel, i): number`, soma dos nove itens.
  - `custoEquipeMes(cfg, eq): Cenario`, soma de quantos × custo por pessoa.
  - `seuTempoReais(cfg, horas: number): number`, horas × custo do Lead provável ÷ (diasMes × horasUteisDia).
  - `contaEquipe(cfg, eq, horas: { H: Cenario | null; dono: Cenario | null })`, devolve `{ pessoas, rende, salariosMes: Cenario, custoMes: Cenario, custoAno: number, horasEquipe: Cenario | null, N: Cenario | null, maoNaMassa: Cenario | null, prazo: Prazo | null, motivo: string | null }`, com `Prazo = { linhas: { id: "trabalho" | "ferias" | "contratar" | "rampa"; meses: Cenario; custo: Cenario }[]; meses: Cenario; diasUteis: Cenario; custo: Cenario }`.
    - `rende` = soma de quantos × rende. Dias brutos = H ÷ (rende × 6,5). Meses brutos = dias ÷ 21.
    - Linhas: trabalho = bruto (custo = bruto × custo do mês). Férias = bruto × (num ÷ den − 1), paga. Contratar = `meses` da config, custo 0 se `paga` for falso. Rampa = `meses` da config, custo `meses × custo do mês` se `paga`.
    - `N = [horasEquipe[0] ÷ dono[2], horasEquipe[1] ÷ dono[1], horasEquipe[2] ÷ dono[0]]`, com horasEquipe = dias brutos × pessoas × 6,5. `maoNaMassa = [H[0] ÷ dono[2], H[1] ÷ dono[1], H[2] ÷ dono[0]]`. Os dois são `null` se faltar H ou dono, se algum dono for 0, ou se rende for 0.
    - Sem quem construa (rende 0): `prazo` é `null` e `motivo` é `"falta quem construa"`. Sem H: `prazo` é `null` e `motivo` é `"sem horas"`.
    - Nenhum arredondamento dentro das funções. Arredonda só a tela.
  - Comentário no topo do arquivo: as fórmulas acima, com a fonte de cada uma (F2 a F6, lei, hipótese).
- `config/tokenomics.json`: ACRESCENTAR a chave `equipe`, e não mexer nas chaves `times`, `cambio`, `fontes` e `fotos`. Forma:
  - `horasUteisDia: 6.5`, `diasMes: 21`.
  - `papeis`: uma linha por papel, com `id`, `nome`, `salario: [baixo, provável, alto]`, `rende` (Lead 1; Pleno 0,77; Júnior 0,41; Gerente 0; Analista 0) e `de`.
  - `itens`: `decimo: {divisor: 12, de: "lei"}`, `terco: {divisor: 36, de: "lei"}`, `fgts: {taxa: 0.08, de: "lei"}`, `inss: {taxa: 0.278, de: "lei: 20% + 2% + 5,8%; F2"}`, `vale: {valor: 1000, de: "dono"}`, `saude: {porPessoa: 709.5, de: "F3"}`, `familia: 2.79` (`de: "F4"`), `odonto: {porPessoa: 20, de: "hipótese"}`, `ppr: {mesesPorAno: 1, de: "hipótese; F5 não fixa valor"}`.
  - `equipes`: `[{pessoas: 3, quantos: {lider: 1, pleno: 1, gerente: 1}}, {pessoas: 8, quantos: {lider: 2, pleno: 3, junior: 1, gerente: 1, analista: 1}}, {pessoas: 20, quantos: {lider: 4, pleno: 8, junior: 4, gerente: 2, analista: 2}}]`.
  - `descontos`: `ferias: {num: 12, den: 11, de: "lei: CLT art. 130 (não conferido nesta folha)"}`, `contratar: {meses: 1, paga: false, de: "hipótese"}`, `rampa: {meses: 3, paga: true, de: "hipótese: subida reta nos 6 meses de F11 perde metade"}`, `espera: {texto: "não descontada, sem fonte; isso favorece a equipe"}`.
  - `referencias`: F2, F3, F4, F5, F6 e F11, cada uma com `titulo`, `url` (ou `null` para a Lei 10.101/2000) e `consulta: "2026-12-24"`. Copiar título e URL da seção 8 da spec.
  - Nenhum nome de projeto, de repositório, de tarefa ou de caminho pessoal.
- `tests/fixtures/tokenomics-config.json`: copiar `config/tokenomics.json` depois de editar, para o TK-12 (`expect(cfg).toEqual(CFG)`) passar. Mais nada.
- Congelados, NÃO editar: `tests/unit/equipe-conta.spec.ts` (escrito e revisado nesta folha) e o TK-12 de `tests/unit/tokenomics.spec.ts` (já atualizado para a chave `equipe`).

## Behavior (testes que provam)
- `tests/unit/equipe-conta.spec.ts`, EQ-1 a EQ-17, cobrem B-1 a B-10, com as contas feitas antes escritas no comentário de cada teste.
- `tests/unit/tokenomics.spec.ts`, TK-12, cobre a chave nova na config e a fixture igual a ela (B-2 e B-3).

Cobertura por eval (cada B-n tem pelo menos um `verifies`):
- B-1 a B-10 → eval_1 (equipe-conta.spec.ts).
- B-2 e B-3 → eval_2 (TK-12 e a config).

## Bordas
- entrada: equipe vazia não gera NaN, e H ausente dá prazo vazio, não zero. (eval_1: "entrada")
- legado: `times`, `cambio`, `fontes` e `fotos` continuam na config, e a aba continua lendo `times` como hoje. (eval_1: "legado" e eval_2)
- colisao: um papel com zero pessoas sai do custo e não muda o prazo (o gerente não constrói). (eval_1: "colisao")
- tempo: o prazo em meses vira dias úteis com 21 da config, e não com 30 ou 22. (eval_1: "tempo")
- falha: sem quem construa o prazo é vazio com o motivo `falta quem construa`, não um prazo infinito; sem horas do dono o N é vazio. (eval_1: EQ-11 e EQ-14)
- real: a config e `src/lib/equipe.ts` não trazem caminho pessoal, nome de repositório nem nome de projeto, e a conta não lê disco nem rede. (eval_1: "real" e "pura")

## Success Criteria

```bash
# eval_1: tipos (tsc, até 60 s) e a conta pura (equipe-conta.spec.ts, um arquivo só). Sem tela nesta folha.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 60 npx tsc --noEmit 2>&1 | tail -40 && timeout 60 npx vitest run tests/unit/equipe-conta.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: regressão da aba e a chave nova na config (TK-12), um arquivo só. Sem build, sem tela.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 170 npx vitest run tests/unit/tokenomics.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (tsc) e a conta pura da equipe (equipe-conta.spec.ts): custo por mês e ano, faixas, itens, descontos linha por linha, prazo, N e bordas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "tokenomics.spec.ts inteiro: TK-12 com a chave equipe e a fixture igual à config; nada da aba muda"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 170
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
Apagar `src/lib/equipe.ts`, tirar a chave `equipe` de `config/tokenomics.json` e copiar de novo a config para `tests/fixtures/tokenomics-config.json`. A aba não muda nesta folha, então não há tela para reverter.

## Papéis
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Lia | especialista-dados-ts
- juiz: Teo | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- ajustar o número esperado para o código passar, em vez de corrigir a conta
- editar `tests/unit/equipe-conta.spec.ts` ou o TK-12 para afrouxar uma asserção
- pôr horas reais, salário real ou caminho pessoal em config, teste ou comentário
- ligar `src/lib/tokenomics.ts` à conta nova nesta folha

## Do-Not-Touch
- `src/lib/tokenomics.ts`
- `src/server/tokenomics.ts`
- `src/app/tokenomics/page.tsx`
- `src/components/tokenomics/equipe.tsx`
- `src/i18n/tokenomics.json`
- `tests/unit/tokenomics-equipe.spec.ts`
- `tests/unit/tokenomics-historia.spec.ts`
- `tests/e2e/tokenomics-dados.ts`
- `tests/fixtures/tokenomics-amostra.html`
- `next-env.d.ts`

## Open Questions
- **A-2 arredonda diferente.** A spec diz R$ 183.355 para a equipe de 8 com um Júnior a mais. A conta dá R$ 183.355,52, que arredonda para R$ 183.356. O teste EQ-5 segue a conta (183.355,52). Confirmar qual vale.
- **A-3 e A-4 com horas reais ficam fora do repositório.** Os números dessas duas linhas da spec (e os do anexo I) saem de horas reais das tarefas e das horas do dono. Pela regra do repositório, esses valores não entram em teste nem em commit. Os testes usam horas inventadas, com contas escritas. A conferência com os números reais fica no script do coordenador, fora do repositório.
- **A ligação da aba fica para a folha da tela.** A spec põe `src/lib/tokenomics.ts` na folha 1, mas ligar a aba muda a tela e os testes que dependem de `times` (TK-5, TK-8, TKE-3, e2e da aba), e isso passa do limite de 5 arquivos. Esta folha é só a conta pura e a config. Confirmar se a ligação vai na folha 3.
- **Lei citada, não conferida.** A férias ×12/11 cita CLT art. 130 pelo coordenador. Não foi conferida nesta folha; a config diz isso no campo `de`.
- **Tempo do typecheck.** O `tsc --noEmit` do repositório não foi medido nesta folha. Se passar de 60 s, o eval_1 cai por tempo, e a folha deve dividir o typecheck ou subir o teto.
