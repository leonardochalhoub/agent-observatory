---
id: T-20261222-agile-muda-servidor
title: "O servidor guarda, confere e junta pontos e épico"
titulo: "Servidor guarda pontos e épico (folha 1)"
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
  - src/server/painel-arquivo.ts
  - src/server/agile/registro.ts
  - src/server/agile/arvore.ts
  - src/app/api/agile/historias/[n]/route.ts
  - tests/unit/agile-arvore.spec.ts
creates_paths:
  - src/app/api/agile/epicos/route.ts
  - tests/unit/painel-agile.spec.ts
  - tests/unit/agile-rotas.spec.ts
source_note: "F18a agile-muda-servidor"
created: 2026-12-24T19:43:45Z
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
accepted_at: 2026-12-24T19:54:43Z
evidence_refs: []

tests:
  paths:
    - tests/unit/painel-agile.spec.ts
    - tests/unit/agile-rotas.spec.ts
    - tests/unit/agile-arvore.spec.ts
signed_off: true
signed_off_by: supervisor:Glória
signed_off_at: 2026-12-24T19:45:47Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1cb69fed1d2230e8bafab002b0a7360c683d3992d964c76756579a37b0b87cd8
accepted_tier: 1
accepted_attempt_id: df3fb422-8b31-4a2a-ae81-14817fe799c4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1cb69fed1d2230e8bafab002b0a7360c683d3992d964c76756579a37b0b87cd8
acceptance_record_digest: sha256:01c4e4bfe2e64d82f76cd01a6319b0ea7b3b3a3615c9290ed5d479c762d1ae76
---
Papel: worker Breno | especialista-dados-ts.

# O servidor guarda, confere e junta pontos e épico (folha 1 da tarefa 281)

## Pedido do dono
"Na página da tarefa, clicar nos pontos ou no épico abre a lista e a escolha vale na hora em toda a aba Agile; dá para criar um épico ali e na árvore; e o histórico conta cada mudança." (24/12) "A mudança entra no histórico, com o valor de antes." (24/12). A proposta aprovada na tarefa 249 diz: "O dono muda os pontos e o épico na própria tarefa, e cria épico novo. A mudança entra no histórico, com o valor de antes." (P3, 23/12).

Fonte: `SPEC_F85_PONTOS_E_EPICO.md` v1 (fora do repositório), itens A, B, C, D, G, H e I do anexo técnico, e R-5, R-7, R-8, R-9 e R-10. Só servidor: nenhuma tela, nenhum componente, nenhum texto de tela. A folha 2 (diálogo) e a folha 3 (campos e histórico) vêm depois. Base: `origin/painel-v1`.

Decisões que valem aqui (da spec, não reabrir):
- D2: o valor do dono vence o estimado e o medido. O da Factory continua guardado e é ele que "Voltar ao da Factory" mostra.
- D3: a Factory não lê os pontos do dono para prazo. Nada de prazo, teto ou testes muda.
- D8: chave de épico igual à da Factory: vale a do dono.

