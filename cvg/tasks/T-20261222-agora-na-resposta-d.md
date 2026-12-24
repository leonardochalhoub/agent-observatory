---
id: T-20261222-agora-na-resposta-d
title: "A tarefa, o quadro e a árvore trazem o passo de agora"
titulo: "Passo de agora na resposta"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/etapas.ts
  - src/server/tarefas.ts
  - src/server/quadro.ts
  - src/server/estados.ts
  - src/server/metrics.ts
creates_paths:
  - src/server/agora.ts
source_note: "SPEC_F62_AGORA.md (fora do repositório), parte 2 (agora-na-resposta): R-3, R-4 e R-7"
created: 2026-12-24T15:30:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "a parte 1 (passo-de-agora, na Factory) grava o formato do anexo B; este contrato só lê"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Alice
signed_off_at: 2026-12-24T13:04:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:caa18b976328cf57abd32537303c9d70873bbd9595ee92f746b51b5bc635bf0f
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T13:07:36Z
accepted_tier: 1
accepted_attempt_id: 9e0cb190-952f-446c-bae1-8f5eef4b112e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:caa18b976328cf57abd32537303c9d70873bbd9595ee92f746b51b5bc635bf0f
acceptance_record_digest: sha256:7bc99f6a1ada28ec8a94efe3001762dc52e25066f816f31c19eaf49914c19d8c
---

Papel: worker Dado | especialista-dados-ts.

# A tarefa, o quadro e a árvore trazem o passo de agora

> **Why:** a página da tarefa diz "Sem resultado" e "Sem ninguém agora" enquanto um WORKER testa o código, e a espera por vaga não aparece em lugar nenhum (SPEC_F62, P2 e P3).

## Papéis
- supervisor: Alice | agentspec:architect:genai-architect
- worker: Dado | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o Do-Not-Touch do contrato cobria os proprios arquivos da folha e o fechamento do laco recusou codigo verde
- correcao: tirar a linha que cita a pasta inteira
- skill: task-spec

## Goal

As três respostas em andamento (`/api/tarefas/[n]` com `tarefaArquitetura`, `/api/quadro` e a árvore `/api/runs/[id]/tree` com `runTree`) trazem `agora`, o passo em que a folha está, lido da pasta `FABRICA_AGORA_DIR` (anexo B da SPEC_F62). O executor do laço com passo vivo em `testando`, `conferindo` ou `entregando` não vem como "Sem resultado", e o cartão do quadro não diz "Sem ninguém agora". Pronto quando `eval_1` passa. Nenhuma tela muda.

## Context

- Formato do registro (anexo B, fechado com a Factory; não mudar): um arquivo `<pid>.json` por passo vivo, com `pid`, `nasceu` (campo 22 de `/proc/<pid>/stat`, número inteiro), `etapa` (`fila`, `escrevendo`, `testando`, `conferindo`, `entregando`), `desde` (ISO com Z), `folha`, `titulo`, `projeto`, `pasta`, `supervisor` (a sessão do SUPERVISOR), e opcionais `worker`, `especialista`, `na_frente` (só em `fila`).
- `folha` no registro de nascimentos da Factory (`~/fabrica/bin/folha.py`, `licao.id_da_tarefa`) é o id da spec: `T-AAAAMMDD-slug`, sem sufixo de ciclo. Um passo com `folha` fora desse formato é inválido (B-5). O executor tem `task_id` com sufixo de ciclo (`T-AAAAMMDD-slug-N`); a comparação tira o `-N` final com a mesma regra de `folhaDoExecutor` em `src/server/estados.ts`.
- A ligação à tarefa é a de `donoDasEtapas` em `src/server/etapas.ts` (não exportada hoje): sessão do SUPERVISOR → despacho do Orca → número da tarefa. Usa `despachosPorId(db)` do mesmo arquivo.
- `tarefaArquitetura`, `quadro` e `runTree` são as funções atrás das rotas; as rotas não mudam. `runTree` é a árvore de `/api/runs/[id]/tree`.
- `estadosDe` (`src/server/estados.ts`) já tem a regra `emTeste`: executor de uma folha (`folhaDoExecutor`) enquanto o SUPERVISOR trabalha vira "Em teste" (texto já existente). Esta folha acrescenta a condição do passo vivo a essa regra. O texto novo não existe: reusa "Em teste".
- `tarefasDoOrca` é lida por outras telas (desempenho, factories, traces, recorte): ela NÃO lê a pasta. A pasta é lida uma vez por resposta, nas funções acima, e o resultado é passado adiante.
- `runTree` e `tarefaArquitetura` chamam `estadosDe`; `factories.ts` também, sem o passo (o parâmetro novo é opcional e vazio por padrão).
- O quadro põe "Sem ninguém agora" (`semNinguem`) em `quemTrabalha`, em `src/server/quadro.ts`.
- Nenhum teste unitário ou de integração compara as três respostas com `toEqual` exato. Nada a ajustar. `tests/integration/respostas-prontas.spec.ts` compara corpos iguais vindos do cache; continua válido.
- O campo `agora` de `factories.ts` (`TarefaDaFactory.agora: boolean`) é outro objeto, de outra função: não mexer.
- `clock()` (`src/server/metrics.ts`) lê `OBS_NOW`; o teste fixa `OBS_NOW` em 2026-12-24T15:00:00Z.
- Ciclo de importação: `agora.ts` usa `etapas.ts`, que importa `metrics.ts`, que passa a importar `agora.ts`. São só funções, sem uso na carga (mesmo padrão que `tarefas.ts` e `metrics.ts` já têm).

