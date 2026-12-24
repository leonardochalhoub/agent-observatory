---
id: T-20261222-trace-na-ordem
title: "A página de um trace conta o que o agente fez, na ordem"
titulo: "Trace: a história na ordem, com entrada e saída à vista"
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
  - src/components/TraceDetalhe.tsx
  - src/app/traces/[id]/page.tsx
  - src/lib/idioma.ts
  - src/components/Caminho.tsx
  - src/app/api/traces/[id]/json/route.ts
creates_paths:
  - src/components/TraceNaOrdem.tsx
  - src/components/PassoLinha.tsx
  - src/components/PassoPainel.tsx
  - src/components/trace-na-ordem.css
  - src/lib/linhas-do-bloco.ts
  - src/i18n/traces.json
  - tests/unit/linhas-do-bloco.spec.ts
  - tests/e2e/trace-na-ordem.spec.ts
  - tests/e2e/trace-na-ordem-medidas.spec.ts
  - tests/e2e/trace-na-ordem-cena.ts
source_note: "F18a trace-na-ordem"
created: 2026-12-24T07:04:11Z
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
accepted_at: 2026-12-24T07:38:43Z
evidence_refs: []

tests:
  paths:
    - tests/unit/linhas-do-bloco.spec.ts
    - tests/e2e/trace-na-ordem.spec.ts
    - tests/e2e/trace-na-ordem-medidas.spec.ts
    - tests/e2e/trace-na-ordem-cena.ts
signed_off: true
signed_off_by: supervisor:Lina
signed_off_at: 2026-12-24T07:07:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3d371fe321ac5728279ff88e7495a48d13d83c5048b56c4e83f4b36404db0bea
accepted_tier: 1
accepted_attempt_id: 2b226f39-3fea-460c-86c7-e58f95678794
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3d371fe321ac5728279ff88e7495a48d13d83c5048b56c4e83f4b36404db0bea
acceptance_record_digest: sha256:02a9b32e58a018ec173f0ed52863b8412d3fc1f5f8763081ad2b8442915197fb
---
Papel: worker Vera | especialista-telas; leia a definição dela e atue como tal.

# A página de um trace conta o que o agente fez, na ordem (folha 2 da tarefa 153)

## Pedido do dono
"essa parte dos traces e suas informações não está legal, boa. antes estava melhor, e eu te pedi para melhorar aquilo" (23/12). "eu quero que você trunque tudo que é possível das entradas e saídas, e deixe em fácil visualização a literal entrada e a saída que 'alguém' recebeu. Se o usuário quiser saber mais, tem botões para olhar tudo. Do jeito que está está muito denso e difícil de encontrar o que se quer. esse monte de texto etc etc etc pode ser exportado como json file" (22/12). "eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output" (22/12). "eu quero a parte de traces e spans como uma aba, filtrável, útil", com "a Entrada literal Clara, e o output, de todas as atividades de todos os agentes" (21/12).

Fonte: a Task-Spec `SPEC_F65_TRACE_LITERAL.md` (fora do repositório), R-1 a R-24 e os anexos A a F. Esta folha cobre R-1 a R-3, R-5 a R-18, R-23 e R-24. A folha 1 (`trace-em-passos`, do outro worker) entrega `/api/traces/<id>/passos` e `/json`; a folha 3 (R-19 a R-22) vem depois.