## Behavior
- **B-1** — O `painel.jsonl` ganha três tipos de linha: `pontos` (`valor`, `antes`, `depois`), `epico-da-tarefa` (`valor`, `antes`, `depois`) e `epico` (`chave`, `factory`, `nome`, `objetivo`, `cor`). `valor` nulo é "voltar ao da Factory": tira a tarefa do `Map` e a linha fica em `mudancas`. `Painel` ganha `pontos`, `epicoDaTarefa`, `epicos` e `mudancas`, na ordem do arquivo. [pedido: "Na página da tarefa, clicar nos pontos ou no épico abre a lista e a escolha vale na hora em toda a aba Agile"] Prova: PA-1 a PA-5 (eval_1).
- **B-2** — Linha que não vale é pulada e não soma em `versao`: valor fora de `ESCALA`, chave fora de `CHAVE`, cor fora de `CORES`, nome vazio ou com mais de 70 letras, objetivo com mais de 300. Arquivo só com `ordem` e `tag` (legado) dá a mesma ordem e a mesma `versao` de hoje; sem arquivo, tudo como hoje. [pedido: "O dono muda os pontos e o épico na própria tarefa, e cria épico novo."] Prova: PA-7 a PA-12 (eval_1).
- **B-3** — `grava` aceita uma lista de linhas e escreve tudo num `appendFileSync` só: épico novo e a tarefa dentro dele não ficam pela metade. A chave nova é a maior `EP-n` dos dois arquivos (`lerRegistro()` e o painel) mais um, calculada dentro de `grava`. [pedido: "e cria épico novo"] Prova: RT-9 a RT-11 (eval_1).
- **B-4** — `POST /api/agile/historias/<n>` aceita `{ "pontos", "antes", "depois" }` ou `{ "epico", "antes", "depois" }`, exatamente três chaves. `n` só com dígitos. `pontos` na escala ou nulo; `epico` de um épico que existe (no registro ou no painel) ou nulo; `antes` e `depois` na escala, uma chave ou nulos. Resposta 200 `{ versao }`. [pedido: "O dono muda os pontos e o épico na própria tarefa"] Prova: RT-1 a RT-6 (eval_1).
- **B-5** — `POST /api/agile/epicos` cria o épico: `{ "factory", "nome", "objetivo", "cor" }`, e junto `"tarefa"` e `"antes"` quando nasce numa tarefa (uma gravação só, B-3). `factory` é declarada (`lerDeclaracao()`) ou `sem-factory`. `nome` sem espaço nas pontas, de 1 a 70 letras, sem igual na mesma factory (comparado sem acento e sem maiúscula). Resposta 200 `{ versao }`. [pedido: "dá para criar um épico ali e na árvore"] Prova: RT-9 a RT-17 (eval_1).
- **B-6** — A conta de pontos (`pontosDe` em `arvore.ts`) usa o valor do dono quando existe, também quando a Factory não tem nenhum: `{ valor, origem: "estimado", porque: null, etapas, mudado: { em, factory } }`, com `etapas` as de hoje ou `null`. Uma medida ou estimativa gravada depois não muda o valor. [pedido: "a escolha vale na hora em toda a aba Agile"] Prova: AR-13 a AR-16 (eval_1, item D em `agile-arvore.spec.ts`).
- **B-7** — O épico do dono vale se existe **e** é da mesma factory da história. Se a tarefa mudou de factory depois, ele é ignorado e fica o do registro (`epicoMudado` só quando vale). Os épicos são `new Map([...registro.epicos, ...painel.epicos])`; épico sem história vai para o fim da factory. [pedido: "a escolha vale na hora em toda a aba Agile"] Prova: AR-17 a AR-19 (eval_1).
- **B-8** — Mudar pontos ou épico não escreve nada fora de `painel.jsonl`: não muda `factory.jsonl`, o banco, o prazo, o teto nem o Orca. Depois de mudar tudo, o `factory.jsonl` e o banco ficam iguais, byte a byte, e só o `painel.jsonl` cresce. [pedido: "O dono muda os pontos e o épico na própria tarefa"] Prova: RT-9 (eval_1).
- **B-9** — Se a gravação falha, a rota responde 500 `{ erro: "não foi possível gravar" }` e o arquivo fica igual; a mensagem de erro não traz caminho. Vale para pontos, épico e épico novo. [pedido: "A mudança entra no histórico, com o valor de antes."] Prova: RT-8, RT-13 e RT-18 (eval_1).
- **B-10** — Só um pedido de origem `127.0.0.1` ou `localhost` na porta de `PORT` grava: outra origem recebe 403; tipo que não é JSON recebe 403; valor fora da lista, épico que não existe, cor desconhecida, nome com 71 letras ou campo a mais recebem 400. Nada disso muda o arquivo. [pedido: "O dono muda os pontos e o épico na própria tarefa"] Prova: RT-7 e RT-14 a RT-17 (eval_1).

## Onde mexer (arquivo e função)
1. `src/server/painel-arquivo.ts`: `Painel` ganha `pontos`, `epicoDaTarefa`, `epicos` e `mudancas` (B-1); `entra` aceita os três tipos novos e pula o que não vale (B-2); `grava` recebe lista de linhas e calcula a chave nova (B-3). Funções novas de gravação para as rotas (nomes propostos: `gravaPontos`, `gravaEpicoDaTarefa`, `gravaEpico`). `epicos` guarda `EpicoEscrito` com `prontoQuando: ""`, pois a linha do painel não tem esse campo. `atendeGravacao` não muda.
2. `src/server/agile/registro.ts`: exportar `CHAVE` (hoje `const CHAVE`, linha 38). Nada mais muda: `ESCALA`, `CORES` e `EpicoEscrito` já são exportados.
3. `src/server/agile/arvore.ts`: `Pontos` ganha `mudado?: { em: string; factory: number | null }`; `Historia` ganha `epicoMudado?: { em: string; factory: string | null }` (D). `pontosDe` usa o valor do dono (B-6). `arvore(db)` passa o `Painel` inteiro à entrada (novo campo de `EntradaAgile`); `montaArvore` continua pura e recebe o painel pronto: nenhuma leitura de disco dentro dela.
4. `src/app/api/agile/historias/[n]/route.ts`: ganha `POST` (C), por `atendeGravacao(request, valida, avisaGravacao)`. O `GET` fica igual.
5. `src/app/api/agile/epicos/route.ts` (novo): `POST` (C), pelo mesmo `atendeGravacao`.

