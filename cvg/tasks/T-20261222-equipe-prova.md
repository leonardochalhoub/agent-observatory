---
id: T-20261222-equipe-prova
title: "Tokenomics: prova da equipe na tela, sobre o código já escrito"
titulo: "Tokenomics: a equipe na tela, com descontos e N vezes"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-equipe-conta]
supersedes: (none)

touches_paths:
  - config/tokenomics.json
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics.css
  - src/components/tokenomics/como.tsx
  - src/components/tokenomics/engenheiro.tsx
  - src/components/tokenomics/equipe.tsx
  - src/i18n/tokenomics.json
  - src/lib/equipe.ts
  - src/lib/tokenomics.ts
  - src/server/tokenomics.ts
  - tests/e2e/tokenomics-acertos.spec.ts
  - tests/e2e/tokenomics-equipe-tela.spec.ts
  - tests/e2e/tokenomics-equipe.spec.ts
  - tests/e2e/tokenomics-historia.spec.ts
  - tests/fixtures/tokenomics-config.json
  - tests/integration/tokenomics-rota.spec.ts
  - tests/unit/equipe-conta.spec.ts
  - tests/unit/equipe-tela.spec.ts
  - tests/unit/tokenomics-equipe.spec.ts
  - tests/unit/tokenomics.spec.ts
creates_paths: []
source_note: "tarefa 295, folha 3 (equipe-na-tela) da spec de tokenomics v5: R-1, R-2, R-4, R-5, R-8 a R-13, R-23, anexos E e I"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "folha equipe-conta aceita (base painel-v1 com src/lib/equipe.ts e a chave equipe na config)"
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
signed_off_at: 2026-12-25T06:33:24Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T06:41:02Z
signed_off_sig: hmac-sha256-v3:705d1b9b:eb2eeb2cb0a4498fbd703a3d2f99ebce67d7543bb9226f2b2e8db25ade7cf211
accepted_tier: 1
accepted_attempt_id: 58d4ddf1-af83-4789-ad08-bbc396945c06
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:eb2eeb2cb0a4498fbd703a3d2f99ebce67d7543bb9226f2b2e8db25ade7cf211
acceptance_record_digest: sha256:201d50c95947525e65798006be95b8c3ea291c892aee4be73cbb8933e8f5bcd9
---

Papel: worker Lia | especialista-telas.

# Tokenomics: a equipe na tela, com descontos e N vezes

## Pedido do dono
"faixa em um eixo que começa em zero"
"partir de 3, 8 ou 20 pessoas"
"Está falando de salários mensais ou anuais?"
"essa parte não está legal"
"mais 1000 de Vale-Alimentação, Saúde Odonto, PPR, décimo terceiro salário, fgts"
"Com isso você pode traçar um baseline de custos dentro de uma equipe"
"deve passar de 5 para 6,5 de 8 por dia útil"
"a engenharia agêntica é mais barata"
"o estimado para uma equipe de N pessoas e papéis"
"isso aqui também está subestimado"
"Adicione nesta página os mesmos filtros que temos nas demais"
"a conta deve ser Justa e correta, não ajudar time"

