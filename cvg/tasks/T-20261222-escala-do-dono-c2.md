---
id: T-20261222-escala-do-dono-c2
title: "Pontos do dono numa escala escolhida, com a comparação com o tempo medido"
titulo: "Seus pontos numa escala, e quem subestimou"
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
  - src/server/painel-arquivo.ts
  - src/server/agile/arvore.ts
  - src/app/api/agile/route.ts
  - src/app/api/agile/historias/[n]/route.ts
  - src/components/MudaHistoria.tsx
  - src/components/Conversa.tsx
  - src/components/muda.css
  - src/i18n/agile-muda.json
  - src/server/spec.ts
  - src/components/Spec.tsx
creates_paths:
  - src/lib/escala-pontos.ts
source_note: "spec v3 de pontos do dono (fora do repositório), D8"
created: 2026-12-25T12:00:00Z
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
evidence_refs: []

tests:
  na: "testes commitados antes do bind (06ba031f, a3b95d00 e os de 75ff3957): tests/unit e tests/e2e listados em Do-Not-Touch"
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-25T09:36:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9b3960a8d1cd802e3aefa6e3cd4fb8205162dda1c137a62c07aa22537b8e072d
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T09:47:26Z
accepted_tier: 1
accepted_attempt_id: 9060039f-d7c1-477b-8326-d7fb9f375dea
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9b3960a8d1cd802e3aefa6e3cd4fb8205162dda1c137a62c07aa22537b8e072d
acceptance_record_digest: sha256:f50a10b4cb95cc51285df6ca39508e7376e7c62e9139398455a7c713b54d7d9b
---
Papel: worker Breno | especialista-telas.

# Pontos do dono numa escala escolhida, com a comparação com o tempo medido

## Pedido do dono
- "colocar os story points esperados por mim para aquela atividade" (pedido de 24/12: a pessoa dá o seu valor na história).
- "uma pequena setinha onde se pode escolher outra escala" (pedido de 24/12: a escala atual, 1 a 5 e Fibonacci até 5).
- "1 é a mais fácil de todas", "5 representa 2 semanas de uma sprint" (pedido de 24/12: o que é 1 e o que é 5 na escala de 1 a 5).
- "quem subestimou ou superestimou" e "daí você compara sua avaliação com a minha" (pedido de 24/12: a comparação na história pronta).
- "eu quero alguma forma no Agile" (pedido de 24/12: a tela de pontos no Agile).

Fonte: spec v3 de pontos do dono, fora do repositório (R-1 a R-11, A-1 a A-11, D1 a D8). Base: a folha `painel-v1` com os testes desta folha já commitados (`75ff3957`, `a3b95d00`). Decisões que valem aqui (da spec, não reabrir): D2 (nada é apagado, cancelar é linha nova), D4 e D8 (o nosso fica escondido só na página da tarefa, até o dono dar o seu; Quadro, aba Agile, totais, página do épico, relatórios e fechamento de sprint seguem com o nosso, como hoje), D5 (o medido é o relógio em andamento, com a espera junto), D6 (medido é o tempo da tarefa, não as etapas).

