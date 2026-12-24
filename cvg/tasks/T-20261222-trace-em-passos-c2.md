---
id: T-20261222-trace-em-passos-c2
title: "O servidor entrega o trace em passos numa resposta só, e o JSON do trace"
titulo: "Traces: passos e JSON no servidor"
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
  - src/server/spans.ts
  - src/server/trace-passos.ts
  - src/app/api/traces/[id]/passos/route.ts
  - src/app/api/traces/[id]/json/route.ts
creates_paths: []
source_note: "F18a trace-em-passos"
created: 2026-12-24T05:35:02Z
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
accepted_at: 2026-12-24T06:04:44Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lina
signed_off_at: 2026-12-24T05:57:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0d18dd1ab3a7606fe967d9f0d2d176cae74461e6a271980820bfe3e6d7760831
accepted_tier: 1
accepted_attempt_id: bdf9393e-86ce-41dd-acbb-83d3ce2887bf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0d18dd1ab3a7606fe967d9f0d2d176cae74461e6a271980820bfe3e6d7760831
acceptance_record_digest: sha256:5119a9384ddafd36eb395144c59fbfe9d27c397909863df95d00f39e7ec5d7ad
---
Papel: worker Nilo | especialista-dados-ts; leia a definição dela e atue como tal.

# Trace em passos (folha 1): o servidor entrega a história pronta numa resposta só, e o JSON do trace

## Pedido do dono
"essa parte dos traces e suas informações não está legal, boa. antes estava melhor, e eu te pedi para melhorar aquilo" (23/12). "eu quero que você trunque tudo que é possível das entradas e saídas, e deixe em fácil visualização a literal entrada e a saída que 'alguém' recebeu. Se o usuário quiser saber mais, tem botões para olhar tudo. Do jeito que está está muito denso e difícil de encontrar o que se quer. esse monte de texto etc etc etc pode ser exportado como json file" (22/12). "eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output" (22/12). "eu quero a parte de traces e spans como uma aba, filtrável, útil", com "a Entrada literal Clara, e o output, de todas as atividades de todos os agentes" (21/12).

Esta folha entrega a parte do servidor: a resposta de `/api/traces/<id>/passos` (a história pronta) e `/api/traces/<id>/json` (o trace inteiro, em arquivo). A página não muda nesta folha: ela continua como está na base, e a página nova é a folha 2.

## Behavior
Folha 1 (servidor, sem tela): B-1 a B-14. Sem tela, sem rótulo novo, sem E2E.
- **B-1** — `/api/traces/<id>/passos` responde, numa resposta só, `recebeu` (a primeira mensagem de quem pediu), `entregou` (a última mensagem do agente, ou null), `contexto`, `passos`, `total`, `ferramentas` e `erros`; não há outra chamada para montar a página [pedido: "deixe em fácil visualização a literal entrada e a saída que 'alguém' recebeu"]
- **B-2** — Os passos saem pela hora desde o início da execução raiz, mesmo quando a fonte gravou fora de ordem; empate de hora sai pelo id; passo sem hora vai ao fim, com `inicioMs` e `duracaoMs` null [pedido: "essa parte dos traces e suas informações não está legal"]
- **B-3** — Cada ferramenta fica sob a resposta do modelo que a chamou (janela da resposta, em `spans.ts`); ferramenta sem resposta que a ligue fica no nível 0 pela hora [pedido: "Do jeito que está está muito denso e difícil de encontrar o que se quer."]
- **B-4** — Resposta com texto diz o começo do que o modelo escreveu (`texto`: a primeira linha com texto, sem `*`, `#` nem crase, até 200 letras); resposta só com ferramentas diz o que pediu (`pediu`, com a contagem por tipo); resposta sem texto nem ferramenta é `semTexto` [pedido: "quero poder ver detalhes de forma fácil, bem bonita e organizada"]
- **B-5** — Cada ferramenta vira a frase do seu tipo (anexo B da spec): `leu`, `editou`, `criou` com arquivo e pasta separados; `rodou` com a descrição, ou `rodouComando` com o comando até 80 letras; `buscou`, `procurou`, `chamou`, `skill`, `pesquisou`, `pagina`, `usou` com o texto; o caminho sai curto (sem a pasta da execução, sem `/tmp/cvg-wt-*/`, com a pessoal como `~`) [pedido: "sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output"]
- **B-6** — Chamada a outro agente (`Agent`, `Task`) traz `trace` com o id do trace do agente chamado, ligado pelo identificador da chamada [pedido: "de todas as atividades de todos os agentes"]
- **B-7** — Passo de JUIZ é `julgamento` com `frase` `avaliou` e o veredito que a fonte gravou (null se não há); sem resposta registrada, `entregou` é null [pedido: "a Entrada literal Clara, e o output, de todas as atividades de todos os agentes"]
- **B-8** — Ferramenta que falhou tem `erro` verdadeiro, e `erros` conta os passos com erro, filhos incluídos; a frase continua a do tipo (o "Falhou:" é da página) [pedido: "eu quero a parte de traces e spans como uma aba, filtrável, útil"]
- **B-9** — `/passos` lê só as linhas da própria execução (`run`, `usage`, `event`, `judgment`) e não chama `runTree` (que custa segundos com a máquina cheia); o id de cada passo é o de `/io` (`m<usage.id>`, `f<event.id>`) [pedido: "eu quero que você trunque tudo que é possível das entradas e saídas"]
- **B-10** — Execução de Codex liga a ferramenta à resposta pela janela dela (da resposta anterior até o instante da resposta, sem incluir a anterior), e execução do Claude Code pela janela do instante da resposta até a seguinte [pedido: "de todas as atividades de todos os agentes"]
- **B-11** — Todo texto da resposta passa por `redact` e é cortado em 32 KiB (32768 bytes) com `truncated` e `cutAtBytes`; o corte que já veio do banco também conta [pedido: "eu quero que você trunque tudo que é possível das entradas e saídas"]
- **B-12** — `/api/traces/<id>/json` é um anexo (`Content-Disposition: attachment; filename="trace-<id>.json"`) com o trace, o contexto e todos os passos, cada um com `recebeu` e `respondeu` completos; em cada texto, `cortado` e `fonte` (arquivo e linha) [pedido: "pode ser exportado como json file"]
- **B-13** — No JSON e em `/passos`, HTML e `</script>` são texto, byte a byte. No `/json`, todo segredo vira "[segredo removido]" (R-18), e nenhum marcador `[REDIGIDO:<tipo>]` aparece. Em `/passos`, o segredo fica como o marcador `[REDIGIDO:<tipo>]` do painel, que a página já traduz [pedido: "deixe em fácil visualização a literal entrada e a saída que 'alguém' recebeu"]
- **B-14** — Id que não é de execução (inválido ou inexistente) sai com 404 e `{ "error": "nao_encontrado" }`, nas duas rotas; falha de leitura sai com 500 e `{ "erro": "falha interna" }`, sem a mensagem do banco [pedido: "essa parte dos traces e suas informações não está legal"]