## Behavior
- **B-1** — Todo valor em dinheiro do bloco da equipe diz, ao lado, "por mês" ou "por ano" ou "no período". A primeira frase do bloco é "Todos os salários são por mês, em reais." [pedido: "Está falando de salários mensais ou anuais?"]
- **B-2** — O bloco começa por "Custo por mês": o valor do mês em 32 px e o do ano ao lado, menor. Equipe de 8 padrão: R$ 173.951 por mês e R$ 2.087.416 por ano [pedido: "essa parte não está legal"]
- **B-3** — Cada papel tem a linha com − n +, salário, encargos e benefícios e total, todos por mês. Clicar no total abre os nove itens, cada um com o campo `de` (dono, lei, fonte ou hipótese) [pedido: "mais 1000 de Vale-Alimentação, Saúde Odonto, PPR, décimo terceiro salário, fgts"]
- **B-4** — Os botões + e − mudam a quantidade de cada papel e a equipe toda na hora. Com a equipe mudada aparece "Voltar à equipe de 8". Um Júnior a mais leva o total a R$ 183.356 por mês. Nenhum papel fica negativo [pedido: "Com isso você pode traçar um baseline de custos dentro de uma equipe"]
- **B-5** — "Suas horas, pelo custo de um Lead" aparece no Engenheiro N vezes: 34 horas valem R$ 7.498 (com as horas do dono do recorte) [pedido: "a engenharia agêntica é mais barata"]
- **B-6** — O número grande do Engenheiro N vezes é "contra a equipe inteira", com a faixa ao lado. "Só mão na massa" aparece menor, com o nome dele. Na equipe de 8 padrão, N = 5,1 e a mão na massa = 3,0 [pedido: "o estimado para uma equipe de N pessoas e papéis"]
- **B-7** — O prazo aparece em dias úteis e em meses, e o custo do período é o prazo vezes o custo por mês. Com os dados de teste, a equipe de 8 leva 88 dias úteis (≈ 4,2 meses) e custa R$ 551.897 no período [pedido: "Com isso você pode traçar um baseline de custos dentro de uma equipe"]
- **B-8** — Com uma factory escolhida, o bloco e o custo são só dela, e o N vezes fica "sem dado" com a frase "o número é de todas as factories" [pedido: "Adicione nesta página os mesmos filtros que temos nas demais"]
- **B-9** — O estimado é tracejado, tem faixa e a palavra "estimativa". O medido é cheio [pedido: "essa parte não está legal"]
- **B-10** — O bloco lê bem em 1272, 984 e 390 px, nos dois temas: nada rola de lado. Mouse, toque e teclado funcionam nos botões [pedido: "essa parte não está legal"]
- **B-11** — Os descontos aparecem em linhas próprias: férias (lei, CLT art. 130), contratar (hipótese), rampa (hipótese). Cada uma tem a fonte. A espera entre tarefas é uma linha de texto, sem número: "não descontada, sem fonte; isso favorece a equipe". O total bate com a soma [pedido: "a conta deve ser Justa e correta, não ajudar time"]
- **B-12** — A hora útil é 6,5 em toda a página, e "5 horas úteis" não aparece em nenhum lugar, nem na cena nem em "Como contamos" [pedido: "deve passar de 5 para 6,5 de 8 por dia útil"]
- **B-13** — A segunda conta, pelo tamanho do código, diz "sem dado" enquanto a folha 2 não existe, e não vira número [pedido: "isso aqui também está subestimado"]
- **B-14** — O bloco da equipe tem três botões de tamanho (`.tamanhos > button`: "3 pessoas", "8 pessoas", "20 pessoas"), o da equipe mostrada com `aria-pressed="true"`; a troca mantém a lista aberta, e "Voltar à equipe de {n}" volta ao tamanho escolhido. Num recorte fora da conta (manutenção), o bloco diz "Este recorte está fora da conta." [pedido: "partir de 3, 8 ou 20 pessoas"]
- **B-15** — O cartão do Engenheiro N vezes volta a ter o que tinha e a página nova perdeu (veja `engenheiro.tsx` em origin/painel-v1): a frase "Parcial: só {n} de {m} tarefas têm estimativa." quando faltar estimativa, a linha "horas de agente por hora sua" (ou "sem dado") e o texto sob a tabela; e a faixa da equipe desenhada em `svg.eixo` (dentro de `#b6`) com eixo linear que começa em "0×" [pedido: "faixa em um eixo que começa em zero"]

