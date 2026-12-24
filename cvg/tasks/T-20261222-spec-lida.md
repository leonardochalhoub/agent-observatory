---
id: T-20261222-spec-lida
title: "A spec da tarefa sai do registro e chega à rota, com as partes e o quadro"
titulo: "Spec lida"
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
  - src/server/quadro.ts
  - tests/unit/quadro.spec.ts
creates_paths:
  - src/lib/spec.ts
  - src/server/spec.ts
  - src/app/api/tarefas/[n]/spec/route.ts
  - tests/unit/spec-fixture.ts
  - tests/unit/spec-lida.spec.ts
  - tests/integration/spec-lida.spec.ts
source_note: "SPEC_F64 folha spec-lida"
created: 2026-12-24T06:00:00Z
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
evidence_refs: []

tests:
  paths:
    - tests/unit/spec-lida.spec.ts
    - tests/unit/spec-fixture.ts
    - tests/unit/quadro.spec.ts
    - tests/integration/spec-lida.spec.ts
signed_off: true
signed_off_by: supervisor:Teresa
signed_off_at: 2026-12-24T05:56:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:80748ab597a1ec11f8ada30c13365de2e45cb877cc6906fddf597c2fb979ead4
accepted_by: leochalhoub
accepted_at: 2026-12-24T06:49:53Z
accepted_tier: 1
accepted_attempt_id: f278595a-37f0-4d3a-bb24-6b8be59e267d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:80748ab597a1ec11f8ada30c13365de2e45cb877cc6906fddf597c2fb979ead4
acceptance_record_digest: sha256:f74a922d3a1e53ebcadfc14be7cdd09e2fddc57b985efcf35c31819af2f21fa4
---
Papel: worker Edu | especialista-dados-ts; leia a definição dela e atue como tal.

# A spec da tarefa sai do registro e chega à rota, com as partes e o quadro

## Pedido do dono
"Eu quero poder acessar a spec já nestes casos nesta tela, estruturado, formal, com citações, e mesmo depois de concluída. adicione isso a spec" (23/12, 22h57). E: "mas toda Tarefa precisa sair de uma spec" (mesma mensagem).

## Behavior
- **B-1** — Sem registro e sem parte assinada, a rota devolve `{ tipo: "nenhuma" }` com 200 para tarefa que existe (no registro, na lista de etapas ou no Orca). Tarefa desconhecida dá 404 [pedido: "Eu quero poder acessar a spec já nestes casos nesta tela"]
- **B-2** — Sem registro, com partes de `cvg/tasks` lidas e pelo menos uma assinada, a resposta é `{ tipo: "partes" }`: cada parte com título, `assinadaEm` e `por` (null sem assinatura) e blocos. Parte sem arquivo some da lista [pedido: "toda Tarefa precisa sair de uma spec"]
- **B-3** — O texto no formato (ficha, nove seções na ordem, requisito com número, DEVE ou NÃO DEVE, citações e provas que existem, anexo) vira `spec`. Fora dele, ou com o cabeçalho `<!-- formato: livre -->`, vira `livre`, sem erro e sem o cabeçalho nos blocos. Tarefa de 1 ou 2 pontos com as cinco seções de D2 é spec [pedido: "estruturado, formal, com citações"]
- **B-4** — O texto da spec sai só como texto: `<script>`, `javascript:` num link e 200 mil letras viram pedaços de texto, sem campo de link e sem HTML; a leitura não trava [pedido: "Eu quero poder acessar a spec já nestes casos nesta tela"]
- **B-5** — A spec nunca entra no repositório: a leitura só abre `FACTORY_SPECS_DIR` (padrão `~/.local/share/factory/specs`), e nenhum `v<n>.md` está no git [pedido: "toda Tarefa precisa sair de uma spec"]
- **B-6** — `GET /api/tarefas/<n>/spec` responde 200 com a união do anexo C; `n` ou `versao` fora de `^\d{1,9}$` dá 400 com `{ erro: "parâmetro inválido" }`; tarefa ou versão que não existe dá 404 com `{ erro: "nao_encontrada" }`; arquivo ilegível dá 503 com `{ erro: "nao_consegui_ler" }`. Os erros vêm em JSON, porque o 404 do Next também é 404 [pedido: "e mesmo depois de concluída"]
- **B-7** — As partes só saem de `cvg/tasks/<folha>.md` dentro de uma pasta de `factory_repos`. Folha com `..`, com barra, ou atalho (link simbólico) que sai da pasta é ignorada, e a pasta que não é conhecida não conta [pedido: "Eu quero poder acessar a spec já nestes casos nesta tela"]
- **B-8** — Arquivo sem permissão, cortado (sem a quebra de linha final), fora de UTF-8 ou acima de 512 KB é ilegível: a leitura devolve o motivo e nunca uma spec pela metade [pedido: "e mesmo depois de concluída"]
- **B-9** — O quadro põe `pontos` e `factory` da ficha no cartão só quando a tarefa está em Planejada, sem estimativa que vale (fato `estimativa` com `previsto_min` > 0) e sem execução. Nos outros casos, e sem registro, os dois campos são `null` [pedido: "toda Tarefa precisa sair de uma spec"]
- **B-10** — Cada leitura confere data e tamanho do arquivo: versão regravada aparece na leitura seguinte. `versoes` traz `{ n, data }` em ordem crescente, com `data` ISO da data do arquivo [pedido: "e mesmo depois de concluída"]