## Behavior
- **B-1** — A página abre com "O trabalho inteiro" escolhido e mostra, sem clique e sem rolagem, o texto do que o agente recebeu e do que entregou. [pedido: "deixe em fácil visualização a literal entrada e a saída que 'alguém' recebeu"] Prova: TNO-1 e TNO-2 (eval_2).
- **B-2** — Acima de 900 px a página cabe na janela com o rodapé; só a lista e o painel rolam, cada um por dentro. Os dois textos mostram tantas linhas inteiras quantas couberem, divididas entre eles (o que um não usa, o outro ganha), e a fileira de botões nunca fica cortada. [pedido: "Do jeito que está está muito denso"] Prova: TNO-2, TNO-3 e LB-1 a LB-6 (eval_1 e eval_2). "Linhas de passo inteiras à vista" conta a de "O trabalho inteiro": a 1272 × 649 são 10 (ela e 9).
- **B-3** — Abrir a página faz um pedido a `/api/traces/<id>` e um a `/api/traces/<id>/passos`, e nenhum a `/io`. O `/io` do passo só é pedido quando a pessoa escolhe um passo. [pedido: "sem muitos cliques"] Prova: TNO-1 (eval_2).
- **B-4** — O cabeçalho diz uma vez só: nome, estado, papel, especialista, modelo, esforço, temperatura, quem pediu, tempo, custo, tokens, passos e erros, em até 82 px. "Mais detalhes" traz projeto, tarefa, início, fim, os quatro tipos de token, chamadas, contexto máximo e os agentes chamados, com link. [pedido: "sem muitos cliques"] Prova: TNO-4 (eval_2).
- **B-5** — Os passos saem na ordem que o servidor entrega (pela hora, regra da folha 1), sem agrupar por tipo. Cada resposta é uma linha com o começo do texto dela, e as ferramentas que ela chamou ficam logo abaixo, recuadas. [pedido: "eu quero a parte de traces e spans como uma aba, filtrável, útil"] Prova: TNO-5 (eval_2).
- **B-6** — Resposta com mais de cinco ferramentas mostra três, a que falhou, e "+ N ferramentas". Erro nunca fica escondido na linha de "+ N". [pedido: "Do jeito que está está muito denso"] Prova: TNO-6 (eval_2).
- **B-7** — Cada linha diz a frase do anexo B nos três idiomas: "Leu", "Editou", "Criou", "Rodou", "Buscou", "Chamou" e as demais, com o arquivo antes da pasta. O texto do agente, o comando e o arquivo não mudam de idioma. O modelo nunca é o nome da linha. [pedido: "a Entrada literal Clara"] Prova: TNO-7 (eval_2) e idioma (eval_1).
- **B-8** — "Chamou" leva com um clique à página do trace do agente chamado. [pedido: "eu quero a parte de traces e spans como uma aba, filtrável, útil"] Prova: TNO-16 (eval_2).
- **B-9** — Passo que falhou tem barra vermelha, ✕ e a palavra "Falhou". Com erro no trace, a lista tem "Todos" e "Com erro"; "Com erro" deixa só os que falharam, com o número igual ao do cabeçalho; "Ir ao próximo erro" anda e recomeça do primeiro. [pedido: "filtrável, útil"] Prova: TNO-8 (eval_2).
- **B-10** — A lista tem busca pela frase, pelo arquivo e pela pasta, e anda pelo teclado com setas, Home e End; o painel acompanha a escolha. [pedido: "filtrável, útil"] Prova: TNO-9 (eval_2).
- **B-11** — Escolher um passo mostra o que ele recebeu e o que respondeu ou devolveu, com um clique só. [pedido: "sem muitos cliques"] Prova: TNO-1, TNO-10 (eval_2) e TP-1 (conferência).
- **B-12** — O texto é literal, com quebra de linha de verdade: nenhum `\n` nem `\"` à mostra; `<img onerror>` e `</script>` aparecem como texto; negrito, título e código aparecem como tais; nenhuma palavra muda. [pedido: "que mostre de forma muito boa a entrada input e a saída output"] Prova: TNO-10 (eval_2) e TP-2 (conferência).
- **B-13** — Texto maior que o bloco tem "Ver tudo (N caracteres)", que abre no lugar; "Mostrar menos" volta. [pedido: "Se o usuário quiser saber mais, tem botões para olhar tudo"] Prova: TNO-11 (eval_2) e TP-5 (conferência).
- **B-14** — Contexto do Orca, raciocínio, argumentos e dados brutos ficam fechados em botões, cada um com o seu tamanho em caracteres; abrir mostra o conteúdo. [pedido: "Se o usuário quiser saber mais, tem botões para olhar tudo"] Prova: TNO-17 (eval_2). Contexto do Orca e raciocínio não têm teste próprio nesta folha (ver Sem prova).
- **B-15** — "Baixar JSON" existe no trace e em cada passo. O arquivo do trace tem todos os passos com pedido e resposta. Nem a página nem o JSON mostram segredo: o marcador real do servidor vira "[segredo removido]". [pedido: "pode ser exportado como json file"] Prova: TNO-12 (eval_2) e TP-3 (segredo real, sem mock de `/io`; roda na conferência, ver Success Criteria).
- **B-16** — O endereço guarda o passo escolhido (`?span=`): recarregar volta ao mesmo passo, e um passo que não existe volta a "O trabalho inteiro". [pedido: "eu não consigo ver detalhes dos Spans"] Prova: TNO-13 (eval_2).
- **B-17** — No celular (390 × 844) a lista e o passo são duas telas, com "← Passos" para voltar na mesma altura; todo botão tem 44 px; nada rola para o lado; o axe passa nos dois temas. [pedido: "sem muitos cliques"] Prova: TNO-M5 (eval_2).
- **B-18** — As medidas do anexo C, uma por uma: cabeçalho até 82 px com título 20/26; botões de 30 px raio 6; pílula de 24 px raio 12; linha de 34 px (a de "O trabalho inteiro", a primeira, 42, em negrito); filete de 1 px; hora e duração 12 px; ícone 16; colunas 560 px e 1fr com vão 16 (984 px: 400 px e vão 12); bloco com raio 10; texto 14/22; botões do painel de 30 px com vão 8; foco de 2 px. A barra de tempo é 48 × 4, raio 2, e só aparece em passo com 5% ou mais do total (D6), fora da faixa de 900 a 1100 px. [pedido: "antes estava melhor, e eu te pedi para melhorar aquilo"] Prova: TNO-M1 a TNO-M4 (eval_2).
- **B-19** — Os textos novos estão em `src/i18n/traces.json` com espanhol e inglês, sem repetir chave de outra tabela, e os arquivos de tela novos estão em `tests/fixtures/idioma/traces.arquivos`. [pedido: "essa parte dos traces e suas informações não está legal"] Prova: idioma (eval_1).
- **B-20** — Bordas: `?span=` de passo que não existe volta a "O trabalho inteiro"; falha do `/io` mostra a frase no painel e a lista continua; o passo lento não sobrescreve o que foi escolhido depois; passo sem hora vai para o fim e a duração diz "–"; texto com HTML e 32 KiB aparece como texto. [pedido: "eu não consigo ver detalhes dos Spans"] Prova: TNO-13, TNO-14, TNO-15 (eval_2) e TP-2 (conferência).