## Pedido do dono

> R-3: A espera por vaga DEVE aparecer como espera: o WORKER na fila tem caixa na arquitetura, com nome, especialista, tempo e quantos estão na frente.
> R-4: WORKER com o código em teste, em conferência ou em entrega NÃO DEVE aparecer como "Sem resultado", nem a tarefa dele como "Sem ninguém agora".
> R-7: Falha ao gravar o passo NÃO DEVE parar o trabalho, e passo de um processo que morreu NÃO DEVE aparecer.
> A-7: Com a pasta do registro sem permissão de escrita, a folha termina igual, com um aviso. Com o processo morto, a frase some em até 15 s.
> Anexo D: `titulo` e `folha` vêm de arquivo: entram na tela como texto, cortados no servidor em 120 letras.
> Anexo E, entrada: arquivo com campo faltando ou de outro tipo é ignorado e contado num aviso.
> Anexo E, colisao: duas folhas do mesmo SUPERVISOR geram dois passos, e o mais antigo vem primeiro.
> Anexo E, tempo: o relógio desta máquina volta 1,5 s de vez em quando; tempo negativo aparece como "há menos de 1 min".

## Behavior

- **B-1** — A folha com WORKER na fila leva `agora` com um item: `{etapa: "fila", desde, worker, especialista, naFrente, folha, titulo}`, na arquitetura (topo) e no cartão do quadro; a lista de tarefas também leva, de graça, em cada tarefa. [pedido: "o WORKER na fila tem caixa na arquitetura"]
- **B-2** — Dois passos do mesmo SUPERVISOR: `agora` vem com os dois, o mais antigo (`desde`) primeiro. `naFrente` só tem valor em `fila`; nas outras etapas é `null`. [pedido: "duas folhas do mesmo SUPERVISOR geram dois passos, e o mais antigo vem primeiro."]
- **B-3** — WORKER em `testando`, `conferindo` ou `entregando`: o cartão do quadro não traz "Sem ninguém agora" (`codigo` "sem-sinal"). Sem passo, a mesma cena segue dizendo "Sem ninguém agora" (base do teste). [pedido: "nem a tarefa dele como"]
- **B-4** — Passo de processo morto (pid que não existe) ou de pid reaproveitado (campo 22 diferente de `nasceu`) é ignorado e não conta como aviso. [pedido: "passo de um processo que morreu NÃO DEVE aparecer."]
- **B-5** — Arquivo com campo faltando, de outro tipo, com etapa fora da lista, com `folha` fora de `T-AAAAMMDD-` ou com JSON quebrado é ignorado e conta **um** aviso por arquivo em `lerPassos().avisos`. [pedido: "arquivo com campo faltando ou de outro tipo é ignorado e contado num aviso."]
- **B-6** — Pasta inexistente é o caso legado: nenhum passo, nenhum aviso, `agora` `null`. Pasta que existe mas não se lê (aqui, um arquivo no lugar da pasta) é um aviso, a resposta segue 200 e `agora` é `null`, sem passo velho. [pedido: "Com a pasta do registro sem permissão de escrita, a folha termina igual, com um aviso."]
- **B-7** — `titulo` e `folha` chegam cortados em 120 letras. [pedido: "cortados no servidor em 120 letras."]
- **B-8** — Passo cuja sessão de SUPERVISOR não é de nenhuma tarefa fica de fora, sem aviso. [pedido: "com nome, especialista, tempo e quantos estão na frente."]
- **B-9** — `desde` no futuro (relógio da máquina 1,5 s à frente) volta como está, sem arredondar; o texto "há menos de 1 min" é da tela, não desta folha. [pedido: "o relógio desta máquina volta 1,5 s de vez em quando"]
- **B-10** — Executor do laço (`cvg-wt-`, `task_id` com ciclo) de uma folha com passo vivo em `testando`, `conferindo` ou `entregando` não vem `sem-resultado`: vem "Em teste" (`codigo` "esperando"), mesmo com o SUPERVISOR parado. Sem passo, o mesmo executor vem `sem-resultado` (base do teste). [pedido: "WORKER com o código em teste, em conferência ou em entrega"]
- **B-11** — A árvore traz `agora` no topo: os passos da tarefa dona da raiz (ligação pela sessão do SUPERVISOR, como B-1); sem passo, `null`. [pedido: "com nome, especialista, tempo e quantos estão na frente"]