## Onde mexer (arquivo e função)
- novo: `src/lib/spec.ts`, função `lerSpec(texto: string): LeituraSpec`. `LeituraSpec` é `{ tipo: "spec"; ficha; secoes; anexo: Bloco[] } | { tipo: "livre"; blocos: Bloco[] }`. Reusa `pedacos` e `blocos` de `src/lib/tarefa.ts`, sem mudar essas funções.
- novo: `src/server/spec.ts`, função `specDaTarefa(db, numero, { versao?, repos })`. Devolve `Resposta` (união do anexo C), ou `"inexistente"`, ou `"ilegivel"`. `repos` são as `factory_repos` já resolvidas pelo config. A pasta do registro é lida de `process.env.FACTORY_SPECS_DIR` no momento da chamada. As partes vêm de `etapasPorTarefa` (`src/server/etapas.ts`, sem mudança).
- novo: `src/app/api/tarefas/[n]/spec/route.ts`, `GET`. Valida `n` e `versao` com `^\d{1,9}$` antes de virar caminho. Mapeia `"inexistente"` para 404, `"ilegivel"` para 503, o resto para 200.
- `src/server/quadro.ts`: o `Cartao` ganha `pontos: number | null` e `factory: string | null`. Lê o registro na mesma leitura que as contas pesadas e só relê o arquivo que mudou (data e tamanho).

Forma dos tipos que o anexo C não define (mínimo, para a folha `spec-na-tela` consumir):
- `Ficha = { titulo, tarefa, versao, data, autor, factory, pontos, prazo, risco }`, do cabeçalho da spec.
- `Secao = { numero, nome, itens: Item[] }`, com `Item` = `{ tipo: "grupo", nome }` | `{ tipo: "requisito", id, texto: Pedaco[], citacoes: { tipo: "P" | "D" | "F", numero }[], provas: string[] }` | `{ tipo: "fonte", id, cabeca, texto: Pedaco[] }` (o item de P, D ou F) | `{ tipo: "bloco", bloco: Bloco }`.
- `Resposta` segue a união do anexo C: `spec` (com `versao`, `versoes`, `ficha`, `secoes`, `anexo`), `livre` (com `versao`, `versoes`, `blocos`), `partes` (com `partes: { folha, titulo, assinadaEm, por, blocos }[]`) e `nenhuma`.

