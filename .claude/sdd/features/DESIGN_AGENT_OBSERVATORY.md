# DESIGN: Agent Observatory (v1)

> Desenho técnico do painel local. Evals em [EVALS_AGENT_OBSERVATORY.md](./EVALS_AGENT_OBSERVATORY.md).

## Metadata

| Attribute | Value |
|-----------|-------|
| **Feature** | AGENT_OBSERVATORY |
| **Date** | 2026-12-12 |
| **Author** | design-agent |
| **DEFINE** | [DEFINE_AGENT_OBSERVATORY.md](./DEFINE_AGENT_OBSERVATORY.md) |
| **Status** | Ready for Build (aguarda aprovação do dono) |

Nenhum código de produto existe ainda. O rascunho anterior a esta fase foi só leitura de formatos e preços; o que ele achou está incorporado aqui.

---

## Architecture Overview

```text
 FONTES (somente leitura)                        PROCESSO ÚNICO Next.js em 127.0.0.1
┌──────────────────────────┐   ┌──────────────────────────────────────────────────────┐
│ ~/.claude/projects       │──▶│ adapter claude-code ─┐                                │
│ ~/.codex/sessions        │──▶│ adapter codex       ─┤                                │
│ orca CLI (--json)        │──▶│ adapter orca        ─┼▶ redact ▶ store (SQLite) ◀─┐  │
│ caixa-forte-app (cvg,    │──▶│ adapter fabrica     ─┘      data/obs.db           │  │
│ factory, docs/adr)       │   │        ▲                        │                 │  │
└──────────────────────────┘   │  watcher (fs.watch + varredura) │ aviso de mudança│  │
                               │                                 ▼                 │  │
                               │  guard (Host/Origin, CSP) ▶ /api/*  e  /api/stream ┘  │
                               └─────────────────────────────────┬────────────────────┘
                                                                 ▼
                               Navegador: lista │ grafo ou linha do tempo │ painel do nó
```

Confiança: 0,80 (há agentes e KB de testes e modelagem; não há KB de Next.js).

---

## Components

| Component | Purpose | Technology |
|-----------|---------|------------|
| Adapters | Traduzir cada fonte para o modelo comum | TypeScript, interface `SourceAdapter` |
| Ingestor | Cursor, linhas parciais, idempotência | Node `fs` |
| Redactor | Remover segredos e aplicar allowlist antes de gravar | TypeScript puro |
| Store | Persistência e consultas | `node:sqlite`, WAL |
| Pricing | Equivalente em API por chamada | `config/prices.json` |
| Watcher | Detectar mudanças | `fs.watch` recursivo mais varredura a cada 2 s |
| API e SSE | Leitura para a UI | Route handlers do Next.js (runtime Node) |
| Métricas | Uma única camada que soma tokens, equivalente e tempo, com procedência | TypeScript + SQL |
| Reconciliação | Segundo leitor independente e comparação com `cost-state` | Python (só stdlib, env `dev-env`), sem importar `src/`; inclui o adapter Codex |
| UI | Três zonas, grafo, linha do tempo, FinOps | React, `@xyflow/react`, `@dagrejs/dagre`, `recharts`, CSS próprio |

Dependências novas: `next`, `react`, `react-dom`, `@xyflow/react`, `@dagrejs/dagre`, `recharts`, `yaml`; para testes `vitest` e `@playwright/test`. Versões exatas fixadas no lockfile.

---

## Data Model

| Tabela | Colunas principais | Chave de idempotência |
|--------|--------------------|-----------------------|
| `agent` | id, kind (`main`, `subagent`, `bot`, `fabrica_role`), name, role, source | (source, external_id) |
| `run` | id, agent_id, parent_run_id, task_id, repo, branch, cwd, model, started_at, ended_at, status, billing_mode, origin_removed | (source, external_id) |
| `event` | id, run_id, ts, type (`message`, `tool_call`, `tool_result`, `decision`, `handoff`, `gate`, `context`), name, body, truncated, blob_hash, src_path, src_offset | (source, uuid ou hash da linha, índice do bloco). Só inserção |
| `usage` | message_id, run_id, ts, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, assumptions | (source, message_id); `UPSERT` mantendo o maior valor não nulo |
| `decision` | id, run_id, task_id, who, what, why, evidence_ref, ts | (source, ref) |
| `artifact` | id, run_id, kind (PR, receipt, arquivo), ref, title | (run_id, kind, ref) |
| `price` | provider, model, tier, valid_from, min_prompt_tokens, input, cache_write_short, cache_write_long, cache_read, output, source_url, checked_at | (provider, model, tier, valid_from, min_prompt_tokens) |
| `blob` | hash, body redigido | hash |
| `cost_state` | run_id, model, tokens por categoria, cost_usd, src_offset | (run_id, model); gabarito, nunca fonte de total |
| `cursor` | path, inode, size, offset, updated_at | path |
| `ingest_issue` | path, offset, reason | (path, offset) |