## Onde mexer (arquivo e função)
Esta folha é do Vera: os testes e o contrato. O código de produto segue o contrato abaixo. Não edite arquivos da folha 1 (Nilo): `src/server/trace-passos.ts`, `tests/unit/trace-passos*.spec.ts`, `tests/unit/trace-passos-banco.ts`, `tests/unit/trace-json.spec.ts`.

1. `src/components/TraceDetalhe.tsx` sai (base: `painel-v1` 6babde82, já com a folha 1 e a barra nova). No lugar, `src/components/TraceNaOrdem.tsx` (página, raiz `data-testid="trace-na-ordem"`), com `PassoLinha.tsx` (uma linha da lista) e `PassoPainel.tsx` (o painel do passo). `src/app/traces/[id]/page.tsx` troca o import e nada mais.
2. `src/lib/linhas-do-bloco.ts`: `export function linhasDoBloco({ alturaArea, alturaFixa, alturaLinha, precisaA, precisaB }): { a: number; b: number }`. Regra do anexo C: `cabem = max(6, 2 + piso((alturaArea − alturaFixa) / alturaLinha))`; `a = min(max(teto(cabem / 2), cabem − precisaB), precisaA)`; `b = min(max(piso(cabem / 2), cabem − precisaA), precisaB)`. Pura, sem DOM, sem `Date`.
3. `src/components/trace-na-ordem.css`: as medidas do anexo C (B-18). Cor só por token `var(--...)`, claro e escuro.
4. `src/i18n/traces.json`: copia de `tests/fixtures/idioma/traces.json`, que já traz os textos do cabeçalho, de "Mais detalhes" e dos tamanhos. Uma linha de import em `src/lib/idioma.ts`, junto das outras tabelas. Chave que já existe em outra tabela ("Com erro", "Mostrar menos", "Tentar de novo", "Em andamento", "{n} agentes") fica onde está: não repita.
5. Dados e rotas: a página faz `GET /api/traces/<id>` (cabeçalho, pai e filhos) e `GET /api/traces/<id>/passos` (lista, `recebeu` e `entregou`). Ao escolher um passo, `GET /api/runs/<id>/spans/<passo>/io` (rota que já existe). Ao abrir, não chama `/api/runs/<id>/spans` nem `/io`. "Baixar JSON" aponta para `/api/traces/<id>/json`; no passo, `?passo=<id>` (ver Sem prova).
6. Marcador de segredo: o servidor manda `[REDIGIDO:tipo]`; a página mostra "[segredo removido]" (como o `Literal` de `TraceDetalhe.tsx`, linha ~218, faz hoje). O marcador cru não pode aparecer em nenhum bloco.
7. Texto: `\n` e `\"` escapados viram quebra e aspas na página (A-9). Negrito, título e código vêm de um renderizador seguro, sem `dangerouslySetInnerHTML`.
8. Testids que os testes usam (contrato entre a folha de produto e estes testes): `cabecalho`, `pilula-estado`, `pilula-erros`, `colunas`, `lista-passos` (role listbox, aria-label "Passos"), `passo-todo` (primeira option, "O trabalho inteiro"), `passo` (option; `data-kind`, `data-nivel` "0"/"1", `data-erro`, `aria-selected`), `passo-hora`, `passo-duracao`, `passo-icone`, `passo-filete` (só na filha), `passo-barra` (só com 5% ou mais), `barra-passos` (a faixa com "Todos", "Com erro", busca e "Ir ao próximo erro"), `painel` (region), `painel-titulo`, `bloco` com `data-bloco` = `recebeu-tarefa` | `entregou` | `recebeu` | `respondeu` | `voltou`, `bloco-texto` (caixa do texto, sem respiro, altura múltipla de 22 em 14/22), `bloco-rotulo`, `bloco-papel`, `bloco-corte`, `bloco-fonte`, `bloco-veredito`, `bloco-linguagem`, `botoes-painel`, `trace-par`. "Mais detalhes" é uma region com esse nome; "← Passos" é um botão com esse nome. `pilula-erros` só existe com erro.
9. "Todos" e "Com erro" são botões com nome exato. O próximo erro é o botão "Ir ao próximo erro". A busca é `searchbox` com nome "Buscar nos passos", sempre à vista (não é uma lupa que abre).
10. O painel mostra em `painel-titulo` a frase do passo (ou "O trabalho inteiro"), e o modelo no passo de resposta. A folha 1 não manda tokens nem custo por passo: sem o dado, o painel não mostra esses dois.
11. A faixa do caminho (36 px) conta na altura: a cena dos testes a simula.
12. Corte no banco: `bloco-corte` diz a frase inteira "Cortado no banco. O texto inteiro está em {fonte}.", com o arquivo em `bloco-fonte`, à vista, sem botão.
13. Chamada de ferramenta (`tool_call`) sai literal no bloco, sem virar JSON formatado; o formatado abre em "Argumentos (JSON)".