## Context
- Anexos A, C, E, F e G da SPEC_F64 são a fonte. O formato da spec (anexo A) está fechado: não refazer.
- Specs de teste são INVENTADAS e vêm de `tests/unit/spec-fixture.ts`. A pasta do registro vem de `FACTORY_SPECS_DIR`, sempre uma pasta temporária nos testes.
- `blocos()` em `src/lib/tarefa.ts` não muda: o Resumo depende dele (armadilha 3 do anexo E).
- A rota de tarefa existente (`src/app/api/tarefas/[n]/route.ts`) é o modelo de validação e de 400.
- Versão: a data de cada versão é a do arquivo (mtime). A leitura de partes percorre só as pastas de `factory_repos`, nunca o disco inteiro.
- Repositório público: nenhum dado real, nome de projeto, caminho pessoal ou conversa nos testes e no contrato.

## Goal
A rota `GET /api/tarefas/<n>/spec` devolve a spec registrada (com versões), as partes assinadas da tarefa ou o aviso de que não há spec. O texto sai só como texto, e falha de leitura não vira spec falsa. O quadro mostra pontos e factory da ficha só em Planejada, sem estimativa e sem execução.

## Behavior (testes que provam)
- B-1 a B-5, B-7, B-8, B-9 e B-10: `tests/unit/spec-lida.spec.ts` (SL-1 a SL-11) e `tests/unit/quadro.spec.ts` (QD-8).
- B-4 e B-6: `tests/integration/spec-lida.spec.ts` (I-1 a I-7), no servidor compilado.

## Bordas
- entrada: a spec de 1 ponto com as cinco seções [SL-2b]; a spec com `<script>` e 200 mil letras [SL-4]; spec com cabeçalho livre [SL-3 e I-7] (tests/unit/spec-lida.spec.ts)
- legado: spec antiga no registro [SL-11]; tarefa sem nada [SL-6, `nenhuma`]; parte em pasta que não é conhecida [SL-8, com `repos: []`] (tests/unit/spec-lida.spec.ts)
- colisao: duas versões no registro, a última escolhida pela data e pelo número [SL-10]; a regravação de uma versão aparece na leitura seguinte [SL-10] (tests/unit/spec-lida.spec.ts)
- tempo: arquivo regravado com o mesmo tamanho e nova data [SL-10]. O cache confere data e tamanho, não só o nome (tests/unit/spec-lida.spec.ts)
- falha: arquivo sem permissão [SL-9d], fora de UTF-8 [SL-9], cortado [SL-9] e acima de 512 KB [SL-9]; a rota responde 503 e segue viva [I-6] (tests/unit/spec-lida.spec.ts)
- real: no servidor compilado, as três formas da rota [versão, `?versao=`, tarefa desconhecida] e a validação de `n` [I-1 a I-4] (tests/integration/spec-lida.spec.ts)

## Success Criteria