Todos os instantes são guardados em UTC. `America/Sao_Paulo` (IANA) só na exibição e no agrupamento. Cada linha de `usage` e `decision` guarda `src_path`, `src_line` e `read_at`.

Status: `running` (mudou há menos de 60 s e sem resultado final), `done`, `failed`, `idle`, `unknown`. O status inferido é rotulado como inferido.

---

## Key Decisions

### Decision 1: redigir na ingestão e guardar o mínimo

| Attribute | Value |
|-----------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-12 |

**Context:** o histórico precisa sobreviver ao apagamento (guardar conteúdo), e os transcripts têm dados financeiros e segredos (guardar o mínimo). O parecer pede ponteiro em vez do bruto quando possível.

**Choice:** nunca gravar a linha bruta. Gravar só campos da allowlist, já redigidos e limitados a 32 KiB, mais o ponteiro (arquivo, offset). Imagens, documentos e base64 viram só um registro de existência. A API redige de novo na saída.

**Rationale:** um ponteiro sozinho quebra quando a origem é apagada; o bruto transformaria o banco em cópia dos segredos.

**Alternatives Rejected:**
1. Só ponteiros: não atende R2.
2. Bruto com máscara na tela: segredo em disco.

**Consequences:** a redação por padrões não pega tudo (por exemplo, um valor financeiro em texto livre); o banco é tratado como sensível (`data/`, modo 0600, fora do git). Regra nova de redação não reaprende conteúdo cuja origem sumiu, mas pode reaplicar sobre o banco.

### Decision 2: `node:sqlite`

**Context:** SQLite local sem serviço. **Choice:** `node:sqlite`, atrás de `store/db.ts`. **Alternatives Rejected:** `better-sqlite3` (módulo nativo); Supabase ou Postgres (envia dado para fora). **Consequences:** exige Node recente; troca localizada se A-006 falhar.

### Decision 3: ingestão por cursor de bytes, idempotente por chave

**Context:** arquivos crescem, somem e a última linha pode estar pela metade. **Choice:** cursor por arquivo avança só até o último `\n`; inode ou tamanho menor zera o cursor; as chaves únicas tornam a releitura inofensiva. Uma transação por arquivo, cursor junto. **Alternatives Rejected:** reler tudo a cada mudança (397 MB). **Consequences:** memória limitada (leitura em blocos).

### Decision 4: servidor em 127.0.0.1 com guarda em toda rota

**Context:** `next dev` e `next start` escutam em todas as interfaces por padrão. **Choice:** scripts `dev` e `start` com `-H 127.0.0.1`; `middleware.ts` exige `Host` igual a `127.0.0.1:<porta>` ou `localhost:<porta>` e, se houver `Origin`, o mesmo; vale para páginas, API e SSE (contra DNS rebinding). CSP: `default-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'self' 'nonce-…'`. Em `dev`, o mínimo extra que o Next exigir; os evals rodam no build de produção. `NEXT_TELEMETRY_DISABLED=1`; fontes do sistema, sem CDN.

### Decision 5: leitura só em raízes fixas

**Choice:** raízes em `config/observatory.json`; cada arquivo passa por `realpath` e precisa continuar dentro da raiz. A API recebe só ids numéricos. A CLI do Orca é chamada com `execFile` (sem shell), com os três subcomandos fixos; o nome do bot vem da própria saída da CLI, como argumento separado.

### Decision 6: SSE manda só "mudou"

**Choice:** `/api/stream` envia `{runIds, ts}`; o cliente busca de novo e aplica status e totais nos nós existentes. O layout do dagre só roda quando o conjunto de nós ou arestas muda. **Rationale:** um único caminho de redação e sem salto visual.

### Decision 7: equivalente em API é o valor principal

**Context:** o dono usa assinatura pessoal, subsidiada, e quer ver o preço oficial de API. O Finance Advisor pediu para não chamar de custo nem somar modos como dinheiro. **Choice:** rótulo fixo "Equivalente em API (estimativa)", `≈ US$`, aviso "não é cobrança". Um total único do equivalente, com quebra e filtro por modo; não existe "total em dinheiro" nem mensalidade. **Rationale:** o equivalente é a mesma medida hipotética em qualquer modo; somar não afirma que algo foi pago. Calculado por chamada:

```text
(input×p_in + output×p_out + w_short×p_ws + w_long×p_wl + read×p_r) / 1e6  × multiplicadores
```

