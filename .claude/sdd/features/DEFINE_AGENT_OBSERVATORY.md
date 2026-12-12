# DEFINE: Agent Observatory (v1)

> Painel local, em português, para ver arquiteturas e execuções de agentes de IA, com histórico que sobrevive à limpeza dos transcripts.

## Metadata

| Attribute | Value |
|-----------|-------|
| **Feature** | AGENT_OBSERVATORY |
| **Date** | 2026-12-12 |
| **Author** | define-agent (Claude), com pareceres dos bots Software Engineer, Code Reviewer, Designer e Finance Advisor |
| **Status** | Draft (rascunho anterior ao BRAINSTORM; conciliar antes de usar) |
| **Clarity Score** | 14/15 |

---

## Problem Statement

O dono não consegue ver como seus agentes se organizam (sozinhos, supervisor com workers, bots do Orca) nem o que cada um recebeu, fez, decidiu e consumiu; e o Claude Code apaga transcripts antigos, levando o histórico junto.

---

## Target Users

| User | Role | Pain Point |
|------|------|------------|
| Dono (único usuário) | Opera bots do Orca e uma fábrica de agentes sobre o caixa-forte-app | Não vê a orquestração, o consumo de tokens nem o porquê das decisões; o histórico some |

---

## Goals

| Priority | Goal |
|----------|------|
| **MUST** | R1. Ingerir transcripts do Claude Code (inclusive `subagents/`) para SQLite local, de forma idempotente e incremental |
| **MUST** | R2. Histórico sobrevive ao apagamento do arquivo de origem |
| **MUST** | R3. Tokens em quatro categorias (input, output, cache write, cache read), deduplicados por message id; ausente = `null`, nunca zero |
| **MUST** | R4. "Equivalente em API (estimativa)" em US$, com preço por modelo e categoria, versionado por data e fonte; modelo sem preço ou chamada sem contagem = "sem dado" |
| **MUST** | R5. Modo de cobrança por execução (assinatura, API, desconhecido); modos nunca somados; só API entra em total de dinheiro |
| **MUST** | R6. Ver a arquitetura como grafo (agente sozinho; supervisor com workers), com delegação e retorno |
| **MUST** | R7. Histórico por execução: contexto registrado, entradas, saídas, ferramentas, modelos, decisões; o que não existe aparece como indisponível |
| **MUST** | R8. Atualização ao vivo (SSE) observando arquivos, sem hooks e sem escrever em `~/.claude`, no Orca ou no caixa-forte-app |
| **MUST** | R9. Segredos redigidos antes de gravar; allowlist de campos |
| **MUST** | R10. Conteúdo nunca vira HTML; sem links `javascript:` nem imagens remotas; CSP restrita |
| **MUST** | R11. Só `127.0.0.1`; `Host`/`Origin` validados em toda rota, inclusive SSE; raízes de leitura fixas, sem path vindo da requisição; symlinks resolvidos; sem shell; sem telemetria nem envio externo |
| **MUST** | R12. UI em português, tema claro e escuro |
| **MUST** | R13. Papel dos bots do Orca na orquestração (bots, chats, worktrees, "sob o bot X") |
| **SHOULD** | R14. Decisões e tarefas da Fábrica, do Converge e dos Task-Specs |
| **SHOULD** | R15. Layout de três zonas, vistas "Arquitetura" e "Linha do tempo", tabela acessível de agentes; folha inferior no celular |
| **SHOULD** | R16. Leitor de fonte isolado, para Codex, Grok e Gemini depois |
| **SHOULD** | R17. README com como rodar e o que muda antes de qualquer deploy |
| **COULD** | R18. Mensalidade informada pelo dono, exibida à parte, sem rateio |

---

## Success Criteria

- [ ] 100% dos requisitos R1 a R18 têm um eval executável em `EVALS_AGENT_OBSERVATORY.md` e todos os MUST passam
- [ ] Reingerir o mesmo corpus duas vezes gera 0 linhas novas
- [ ] 0 ocorrências de segredo plantado no arquivo do banco (inclusive WAL), nas respostas HTTP, no SSE e no DOM
- [ ] Soma de tokens do fixture sintético confere com diferença 0
- [ ] Linha gravada no fixture aparece na tela em até 3 s
- [ ] 0 escritas fora de `data/` durante os evals
- [ ] 0 requisições a hosts externos na navegação E2E
- [ ] `typecheck`, `build` e testes terminam com código 0

