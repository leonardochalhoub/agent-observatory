---
id: T-20261222-tokenomics-falas
title: "Falas do dono contadas pela mesma regra da amostra"
titulo: "Falas do dono na aba Tokenomics"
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
  - src/server/tokenomics.ts
  - src/server/adapters/claude-code.ts
  - src/server/ingest.ts
creates_paths:
  - tests/unit/tokenomics-falas.spec.ts
source_note: "F18a tokenomics-falas"
created: 2026-12-24T18:21:20Z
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
    - tests/unit/tokenomics-falas.spec.ts
signed_off: true
signed_off_by: supervisor:Valentina
signed_off_at: 2026-12-24T18:28:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:52334a7b3907022aac7f672d3fecd3dc85beb6d37e95831d4d11f322f02a29d9
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.
Esforço: L. Modelo de partida: Sonnet 5.6 `low`. A folha mexe em filtro de texto, adaptador de origem e releitura do banco; a lição 071 manda não começar em Haiku. Subir de degrau só com motivo escrito.
Atenção ao tamanho: são 5 caminhos (L aceita 5). Se o validador recusar, a supervisora decide; o executor não corta caminho.

# Correção: falas do dono na rota /api/tokenomics

## Pedido do dono
"comparando o nosso tokenomics" (P1, 23/12 15:35), e a conta de "quantidade de horas em paralelo versus horas de um dia" (P1). Esta folha corrige a conta que sai na aba: as falas contadas têm de ser as mesmas que a conferência de referência conta.

## Context
- Defeito medido com o dado real, na cópia do banco (nenhum dado real entra no repositório): a rota conta 2.199 mensagens do dono; a referência conta 851. Das 851, todas estão no banco com hora, mas só 457 passam pelo filtro atual.
- Causas:
  (a) a rota conta também sessões do Codex (1.409 mensagens): só `run.source = 'claude-code'` vale;
  (b) a limpeza da fala não é a da referência: falta retirar o que vem antes do último `</orca_context>`, falta o aviso em bloco `<<< … >>>`, e a cópia da mesma fala não é normalizada;
  (c) linhas de corpo de skill, de resumo e de sub-agente contam como fala.
- Arquivos: `src/server/tokenomics.ts` (`falaDoDono`, `mensagensDoDono`), `src/server/adapters/claude-code.ts` (`origem`, `pastaDeTeste`, `case "attachment"`), `src/server/ingest.ts` (marca `tokenomics_queued_v1`, linha ~659).
- Esta folha NÃO muda `db.ts`, esquema, `user_version`, `metrics.ts` nem tela. Nada de coluna nova: a marca nova vai em `meta`, e o `ref` já existe.
- Dados reais não entram no repositório. Testes usam só textos inventados (Loja Aurora).

## Goal
`mensagensDoDono` e `falaDoDono` contam as falas do dono como a referência conta, só em sessões do Claude Code, sem contar aviso, carta, cópia nem linha automática. A linha antiga do banco ganha o `ref` numa releitura de uma vez, sem sumir nada.

## Behavior
- **B-1** — (Codex) `mensagensDoDono` só lê mensagens de `run.source = 'claude-code'`. Mensagem de Codex, mesmo com texto de fala, não conta. [pedido: "comparando o nosso tokenomics"]
- **B-2** — (fala depois do contexto) Quando o texto tem `</orca_context>`, a fala é o que vem depois do último `</orca_context>`, sem espaços nas pontas. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-3** — (aviso do começo) Enquanto o texto começa com `[Orca`, `[Your ` ou `If your owner's message`: se há `\n>>>\n`, fica com o que vem depois do último `\n>>>\n`; se começa com `[Your SOUL` ou não há `\n\n`, a fala é vazia (recusa); senão tira o primeiro parágrafo (até o primeiro `\n\n`). Prefixos `[Since your last…]`, `If your owner's message…` e `[Orca: if…]` saem antes do julgamento, como hoje. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-4** — (cópia) Texto de fala com mais de 25 caracteres que, sem `[Image #n]` e sem espaços, e nos 200 primeiros caracteres, é igual ao de uma fala já contada, a até 3600 s dela, não conta de novo (fila e entrega). Fala com 25 caracteres ou menos nunca é cópia. A referência de cópia é a última fala contada, não a última lida. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-5** — (linha que não é fala do dono) Linha com `isMeta`, `isCompactSummary`, `isVisibleInTranscriptOnly` ou `isSidechain`, e linha de conteúdo com `tool_result`, não conta. O adaptador grava essas mensagens como `type = message`, `name = user`, com `ref = 'automatico'` (nunca `context`), e a conta do dono as ignora. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-6** — (releitura de uma vez com `ref`) Na primeira rodada do ingest em que a marca `tokenomics_ref_v1` falta em `meta`, os arquivos do claude-code são relidos (`UPDATE cursor SET size = -1, tail = ''`, só caminhos sob `claude_projects`). Linha que já existe com `ref` nulo e que o adaptador marca `automatico` ganha o `ref` por `UPDATE event SET ref = 'automatico' WHERE key = ? AND ref IS NULL`. Nada é apagado; `type` e `ts` não mudam; linha que já tem `ref` não muda; a marca é gravada e a segunda rodada não relê. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-7** — (automático) Pasta de teste (`pastaDeTeste`) ou `entrypoint = 'sdk-cli'` continua `type = message`, `name = user`, com `ref = 'automatico'`, como hoje. [pedido: "quantidade de horas em paralelo versus horas de um dia"]