- Preço por modelo, data da chamada e faixa do prompt (input + cache) no Haiku 5.5.
- `speed=fast` e `inference_geo=us` têm multiplicadores próprios; combinação sem preço confirmado = "sem dado".
- Codex: `plan_type` presente → assinatura; ausente → desconhecido. `auth.json` nunca é lido.
- Modo (Claude): `credential=login` → assinatura; `unrecorded` ou ausente → desconhecido; API só quando um valor for observado ou por override.
- Parcela sem preço ou sem contagem marca o total como "parcial (N chamadas sem dado)".
- Dinheiro somado em inteiros (nano-dólares) para não acumular erro de ponto flutuante.

### Decision 9: uma só camada de métricas, com procedência

**Choice:** cartão do agente, painel, topo e FinOps chamam `metrics(escopo, período)`, que devolve valor, `missing` (quantas parcelas sem dado) e `sources`. **Rationale:** duas somas diferentes para o mesmo número destroem a confiança. **Alternatives Rejected:** somar no cliente; tabelas pré-agregadas (desatualizam; o volume não exige).

| Campo | Regra |
|-------|-------|
| Início, fim | menor e maior `timestamp` da execução |
| Duração | fim − início ("tempo de parede", inclui esperas) |
| Só este agente | chamadas da própria execução |
| Com os filhos | própria mais descendentes por arestas de criação (subagente, worktree filho), cada `message.id` uma vez, protegido contra ciclo |
| Tempo com os filhos | menor início e maior fim da árvore; **não** é soma de durações |
| Total da execução | união das chamadas de todos os nós da árvore, cada uma uma vez; **não** é a soma dos cards "com descendentes" |
| Mesma tarefa sem criação provada (juiz Codex) | nó ligado por linha pontilhada "participou da tarefa"; fora de "com descendentes", dentro do total da tarefa, mostrado à parte |
| Handoff entre bots | aresta desenhada, mas **não** é filho e não entra na soma |
| Total de tokens | soma das quatro categorias |

### Decision 10: gabarito independente

**Choice:** `tests/oracle/reconcile.py` lê os mesmos arquivos com código e tabela de preços próprios (transcritos da página oficial). `npm run reconcile` compara painel, script e `cost-state` e grava o relatório em `data/`. **Consequences:** a tabela de preços existe em dois lugares de propósito. Divergência com `cost-state` em dados reais é esperada em alguns casos (ele pode contar chamadas que não viram linha de transcript): é mostrada, nunca ajustada.

### Decision 11: cartão do agente

**Choice:** um popover acessível por nó, aberto por hover (após 150 ms), foco de teclado ou toque; fecha com Esc ou toque fora; o conteúdo pode receber o ponteiro. Não usa só `title`. No toque, o primeiro toque abre o cartão, que tem o botão "Abrir detalhes"; com mouse, o clique abre o painel.

```text
Executor · Claude · claude-sonnet-5-5 · concluído
                        Só este agente     Com os filhos
Equivalente em API*     ≈ US$ 0,42         ≈ US$ 1,10
Input                   1.204              3.900
Output                  18.330             41.007
Cache write             96.169             150.020
Cache read              819.045            1.950.400
Total de tokens         934.748            2.145.327
Início (São Paulo)      12/12 12:05:22     12/12 12:05:22
Fim                     12/12 12:07:17     12/12 12:19:40
Duração                 1 min 55 s         14 min 18 s
* estimativa; não é cobrança
```

Sem filhos: uma coluna, com "este agente não tem filhos". Grupo recolhido: "soma de N agentes". Nó sem execução: "ainda não rodou". No mapa de bots, o cartão diz o período somado.

### Decision 12: aba FinOps

**Choice:** pílulas Dia, Semana, Mês, 6 meses e De/Até com o intervalo escrito, como o `PeriodFilter` do caixa-forte-app; cartões com rótulo em caixa alta e números tabulares; `recharts`. Barras empilhadas de tokens por categoria (por hora no dia; por dia na semana e no mês; por semana nos 6 meses), equivalente em gráfico separado (sem eixo duplo), quebras por modelo, agente ou bot, projeto e modo, cada uma com tabela; bloco "qualidade do dado". O período é atribuído pelo instante de cada chamada, em São Paulo. Tempo agregado: "soma do tempo de parede (execuções em paralelo contam cada uma)", cortado nos limites do período. Se o histórico começa depois do início do período, a tela diz desde quando há dados.

