---
id: T-20261222-ingestao-clara
title: "Aba Ingestão clara: o que o painel lê, como e por quê"
titulo: "Ingestão clara: a tela"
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
  - src/app/ingestao/page.tsx
  - src/app/api/ingest/route.ts
  - src/components/Ingest.tsx
  - tests/unit/leitura-resposta.spec.ts
  - tests/integration/leitura-servidor.spec.ts
  - tests/integration/readonly.spec.ts
  - tests/e2e/ingestao.spec.ts
  - tests/e2e/ingest-escopo.spec.ts
  - tests/e2e/sobras-dados.spec.ts
  - tests/e2e/reconexao.spec.ts
  - tests/e2e/estado.spec.ts
  - tests/e2e/telas.ts
  - tests/e2e/procedencia.spec.ts
creates_paths:
  - src/components/Fontes.tsx
  - src/components/fontes.css
  - src/i18n/fontes.json
  - tests/e2e/fontes-leitura.ts
  - tests/e2e/fontes-tela.spec.ts
  - tests/e2e/fontes-caminho.spec.ts
  - tests/e2e/fontes-cabe.spec.ts
  - tests/e2e/fontes-fontes.spec.ts
  - tests/e2e/fontes-situacoes.spec.ts
  - tests/e2e/fontes-avisos.spec.ts
  - tests/unit/fontes-saida.spec.ts
  - tests/fixtures/idioma/fontes.arquivos
source_note: "F18a ingestao-clara"
created: 2026-12-24T09:21:21Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/fontes-saida.spec.ts
    - tests/unit/leitura-resposta.spec.ts
    - tests/integration/leitura-servidor.spec.ts
    - tests/e2e/fontes-tela.spec.ts
    - tests/e2e/fontes-caminho.spec.ts
    - tests/e2e/fontes-cabe.spec.ts
    - tests/e2e/fontes-fontes.spec.ts
    - tests/e2e/fontes-situacoes.spec.ts
    - tests/e2e/fontes-avisos.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T09:35:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b8661816bb69e0371be8c69f66f8187fc083dfba2054cf3a82b58a593d33fa2a
---
Papel: worker Dora | especialista-telas.

# A aba Ingestão diz o que o painel lê, como e por quê (folha B: a página nova)

## Pedido do dono
"a aba ingestão eu não entendo nada. faça uma nova versão, junte [Designer, Manager, Code Reviewer, Finance Advisor e Pull request review] para fazer uma versão melhor, que seja clara em comunicar o que está apresentado ali, como e por quê." (23/12, 11h45). Sobre o aviso de dados desatualizados: "acontece bastante isso no site, já te pedi para resolver" (23/12, 13h26).

Esta folha (B) vem depois da A (`leitura-em-resumo`, já no branch: `src/lib/fontes.ts`, `src/server/fontes.ts`). A A entrega a resposta `leitura`; a B faz a tela, tira os campos antigos da resposta e ajusta os testes que dependiam deles. Effort S.