## Onde mexer (arquivo e função)
1. `src/server/trace-passos.ts` (novo): tipos `Frase`, `PassoDoTrace` e `PassosDoTrace` exatamente como o anexo A da spec. O anexo usa `TipoDeFerramenta` sem definir: adotar `"leitura" | "edicao" | "arquivo" | "comando" | "busca" | "worker" | "ferramenta"`. Uma função que lê as linhas da própria execução e monta os passos numa passada só, com as duas listas em ordem; não importa `runTree` nem `spanIo` (`spanIo` chama `runTree`).
2. `src/app/api/traces/[id]/passos/route.ts` (novo): `GET` com a mesma forma de `src/app/api/traces/[id]/route.ts` (`runId`, 404 `nao_encontrado`, `catch` com `{ erro: "falha interna" }`), e `runtime().db`.
3. `src/app/api/traces/[id]/json/route.ts` (novo): `GET` que junta `traceDetail` (de `src/server/traces.ts`, sem mudar), o contexto e os passos completos; a resposta vai aos poucos por `ReadableStream`, com `Content-Disposition` de anexo. O erro antes de começar o envio sai como 500; o `recebeu` e o `respondeu` de cada passo são listas de mensagens com `role`, `name`, `text`, `cortado`, `fonte` e `segredos` (o formato de `/io`, com `cortado` no lugar de `truncated`).
4. Contexto de cada passo em `contexto`: `id` é `e<event.id>`, `nome` é o nome do evento e `caracteres` é o tamanho do texto já redigido.
5. Em `src/server/spans.ts` só é permitido exportar o que o módulo novo reusar (tipos, funções de janela), sem mudar comportamento. Nada mais muda: `src/server/traces.ts`, `metrics.ts`, a página e as traduções ficam como estão.

## Armadilhas
- Não importar `runTree` nem `spanIo` no módulo novo: a prova de B-9 espia `runTree` e lê o fonte do módulo.
- Os testes chamam o handler `GET` das rotas (o contrato HTTP), não o nome interno da função: a função pode se chamar como quiser.
- `inicioMs` da resposta é inferido (instante anterior, como em `spanIo`): os testes não fixam esse valor, só a ordem; `inicioMs` da ferramenta é o instante dela desde o início da execução raiz, e os testes fixam esse.
- Nenhum teste antigo muda nesta folha: a página não muda, e os testes antigos de trace e span continuam passando (ver Mensagens). As alterações da seção E da spec são da folha 2 e 3.
- Dado real não entra no repositório: a cena é da "Loja Aurora", com o segredo de mentira `sk-ant-sintetico0000000000`.
- "Baixar JSON" de um passo não é desta folha: a página usa `/io`, que já existe.

## Context
Arquivos de referência (só leitura): `src/server/spans.ts` (janelas da ligação, `spanIo`, `IoMessage`), `src/server/redact.ts` (`redact`, `truncate`, 32 KiB), `src/server/traces.ts` (`traceDetail`), `src/app/api/traces/[id]/route.ts` (forma da rota), `tests/unit/spans-io.spec.ts` e `tests/unit/traces-api.spec.ts` (padrão de banco inventado com `openDb`).