**Emenda (dono, 2026-12-13): a FinOps não se atualiza sozinha.** Carrega só ao abrir, ao trocar filtro ou período, no botão "Atualizar" e em "Tentar de novo". Sem SSE, polling, repetição automática nem aviso de desatualizado. Cada carga é um instantâneo único (números, filtro e "dados de <hora>" juntos); nova carga esconde os números e fecha a fonte; falha ou 10 s sem resposta mostra erro com "Tentar de novo", sem número. A fonte de um número é lida no momento do clique e traz a própria hora de leitura. Ingestão, execuções e grafo continuam ao vivo. Removido da FinOps: P8 (reconexão), D2 (repetição sozinha e aviso), D3 (aviso SSE durante a falha), D4 (voltar a período que falhou, com aviso), D7 (avisos mais rápidos que a resposta), repetição e aviso de F3, e a parte "dado novo" de F4 (comparação de dado bruto e escopo da lista de projetos).

### Decision 13: adapter Codex

**Context:** os três números de uma chamada Codex se sobrepõem, e cada arquivo repete acumulados. **Choice:** a única fonte de uso é `token_usage_record.payload.usage`, com chave `response_id`.

```text
cache_read  = cached_input_tokens
cache_write = cache_write_input_tokens            (short, suposto 30 min)
input       = input_tokens − cache_read − cache_write
output      = output_tokens                       (reasoning já está dentro)
total       = input + output + cache_write + cache_read  == total_tokens
```

- `turn_token_usage`, `thread_token_usage` e `event_msg/token_count` **nunca são somados**: servem para conferir. `token_count` só é fallback se o arquivo não tiver `token_usage_record` (versão antiga), usando `last_token_usage` quando o acumulado muda, com chave (sessão, acumulado).
- Resultado negativo ou `total` diferente do registrado → chamada "sem dado" e registro em `ingest_issue`.
- Faixa longa: `input_tokens` > 272.000 aplica a tarifa longa à chamada inteira.
- Allowlist: nunca gravar `creator_user_id`, `creator_account_id` nem `encrypted_content`; `world_state` é ignorado. Instruções base e mensagens passam pela mesma redação.
- `state_5.sqlite` não é fonte do painel; só a reconciliação o usa, sobre uma cópia em `data/`.

**Alternatives Rejected:** somar `token_count` (duplica o registro por chamada); ler os SQLite do Codex como fonte (esquema interno e mutável).

### Decision 8: grafo

**Choice:** React Flow com dagre, de cima para baixo. Cartões de tamanho fixo: papel, nome, fonte (Claude ou Codex), modelo, status (ícone e texto), tokens, "≈ US$ próprio" e, numa única linha rotulada, "≈ US$ com descendentes" (em nó sem filhos, "sem descendentes"). O total da execução fica fixo no topo do grafo. Linha cheia = delegação, tracejada = retorno; rótulo só no hover ou seleção; cor de destaque só para rodando e falha; animação só na aresta ativa e desligada com `prefers-reduced-motion`; 5 ou mais workers do mesmo papel viram grupo recolhível. **Alternatives Rejected:** elkjs (mais pesado, sem ganho em árvores); SVG próprio (refaz zoom e pan).

**Arestas, com a evidência de cada uma:**

| Aresta | Evidência |
|--------|-----------|
| sessão → subagente | `subagents/*.meta.json` (`toolUseId`, `agentType`) casado com o `tool_use` Agent |
| bot → worker | `orca worktree ps` (`parentWorktreeId`) |
| bot → bot | cabeçalho `From: ORCA_SESSION_ID:` no prompt, casado com os chats do Orca; sem casamento, aresta não é desenhada |
| supervisor da fábrica → executor → juiz | `factory/runs.jsonl` (`executor`, `judge`, `verify`) |
| sessão Claude → `codex exec` | só com o id da sessão Codex na saída da ferramenta do Claude, ou `parent_thread_id` registrado; sem isso, apenas "participou da tarefa" (`cwd` ou branch com o id da tarefa e horário dentro do run), marcada como inferida |

---

## Screens

```text
┌─ topo: [Execuções] [FinOps] [Ingestão] │ duração │ tokens │ ≈ US$ │ ativos ────────┐
│ Execuções      │  [Arquitetura] [Linha do tempo] [Tabela]        │ Nó selecionado         │
│ filtro, busca  │           grafo (foco)                          │ Contexto · Entrada e   │
│                │                                                 │ saída · Decisões ·     │
│                │                                                 │ Tokens e equivalente   │
└────────────────┴─────────────────────────────────────────────────┴────────────────────────┘
```

No celular: lista, depois grafo; o painel vira folha inferior. Linha do tempo: uma faixa por agente. Tokens em primeiro plano, quatro linhas, cada uma com seu preço. Cores da skill dataviz (status com ícone e texto; paleta validada nos dois temas). Onde não há dado: "Não registrado pela fonte" (raciocínio oculto, contexto de sessões sem `api-request`, tokens ausentes).