## Ordem das recusas (`mensagensDoDono`, uma linha por vez)
A primeira regra que recusa vale; a linha não conta e segue.
1. Linha com `ref = 'automatico'` ou `source ≠ 'claude-code'` (B-1, B-7): recusa.
2. Fala (B-2 e B-3) vazia: recusa.
3. Texto com `──── From:` em qualquer posição (carta de outro agente): recusa.
4. Texto com `[Orca: it is ` ou `[Orca: if this needs` em qualquer posição: recusa.
5. Começo de texto em uma das listas (A, B, C, D abaixo): recusa.
6. Hora fora de 12/12/2026 até hoje (America/Sao_Paulo), ou hora inválida: recusa. (A janela entra antes da cópia; `mensagensDoDono` recebe a janela como parâmetro opcional, e `montaContas` passa a de 12/12 até hoje.)
7. Cópia (B-4): recusa, e a fala contada vira a referência.

Listas (começo do texto; nenhum nome de projeto, serviço ou pessoa):
- A, avisos de sistema e de ferramenta: `Look around:`, `Orca restarted`, `Teto da folha`, `You have `, `[Your `, `<orca_context>`, `Name this chat`, `Generate a short`, `You are executing`, `You are working`, `Tarefa:`, `<task-notification`, `<system-reminder`, `[SYSTEM`, `[Orca`, `This session is being continued`, `Caveat:`, `<command-`, `<local-command`, `[Request interrupted`, `<bash-`, `Papel:`, `Automation`, `[Artifact`.
- B, pedidos automáticos ou de agente: `Alarme `, `Siga skills/`, `Please carry out`, `<cross-session`, `Card de configuração de serviço externo`, `Owner's rules`.
- C, prompts de coordenador a trabalhador: `Os comandos \`npx`, `Um ajuste só`, `# Dossiê`, `Revise (somente`, `Revise os testes`, `Spec: cvg`, `Continue a tarefa`, `Continue a task_`, `Use a ferramenta`, `Sem usar ferramentas`, `Falta achar a saída`, `Situação: os gates`, `Ela não está editando`.
- D, alarmes e automações: `[The skills from your`, `Alerta `, `Fila de `, `Your name is `, `Relatório semanal em português, para o dono`, `Avaliação semanal do plano`, `[Agent mail`, `## First run`, `## Skills`, `- item `, `Siga a skill`, `Alerta diário`, `Daily Factory loop`, `Resumo semanal de projeto.`, `Fila do dia`, `Confira o worker`, `Teto do `, `Configuração de serviço externo iniciada`.

## Adaptador (`claude-code.ts`)
- `origem` passa a marcar `ref: 'automatico'` quando a pasta é de teste, quando `entrypoint = 'sdk-cli'`, ou quando a linha tem `isMeta`, `isCompactSummary`, `isVisibleInTranscriptOnly` ou `isSidechain` (B-5).
- `pastaDeTeste` continua a regex atual; não muda sem motivo.
- O anexo `queued_command` (B-9 do contrato anterior) segue como está.

## Formato
- `mensagensDoDono(db, janela?)` continua devolvendo `number[]` (instantes em ms). Nada de texto sai da função.
- `falaDoDono(texto): string | null` continua pura; B-2 a B-4 valem dentro dela ou da função de cópia, sem efeito colateral.
- Nenhum texto de mensagem sai na resposta nem no log (regra da folha anterior).

## Onde mexer (arquivo e função)
Tocar:
1. `src/server/tokenomics.ts` — `falaDoDono` (B-2, B-3), `mensagensDoDono` (B-1, B-4, ordem das recusas, janela).
2. `src/server/adapters/claude-code.ts` — `origem` (B-5, B-7).
3. `src/server/ingest.ts` — marca `tokenomics_ref_v1` e releitura com `UPDATE ... WHERE ref IS NULL` (B-6), ao lado da marca `tokenomics_queued_v1`.
4. `tests/unit/tokenomics-falas.spec.ts` — NOVO: TK-F1 a TK-F3, TK-C1.
5. `tests/unit/tokenomics-queued.spec.ts` — TK-M1 e TK-Q5 (novos); TK-Q4 ajustado só se contradizer B-7.