---

## Acceptance Tests

| ID | Scenario | Given | When | Then |
|----|----------|-------|------|------|
| AT-001 | Usage repetido | Transcript sintético com o mesmo message id em 3 linhas | Ingestão | Uma chamada; tokens contados uma vez |
| AT-002 | Reingestão | Banco já ingerido | Ingestão de novo, e outra com cursor apagado | Contagens idênticas |
| AT-003 | Linha parcial | Última linha sem `\n` | Ingere, completa a linha, ingere | Evento entra uma vez, sem erro |
| AT-004 | Formato desconhecido | Tipo novo e linha com JSON inválido | Ingestão | Demais linhas entram; contador de ignoradas sobe |
| AT-005 | Arquivo apagado | Sessão ingerida | Arquivo removido e ingestão repetida | Sessão continua consultável, marcada "origem removida" |
| AT-006 | Segredo plantado | Chaves falsas em prompt, ferramenta e saída | Ingestão e navegação | Nunca no banco, na API nem no navegador |
| AT-007 | Conteúdo hostil | `<script>`, `<img src=http://…>`, link `javascript:` | Abrir a execução | Aparece como texto; nada executa nem carrega |
| AT-008 | Host forjado | Servidor no ar | Requisição com `Host` ou `Origin` alheio, inclusive SSE | 403 |
| AT-009 | Modelo sem preço | Chamada de modelo fora da tabela | Ver totais | "sem dado", total marcado como parcial |
| AT-010 | Modos de cobrança | Execuções de assinatura, API e desconhecido | Ver totais | Três valores separados; total de dinheiro só com API |
| AT-011 | Supervisor | Sessão com 2 subagentes | Abrir "Arquitetura" | 3 nós, delegação cheia e retorno tracejado |
| AT-012 | Ao vivo | Tela aberta | Acrescentar linha ao fixture | Status atualiza sem mover os nós |
| AT-013 | Dado inexistente | Raciocínio oculto (thinking vazio) | Abrir o nó | Tela diz que não foi registrado |

---

## Out of Scope

- Deploy, repositório remoto, push, autenticação (apenas documentada)
- Leitores de Codex, Grok e Gemini (só a interface)
- Instalar hooks, mudar `~/.claude` ou configs do Orca
- Ler os bancos internos do Orca em `~/.orca/*.db` (usar só a CLI)
- Agir sobre os agentes (enviar mensagem, parar, aprovar): o painel só lê
- Conversão para reais, alertas, orçamento, rateio de assinatura
- Exibir imagens ou documentos anexados aos transcripts (só o registro de que existem)

---

## Constraints

| Type | Constraint | Impact |
|------|------------|--------|
| Technical | Next.js + TypeScript; Vercel no futuro | O banco e o conteúdo bruto ficam locais; um deploy futuro leva só métricas sanitizadas |
| Technical | Fontes somente leitura | Cursor e estado ficam no banco do painel |
| Security | Transcripts podem conter dados financeiros e segredos | Redação na ingestão, allowlist, fixtures sempre sintéticas, screenshots e banco fora do git |
| Process | SDD e EDD: evals antes do código; implementação só com aprovação do dono | Esta entrega termina em documentos |

---

## Technical Context

| Aspect | Value | Notes |
|--------|-------|-------|
| **Deployment Location** | raiz do repo (`src/`, `config/`, `tests/`, `data/` fora do git) | Repo novo |
| **KB Domains** | testing; data-modeling; genai (padrões multiagente) | `kb/` do plugin AgentSpec. Não há KB de Next.js: o design usa a documentação do framework |
| **IaC Impact** | None | Tudo local |

---

## Data Contract (if applicable)

### Source Inventory

Volumes medidos nesta máquina em 2026-12-12. Todas as fontes são somente leitura.