---

## File Manifest

| # | File | Action | Purpose | Agent | Dependencies |
|---|------|--------|---------|-------|--------------|
| 1 | `package.json`, `tsconfig.json`, `next.config.ts` | Create | Base, scripts presos a 127.0.0.1 | (general) | None |
| 2 | `config/observatory.json`, `config/prices.json` | Create | Raízes, filtro, preços com data e fonte | (general) | None |
| 3 | `tests/fixtures/**`, `tests/oracle/reconcile.py` | Create | Corpus sintético e gerador | @test-generator | None |
| 4 | `tests/unit/**`, `tests/e2e/**` | Create | Evals, antes do código | @test-generator | 3 |
| 5 | `src/server/redact.ts` | Create | Redação e allowlist | @code-reviewer (revisão) | 1 |
| 6 | `src/server/db.ts` | Create | Schema e consultas | @schema-designer | 1 |
| 7 | `src/server/ingest.ts` | Create | Cursor e idempotência | (general) | 5, 6 |
| 8 | `src/server/adapters/{types,claude-code,codex,orca,fabrica}.ts` | Create | Fontes | (general) | 7 |
| 9 | `src/server/pricing.ts` | Create | Equivalente em API | (general) | 2, 6 |
| 10 | `src/server/watch.ts` | Create | Mudanças | (general) | 7 |
| 11 | `middleware.ts`, `src/app/api/**` | Create | Guarda, CSP, API, SSE | @code-reviewer (revisão) | 6, 9, 10 |
| 12 | `src/app/**`, `src/components/**` | Create | UI | (general), skill dataviz | 11 |
| 13 | `README.md`, `.gitignore` | Modify | Como rodar, pré-deploy | @code-documenter | 12 |
| 14 | `src/server/metrics.ts`, `src/lib/period.ts` | Create | Soma única e períodos em São Paulo | (general) | 6, 9 |
| 15 | `src/components/AgentCard.tsx`, `src/components/Provenance.tsx` | Create | Cartão do agente e "ver a fonte" | (general) | 14 |
| 16 | `src/app/finops/**` | Create | Aba FinOps | (general), skill dataviz | 14 |

---

## Agent Assignment Rationale

| Agent | Files Assigned | Why This Agent |
|-------|----------------|----------------|
| @test-generator | 3, 4 | Fixtures e testes |
| @schema-designer | 6 | Modelagem |
| @code-reviewer | 5, 11 | Superfície de segurança |
| @code-documenter | 13 | Documentação |
| (general) | demais | Não há especialista em Next.js |

---

## Code Patterns

### Pattern 1: leitor de fonte

```ts
export interface SourceAdapter {
  id: "claude-code" | "codex" | "orca" | "fabrica";
  roots(): string[];
  files(): AsyncIterable<string>;
  parseLine(line: string, ctx: FileContext): Row[]; // [] quando o formato é desconhecido
}
```

### Pattern 2: ler só linhas completas

```ts
export function completeLines(chunk: Buffer): { lines: string[]; consumed: number } {
  const end = chunk.lastIndexOf(10);
  if (end < 0) return { lines: [], consumed: 0 };
  return { lines: chunk.subarray(0, end).toString("utf8").split("\n"), consumed: end + 1 };
}
```

(Bloco sem `\n` maior que o buffer: o leitor aumenta o buffer antes de desistir.)

### Pattern 3: Configuration Structure

```yaml
# config/observatory.json (mostrado como YAML)
port: 4317
claude_projects: ~/.claude/projects
codex_roots: [~/.codex/sessions, ~/.codex/archived_sessions]
default_project_filter: ["*caixa*"]   # só o filtro inicial da lista; a ingestão pega tudo
factory_repos: [~/caixa-forte-app]
max_body_bytes: 32768
billing_override: {}
timezone: America/Sao_Paulo
```

### Preços da Anthropic verificados em 2026-12-12 (US$ por milhão)

Fonte: <https://platform.claude.com/docs/en/about-claude/pricing>

| Modelo | Input | Write 5m | Write 1h | Read | Output |
|--------|------:|---------:|---------:|-----:|-------:|
| claude-opus-5-5 | 4 | 5 | 8 | 0,20 | 20 |
| claude-opus-5 | 5 | 6,25 | 10 | 0,50 | 25 |
| claude-sonnet-5-5 | 2 | 2,50 | 4 | 0,10 | 10 |
| claude-haiku-5-5 (prompt ≤ 100 mil) | 0,10 | 0,125 | 0,20 | 0,01 | 0,50 |
| claude-haiku-5-5 (prompt > 100 mil) | 0,50 | 0,625 | 1 | 0,05 | 2,50 |