## Context
- A conta pura já está em `src/lib/equipe.ts` (folha equipe-conta): `equipeDoConfig`, `ajusta`, `itensPessoa`, `custoEquipeMes`, `contaEquipe` (com `prazo`, `N`, `maoNaMassa`, `motivo`), `seuTempoReais`. Esta folha só LIGA a aba a ela. Não muda a conta.
- Ligação: `src/lib/tokenomics.ts` passa a ter `contaDaEquipe(c, cfg, eq)` = `contaEquipe(cfg.equipe, eq, { H: c.H, dono: c.dono })`. As funções antigas `prazo`, `folha` e `custoTime` saem, com os times antigos (`times` na config). O `time` do filtro não é lido mais: a equipe montada é estado da página.
- Config: sai a chave `times`. As `fontes` que só os times usavam saem junto; as outras (cambio, fontes restantes, fotos) ficam. A resposta do servidor deixa de trazer `times` (`null`).
- Os textos são de `src/i18n/tokenomics.json`, nos três idiomas, sem repetir chave. O bloco é `src/components/tokenomics/equipe.tsx`; o Engenheiro N vezes é `engenheiro.tsx`; "Como contamos" é `como.tsx`. O CSS é `src/components/tokenomics.css`, com tokens de cor (claro e escuro).
- A amostra de direção (`tokenomics-centavo-equipes.html`, fora do repositório) e a direção do Designer (seção D e E) são a referência visual. As fotos 5 e 6 do dono (fora do repositório) mostram o estado atual.
- Dados: `tests/e2e/tokenomics-dados.ts` (DADOS_TRES) é inventado. Com ele, o recorte "tudo" dá H = [84, 102, 120] e as horas do dono [20, 34, 28]. A conta da equipe de 8 está nos comentários dos testes.
- A folha 2 (linhas de código) não existe na base: o campo de código é `null`, e a tela diz "sem dado".
- A seção #b5 "Para fazer o mesmo" sai desta página inteira, com o prazo, o custo, os detalhes da conta e a citação do livro (anexo E da spec). Com ela saem o [9] do câmbio e a citação do bloco 5: a comparação das três equipes é da folha 5.

## Ciclo anterior

- causa: worker do laco tirou os tres tamanhos e afrouxou TE-5 e TE-6, que estavam no escopo dele
- correcao: TE-5 e TE-6 restaurados, B-14 no contrato, testes fora do touches do c2; partir do codigo do c1
- skill: factory-licoes

## Goal
Folha só de prova (NO_OP): o código já está na base, escrito pelos laços anteriores. Não mude nada; rode os evals.

Para o executor: "Parcial: ..." e "Pelos pontos: ..." ficam no mesmo `<p className="leg">`; o número de `[data-n="so-mao"]` sai com uma casa decimal (`vezes`); `svg.eixo` é linear e a primeira marca de texto é "0×".

O código dos ciclos anteriores já está na base: faltam só o B-15 (o que o cartão do Engenheiro perdeu). Não reescreva o resto.

A aba mostra a equipe montada com + e −, o custo por mês e por ano, o prazo com os descontos linha por linha, e o Engenheiro N vezes com a faixa e a mão na massa. A conta vem de `src/lib/equipe.ts`. Os testes unitários e os e2e novos (TT-1 a TT-12) passam, e os casos antigos que o texto novo muda foram ajustados na mesma folha.