| Source | Type | Volume | Freshness | Owner |
|--------|------|--------|-----------|-------|
| `~/.claude/projects/**/*.jsonl` e `subagents/*.{jsonl,meta.json}` | JSONL | 397 MB, ~5.270 chamadas | ao vivo (≤ 3 s) | Claude Code |
| `orca bot list`, `orca bot chats --bot`, `orca worktree ps` (`--json`) | CLI | 11 bots | a cada 30 s | Orca |
| `caixa-forte-app/factory/runs.jsonl`, `factory/catalog.yaml` | JSONL, YAML | 23 runs | ao vivo | Fábrica |
| `cvg/tasks/T-*.md`, `_state.yaml`, `_metrics.jsonl` | Markdown com frontmatter, YAML, JSONL | 11 tarefas | ao vivo | Task-Specs |
| `cvg/.taskspec/acceptance/*/*.json`, `cvg/receipts/*.json`, `cvg/execution/*/`, `cvg/loop` (vazio hoje), `cvg/docs/lessons/*.md` | JSON, YAML, Markdown | dezenas | ao vivo | Converge |
| `docs/adr/*.md`, `.cvg/gate.yaml` | Markdown, YAML | 10 ADRs | raro | caixa-forte-app |

O filtro inicial são as pastas `*caixa*`, definido em configuração, não no código.

### Schema Contract

| Column | Type | Constraints | PII? |
|--------|------|-------------|------|
| `usage.message_id` | TEXT | único por fonte | não |
| `usage.input_tokens`, `output_tokens`, `cache_write_5m_tokens`, `cache_write_1h_tokens`, `cache_read_tokens` | INTEGER | `NULL` quando ausente; `cache_write` exibido = 5m + 1h | não |
| `event.body` | TEXT | redigido, limitado, com marca de truncamento | **sim** |
| `run.billing_mode` | TEXT | `subscription`, `api`, `unknown` | não |

### Freshness SLAs

| Layer | Target | Measurement |
|-------|--------|-------------|
| Arquivo → tela | ≤ 3 s | eval E-LIVE |
| Orca CLI → tela | ≤ 35 s | intervalo de consulta |

### Completeness Metrics

- 100% das linhas completas são ingeridas ou contadas como ignoradas, com o motivo
- 0 chamadas duplicadas

### Lineage Requirements

- Todo evento, uso e decisão aponta para fonte, arquivo e offset (ou linha)

---

## Assumptions

| ID | Assumption | If Wrong, Impact | Validated? |
|----|------------|------------------|------------|
| A-001 | `message.id` identifica a chamada e o `usage` repetido é igual entre linhas | Contagem errada | [x] 5.274 ids, nenhum com output diferente nem em dois arquivos |
| A-002 | `api-request-route.credential = "login"` significa assinatura | Modo de cobrança errado | [ ] só foram vistos `login` e `unrecorded`; a conta é `claude_max` |
| A-003 | A fórmula de preço reproduz o `cost-state` do próprio Claude Code | Estimativa errada | [x] uma sessão Sonnet 5.5 conferiu exatamente (US$ 0,6587105) |
| A-004 | Sessões de bots se identificam pela pasta (`~/.orca/bots/<pasta>`) | Bot sem execuções | [x] para as pastas; o id de sessão do Orca **não** é o nome do transcript |
| A-005 | O contexto está nos registros `api-request-shape` e `api-request-blob` | Aba "contexto" quase vazia | [ ] existem em sessões recentes; cobertura não medida |
| A-006 | `node:sqlite` basta (Node 25 local) | Trocar por `better-sqlite3` | [ ] |

---

## Clarity Score Breakdown

| Element | Score (0-3) | Notes |
|---------|-------------|-------|
| Problem | 3 | Específico e com impacto |
| Users | 3 | Um usuário conhecido |
| Goals | 3 | R1 a R18 priorizados |
| Success | 3 | Numéricos e executáveis |
| Scope | 2 | Exclusões claras; há três perguntas abaixo com padrão proposto |
| **Total** | **14/15** | |

---

## Open Questions

O padrão vale se o dono aprovar sem comentar.

1. **Guardar o contexto (system prompt e blocos de requisição)?** Padrão: sim, redigido e deduplicado por hash. É o que mais aumenta o volume de dado sensível no banco.
2. **Limite por corpo de evento?** Padrão: 32 KiB depois de redigir; acima disso, trunca e avisa. O trecho cortado se perde quando o arquivo de origem for apagado.
3. **"EDD"** foi entendido como desenvolvimento guiado por evals. Confirmar.

---

## Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-12-12 | define-agent | Versão inicial, com os quatro pareceres |

---

## Next Step

**Ready for:** `/build .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, somente após a aprovação do dono.