Fast (input/output): Opus 5.5 8/40, Opus 5 10/50; a página não traz os preços de cache em fast, então chamada fast = "sem dado". `inference_geo=us`: 1,1×. `<synthetic>` não é modelo e não gera chamada. Fable 5.x também está na página e entra na tabela.

### Preços da OpenAI verificados em 2026-12-12 (US$ por milhão, Standard)

Fontes: <https://developers.openai.com/api/docs/pricing> e <https://developers.openai.com/api/docs/models/gpt-6.3-astra>

| Modelo | Faixa | Input | Cache read | Write 30 min | Write 12 h | Output |
|--------|-------|------:|-----------:|-------------:|-----------:|-------:|
| gpt-6.3-astra | ≤ 272 mil | 8 | 0,40 | 10 | 20 | 40 |
| gpt-6.3-astra | > 272 mil | 16 | 0,80 | 20 | 40 | 60 |

Fast é 2× e há acréscimo regional de 10%, mas o Codex não registra nenhum dos dois: a chamada é estimada em Standard, com a suposição visível. Só entram na tabela modelos com uso observado; outro modelo = "sem preço" até ser adicionado com data e fonte.

---

## Data Flow

```text
1. watcher vê arquivo mudar (ou a varredura encontra tamanho novo)
2. ingest lê do cursor até o último "\n"
3. adapter converte; redact filtra campos, redige e trunca
4. store grava linhas e cursor na mesma transação
5. SSE avisa os runIds; o cliente busca e atualiza nós sem refazer o layout
```

---

## Integration Points

| External System | Integration Type | Authentication |
|-----------------|-----------------|----------------|
| Claude Code | leitura de arquivos | permissão do SO |
| Codex | leitura de arquivos | permissão do SO; `auth.json` fora das raízes |
| Orca | CLI local, três comandos de leitura | a da CLI |
| Fábrica e Converge | leitura de arquivos | permissão do SO |

Nada externo.

---

## Testing Strategy

| Test Type | Scope | Files | Tools | Coverage Goal |
|-----------|-------|-------|-------|---------------|
| Unit | parser, redact, pricing, ingest | `tests/unit/**` | vitest | todos os MUST de dados |
| Integration | API, guarda, SSE | `tests/integration/**` | vitest com servidor de produção | R8, R11 |
| E2E | telas, conteúdo hostil, ao vivo | `tests/e2e/**` | Playwright | R6, R10, R12, R15 |
| Manual | aparência com dados reais, claro e escuro | screenshots em `data/` | navegador | R15 |

Reconciliação: `tests/oracle/reconcile.py` (R19). O detalhe está no plano de evals.

---

## Error Handling

| Error Type | Handling Strategy | Retry? |
|------------|-------------------|--------|
| Linha com JSON inválido | registra em `ingest_issue` (motivo, offset, sem o conteúdo) e segue | Não |
| Tipo desconhecido | conta e ignora | Não |
| Arquivo sumiu | marca `origin_removed`, mantém o histórico | Não |
| Arquivo truncado ou trocado | zera o cursor | Sim |
| CLI do Orca ausente ou com erro | mantém o último estado e mostra "Orca indisponível desde …" | Sim, no próximo ciclo |
| Banco ocupado | `busy_timeout` | Sim |

---

## Configuration

| Config Key | Type | Default | Description |
|------------|------|---------|-------------|
| `port` | int | 4317 | porta em 127.0.0.1 |
| `claude_projects` | string | `~/.claude/projects` | raiz dos transcripts |
| `codex_roots` | string[] | `~/.codex/sessions`, `archived_sessions` | rollouts do Codex |
| `default_project_filter` | string[] | `["*caixa*"]` | filtro inicial da lista de execuções |
| `factory_repos` | string[] | `["~/caixa-forte-app"]` | repos com Fábrica |
| `max_body_bytes` | int | 32768 | corte por corpo |
| `billing_override` | object | `{}` | modo por projeto |
| `timezone` | string | `America/Sao_Paulo` | exibição e agrupamento |
| `OBS_CONFIG`, `OBS_DB` | env | `config/`, `data/obs.db` | usados pelos evals |

---

## Security Considerations

- Padrões de redação: chaves `sk-`, `sk-ant-`, `sbp_`, `ghp_`/`github_pat_`, `AKIA`, `AIza`, JWT, `Bearer`, chave privada PEM, URL com senha, atribuições `*_KEY|_TOKEN|_SECRET|PASSWORD=`, token de bot do Telegram, CPF e número de cartão (Luhn).
- Também redigir nomes, títulos, argumentos de ferramenta, metadados e mensagens de erro, não só corpos.
- Proibido `dangerouslySetInnerHTML`; texto puro em `<pre>`; URLs não viram link automaticamente.
- **Antes de qualquer deploy:** autenticação server-side em todas as rotas e no stream; subir apenas métricas sanitizadas (contagens, datas, modelos); transcripts, `data/`, contexto e decisões em texto ficam locais; revisar a CSP e a guarda de Host; rodar os evals de vazamento sobre o pacote a publicar.