## Behavior
- **B-1** — O campo Pontos da tarefa guarda o valor que a pessoa deu, separado do nosso. Dar um valor grava uma linha no `painel.jsonl` com o valor, a escala, o antes e o depois, e não muda o nosso. [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: RT-1, RT-10 e PE-5 (eval_1); AE-1 (eval_2).
- **B-2** — A setinha escolhe entre a escala atual (1, 2, 3, 5, 8, 13, 21), a de 1 a 5 e Fibonacci até 5 (1, 2, 3, 5). Trocar a escala troca as opções; o que já foi dado continua na escala em que foi dado, sem conversão. [pedido: "uma pequena setinha onde se pode escolher outra escala"] Prova: EP-1 e RT-10 (eval_1); AE-1 (eval_2).
- **B-3** — Na escala de 1 a 5, cada número mostra o tempo esperado: 1 até 30 min, 2 até 4 h, 3 até 2 dias úteis, 4 até 1 semana, 5 a sprint inteira. Contas: 30 min; 4 h = 240 min; dia útil = 8 h = 480 min; 2 dias = 960; 1 semana = 5 dias = 2400; sprint = 10 dias = 4800 (ver Open Questions 2). [pedido: "1 é a mais fácil de todas"] [pedido: "5 representa 2 semanas de uma sprint"] Prova: EP-2 (eval_1); AE-1 (eval_2).
- **B-4** — O nosso valor fica escondido só na página da tarefa (D8). A resposta que a página recebe, `GET /api/agile?tarefa=<n>`, traz `pontos: null` em toda história que não tem o valor do dono, e o nosso não vai ao navegador. Com o valor do dono, a página recebe o que mostra (o nosso só como `mudado.factory`). Sem o parâmetro, `GET /api/agile` fica como hoje: o nosso sai no quadro, na aba Agile, nos totais, na página do épico, nos relatórios e no fechamento de sprint. Sem o valor do dono, a tela da tarefa diz "Dê os seus pontos para ver os nossos". [pedido: "daí você compara sua avaliação com a minha"] Prova: AR-20 e AR-24 (eval_1: a árvore mantém o nosso; a resposta da página esconde); RT-11 (eval_1: 400 para consulta que não é número); AE-1 (eval_2: a página pede `?tarefa=77`); AM-9 (eval_2: o servidor de verdade não mostra o nosso no começo).
- **B-5** — Na história pronta, o tempo medido é o da tarefa: do primeiro "em andamento" até a hora em que ficou pronta, com a espera junto. Sem hora de começo, não há medido. A tela mostra "Medido: {tempo}" (ex.: "1 h 30 min"). Não são as etapas. [pedido: "quem subestimou ou superestimou"] Prova: AR-21 (eval_1); AE-2 (eval_2).
- **B-6** — A faixa de cada número: na escala de 1 a 5, a da tabela de B-3; na escala atual e em Fibonacci até 5, a faixa de um tamanho vai da mediana medida das concluídas daquele tamanho até o p90 (com menos de 10 casos, até o maior). A árvore manda `faixas` por tamanho com casos, mediana, p90, p99 e maior (lib `medidas`). Tamanho sem concluída não tem faixa: nunca zero. [pedido: "daí você compara sua avaliação com a minha"] Prova: EP-4 e AR-22 (eval_1).
- **B-7** — Com o medido e a faixa de cada lado, a tela diz se o tempo ficou abaixo, dentro ou acima da faixa do dono e da do nosso. Dono acima: "Você subestimou". Nosso abaixo: "Nós superestimamos". Quando houver, mostra mediana, p90, p99 e n do tamanho. A comparação só existe com o valor do dono. [pedido: "quem subestimou ou superestimou"] Prova: EP-3 e AR-23 (eval_1); AE-2 (eval_2).
- **B-8** — Acima de 5, ou 5 na escala atual, o valor do dono ou o nosso mostrado pede épico: a tela diz "Esta história é maior que 5: vire um épico com histórias próprias." Um 5 da escala de 1 a 5 não pede (ver Open Questions 6). [pedido: "5 representa 2 semanas de uma sprint"] Prova: EP-5 (eval_1); AE-3 (eval_2).
- **B-9** — O dono pode mudar o valor depois de ver o nosso. A tela diz o atual e o primeiro valor que ele deu: "5 (antes 3)". "Cancelar os meus pontos" grava uma linha com valor e escala nulos: o valor do dono sai, o nosso some da página de novo, e o primeiro continua guardado. Nada é apagado do arquivo. [pedido: "eu quero alguma forma no Agile"] Prova: PE-4 e AR-16 (eval_1); AM-1 (o "(antes 3)") e AM-2 (eval_2).
- **B-10** — A setinha e a lista de escalas são botões do teclado, como a lista atual: Enter abre, as setas andam, Esc fecha e devolve o foco. Cabem em 1272 × 649 e 390 × 844 sem rolar para o lado. [pedido: "uma pequena setinha onde se pode escolher outra escala"] Prova: AM-7 (eval_2), que cobre a lista; a seta nova sem prova própria (ver Sem prova).
- **B-11** — Os textos novos e os trocados (escala, tempos, "Medido", comparação, "Cancelar os meus pontos", "tirou os seus pontos" no histórico) estão em `src/i18n/agile-muda.json` nos três idiomas, com a chave em português. "Voltar ao da Factory: {n}" sai da tabela. [pedido: "eu quero alguma forma no Agile"] Prova: `idioma.spec.ts` e `idioma-principal.spec.ts` (eval_1); os textos pt de AE-1, AE-2, AE-3 e AM-2 (eval_2).
- **B-12** — A aba Spec da página da tarefa não mostra o nosso ponto sem o valor do dono (D8). `GET /api/tarefas/<n>/spec` leva `ficha.pontos: null` quando não há o valor do dono para a tarefa, e não leva a linha `**Pontos:**` do texto (livre e partes). A tela mostra no lugar "Dê os seus pontos para ver os nossos". As seções obrigatórias (ficha com 2 pontos ou menos) são decididas no servidor com o número de verdade, antes de esconder; a resposta continua `tipo: "spec"`. Com o valor do dono, a rota e a tela seguem como hoje. [pedido: "daí você compara sua avaliação com a minha"] Prova: I-8, I-9 e I-10 (integração, eval_2); SN-21 (eval_2).

## Onde mexer (arquivo e função)
1. `src/lib/escala-pontos.ts` (novo, puro: serve na árvore e na tela): `ESCALAS`, `VALORES` (fib = 1,2,3,5,8,13,21; cinco = 1 a 5; fib5 = 1,2,3,5), `DIA_UTIL` (480 min), `ATE_CINCO` (1: 30, 2: 240, 3: 960, 4: 2400, 5: 4800), `valorValido(valor, escala)`, `faixaCinco(valor)`, `faixaDaMedida(medida)` (desde a mediana, até o p90 ou o maior), `faixaDo(valor, escala, faixasFib)`, `classe(medidoMin, faixa)` ("abaixo", "dentro", "acima"; limites dentro), `comparar(medidoMin, dono, nosso, faixasFib)` (null sem medido ou sem dono), `pedeEpico(valor, escala)`.
2. `src/server/painel-arquivo.ts`: a linha `pontos` ganha `escala` (ausente = "fib", legado); `pontosOuNulo` vira a checagem com `valorValido`; `Painel.pontos` guarda `{valor, escala, em}`; novo `Painel.primeiros` (primeiro valor não nulo de cada tarefa); `Mudanca` ganha `escala`; `gravaPontos(tarefa, valor, escala, antes, depois)`. Só `appendFileSync`.
3. `src/server/agile/arvore.ts`: `pontosDe` continua pondo o nosso quando não há o do dono (como hoje). Só com o do dono, `Pontos` ganha `escala` e `primeiro`. `Historia` ganha `medidoMin` (`terminadaEm − comecouEm`, em minutos, do `comecos` que já existe) e `comparacao` (só com o do dono e o medido). `Agile` ganha `faixas` (um `Medida` de `src/lib/medidas.ts` por tamanho da escala atual, só concluídas com medido). `montaArvore` calcula as faixas antes das histórias. Nova função exportada `paraPaginaDaTarefa(agile: Agile): Agile`: copia a árvore com `pontos: null` em toda história sem `pontos.mudado`; mantém `faixas`, épicos e fábricas. `arvore(db)` não muda de regra.
4. `src/app/api/agile/route.ts`: `GET` sem parâmetro fica como hoje (`reply((db) => arvore(db), request)`). Com `?tarefa=<n>` (dígitos), responde `reply((db) => paraPaginaDaTarefa(arvore(db)), request)`. Outro valor na consulta (vazio, letras, `7x`) recebe 400 antes de ler o banco.
5. `src/app/api/agile/historias/[n]/route.ts`: o corpo de pontos tem quatro chaves (`pontos`, `escala`, `antes`, `depois`); `escala` passa por `valorValido`; com `pontos: null`, `escala` é null. O corpo de épico continua com três chaves.
6. `src/components/Conversa.tsx`, `DoAgile`: a árvore vem de `/api/agile?tarefa=${h.numero}` (a chave do `useBusca` muda junto); o resto de `DoAgile` não muda. A linha de cancelar no histórico diz "{quem} tirou os seus pontos" (chave nova) no lugar de "voltou aos pontos da Factory".
7. `src/components/MudaHistoria.tsx`: `CampoPontos` ganha a setinha "Escala: {nome}" (botão dentro da lista, `aria-haspopup`, opções com `aria-pressed`), a lista da escala escolhida com o tempo de cada número na de 1 a 5, a gravação `{pontos, escala, antes, depois}`, "Cancelar os meus pontos" em `.fim button.acao` (grava `{pontos: null, escala: null, antes, depois: null}`), o texto "Dê os seus pontos para ver os nossos" sem valor, o bloco "Medido: …" com "Você subestimou" / "Nós superestimamos" (ou dentro, ou abaixo, ou acima) só com valor do dono e história pronta, e o aviso de épico. A comparação de "outra história do mesmo tamanho" (`comparada`) só enxerga as histórias com o valor do dono, porque a página recebe `pontos: null` nas outras (Open Questions 1).
8. `src/components/muda.css`: a setinha, a lista de escalas, o tempo de cada número, o bloco de comparação e o aviso; só variáveis de `.agile` (claro e escuro), sem cor fixa.
9. `src/i18n/agile-muda.json`: os textos novos (três idiomas, mesmos `{lugares}`), e sai "Voltar ao da Factory: {n}".
10. `src/server/spec.ts`: `specDaTarefa` lê `lePainel().pontos.has(n)`. Sem o valor do dono, a spec é lida inteira (a validação e a seção obrigatória usam a ficha de verdade) e só depois `ficha.pontos` vira `null`. Para livre, a leitura refaz o texto sem a linha `- **Pontos:**`; para partes, tira a mesma linha do corpo. `Resposta` ganha `ficha.pontos: number | null` no tipo do servidor; `src/lib/spec.ts` fica com `number`. `fichaDaSpec` (Quadro) não muda.
11. `src/components/Spec.tsx`: a linha "Pontos" da ficha (`campos`): com `ficha.pontos === null`, mostra `t("Dê os seus pontos para ver os nossos")` no lugar de `<Pontos>`; sem `data-testid="spec-pontos"`. Com número, como hoje.

## Armadilhas
1. O `painel.jsonl` só cresce: cancelar é linha nova. Nunca reescrever o arquivo.
2. `pontos: null` só existe na resposta da página (`?tarefa=`) para história sem valor do dono. Na árvore sem parâmetro, `pontos` traz o nosso como hoje. Trocar isso é mudar D8, não esta folha.
3. A escala de 1 a 5 e a atual não se convertem: 4 só existe na de 1 a 5, 8 só na atual. `valorValido` é a única conta de validade.
4. `medidoMin` é o relógio da tarefa (começo em andamento até terminada). Não somar etapas.
5. `primeiros` é o primeiro valor do dono, não o antes: "5 (antes 3)" mostra o primeiro.
6. Dia útil, sprint e tabela de B-3 ficam em `escala-pontos.ts`, com comentário de conta. Mudar exige contrato novo.
7. `muda.css` entra depois de `agile.css` (`.agile button` zera botões). A setinha e a lista herdam as cores de `.agile`.
8. O campo de tarefa com valor do dono é o estado de agile-muda.spec.ts (3, na escala atual). Sem valor, é o caso de agile-escala.spec.ts (AE-1).
9. Os mocks e2e de `/api/agile` casam com a query (`/\/api\/agile(\?.*)?$/`); um mock com `**/api/agile` não pega `?tarefa=77`.
10. A ficha tem a linha `- **Pontos:**` lida antes da validação: tirá-la antes de `lerSpec` quebra a ficha. A linha sai só depois, e só no texto que a resposta leva.

## Context
- Outras respostas da página da tarefa: `/api/tarefas/<n>` (arquitetura) e `/api/agile/historias/<n>` (conversa) não levam pontos. `/api/agile?tarefa=<n>` leva só com o valor do dono (B-4). `/api/tarefas/<n>/spec` leva o nosso sem o dono (é o que B-12 esconde). `/api/quadro` leva o nosso, mas não é da página da tarefa.
- `src/server/agile/registro.ts`: `ESCALA` (1, 2, 3, 5, 8, 13, 21) é a dos valores da Factory; fica como está.
- `src/server/agile/pontos.ts`: o medido das etapas da Factory (C.5); fica como está. A árvore só o usa para o nosso.
- `src/server/agile/arvore.ts`: `pontosDaFactory`, `pontosDe`, `historiaDe`, `montaArvore`, `arvore(db)`; `comecos` (primeiro `in_progress`) já existe.
- `src/app/api/agile/route.ts`: hoje, um `GET` que ignora a consulta. `reply` (`src/server/runtime.ts`) já passa a consulta ao cache de respostas.
- `src/components/MudaHistoria.tsx`: `Campo` (popover, setas, Home e End, Esc), `useEscolha` (gravação na hora e falha), `CampoPontos`, `CampoEpico`.
- `src/lib/medidas.ts`: `medidas` (mediana, p90, p99, maior e casos; p90 e p99 null com menos de 10 casos).
- Linha do painel: `{v:1, id, em, quem:"dono", tipo:"pontos", tarefa, valor, escala, antes, depois}`.

## Sem prova
- Seta nova em 390 × 844 e 1272 × 649: AM-8 (agile-muda.spec.ts) cobre a lista atual e não entra no eval desta folha.
- Contraste e as fotos da amostra (A-9): conferidos à mão, não por teste.
- "Gravado antes" (R-4): esta folha prova que o nosso não sai na página antes do dono; não prova um instante de gravação anterior (Open Questions 6).
- Resumo da sprint da amostra ("chegou mais perto em…"): não está na spec v3; fica de fora.
- O `GET /api/agile?tarefa=n` com banco cheio só tem prova real pela AM-9 (servidor de verdade, uma tarefa); o filtro em si, pela AR-24 sobre a função pura.

- A linha `**Pontos:**` em partes (contratos) e no texto fora da ficha (abertura, anexo) não tem prova: só o livre (I-10) e a ficha (I-8) têm.

## Ciclo anterior

- causa: testes errados: quatro casos sem escala, mock sem faixas e sem o valor gravado, End e título
- correcao: testes corrigidos e rodados contra o código do laço
- skill: factory-licoes

## Goal
Na tarefa, a pessoa dá o seu valor numa das três escalas. Só depois a página mostra o nosso. Quando a história fica pronta, a tela compara o tempo medido com a faixa de cada um e diz quem subestimou e quem superestimou. O resto do Agile segue com o nosso.

## Mensagens esperadas na base
- eval_1: o typecheck falha (tipos sem `medidoMin`, `comparacao`, `faixas`, `escala`, `primeiro`, `primeiros`, `paraPaginaDaTarefa`) e os unitários novos ficam vermelhos: `escala-pontos.spec.ts` (módulo não existe), `painel-escala.spec.ts` (PE-1 a PE-5), `painel-agile.spec.ts` (PA-1), `agile-rotas.spec.ts` (RT-1, RT-2, RT-5, RT-6, RT-10, RT-11; RT-8 falha no preparo, pelo corpo de quatro chaves), `agile-arvore.spec.ts` (AR-13, AR-14, AR-21, AR-22, AR-23, AR-24). AR-20 passa na base: é de preservação do nosso na árvore.
- eval_2: AE-1 vermelho (a página pede `/api/agile` sem `?tarefa=77`, e a espera do pedido estoura), AE-2 e AE-3 vermelhos, AM-1 e AM-2 vermelhos, AM-9 vermelho (o servidor da base mostra o nosso antes do dono). A-8 de conversa-na-tarefa e S-3 de sprints passam na base e no novo: são guarda de regressão.
- integração e tela da aba Spec (eval_2): I-8 e I-10 vermelhos (a base manda `ficha.pontos: 2` e a linha Pontos); I-9 passa na base (preservação); SN-21 vermelho (a base mostra o círculo com null). I-1 a I-7 passam.

## Bordas
- entrada: valor 0, 4 na escala atual, 8 na de 1 a 5, escala "xpto", valor como texto, número de tarefa com letra, negativo ou decimal, antes fora da escala: 400, nada gravado (RT-6; PE-3 para linhas do arquivo); consulta `?tarefa=abc`, `?tarefa=7x`, `?tarefa=` (RT-11) (eval_1).
- legado: linha antiga sem escala vale como a atual (PE-2; PA-1); cancelar sem escala (PE-4; RT-2) (eval_1).
- colisao: duas abas mudam a mesma tarefa: vale a última gravação, e o painel guarda as duas (AM-9, servidor de verdade; fora do eval). O primeiro valor não muda com a segunda aba (PE-4) (eval_1).
- tempo: concluída sem hora de começo: sem medido, sem comparação, sem faixa desse tamanho (AR-21; EP-4). Tamanho com 3 casos, depois um quarto de 90 min: a faixa muda e a comparação também (AR-23). Faixa com menos de 10 casos: até o maior (EP-4) (eval_1).
- falha: gravação 500 volta ao valor de antes com "Tentar de novo" (AM-6 existente); o arquivo fica byte a byte igual e não avisa (RT-8) (eval_1).
- real: tarefa pronta criada direto como pronta, sem "em andamento" no Orca: sem medido e sem comparação (AR-21; sem tela nesta folha) (eval_1).
- página x árvore: a mesma história, com e sem `?tarefa=`: a página não traz o nosso; a árvore traz (AR-20 e AR-24).
- spec sem o dono, com 2 pontos: a seção obrigatória continua (I-8). Livre com a linha `Pontos`: a linha sai, o texto fica (I-10). Com o dono: a rota é a de hoje (I-9).

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min): escalas, tempos, faixas, comparação, painel com escala, rota (400 e filtro da página), árvore com o nosso, textos das tabelas
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/escala-pontos.spec.ts tests/unit/painel-escala.spec.ts tests/unit/painel-agile.spec.ts tests/unit/agile-rotas.spec.ts tests/unit/agile-arvore.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: telas (até 3 min de navegador) e a rota da aba Spec (integração, depois do build): setinha e escalas, pontos escondidos na página e não no servidor de verdade, medido e comparação, épico, cancelar, teclado, a sprint e a ficha sem o nosso
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run build 2>&1 | tail -40 && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && flock /tmp/agent-observatory-e2e.lock timeout 180 npx playwright test tests/e2e/agile-escala.spec.ts tests/e2e/agile-muda.spec.ts tests/e2e/conversa-na-tarefa.spec.ts tests/e2e/sprints.spec.ts tests/e2e/spec-na-tela.spec.ts -g "AE-(1|2|3) |AM-(1|2|7|9) |A-8: |S-3 |SN-21 " --workers=2 2>&1 | tail -40 && timeout 170 npx vitest run tests/integration/spec-lida.spec.ts --maxWorkers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: escalas, tempos, faixas, comparação, painel com escala, rota (400 e filtro da página), árvore com o nosso, textos das tabelas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-11]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "telas e rota: setinha e escalas, página da tarefa sem o nosso (no servidor de verdade e na aba Spec), medido e comparação, épico, cancelar, teclado e a sprint"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-8, B-9, B-10, B-11, B-12]
    terminal: true
    expected_duration_sec: 480
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 90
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
- supervisor: Helena | agentspec:architect:genai-architect
- worker: Breno | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os onze arquivos da folha (dez que já existem e o novo). A aba Spec volta a mostrar o nosso ponto da ficha. Nada é apagado: o `painel.jsonl` só cresce. A versão antiga lê a linha com escala, mas pula valor 4 ou 8 que não está na escala atual; com essas linhas no arquivo, esses valores somem da versão antiga. Estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes desta folha (commitados em 75ff3957 e a3b95d00) ou os evals para passar;
- esconder o nosso na árvore inteira (quadro, aba, totais e fechamento são de D8, não desta folha);
- gravar o nosso valor no painel, ou converter um ponto de uma escala para outra;
- cor fixa em `.ts` ou `.tsx`; `dangerouslySetInnerHTML`; texto novo fora de `src/i18n`.