## Onde mexer

- **`src/server/agora.ts` (novo)**
  - `lerPassos(): { passos: PassoLido[]; avisos: number }`: lê `process.env.FABRICA_AGORA_DIR` a cada chamada (padrão `~/.local/state/fabrica/agora`); valida os campos e o formato de `folha` (B-5); confere o processo vivo (B-4) com `/proc/<pid>/stat`, campo 22 contra `nasceu`; corta `titulo` e `folha` em 120 letras (B-7); descarta `naFrente` fora de `fila` (B-2); pasta inexistente não é aviso, pasta ilegível é (B-6).
  - `agoraDasTarefas(db, passos): Map<number, Agora[]>`: liga cada passo pela sessão do SUPERVISOR com `donoDasEtapas` e `despachosPorId` de `etapas.ts`, ordena por `desde` crescente (B-2). `Agora` = `{etapa, desde, worker, especialista, naFrente, folha, titulo}`; sem passo, a tarefa não entra no mapa.
  - `agoraDaSessao(db, passos, sessao): Agora[] | null`: a mesma ligação para uma sessão só (raiz da árvore, B-11).
- **`src/server/etapas.ts`**: exportar `donoDasEtapas` e `despachosPorId`. Nada mais muda ali.
- **`src/server/estados.ts`**: `ContextoEstado` ganha `folhasEmTeste?: ReadonlySet<string>` (opcional, vazio por padrão). Nova função pura `folhasEmTeste(passos): Set<string>` que tira o `-N` final do `folha` e guarda só as etapas `testando`, `conferindo` e `entregando`. Em `estadosDe`, `emTeste` passa a valer também quando `folhaDoExecutor(r)` está no conjunto (B-10). Texto e regra de cima não mudam.
- **`src/server/metrics.ts`**: `runTree` lê a pasta uma vez, passa `folhasEmTeste(passos)` a `estadosDe` e põe `agora: Agora[] | null` no topo da resposta (B-11).
- **`src/server/tarefas.ts`**: `tarefasComTotais(db)` põe `agora` em cada tarefa; `tarefaArquitetura(db, n)` devolve `{tarefa, despachos, agora}` com `agora` no topo; ambas leem a pasta uma vez. `tarefasDoOrca` não muda.
- **`src/server/quadro.ts`**: `quadro` lê a pasta uma vez; `Cartao` ganha `agora`; `quemTrabalha` recebe `folhasEmTeste` e deixa de marcar `semNinguem` quando há passo vivo de WORKER em `testando`, `conferindo` ou `entregando` (B-3).