---

## Observability

| Aspect | Implementation |
|--------|----------------|
| Logging | uma linha por ciclo com contagens; nunca conteúdo |
| Metrics | tela "Ingestão": arquivos, linhas, ignoradas, última leitura |
| Tracing | não há |

---

## Pipeline Architecture (if applicable)

| Change Type | Handling | Rollback |
|-------------|----------|----------|
| Coluna nova | migração por `PRAGMA user_version` | copiar o banco antes de migrar |
| Formato novo na fonte | adapter ignora e conta; corrigir e zerar o cursor daquele arquivo | chaves únicas evitam duplicar |

| Gate | Tool | Threshold | Action on Failure |
|------|------|-----------|-------------------|
| Chamadas duplicadas | índice único | 0 | falha o eval |
| Segredo plantado | E-SEC | 0 | bloqueia a entrega |

---

## Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-12-12 | design-agent | Versão inicial |
| 3.0 | 2026-12-12 | design-agent | Adapter e preços do Codex; card com valor próprio e com descendentes |
| 2.0 | 2026-12-12 | design-agent | Métricas únicas, procedência, gabarito, cartão do agente, FinOps; decisões do dono |

---

## Next Step

**Ready for:** `/build .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, somente após a aprovação do dono. Ordem: fixtures e evals primeiro (vermelhos), depois o código até ficarem verdes.

---

## Spans (v4)

### Decision 14: spans derivados na leitura, sem tabela nova de spans

A árvore é montada a partir de `run`, `edge`, `usage`, `event`, `judgment` e `decision`. Rejeitado: tabela `span` materializada (segunda cópia dos números, que pode divergir) e SDK de tracing (as fontes são arquivos prontos).

Colunas novas, únicas mudanças de esquema: `event.call_id` (mensagem do modelo que produziu o bloco) e `usage.effort` (effort é por chamada: pode mudar entre turnos). Banco antigo: reler os cursores e preencher `call_id` onde for nulo, sem duplicar evento. Origem apagada: `call_id` fica nulo, a saída da chamada fica "não registrada" e os blocos aparecem soltos sob o agente.

### Nomes (conferidos em 2026-12-13)

| Tipo no painel (`type`) | OTel `gen_ai.operation.name` e nome do span | MLflow `SpanType` |
|---|---|---|
| `agent` | `invoke_agent`, "invoke_agent {agente}" | `AGENT` |
| `llm` | `chat`, "chat {modelo}" | `CHAT_MODEL` |
| `tool` | `execute_tool`, "execute_tool {ferramenta}" | `TOOL` |
| `delegation` | `execute_tool` (a ferramenta), com um `invoke_agent` filho | `TOOL` |
| `judgment` | sem operação própria; o resultado é o evento `gen_ai.evaluation.result`. Nome do painel: "evaluate {tipo do juiz}" | `EVALUATOR` |
| `gate` | sem equivalente; "gate {nome}" | `GUARDRAIL` |
| `context`, `decision` | sem equivalente; nome do painel | texto livre `CONTEXT`, `DECISION` (o MLflow aceita tipo próprio) |

`delegation` é rótulo do painel. As convenções GenAI do OTel estão em estado *Development*; se mudarem, muda este mapa (um só arquivo).

| Campo do span | Fonte | OTel | MLflow |
|---|---|---|---|
| `id`, `parentId` | determinísticos: `agent:<run>`, `llm:<source>:<message_id>`, `tool:<run>:<ref>`, `judgment:<run>`, `ev:<event.key>` | span id, parent | `parent_id` |
| `status` `unset`/`ok`/`error` | abaixo | status `Unset`/`Ok`/`Error`; `error.type`=`_OTHER` | `UNSET`/`OK`/`ERROR` |
| `model` | `usage.model` | `gen_ai.response.model` | `mlflow.llm.model` |
| `temperature` | nenhuma fonte hoje: nulo. Juiz: `judgment.judge_temperature` | `gen_ai.request.temperature` | atributo |
| `effort` | `usage.effort`: no Codex, só o do `turn_context` do mesmo turno da chamada (`task_started` e cada novo `turn_context` descartam o anterior; turno sem `turn_context` ou sem o campo = nulo); no Claude, o campo do transcript da própria chamada se a fixture real o mostrar, senão nulo | sem nome padrão: `observatory.effort` | atributo |
| `tokens.input` (sem cache), `cacheRead`, `cacheWrite*`, `output`, `reasoning` | `usage` | `gen_ai.usage.input_tokens` = input + cacheRead + cacheWrite; `.cache_read.input_tokens`; `.cache_write.input_tokens`; `gen_ai.usage.output_tokens`; `.reasoning.output_tokens` | `mlflow.chat.tokenUsage` |
| `costNanoUsd` | `priceCall` (o mesmo das métricas) | sem nome padrão | `mlflow.llm.cost` |
| `contextTokens` | input + cacheRead + cacheWrite da própria chamada; nulo se faltar parcela | sem nome padrão | atributo |
| entrada / saída de ferramenta | `body` de `tool_call` / `tool_result` | `gen_ai.tool.call.arguments` / `.result`; `gen_ai.tool.name`, `gen_ai.tool.call.id` | `mlflow.spanInputs` / `mlflow.spanOutputs` |
| veredito, tipo | `judgment` | `gen_ai.evaluation.score.label`, `gen_ai.evaluation.name` | `EVALUATOR` |

O painel guarda `input` sem cache; o OTel pede `input_tokens` com cache. Quem exportar soma; a tela mostra as parcelas.

### Montagem

- **Agente:** início e fim do `run`. Status: `failed` = error, `done` = ok, resto = unset. Filhos: seus passos em ordem de (`ts`, arquivo, linha).
- **Chamada de modelo:** uma por linha de `usage`. Chamada "sem usage" também tem linha: o adaptador do Claude grava mensagem com modelo e sem `usage` com todos os tokens nulos (e o do Codex, registro incoerente); o span existe com tokens, custo e contexto nulos. Saída: blocos `message` com o mesmo `call_id`. Entrada: não registrada. Início = `ts` do evento anterior do mesmo agente que não é da chamada; fim = maior `ts` dos blocos (ou `usage.ts`); duração sempre `inferred: true`; sem evento anterior, início nulo. Status unset. No Codex, o registro de uso não aponta os blocos: os itens desde o uso anterior vão para a chamada seguinte, marcados `inferred`.
- **Ferramenta:** `tool_call` + `tool_result` com o mesmo `ref` no mesmo agente; duração = diferença dos `ts`, registrada. Sem resultado: fim e duração nulos, unset. `error=1` = error; Claude com resultado sem erro = ok; Codex não registra erro = unset.
- **Delegação:** ferramenta cujo `ref` é o `tool_use_id` de um filho `spawn`; o agente filho vai embaixo. Filho sem `tool_use_id` fica sob o agente pai, marcado `inferred`.
- **Julgamento:** um por execução de juiz ligada ao trace, filho do agente raiz; as chamadas do juiz ficam embaixo (os tokens estão nelas). Início e fim do ledger. Veredito `REFUTED` não é erro de span (o juiz funcionou): status ok; sem veredito, unset.
- **Gate, contexto, decisão:** instantâneos (`start` = `end` = `ts`, duração nula, sem barra).
- **Duração nunca é somada entre pai e filho.** Trace: do menor início ao maior fim.
- Valor negativo de duração (relógios diferentes) vira nulo.

### API e tela

`GET /api/runs/[id]/spans` → `{ spans: Span[], totals }` (`totals`: tokens, nanoUsd e `count` por `type`), lista plana com `parentId`; mesmas guardas e mesma regra de quem pode abrir das outras rotas; id inválido = 404. Corpos já redigidos na ingestão, redigidos de novo na saída, com `truncated`.

Tela na aba da execução: cascata (indentação por profundidade, barra posicionada no tempo do trace; sem início ou fim, sem barra e "não registrado"; "inferida" em texto), clique abre o detalhe, filtro por tipo e "só erros" (mantém os ancestrais do item achado), componente `lista-30` na ordem da árvore. Totais sempre de todos os spans, com o filtro aplicado rotulado ("mostrando N de M").

### Arquivos previstos

`src/server/spans.ts` (novo: montagem e mapa de nomes), `src/server/{db,ingest}.ts` e `adapters/{claude-code,codex}.ts` (`event.call_id`, `usage.effort`), `src/app/api/runs/[id]/spans/route.ts`, depois `src/components/Spans.tsx`.

Fontes: [OTel GenAI spans](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-spans.md), [agent spans](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md), [execute tool](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/execute-tool.md), [events](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-events.md), [MLflow span.py](https://github.com/mlflow/mlflow/blob/master/mlflow/entities/span.py), [constant.py](https://github.com/mlflow/mlflow/blob/master/mlflow/tracing/constant.py).