## Armadilhas
1. `CHAVE` não é exportada hoje (`registro.ts:38`). Sem exportar, `grava` não confere a chave.
2. `EpicoEscrito` exige `prontoQuando`. O épico que vem do painel leva `prontoQuando: ""`.
3. `pasta()` lê `OBS_AGILE` a cada chamada. Os testes usam pasta temporária; nenhum teste escreve em `~/.local/share/factory/agile`.
4. `lerRegistro()` guarda por `tamanho:mtime`; depois de um `append` a versão muda e a próxima leitura relê. Não precisa limpar cache.
5. `/api/agile` continua devolvendo `ordem: { versao, lista }`. Os campos novos são opcionais; a resposta antiga não perde nada.
6. Nenhuma folha escreve em `factory.jsonl`. Dono vence Factory: a conta de pontos fica no servidor, não no Orca.
7. `atendeGravacao` compara a origem com `PORT` (padrão 4317): o teste precisa definir a mesma porta que o pedido.
8. Linha de épico com nome duplicado sem acento ou com maiúscula diferente: a checagem de igualdade usa a mesma normalização nos dois lados.

## Context
- `src/server/painel-arquivo.ts` (base): `Painel { versao, lista, revisao }`; `entra`, `texto`, `le`, `lePainel`, `grava(monta)`, `gravaOrdem`, `gravaRevisao`, `atendeGravacao`.
- `src/server/agile/registro.ts` (base): `ESCALA`, `CORES`, `EpicoEscrito`, `PontosEscritos`, `HistoriaEscrita`, `RegistroLido`, `objeto`, `pasta`, `lerRegistro`.
- `src/server/agile/arvore.ts` (base): `pontosDe(t, fechada, e, doRegistro)`, `historiaDe`, `epicosDe`, `montaArvore(e: EntradaAgile)`, `arvore(db)` (lê `lePainel()` e `lerRegistro()`).
- `src/server/runtime.ts` (base): `reply`, `badRequest`, `avisaGravacao`.
- Rotas que já gravam, para copiar o padrão: `src/app/api/quadro/ordem/route.ts`, `src/app/api/quadro/revisao/route.ts`.
- Dado: `lerDeclaracao()` (em `src/server/factories.ts`), `SEM_FACTORY` (`sem-factory`).

## Sem prova
- Tela, diálogo, teclado e leitor de tela: folhas 2 e 3.
- Conta da Factory depois da mudança (D3): medida só com a Factory em pausa; o teste usa o relógio fixo.
- Gravação com permissão de escrita negada: a prova é o 500 com o arquivo igual, em teste de unidade; não há teste de disco real de outro usuário.

## Goal
O servidor guarda a escolha do dono em `painel.jsonl`, confere o que chega, junta com o registro da Factory sem mexer nele e devolve a árvore com o valor do dono, sem mudar nenhum campo que já existia.

## Mensagens esperadas na base
- eval_1: `POST` na rota responde 405; os PA e os AR-13 a AR-19 vermelhos (`pontosDe` sem `mudado`).
- eval_2: o build passa (a base compila); `agile-api` falha só nos campos novos, se o teste os pede.

## Bordas
- entrada: nome com `<b>` (guardado como texto, não cortado); nome de 70 letras aceito e de 71 recusado; nome com espaço nas pontas recusado; objetivo com três linhas aceito; `pontos` de 0, 4, "5" e 5,5 recusados; `pontos` nulo é "voltar ao da Factory" (tests/unit/agile-rotas.spec.ts, eval_1)
- legado: `painel.jsonl` de hoje, só com `ordem` e `tag`, dá a mesma ordem e a mesma `versao`; sem o arquivo, tudo como hoje (tests/unit/painel-agile.spec.ts, eval_1)
- colisao: duas gravações da mesma tarefa: vale a última linha; `EP-40` nos dois arquivos: vale a do dono, na ordem do `Map` (tests/unit/painel-agile.spec.ts, eval_1)
- tempo: a Factory mede a tarefa depois da mudança e o valor do dono não muda; a tarefa troca de factory e o épico do dono é ignorado (tests/unit/agile-arvore.spec.ts, item D, eval_1)
- falha: 500 em pontos, épico e épico novo; arquivo igual depois do 500 (tests/unit/agile-rotas.spec.ts, eval_1)
- real: n/a — a prévia só abre telas, e a folha 3 a confere

## Success Criteria

```bash
# eval_1: tipos, unidade do painel, da árvore (item D) e das rotas (item C); só o que é desta folha
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && test -f tests/unit/painel-agile.spec.ts && test -f tests/unit/agile-rotas.spec.ts && npm run typecheck 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/painel-agile.spec.ts 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/agile-rotas.spec.ts 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/agile-arvore.spec.ts 2>&1 | tail -40
}
# eval_2: a compilação e a integração da API com os campos novos, e a regra de origem e de texto do repo
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run build 2>&1 | tail -40 && npx vitest run tests/integration/agile-api.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/static.spec.ts 2>&1 | tail -40
}
```

Na conferência final: `npm run typecheck && npm run build && npm test`.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade do painel (linhas, chave, duas linhas de uma vez, legado), árvore com o valor do dono e rotas (200, 400, 403, 500, arquivo igual)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build, integração da API com os campos novos e proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-8]
    terminal: true
    expected_duration_sec: 300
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

## Papéis
- supervisor: Glória | agentspec:architect:genai-architect
- worker: Breno | especialista-dados-ts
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