## Armadilhas
- Ordem e frase vêm do servidor. A página não reordena e não calcula frase: mostra a que chega (a regra da hora é teste da folha 1).
- Segredo: a página não tem regra própria de redação; só troca o marcador que o servidor já pôs. A prova de segredo passa por `/io` real (TP-3), nunca por mock já redigido.
- `?span=` guarda a escolha. Um passo que não existe volta a "O trabalho inteiro" (B-16).
- A escolha também fica em estado local, atualizado no mesmo evento: `useSearchParams` chega um quadro depois do `replaceState`, e a seta apertada logo após o clique anda a partir do passo antigo (medido no protótipo: TNO-9 e TP-12).
- A linha do cabeçalho com papel, especialista, modelo e esforço não quebra acima de 900 px (reticências, com o texto inteiro no documento). Quebrando, o cabeçalho passa de 82 px a 984 e as linhas de texto caem de 4 para 3.
- `next build` confere os tipos dos testes: com um teste que não compila, o eval_2 fica vermelho no build.
- Trocar de passo rápido nunca mostra a resposta do anterior: só aplica o `/io` do passo que ainda está escolhido (TNO-14).
- Ao trocar de passo, o foco fica na option escolhida.
- Medidas em px: os testes usam `boundingBox` e `getComputedStyle`. Ajustar só o que o anexo C manda.
- Vitest roda um arquivo por vez (`fileParallelism: false`). O e2e precisa de `npm run build` antes.
- Não use `Date.now()` nem relógio dentro de `linhas-do-bloco.ts`: a função é pura.