## Onde mexer (arquivo e função)
- `src/lib/tokenomics.ts`: `contaDaEquipe` (nova export). Sai o código de `prazo`, `folha` e `custoTime`, e o `Time`/`Papel` antigo. A paridade com a amostra antiga (bloco da conta de equipe) sai junto.
- `config/tokenomics.json`: sai `times`. Fica o resto, inclusive `equipe`.
- `tests/fixtures/tokenomics-config.json`: copiar `config/tokenomics.json` depois de editar (TK-12 compara).
- `src/components/tokenomics/equipe.tsx`: o bloco novo. Atributos (DOM pedido pelos testes): `[data-bloco="equipe"]`, `[data-total="mes"]`, `[data-total="ano"]`, `[data-papel="<id>"]` com `[data-acao="mais"]`, `[data-acao="menos"]`, `[data-quantos]`, `[data-abre="itens"]` (no total) e `[data-itens] li` (nove), `[data-descontos] li` (quatro). O estimado usa a classe `.est`.
- `src/components/tokenomics/engenheiro.tsx`: `[data-bloco="engenheiro"]`, `[data-n="contra-equipe"]` (5,1 padrão; "sem dado" com factory escolhida), `[data-n="so-mao"]` (3,0 padrão, com o nome), `[data-n="codigo"]` ("sem dado"), e "suas horas" em reais.
- `src/components/tokenomics/como.tsx`: "6,5 horas úteis" no lugar de "5 horas úteis" (B-12).
- `src/components/tokenomics.css`: o estimado tracejado, os botões + e − com 44 px no celular, e o bloco que não rola de lado nas três larguras.
- `src/app/tokenomics/page.tsx`: a página deixa de ler `times` (da resposta e da config). Passa `config.equipe` e a equipe montada ao bloco e ao Engenheiro. A página hoje escolhe a equipe por `times` (linhas 25, 107, 111, 198): isso sai, e a mudança passa das duas linhas que o plano previa.
- `src/server/tokenomics.ts`: `lerConfiguracao` deixa de ler `times` e a resposta de `/api/tokenomics` deixa de trazer a chave `times` (linhas 348 a 356 e 525 a 545).
- `tests/integration/tokenomics-rota.spec.ts`: `CHAVES` sem `times`, e `times` ausente na resposta (TK-R1).
- `src/i18n/tokenomics.json`: os textos novos em pt, es e en, com os mesmos `{lugares}`.
- Testes, como estão na lista de `touches_paths`:
  - `tests/unit/equipe-tela.spec.ts` (novo): EQ-T1 a EQ-T8, a ligação com os números de dados inventados.
  - `tests/unit/tokenomics.spec.ts`: TK-5 e TK-8 saem (os números migram para `equipe-tela.spec.ts`); a paridade com a amostra sai ou passa a cobrir só o que não mudou; TK-12 não tem mais `times` na lista de chaves.
  - `tests/unit/tokenomics-equipe.spec.ts`: TKE-3c (prazo antigo) sai; TKE-3a, 3b, 3d passam a ler a config nova.
  - `tests/e2e/tokenomics-equipe-tela.spec.ts` (novo): TT-1 a TT-12. Já escrito; o executor não edita os números.
  - `tests/e2e/tokenomics-equipe.spec.ts`: TE-4 (estimado), TE-5 (troca de equipe, vira TT-3 e TT-4), TE-6 (recorte sem estimativa, a frase "sem dado" do novo bloco), TE-7 e TE-7b (a citação do bloco 3, que sobra), TE-8 (fonte [A] do bloco 4, no lugar do [9]), TE-9 (ao vivo, com a lista do Lead no lugar da conta) e TE-10 (larguras, vira TT-9) são ajustados. Os demais casos (TE-1 a TE-3, TE-11) ficam.
- `tests/e2e/tokenomics-historia.spec.ts`: TH-3 (o Engenheiro N vezes sai com o número e a mão na massa de TT-7; a tabela de faixas sai com o card antigo, e a faixa e a palavra "estimativa" são cobradas do card novo) e TH-7 (a frase de B-8, "Este número é de todas as factories", e o "sem dado" do N) são ajustados. Os demais casos (TH-1, TH-2, TH-5, TH-6, TH-8 a TH-13) ficam.
- Fora de tests/: 8 arquivos, dentro do limite de 12.

## Behavior (testes que provam)
- `tests/unit/equipe-tela.spec.ts`: EQ-T1 a EQ-T8, cobrem B-5, B-6, B-7, B-8 e B-11 com as contas nos comentários.
- `tests/e2e/tokenomics-equipe-tela.spec.ts`: TT-1 (B-1, B-2), TT-2 (B-3), TT-3 e TT-4 (B-4), TT-5 (B-11), TT-6 (B-7), TT-7 (B-6), TT-8 (B-8), TT-9 (B-10), TT-10 (B-12), TT-11 (B-9), TT-12 (B-13).

Cobertura por eval (cada B-n tem pelo menos um `verifies`):
- B-1 a B-13 → eval_2 (TT-1 a TT-12).
- B-5, B-6, B-7, B-8, B-11 → eval_1 (EQ-T1 a EQ-T8).

## Bordas
- entrada: sem tarefa com estimativa, o bloco diz "sem dado", e não zero nem prazo infinito. (eval_1: EQ-T8 para o prazo; eval_2: TT-8 para o N)
- legado: as chaves antigas da resposta somem sem quebrar a página, e o bloco não lê `times`. (eval_2: TT-1 com a resposta nova)
- colisao: um papel a zero some do custo e não muda o prazo (o gerente não constrói). (eval_1: EQ-T8 e a conta da folha 1)
- tempo: o prazo é em dias úteis com 21 da config. (eval_1: EQ-T3, 4,17 meses e 87,63 dias úteis)
- falha: sem quem construa, a página diz "falta quem construa", e não um prazo infinito. (eval_1: EQ-T8)
- real: os textos novos não trazem nome de projeto, de repositório nem caminho. (eval_2: TT-9 e TT-10 rodam com DADOS_TRES inventado)