```bash
# eval_1: tipos, a leitura e o quadro, em unidade (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && test -f src/lib/spec.ts && npm run typecheck 2>&1 | tail -30 && npx vitest run tests/unit/spec-lida.spec.ts 2>&1 | tail -30 && npx vitest run tests/unit/quadro.spec.ts 2>&1 | tail -30 && npx vitest run tests/unit/static.spec.ts 2>&1 | tail -30 && npx vitest run tests/unit/adapter.spec.ts 2>&1 | tail -30
}
# eval_2: a rota no servidor compilado (build antes; mostra o fim da saída do build e dos testes)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && npm run build 2>&1 | tail -30; r=$?; git checkout -q -- next-env.d.ts; test $r -eq 0 && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/integration/spec-lida.spec.ts 2>&1 | tail -30
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, leitura da spec (formato, livre, texto, caminhos, arquivos ruins, versões) e o quadro (pontos e factory), em unidade; e as guardas de segurança do repositório"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a rota no servidor compilado: 200 com versões, ?versao, 400 para n e versao fora de dígitos, 404, texto como texto, 503 ilegível e livre"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-6]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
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
- supervisor: Teresa | agentspec:architect:genai-architect
- worker: Edu | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- ler `cvg/tasks` ou qualquer arquivo fora das pastas de `factory_repos`, ou seguir atalho para fora
- guardar a spec, ou o texto dela, em qualquer arquivo do repositório ou em teste
- devolver HTML, link (`href`) ou texto de spec sem escape
- mudar `blocos()` ou `pedacos()` em `src/lib/tarefa.ts`
- número fixo de pontos no quadro (0 no lugar de `null`), ou pontos da ficha com estimativa ou execução
- gravar, mover ou apagar arquivo do registro
- editar o teste para passar: as expectativas SL, I e QD-8 são o contrato

## Do-Not-Touch
- `src/lib/tarefa.ts`, `src/server/etapas.ts`, `src/lib/caixa.ts`, `src/lib/foto.ts`
- `src/components/**`, `src/app/tarefas/**` (são da folha `spec-na-tela` e das folhas de tela)
- tests/unit/quadro.spec.ts: QD-1 a QD-7 ficam como estão; só o QD-8 entra
- tests/unit/adapter.spec.ts e tests/unit/static.spec.ts (têm as proibições do projeto, e precisam seguir verdes)
- tests/e2e/* e tests/integration/* que não sejam o novo `spec-lida.spec.ts`
- o registro em `~/.local/share/factory/specs` (fora do repositório, não se escreve nele fora dos testes)

## Open Questions
1. O anexo C não tem caso de falha na união: escolhi 503 com `{ erro: "nao_consegui_ler" }` para arquivo ilegível (B-6, B-8). A folha `spec-na-tela` precisa saber desse caminho para mostrar "Não consegui ler a spec.".
2. `Ficha`, `Secao`, `Item` e `Citacao` não estavam no anexo C: defini o mínimo acima. Confirmar com a folha `spec-na-tela` antes do bind dela.
3. `Etapa` não traz o projeto. Hoje a busca de `cvg/tasks/<folha>.md` percorre `factory_repos` e aceita só o arquivo que fica dentro de `cvg/tasks` da própria pasta. Se o medidor passar a trazer o projeto, a busca vira direta.
4. A estimativa da Factory tem `previsto_min` (minutos) e não pontos. Com estimativa que vale, `pontos` é `null` (B-9). Se a aba quiser mostrar a estimativa no cartão, é outra folha.
5. Execução (B-9, terceiro caso): não há fixture simples de tarefa planejada com execução ligada pelo Orca em `quadro.spec.ts`. QD-8 cobre estimativa e ausência de registro; o caso de execução fica sem teste neste contrato até alguém montar a fixture.
6. R-11 contra `livre`: uma spec fora do formato e sem o cabeçalho vira `livre`, e a tela diz "Spec anterior". Na prática, `spec.py registra` (folha `spec-registrada`) recusa esse caso sem `--antiga`, então não deve chegar. Confirmar quando a folha `spec-registrada` estiver na base.
7. Acima de 512 KB ou sem a quebra de linha final é ilegível (regra minha, não do anexo). Um arquivo registrado pelo `spec.py` sempre termina com quebra de linha.
8. Escopo: são sete caminhos (quatro de código e dois de teste novos, mais o quadro). A regra da Factory de S é até dois caminhos de escrita. O supervisor decide se parte em duas folhas (leitura e rota; quadro) ou sobe o tamanho.
9. R-14 e R-15 não têm citação literal do dono. B-4 e B-5 usam a frase mais próxima (P1), e a prova é a do anexo G.

## Mensagens esperadas na base
- eval_1 falha no `test -f src/lib/spec.ts`: o módulo ainda não existe. Os testes SL, I e QD-8 ficam vermelhos com a mensagem "src/lib/spec.ts exporta lerSpec" ou "src/server/spec.ts exporta specDaTarefa".
- eval_2: o build passa na base; os sete testes I-1 a I-7 caem. Nenhum passa por acaso: o 404 do Next não tem o JSON `erro` que a rota devolve.
- QD-8 falha na base: o cartão não tem `pontos` nem `factory`. QD-1 a QD-7 seguem verdes.