## Context
Testes já escritos nesta folha (no repositório, sem commit):
- Novos: `tests/unit/linhas-do-bloco.spec.ts` (LB-1 a LB-6), `tests/e2e/trace-na-ordem.spec.ts` (TNO-1 a TNO-17), `tests/e2e/trace-na-ordem-medidas.spec.ts` (TNO-M1 a TNO-M5), `tests/e2e/trace-na-ordem-cena.ts` (helper de cena com dados "Loja Aurora" e rotas mockadas com a forma do anexo A).
- Fixtures: `tests/fixtures/idioma/traces.json` (81 chaves, sem colisão com as tabelas de `painel-v1` 6babde82) e `tests/fixtures/idioma/traces.arquivos`.
- Ajustados: `tests/e2e/trace-cabecalho.spec.ts` (TC-1 a TC-5, as mesmas informações em outro lugar); `tests/e2e/trace-painel-io.spec.ts` (TP-1 a TP-9, TP-11, TP-12, TP-14 e TP-AX; TP-3 com segredo real, sem mock); `tests/e2e/ate-o-span.spec.ts` (AS-2 e AS-3: o nome do passo no caminho é a frase; AS-1 e AS-4 quase intactos); `tests/e2e/barra-e-menu.spec.ts` (BO-3: só o testid); `tests/e2e/trace-barra-filtros.spec.ts` (TBF-1 nos controles novos e só nos links à vista da barra; TBF-2 saiu).
- Removidos (anexo E): `tests/e2e/trace-cascata.spec.ts`, `tests/e2e/trace-painel-altura.spec.ts`, `tests/e2e/trace-primeira-tela.spec.ts`.
- Não mexidos, guardas: `abrir-trace`, `spans`, `span-kinds`, `caminho-no-topo`, `nome-na-aba`, `traces-layout`, `traces-tabela`, e os `innerHeight` de `foco-teclado`, `lista-densa`, `tabela-viewport`, `lista-cartao`.
- Provado nos dois sentidos em 24/12, com um protótipo descartável (nunca commitado) sobre `painel-v1` 6babde82, ver "Mensagens esperadas na base".

## Sem prova
- Contexto do Orca e raciocínio (B-14), "Sem resposta registrada" no trabalho inteiro, o `?passo=` do `/json` (os testes só conferem o `href`), o tema escuro das medidas além de TNO-2 e TNO-M5, e os dados reais (conferência manual por papel).

## Decisões (fecham as dúvidas)
- "Baixar JSON" do passo: esta folha acrescenta `?passo=<id>` em `src/app/api/traces/[id]/json/route.ts` (folha 1, já na base): o mesmo formato, só com aquele passo; passo inexistente dá 404. Os testes só conferem o `href`.
- `\n` e `\"` escapados só viram quebra e aspas quando o texto não tem nenhuma quebra de linha de verdade (um `C:\novo` no meio de texto normal fica como está).
- "Com erro" usa a chave que já existe. O caminho no topo muda só o nome do passo, em `Caminho.tsx`.
- Duração: `duration` de `src/components/format.ts`. Hora desde o início: `mm:ss` (`h:mm:ss` a partir de 1 h); "1 min 05 s" não cabe na coluna de 40 px. Passo sem hora: "–" na hora e na duração.

## Goal
Quem abre o trace de um agente lê, sem clicar nem rolar, o que ele recebeu e o que entregou, com as palavras exatas; a lista mostra o que ele fez na ordem; um clique mostra o pedido e a resposta de cada passo; o resto fica em botões e sai em JSON.

## Mensagens esperadas na base
Medidas em `painel-v1` 6babde82:
- eval_1: `tsc` para em `TS2307: Cannot find module '../../src/lib/linhas-do-bloco'`. Rodando o vitest à parte: a suíte `linhas-do-bloco` não carrega, e `idioma.spec` falha em 2 ("traces.json: O trabalho inteiro" sem tradução; ENOENT de `TraceNaOrdem.tsx`); 23 passam.
- eval_2: o `next build` falha na conferência de tipos pelo mesmo `TS2307`, e nenhuma e2e roda.
- e2e com o teste unitário fora (só para ver o motivo de cada uma), 7 arquivos: 49 vermelhas e 5 verdes. Vermelhas: TNO-1 a TNO-17, TNO-M1 a M5, TC-1 a TC-5, TP-1 a TP-9, TP-11 (4), TP-12, TP-AX, AS-2 a AS-4, TBF-1 (3), BO-3. Motivo: a página antiga não tem `passo`, `passo-todo`, `cabecalho` nem `painel`.
- Com o protótipo: eval_1 verde (35 testes) e as 54 e2e verdes (51 numa rodada e as 3 TBF-1 depois do ajuste do seletor). eval_2 medido: 22 verdes, 232 s no total (159 s de e2e com 3 workers; o resto é build e espera da trava), sem contar a fila de vaga.