Não tocar: `src/server/db.ts`, esquema, `user_version`, `src/server/metrics.ts`, `src/server/respostas-worker.ts`, `src/server/runtime.ts`, `src/app`, `src/components`, `src/i18n`, `src/lib`, `config/`, `package.json`, `next-env.d.ts`, `docs`, `README*`, `tasks/`, `factory/`, `cvg/`, `tests/fixtures`, `tests/e2e`, `tests/integration`, e qualquer outro arquivo de `tests/unit`. Se `tests/unit/tokenomics-horas.spec.ts` (TK-H8) contradizer a regra nova, PARE e registre: é o sexto caminho, e a supervisora decide.

## Bordas
- entrada: fala depois de `</orca_context>`; bloco `<<< … >>>`; parágrafo entre colchetes; linha só com aviso vira recusa. (tests/unit/tokenomics-falas.spec.ts TK-F1, TK-F2)
- legado: banco sem `ref` nas linhas antigas; a releitura de uma vez põe o `ref` automático, sem apagar linha e sem reler na segunda rodada. (tests/unit/tokenomics-queued.spec.ts TK-Q5)
- automatico: linha `isMeta`, `isCompactSummary`, `isVisibleInTranscriptOnly` ou `isSidechain` vira `message` com `ref = 'automatico'` e a conta a ignora. (tests/unit/tokenomics-queued.spec.ts TK-M1)
- tempo: cópia da mesma fala em 1 h conta uma vez; em 2 h conta duas; fala com 25 caracteres ou menos nunca é cópia. (tests/unit/tokenomics-falas.spec.ts TK-F3)
- colisao: Codex com fala válida não conta; fala de pasta de teste e fala boa na mesma rodada: só a boa conta. (tests/unit/tokenomics-falas.spec.ts TK-C1)
- falha: n/a — a correção não muda leitura de arquivo nem tratamento de erro; a releitura usa o mesmo caminho do ingest já provado.
- real: n/a — o número 851 vem da cópia do banco, que não entra no repositório; a supervisora confere a contagem na cópia antes da entrega.

## Testes
- **Unidade, novo** `tests/unit/tokenomics-falas.spec.ts` (textos inventados, Loja Aurora): TK-F1 fala depois de `</orca_context>`; TK-F2 fala depois de bloco de aviso (`<<< >>>` e parágrafo entre colchetes); TK-F3 cópia normalizada em 1 h, e fala curta não é cópia; TK-C1 Codex não conta. Cada teste falha no código atual, exceto quando a regra já vale.
- **Unidade, editado** `tests/unit/tokenomics-queued.spec.ts`: TK-M1 (isMeta etc. não contam); TK-Q5 (releitura põe `ref`, nada some, `type` e `ts` iguais, segunda rodada não relê). TK-Q4 só se contradizer B-7.
- Não criar teste de tela, de integração, nem de fixture que leia o banco real.

## Success Criteria

```bash
# eval_1: tipos e unidade nova (falas, codex, meta, releitura). Cada arquivo roda sozinho: vitest com vários arquivos sai 0 se um existir.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-falas.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-queued.spec.ts 2>&1 | tail -40
}
# eval_2: todas as unidades tokenomics-*, mais as varreduras do repositório (static e docs). Sem build.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  for f in tests/unit/tokenomics-*.spec.ts; do npx vitest run "$f" 2>&1 | tail -20 || return 1; done
  npx vitest run tests/unit/static.spec.ts tests/unit/docs.spec.ts 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e testes novos: falas (TK-F1 a TK-F3), Codex (TK-C1), isMeta (TK-M1) e releitura (TK-Q5)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "todas as unidades tokenomics-* mais static e docs, sem build"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6, B-7]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Perguntas abertas (registrar na entrega; não decidir sozinho)
- **Lista C e pasta de teste.** A referência aplica a Lista C e a regra de pasta só a `entrypoint = 'orca'` fora de pastas de bot. Este contrato aplica a todos. Se a contagem na cópia não bater com 851, a supervisora decide qual vale.
- **Regex de pasta.** A referência usa `(^|-)tmp(-|$)|-prova$|scratchpad`; o adaptador usa `/tmp|-prova|scratchpad/`. Mantém o do adaptador; se a contagem divergir por isso, a supervisora decide.
- **Sexto caminho.** Se TK-H8 precisar de edição, a folha para (ver Touches).

## Não está nesta folha
- Scripts de referência (`fala_do_dono.py`, `horas-dono.py`): são só leitura para a supervisora; não são alterados nem importados.
- Tela, componentes, CSS, i18n, README, `config/tokenomics.json`.
- Cópia do banco ou qualquer número real: a conferência é da supervisora, fora do repositório.

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Valentina | agentspec:architect:genai-architect
- worker: Nina | especialista-dados-ts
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