## Armadilhas

- A pasta é lida uma vez por resposta. Ler dentro de `tarefasDoOrca`, de `estadosDe` ou de outra função compartilhada faria cada tela ler a pasta de novo.
- `supervisorTrabalha` pode dar verdadeiro e pôr "Em teste" sem passo; o teste B-10 usa um despacho concluído para que a base seja "Sem resultado" de fato.
- `titulo` e `folha` vêm de arquivo: entram como texto, nunca como HTML; o corte é no servidor.
- Nenhum teste lê ou grava `~/.local/state/fabrica`. O teste fixa `FABRICA_AGORA_DIR` numa pasta temporária e cria processos `node` reais para os pids vivos; nenhum deles fica depois da suíte.
- Número só pelas funções de número; nenhum texto de tela aqui.
- Repositório público: a cena é inventada (Vitrine da Loja Aurora, Nina), sem título real.

## Bordas

- entrada: arquivo com campo faltando, de outro tipo, etapa fora da lista, `folha` sem `T-AAAAMMDD-` ou JSON quebrado é ignorado e conta um aviso (B-5; eval_1)
- legado: pasta que não existe, ou folha de Factory antiga sem passo, responde como hoje: `agora` `null`, sem aviso (B-6; eval_1)
- colisao: dois passos do mesmo SUPERVISOR: o mais antigo vem primeiro; `naFrente` só em `fila` (B-2; eval_1)
- tempo: `desde` no futuro volta como está (B-9; eval_1); processo morto ou pid reaproveitado some sem aviso (B-4; eval_1)
- falha: pasta ilegível vira um aviso, a resposta segue e não traz passo velho (B-6; eval_1)
- real: n/a — a prova com tarefa real é feita depois do merge, na prévia

## Success Criteria

```bash
# eval_1: tipos e o teste novo sozinho (vitest); sem build e sem e2e
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/agora-na-resposta.spec.ts &&
    timeout 45 npm run typecheck 2>&1 | tail -40 &&
    timeout 70 nice -n 10 npx vitest run tests/unit/agora-na-resposta.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e o teste novo: a tarefa, o quadro e a árvore trazem agora (fila, ordem, na_frente, topo da árvore); o executor com passo vivo em teste não vem sem-resultado e o cartão não diz Sem ninguém agora; a leitura da pasta ignora morto, reaproveitado, campo ruim e pasta ilegível sem derrubar a resposta"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 115
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 25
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

## Anti-Patterns
- Ler a pasta dentro de `tarefasDoOrca`, `estadosDe` ou outra função compartilhada (lê em toda tela).
- Pôr minutos (`há 3 min`) na resposta: quem conta o tempo é a tela, com a hora do servidor.
- Criar um texto novo para "Em teste": reusar o que `estados.ts` já tem.
- Mudar o formato do arquivo do anexo B para facilitar a leitura; a parte 1 é quem grava.
- Afrouxar uma asserção do teste para ele passar, ou editar teste existente.

## Observability Hooks
(none)

## Rollback Plan

Apagar `src/server/agora.ts`, reverter `etapas.ts`, `estados.ts`, `metrics.ts`, `tarefas.ts` e `quadro.ts`, e apagar o teste novo. Nenhum dado muda: a folha só lê a pasta de passos. Estacionar com contexto se `eval_1` falhar três vezes.

## Do-Not-Touch

- `src/components`, `src/app`, `src/i18n`, `src/lib`: nenhuma tela muda nesta folha (é a `agora-na-tela`).
- `src/server/ingest.ts`, `src/server/db.ts`, `src/server/runtime.ts`, `src/server/respostas-worker.ts`, `src/server/factories.ts`.
- Todos os testes existentes, e `tests/e2e`.
- `~/.local/state/fabrica`: nenhum teste lê ou grava ali.
- `cvg/tasks/` de outras folhas, e o repositório da Factory (a parte 1 é de outra folha).

## Open Questions

- **Tempo do typecheck:** `timeout 45 npm run typecheck` não foi medido no repositório inteiro. Se passar de 45 s, o laço decide entre subir o limite e checar só o arquivo.