## Rótulos
- texto novo (traces.json, sem repetir): "O trabalho inteiro", "Passos", "Todos", "Recebeu a tarefa", "Recebeu", "Entregou", "Última resposta", "Respondeu", "Voltou", "Falhou", "Recebeu para avaliar", "Veredito", "Quem pediu", "Ver tudo ({n} caracteres)", "Mais detalhes", "Baixar JSON", "Copiar", "Copiado", "Contexto do Orca", "Argumentos (JSON)", "Dados brutos (JSON)", "O que escreveu", "Ir ao próximo erro", "Buscar nos passos", "Nenhum passo com esse filtro.", "Sem resposta registrada.", "Este agente ainda não fez nenhum passo.", "Não foi possível ler os passos deste trace.", "← Passos", "+ {n} ferramentas", "[segredo removido]", "Agentes chamados", "aceito", "Não foi possível ler a entrada e a saída deste passo.", "Usou {texto}", "Cortado no banco. O texto inteiro está em {fonte}.", "Total", "Chamadas ao modelo", "Contexto máximo", "Raciocínio", "refutado", "{n} caracteres", "{n} tokens", "{n} passo(s)", "{n} erro(s)", "nenhum erro", "esforço {esforco}", "temperatura {t}", "Não foi possível ler este trace.", "Carregando…" e as frases do anexo B.
- texto que sai: "Filhos (N)", "Pai:", "Expandir todas", "Mostrar tudo", "Span …" no caminho, "Sem ligação com a conversa registrada", "Cortado: mostrando os primeiros 32 KiB", "Ver a fonte".
- texto já existente, reutilizado: "Com erro", "Mostrar menos", "Tentar de novo", "Em andamento", "{n} agentes".

## Bordas
- entrada: `?span=` de passo que não existe; texto com HTML, `</script>` e 32 KiB (tests/e2e/trace-na-ordem.spec.ts)
- legado: trace antigo sem esforço ou temperatura diz "não registrado" (tests/e2e/trace-cabecalho.spec.ts)
- colisao: dois passos trocados rápido; o `/io` lento do primeiro não sobrescreve o segundo (tests/e2e/trace-na-ordem.spec.ts)
- tempo: passo sem hora vai para o fim e a duração diz "–" (tests/e2e/trace-na-ordem.spec.ts)
- falha: `/io` com erro mostra a frase no painel e a lista continua (tests/e2e/trace-na-ordem.spec.ts)
- real: n/a — conferência manual do supervisor na prévia, por papel, só contagens

## Success Criteria

```bash
# eval_1: tipos, a função pura de linhas do bloco e as tabelas de idioma (sem tela)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/linhas-do-bloco.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts tests/unit/trace-json.spec.ts --maxWorkers=2
}
# eval_2: a página na tela, com o build e a trava compartilhada do e2e
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build >/dev/null 2>&1 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-na-ordem.spec.ts tests/e2e/trace-na-ordem-medidas.spec.ts --workers=3
}
```

Recorte do eval_2: os dois arquivos novos inteiros (22 casos). TP-3 (segredo real) e os demais arquivos de trace (cabeçalho, painel-io, ate-o-span, barra-filtros, barra-e-menu) rodam na conferência final.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, a função pura de linhas do bloco e as tabelas de idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-19]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a página na tela: lista, painel, busca, erros, teclado, texto literal, JSON, endereço, celular e medidas do anexo C (e2e, com build e trava)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15, B-16, B-17, B-18, B-20]
    # B-15 sai do eval_2 só no segredo real (TP-3, conferência); o JSON e o botão ficam no TNO-12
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
  required_tools: [git, bash, node]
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

## Papéis
- supervisor: Lina | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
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