## Do-Not-Touch
- `tests/unit/escala-pontos.spec.ts`
- `tests/unit/painel-escala.spec.ts`
- `tests/unit/painel-agile.spec.ts`
- `tests/unit/agile-rotas.spec.ts`
- `tests/unit/agile-arvore.spec.ts`
- `tests/e2e/agile-escala.spec.ts`
- `tests/e2e/agile-muda.spec.ts`
- `tests/e2e/conversa-na-tarefa.spec.ts`
- `tests/e2e/sprints.spec.ts`
- `tests/fixtures/idioma/agile-muda.arquivos`
- `src/server/agile/conversas.ts`
- `src/server/agile/pontos.ts`
- `src/server/agile/registro.ts`
- `src/server/agile/sprints.ts`
- `src/server/agile/trabalho.ts`
- `src/components/Agile.tsx`
- `src/lib/conversa.ts`
- `src/lib/medidas.ts`
- `src/server/db.ts`
- `src/server/adapters/orca.ts`
- `src/app/api/agile/sprints/route.ts`
- `config/prices.json`
- `next-env.d.ts`
- `src/lib/spec.ts`
- `src/server/quadro.ts`
- `tests/unit/spec-lida.spec.ts`
- `tests/unit/spec-fixture.ts`
- `tests/integration/spec-lida.spec.ts`
- `tests/e2e/spec-na-tela.spec.ts`