## Success Criteria

```bash
# eval_1: tipos (tsc, até 60 s) e a ligação pura (equipe-tela.spec.ts, um arquivo só).
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 60 npx tsc --noEmit 2>&1 | tail -40 && timeout 60 npx vitest run tests/unit/equipe-tela.spec.ts tests/unit/equipe-conta.spec.ts tests/unit/tokenomics.spec.ts tests/unit/tokenomics-equipe.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: as telas no servidor compilado. Build antes e fora da trava; flock só em volta do playwright, só com -g.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && git checkout -q -- next-env.d.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-equipe-tela.spec.ts -g "TT-" 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-equipe.spec.ts -g "TE-(4|5|6|7b?|8|9|10) " 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-historia.spec.ts -g "TH-(3|7) " 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-acertos.spec.ts -g "TA-(1|2) " 2>&1 | tail -40 && npx vitest run tests/integration/tokenomics-rota.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (tsc) e a ligação pura da equipe (equipe-tela.spec.ts): N, prazo, descontos, seu tempo, factory e falta de construtor"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-6, B-7, B-8, B-11]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "as telas novas (TT-1 a TT-12) e os casos antigos ajustados (TE-4, TE-5, TE-6, TE-10) no servidor compilado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15]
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
Reverter o commit desta folha. A aba volta ao bloco antigo, com `times` na config e as funções antigas de `src/lib/tokenomics.ts`. `src/lib/equipe.ts` e a chave `equipe` ficam, porque a folha anterior já os aceitou.

## Papéis
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Teo | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- mudar a conta de `src/lib/equipe.ts` para o teste passar (a conta é da folha anterior)
- ajustar número esperado sem refazer a conta no comentário
- pôr horas reais, salário real, nome de projeto ou caminho pessoal em teste, config ou texto
- deixar "5 horas úteis" em qualquer texto, inclusive na cena
- afrouxar TT-9 (rolagem lateral) ou TT-11 (tracejado) para passar

## Do-Not-Touch
- `src/components/tokenomics/dia.tsx`
- `src/components/tokenomics/saiu.tsx`
- `src/components/tokenomics/autonomia.tsx`
- `src/components/tokenomics/onde.tsx`
- `src/components/tokenomics/cena.tsx`
- `src/components/format.ts`
- `tests/e2e/tokenomics-dados.ts`
- `tests/fixtures/tokenomics-amostra.html`
- `next-env.d.ts`

## Open Questions
- **M não existe no preflight.** O `folha.py` aceita só XS e S. Esta folha é S com 8 arquivos fora de `tests/`, como a folha de tokenomics-equipe já aceita. Se for para dividir, o corte natural é: (a) a ligação de `src/lib/tokenomics.ts` com a config, (b) o bloco da equipe, (c) o Engenheiro N vezes e "Como contamos".
- **A-2 arredonda diferente.** A spec diz R$ 183.355; a conta dá R$ 183.355,52, que vira R$ 183.356 na tela. TT-3 usa 183.356. Confirmar.
- **A-4 com horas reais fica fora.** O 155 e o 92 da spec saem de horas reais. Não entram em teste nem em commit. TT-7 usa 5,1 e 3,0 com dados inventados.
- **O parâmetro de factory na URL** é `factory` (conferido em `filtro.ts`). O parâmetro é `factory` (filtro.ts, `doEndereco`), e TT-8 usa `factory=padaria`.
- **Quem lê `times`:** o servidor (`src/server/tokenomics.ts`), o teste de rota (`tests/integration/tokenomics-rota.spec.ts`, CHAVES) e a página. O `tokenomics-horas-rota.spec.ts` não lê `times` (o grep achou só `timestamp`), então fica fora. Os três primeiros estão na lista.
- **A-7 (nota 9 do Designer) não é automático.** Fica como revisão do Designer, depois que a tela estiver pronta.
- **A-11 (p90 e p99) não se aplica a este bloco.** A equipe não tem mediana nesta folha; a mediana entra com os cartões de risco (folha 4 e 5).
- **Código sem dado.** A linha "pelo tamanho do código" diz "sem dado" até a folha 2 existir. TT-12 prova isso; quando a folha 2 entrar, o teste muda junto.