Testes novos (já na pasta do repositório, sem commit): `tests/unit/trace-passos-banco.ts` (apoio: banco, inserções e chamada do handler), `tests/unit/trace-passos.spec.ts` (TPS-1 a TPS-12), `tests/unit/trace-passos-frases.spec.ts` (TPF-1 a TPF-8), `tests/unit/trace-json.spec.ts` (TJ-1 a TJ-6). Testes antigos: nenhum muda nesta folha.

## Ciclo anterior

- causa: static.spec vermelho: chave shell: num mapa casa com a proibição de shell em src; o eval não rodava esse teste
- correcao: escrever a chave do mapa entre aspas ou de outro modo que static.spec passe, sem mudar comportamento
- skill: skills/factory-licoes/SKILL.md

## Goal
Quem abre um trace recebe a história pronta numa resposta só, na ordem em que aconteceu, e o trace inteiro sai em arquivo, sem segredo e com o texto literal.

## Mensagens esperadas na base (medidas em 24/12, base 579ceb6e, painel-v1)
- TPS-1 a TPS-12 (`tests/unit/trace-passos.spec.ts`): `GET de ../../src/app/api/traces/[id]/passos/route: expected 'undefined' to be 'function'`. A rota não existe: a falha é essa asserção, não erro de banco.
- TPF-1 a TPF-8 (`tests/unit/trace-passos-frases.spec.ts`): a mesma mensagem, da rota `passos`.
- TJ-1, TJ-2, TJ-3 e TJ-6 (`tests/unit/trace-json.spec.ts`): `GET de ../../src/app/api/traces/[id]/json/route: expected 'undefined' to be 'function'`. TJ-4 e TJ-5 caem na rota `passos` antes.
- Totais: 26 de 26 vermelhos pelo motivo acima (22 `passos`, 4 `json`).
- Regressão de base, verde e que tem que continuar: `traces-api`, `traces-detalhe`, `traces-nomes`, `traces-opcoes`, `traces-papel`, `traces-rapida`, `trace-da-tarefa`, `spans-io`, `span-io-codex`, `span-detail`, `spans`, `abrir-trace` (12 arquivos, 54 testes, passam na base).
- `npm run typecheck` na pasta de trabalho acusa `tests/unit/linhas-do-bloco.spec.ts` (arquivo não rastreado de outra folha, sem `src/lib/linhas-do-bloco.ts`): não é desta folha. Os arquivos desta folha não têm erro de tipo.

## Rótulos
(nenhum: esta folha não tem tela nem texto de tela)

## Bordas
- entrada: id inválido ou inexistente dá 404; HTML, `</script>` e 32 KiB chegam literais e cortados (tests/unit/trace-passos.spec.ts, tests/unit/trace-json.spec.ts)
- legado: execução sem esforço nem temperatura sai no JSON com null; Codex com a janela dele (tests/unit/trace-json.spec.ts, tests/unit/trace-passos.spec.ts)
- colisao: dois passos no mesmo milissegundo ficam na ordem do id, mesmo gravados ao contrário (tests/unit/trace-passos-frases.spec.ts)
- tempo: passo sem hora vai para o fim com inicioMs e duracaoMs null; ferramenta sem resposta fica no nível 0 pela hora (tests/unit/trace-passos.spec.ts)
- falha: falha de leitura nas duas rotas dá 500 sem a mensagem do banco (tests/unit/trace-json.spec.ts)
- real: n/a — conferência manual do supervisor na prévia, por papel, só contagens; nenhum dado real entra no repositório

## Success Criteria

```bash
# eval_1: tipos e unidade. Os testes desta folha passam, os antigos de trace e span continuam passando, e nenhum erro de tipo vem dos arquivos desta folha
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  npx vitest run tests/unit/trace-passos.spec.ts tests/unit/trace-passos-frases.spec.ts tests/unit/trace-json.spec.ts tests/unit/traces-api.spec.ts tests/unit/traces-detalhe.spec.ts tests/unit/spans-io.spec.ts tests/unit/span-io-codex.spec.ts tests/unit/spans.spec.ts tests/unit/static.spec.ts --maxWorkers=2 || return 1
  ! npx tsc --noEmit 2>&1 | grep -q -E "trace-passos|trace-json"
}
```

Sem eval_2: a folha não tem tela (E2E nenhuma). Limite do eval_1: 2 minutos.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "rota /passos e /json: resposta única, ordem pela hora, ligação da ferramenta à resposta, frases do anexo B, chamada a outro agente, erro, texto literal com corte e segredo tirado, 404 e 500; regressão dos testes de trace e span"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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
```

## Ciclo anterior

(nenhum: primeiro ciclo desta folha)

## Papéis
- supervisor: Lina | agentspec:architect:genai-architect
- worker: Nilo | especialista-dados-ts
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