## Rótulos
- Voltar ao da Factory
- mudado por você
- Cancelar os meus pontos
- Dê os seus pontos para ver os nossos
- voltou aos pontos da Factory

## Open Questions
1. Página da tarefa: `comparada` (a "outra história do mesmo tamanho") lê a árvore que a página recebe, e ela só traz o valor do dono. Com isso, a comparação de referência passa a usar só histórias com valor do dono. Alternativa: mandar a comparação pronta pelo servidor. Confirmar.
2. Dia útil = 8 h (480 min) para "2 dias úteis", "1 semana" (5 dias) e "sprint inteira" (10 dias). A spec não define a duração do dia útil. Proposta.
3. Faixa da escala atual (D7): a spec diz só "sai da mediana". Proposta: da mediana ao p90 (com menos de 10 casos, até o maior). A mediana como borda de baixo faz metade das concluídas cair em "abaixo". Confirmar a largura.
4. Fibonacci até 5 usa as faixas da escala atual (proposta; a spec não diz).
5. "Voltar ao da Factory" sai, porque o nosso só aparece na página com o do dono. "Cancelar os meus pontos" tira o valor do dono e o nosso some da página de novo. Alternativa: voltar ao valor anterior do dono.
6. "Gravado antes" (R-4): hoje o nosso sai ao vivo do registro e das etapas. A folha não grava um instante do nosso antes do dono. Se for exigido, é uma linha nova com a hora, em outra folha.
7. Aviso de épico: "5 na escala atual" lido ao pé da letra. Um 5 da escala de 1 a 5 não pede épico. Confirmar.
8. O texto "medido: N partes" (etapas, existente) continua na tela da tarefa quando há o valor do dono. D6 pede que o medido seja tempo: a folha não troca esse texto antigo (A-8 de conversa-na-tarefa segue base). Confirmar se sai.
9. O resumo da sprint da amostra ("chegou mais perto…") não está na spec v3: fica de fora.
10. A folha mistura TS de servidor (quatro arquivos) e tela (quatro), e a rota (um). O worker é o de telas. Se preferir, divide em duas folhas: dados (`especialista-dados-ts`) e telas (`especialista-telas`).
11. "tirou os seus pontos" é o texto novo da linha do histórico no lugar de "voltou aos pontos da Factory" (proposta).
12. O Dashboard (`/api/quadro`) segue com o nosso, como D8 manda; não é alterado.
13. A linha sai só no formato `- **Pontos:**` (livre e partes). Texto livre com "Pontos: 7" sem negrito fica. Confirmar.