## Behavior
- **B-1** — A página abre com uma frase de situação com ícone e texto ("✓ Tudo em dia. A última novidade chegou há 4 segundos."), e logo abaixo o parágrafo "O painel não recebe dados de ninguém: ele lê os registros que os agentes deixam neste computador." [pedido: "a aba ingestão eu não entendo nada"]
- **B-2** — Um desenho mostra o caminho: as quatro fontes, os cinco passos ("Confere a cada segundo o que mudou", "Lê só as linhas novas", "Só abre para ler: nada é alterado nem apagado", "Troca senhas e chaves conhecidas por um aviso", "Guarda tudo só neste computador") e as seis abas (Dashboard, Factories, Tarefas, Execuções, Traces, FinOps). Cada aba é um `<a href>` para a página dela; as fontes são `<details>` sem papel de botão [pedido: "que seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-3** — "Por que importa" diz: se uma fonte parar de ser lida, os valores e as horas das outras abas ficam menores que o real; termina com "Se isso acontecer, o aviso aparece nesta página." Fora dos blocos recolhidos, nenhuma palavra técnica (`jsonl`, "tipo desconhecido", `cursor`, `parser`) nos três idiomas [pedido: "como e por quê"]
- **B-4** — A 1272 × 649 (a tela do dono), nos dois temas e nos três idiomas, com tudo em dia e com a leitura parada: a quarta fonte (Orca) termina em y + altura ≤ 649 e o rodapé começa em y ≥ 649. Conta em Onde mexer, item 2 [pedido: "que seja clara em comunicar o que está apresentado ali"]
- **B-5** — Cada fonte tem uma linha: o que é, `quantos`, há quanto chegou a última novidade (`ultima`) e o estado. Abrir a linha mostra as partes. Nas fontes de arquivo, `quantos` é a soma das partes, e a soma das quatro linhas de arquivo é o `total.arquivos`. No Orca, `quantos` é só tarefas; as partes são tarefas, chats, pastas e comentários. Fonte sem novidade há mais de uma hora: data-marca "nota" (cinza, nunca "alerta") [pedido: "que seja clara em comunicar o que está apresentado ali"]
- **B-6** — Uma situação por resposta, pela ordem de gravidade do servidor (`src/server/fontes.ts`): parada > sumiu > nao-abriu > orca > vazio > primeira > em-dia. A página mostra só a frase dessa situação; os avisos vêm à parte. Frases e marcas: parada ⚠ "A leitura parou em {hora}. Os números das outras abas podem estar menores que o real." (hora da última volta, `conferido`); sumiu ⚠ "O painel não encontra mais a pasta do {fonte}. O que ele fizer agora não aparece nas outras abas."; nao-abriu ⚠ "{n} arquivos não abriram. O que está neles não aparece nas outras abas."; orca ◐ "O Orca não responde desde {hora}. Tarefas e conversas dos bots estão paradas nesse ponto."; vazio ○ "Nenhum registro encontrado ainda. Quando um agente trabalhar neste computador, ele aparece aqui."; primeira ◐ "Lendo pela primeira vez: {n} arquivos até agora. As outras abas ainda estão incompletas."; em-dia ✓ "Tudo em dia. A última novidade chegou {há quanto}." [pedido: "que seja clara em comunicar o que está apresentado ali"]
- **B-7** — Com a leitura parada há mais de 2 minutos, a página diz isso sozinha, sem recarregar: a batida de 15 s da página busca de novo, e a frase aparece em até 20 s depois do limite. Logo abaixo da frase, em 14/20: "Para voltar a ler, feche o painel e abra de novo com `npm run start`." Falha da busca mostra o estado de erro com "Tentar de novo", que refaz o pedido, e nunca "Tudo em dia" [pedido: "acontece bastante isso no site, já te pedi para resolver"]
- **B-8** — Avisos da leitura: bloco fechado "Avisos da leitura"; uma linha por aviso (`data-testid="fontes-aviso"`, com `data-tipo` e `data-linhas` = `linhas`), na ordem do servidor (nao-abriu, consumo, incoerente, quebrada, novo). Efeito em frase, pelo campo `efeito`: mexe "Entra nos números das outras abas."; nao-mexe "Não entra nos números: a linha não tem consumo."; sem-dado "Pode ter tokens que o painel não consegue ler: o efeito não se sabe." A página nunca diz que nada se perdeu. "Ver arquivo e linha" só depois do clique, com até dez exemplos (`data-testid="fontes-exemplo"`); o caminho cortado no meio ("…") e o completo no `title`. "Como o painel lê" e "Quanto dá para confiar nos números" são dois outros blocos fechados, em frases curtas. Os três abrem com Enter e com Espaço [pedido: "como e por quê"]
- **B-9** — O título da página e a aba do navegador são "Ingestão", "Ingesta" e "Ingestion". O nome da aba continua Ingestão (D3 da spec) [pedido: "a aba ingestão eu não entendo nada"]
- **B-10** — De 390 a 1440 px, nos dois temas e nos três idiomas: nada rola para o lado, o axe de contraste passa, e todo botão, resumo ou link dentro da página tem 44 px de altura abaixo de 1200 px [pedido: "que seja clara em comunicar o que está apresentado ali"]
- **B-11** — Ajustes do Designer (C2, C4, C5): as fontes sem fundo e com borda de 1 px; o total "1,3 milhão de linhas" com o "de" em português e "1,3 millón de líneas" em espanhol, sem sublinhado; no celular, o traço entre fontes, passos e abas termina em ponta de seta de 6 px (`data-testid="seta"`) [pedido: "que seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-12** — A saída: `/api/ingest` devolve só `conversas` e `leitura`. Sai `issues`, `linesRead`, `ignored`, `files` e `lastAt` da resposta (a rota deixa de espalhar `ingestStatus`). `src/components/Ingest.tsx` sai. `ingestStatus` em `metrics.ts` não muda: o Dashboard usa `lastAt` (`dashboard.ts`, `ingestStatus(db).lastAt`) e `dados.spec.ts` usa `linesRead` [pedido: "faça uma nova versão"]

## Onde mexer (arquivo e função)
1. `src/components/Fontes.tsx` (novo): `export function Fontes()`, com `useBusca<{ leitura: Leitura }>("/api/ingest", …)` e `useBatida(15_000)`. Testids obrigatórios: `fontes-situacao` (com `data-marca`), `fontes-caminho`, `fontes-lista`, `fonte-{claude|codex|factory|orca}` (cada um um `<details>`), `fontes-detalhes`, `fontes-avisos`, `fontes-aviso` (com `data-tipo` e `data-linhas`), `fontes-exemplo`, `fontes-como`, `fontes-confianca`, e `data-testid="seta"` nas pontas do C5. Sem cor fixa, sem `innerHTML`.
2. `src/components/fontes.css` (novo): só tokens `var(--…)`, claro e escuro. Fontes sem fundo e com borda de 1 px; `cursor: default`. Ponta de seta de 6 px no celular. Conta de caber (C1), em comentário no CSS, da spec F2: título 20/28 com 8 px acima (36 px); pílulas de 28 com vão de 4; passos do meio a cada 24; cartão do caminho com 12 no alto e 8 antes do "Por que importa"; vãos entre blocos de 12; cabeçalho da tabela de 28 e linhas de 44; só com largura ≥ 1200 e altura ≤ 700. Pela conta do Designer, a tabela acaba em y ≈ 611 e ≈ 635 com a linha do que fazer, em 649 px. Essa conta é do Designer e não foi refeita: a prova é a caixa medida pelos testes de `fontes-cabe`.
3. `src/i18n/fontes.json` (novo): cada texto novo como `"Português": ["Espanhol", "Inglês"]`, com os mesmos `{lugares}`, sem repetir chave em outro JSON de `src/i18n`. O título e o rótulo da aba ficam "Ingestão" (desfaça "Fontes" da amostra).
4. `src/app/ingestao/page.tsx`: `import { Fontes } from "@/components/Fontes"`; `return <Fontes />`.
5. `src/app/api/ingest/route.ts`: sai o import de `ingestStatus` e o espalhamento dele. O corpo fica `{ conversas: resumoDasConversas(db), leitura: leitura(db, runtime().config, agora) }`, com o mesmo `agora = new Date(clock())` que já existe.
6. `src/server/metrics.ts`: não muda (ver B-12).
7. `src/components/Ingest.tsx`: sai (`git rm`). Nenhum import dele fica em `src`.
8. Testes da A que esperavam os campos antigos (já reescritos nesta folha, ver Context): `tests/unit/leitura-resposta.spec.ts` e `tests/integration/leitura-servidor.spec.ts`.
9. Referência, em `cvg/referencia/213/`: `Fontes.tsx.txt`, `fontes.css.txt`, `fontes.json.txt`, `fontes.ts.txt` (cópia da amostra `~/.local/state/obs-f32/proto`, só leitura). Traga só o que a tela usa; não traga `ThemeButton.tsx` nem `casca.json` (tarefa 268); em `idioma.ts` e nos adapters, só o que for troca de nome.

## Armadilhas
- A 268 move a aba para um menu. Não toque em `src/components/ThemeButton.tsx` nem em `src/i18n/casca.json`.
- `useBatida(15_000)` é o que faz "parada" aparecer sozinha. Não troque por SSE.
- `ingestao-fora` (integração) prova que a leitura não trava os pedidos: não muda.
- O repositório é público: só caminho inventado (`fx/loja-aurora/...`). Nenhum `/home/…` no teste nem no texto.
- Nenhuma tabela muda, nenhuma escrita na origem.
- Não faça commit. Não rode `npm run build` fora do `eval_2`.

## Goal
A aba Ingestão diz em cinco segundos se a leitura está em dia, o que o painel lê, como e por quê, sem os campos antigos.

## Bordas
- entrada: fonte com todas as partes e avisos vazios, situação em-dia (tests/e2e/fontes-tela.spec.ts, tests/e2e/fontes-avisos.spec.ts). Sem teste ainda: `fontes: []` e uma situação desconhecida
- legado: a rota sem os campos antigos (tests/unit/leitura-resposta.spec.ts, tests/integration/leitura-servidor.spec.ts, B-12)
- colisao: n/a — a página não tem estado compartilhado com outra aba
- tempo: parada aparece com a batida de 15 s dentro de 20 s do limite de 120 000 ms (tests/e2e/fontes-situacoes.spec.ts, A-5); fonte há 2 horas fica em cinza (tests/e2e/fontes-fontes.spec.ts, R-10). Sem teste ainda: exatamente 120 000 ms e 1 h exata
- falha: falha da busca mostra o erro e nunca "Tudo em dia" (tests/e2e/fontes-situacoes.spec.ts, R-13); exclusividade: só a situação recebida aparece (tests/e2e/fontes-situacoes.spec.ts)
- real: 1272 × 649 nos dois temas e nos três idiomas, com tudo em dia e parada (tests/e2e/fontes-cabe.spec.ts, A-3); 390, 984, 1272 e 1440 px (tests/e2e/fontes-cabe.spec.ts, A-8)

## Success Criteria

```bash
# eval_1: tipos e prova de saída (um arquivo novo por vez)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/fontes-saida.spec.ts 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/leitura-resposta.spec.ts 2>&1 | tail -40
}
# eval_2: a tela (um arquivo por vez, depois de compilar, sob o lock do e2e)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  flock /tmp/agent-observatory-e2e.lock npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/fontes-tela.spec.ts tests/e2e/fontes-caminho.spec.ts tests/e2e/fontes-cabe.spec.ts tests/e2e/fontes-fontes.spec.ts tests/e2e/fontes-situacoes.spec.ts tests/e2e/fontes-avisos.spec.ts --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a prova de saída (Ingest.tsx sai, página usa Fontes, rota sem os campos antigos, sem cor fixa) e a resposta da A reescrita"
    runnable: bash
    check_type: deterministic
    verifies: [B-12]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a tela em 1272 × 649, em 390 a 1440 px, nos dois temas e três idiomas (e2e, um arquivo por vez)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [code]
  required_tools: [git, bash, node]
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

## Context
- Testes novos, sem commit: `tests/unit/fontes-saida.spec.ts` (FS-1 a FS-7, vitest), `tests/e2e/fontes-leitura.ts` (apoio: dado inventado com a forma de `Leitura`, e `abreEm`), `tests/e2e/fontes-tela.spec.ts` (A-1, R-7), `tests/e2e/fontes-caminho.spec.ts` (A-2, R-4, C2, R-19), `tests/e2e/fontes-cabe.spec.ts` (A-3, A-8, R-6, R-20, C1, C4, C5), `tests/e2e/fontes-fontes.spec.ts` (A-4, R-8, R-10), `tests/e2e/fontes-situacoes.spec.ts` (A-5, R-12, R-13), `tests/e2e/fontes-avisos.spec.ts` (A-6, R-14 a R-17), `tests/fixtures/idioma/fontes.arquivos`.
- Reescritos nesta folha, porque esperavam os campos antigos: `tests/unit/leitura-resposta.spec.ts` (sem `files`, `linesRead`, `ignored`, `lastAt`, `issues`; o Orca em 119 s e 121 s pela situação) e `tests/integration/leitura-servidor.spec.ts` (chaves da resposta: só `conversas` e `leitura`).
- Vermelho esperado na base: `fontes-saida` (Ingest.tsx existe, página sem Fontes, rota com o `ingestStatus`) e `leitura-resposta` (rota ainda com os campos antigos).
- Testes antigos que saem, e quem cobre cada um:
  - `tests/e2e/ingestao.spec.ts` I-1 (KPIs iguais à API) → fontes-fontes (A-4); I-2 (30 linhas e `<details>`) → fontes-avisos (A-6); I-3 (vazio com ✓) → fontes-situacoes, caso `vazio`; I-4 (erro e Tentar de novo) → fontes-situacoes (R-13); I-5 (axe e alvos a 390) → fontes-cabe (A-8).
  - `tests/e2e/ingest-escopo.spec.ts` IE-1 (rótulo com escopo) → fontes-fontes (total 626); IE-2 (zero em muted e explicado) → fontes-fontes (R-10, cinza); IE-3 (vazio com ✓) → fontes-situacoes, caso `vazio`; IE-4 (tabela de 30) → fontes-avisos (A-6).
- Quebram com a saída nova e são adaptados nesta folha: `tests/e2e/sobras-dados.spec.ts` SD-1 a SD-3 (página antiga: caminho → fontes-avisos; explicação do zero → fontes-avisos; tabela → fontes-avisos; SD-4 e SD-5 ficam); `tests/e2e/reconexao.spec.ts` P8, D2/D3, D6, D7 e o auxiliar `ignored` (linha 369, lê o campo que sai); `tests/integration/readonly.spec.ts` linha 35 (lê `issues`); `tests/e2e/estado.spec.ts` (procura "Arquivos lidos": trocar por `fontes-situacao`); `tests/e2e/telas.ts` (espera `ingest-kpis`: trocar por `fontes-situacao`); `tests/e2e/procedencia.spec.ts` (caso de `/ingestao`, linha 606: números soltos).
- Não alterar: `tests/integration/ingestao-fora.spec.ts`.

## Dúvidas para o coordenador (não decidi)
- `tests/e2e/ingestao-conversas.spec.ts` (CI-1 a CI-3) testa o cartão de comentários e tarefas do Orca, que não está na lista de saída. A rota mantém `conversas`; se o cartão sai, a parte `chats`/`comentarios` do Orca carrega o que ele mostrava. Decisão pendente.
- A-2: "as fontes não recebem foco" e "têm só contorno" são difíceis de ler juntos. O teste de caminho confere papel, cursor e fundo; o foco fica sem prova.
- A-8: "a escrita passa de 4,5 para 1 de contraste" foi lido como contraste de texto de 4,5:1 (axe `color-contrast`).
- A-5 e B-6: a provocação de verdade (pasta que some, arquivo quebrado, Orca mudo) é prova de servidor da A (leitura-situacao); a B prova a frase e a marca de cada situação com a resposta dada.
- R-14 e R-16 aparecem na lista da A e aqui; a B cobre-os na tela. R-21 (aviso do Orca no Dashboard) é da A, não da B.
- O rodapé é `data-testid="rodape"` (`footer`), pelo `Rodape.tsx` do repositório.

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Dora | especialista-telas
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
