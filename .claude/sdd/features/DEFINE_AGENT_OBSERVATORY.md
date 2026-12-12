# DEFINE: Agent Observatory (v1)

> Painel local, em português, para ver arquiteturas e execuções de agentes de IA, com histórico que sobrevive à limpeza dos transcripts e números que o dono pode conferir.

## Metadata

| Attribute | Value |
|-----------|-------|
| **Feature** | AGENT_OBSERVATORY |
| **Date** | 2026-12-12 |
| **Author** | define-agent (Claude), com pareceres dos bots Software Engineer, Code Reviewer, Designer e Finance Advisor |
| **Status** | ✅ Complete (Designed). O `/build` só começa depois da aprovação do dono |
| **Clarity Score** | 15/15 |

---

## Problem Statement

O dono não consegue ver como seus agentes se organizam (sozinhos, supervisor com workers, bots do Orca) nem o que cada um recebeu, fez, decidiu e consumiu; e o Claude Code apaga transcripts antigos, levando o histórico junto. Sem conferir de onde cada número vem, o dono não pode confiar no painel.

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
| **MUST** | R4. "Equivalente em API (estimativa)" em US$, ao preço oficial de API, é o valor principal em toda a tela; preço por modelo e categoria, versionado por data e fonte; sem preço ou sem contagem = "sem dado"; sem mensalidade na tela |
| **MUST** | R5. Modo de cobrança por execução (assinatura, API, desconhecido) visível como filtro e quebra; nenhum valor é apresentado como cobrança ou dinheiro pago |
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
| **MUST** | R18. Confiança: início e fim (data, hora, `America/Sao_Paulo`), duração, pai e filho, modelo, tokens por categoria, equivalente e decisões conferem com a fonte; cada número tem "ver a fonte"; o que falta é "sem dado" |
| **MUST** | R19. Reconciliação: relatório que confere o painel com um segundo leitor independente e com o `cost-state` do Claude Code |
| **MUST** | R20. Aba FinOps de toda a operação (todos os projetos, filtro por projeto): Dia, Semana, Mês, 6 meses (calendário) e De/Até, no estilo do caixa-forte-app |
| **MUST** | R21. No grafo, hover, foco por teclado ou toque num agente que já rodou mostra equivalente total, tokens por categoria e total, início, fim e duração (São Paulo), ou "sem dado"; diz se o valor é só do agente ou inclui os filhos, e mostra os dois no supervisor |

---

## Success Criteria

- [ ] 100% dos requisitos R1 a R21 têm um eval executável em `EVALS_AGENT_OBSERVATORY.md` e todos os MUST passam
- [ ] Reingerir o mesmo corpus duas vezes gera 0 linhas novas
- [ ] 0 ocorrências de segredo plantado no arquivo do banco (inclusive WAL), nas respostas HTTP, no SSE e no DOM
- [ ] Soma de tokens do fixture sintético confere com diferença 0
- [ ] Linha gravada no fixture aparece na tela em até 3 s
- [ ] 0 escritas fora de `data/` durante os evals
- [ ] 0 requisições a hosts externos na navegação E2E
- [ ] Diferença 0 entre painel, segundo leitor e gabarito sintético, campo a campo
- [ ] 100% dos números exibidos abrem a procedência ou mostram "sem dado"
- [ ] FinOps responde Dia, Semana, Mês e 6 meses em menos de 2 s com 100 mil chamadas sintéticas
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
| AT-010 | Modos de cobrança | Execuções de assinatura, API e desconhecido | Ver totais | Um equivalente total, com a quebra por modo; nada rotulado como cobrança |
| AT-011 | Supervisor | Sessão com 2 subagentes | Abrir "Arquitetura" | 3 nós, delegação cheia e retorno tracejado |
| AT-012 | Ao vivo | Tela aberta | Acrescentar linha ao fixture | Status atualiza sem mover os nós |
| AT-013 | Dado inexistente | Raciocínio oculto (thinking vazio) | Abrir o nó | Tela diz que não foi registrado |
| AT-014 | Virada de dia | Chamada às 01:30Z do dia 1 | Filtrar o mês anterior | Aparece no dia anterior, 22:30 em São Paulo |
| AT-015 | Cartão do supervisor | Supervisor com 2 workers | Hover, foco ou toque | "Só este agente" e "Com os filhos", sem contar duas vezes |
| AT-016 | Cartão com buraco | Um filho sem contagem | Hover no supervisor | Total "parcial", com quantas chamadas ou agentes sem dado |
| AT-017 | Ver a fonte | Qualquer número | Abrir a procedência | Arquivo, linha, regra e hora da leitura |
| AT-018 | Divergência | `cost-state` diferente da soma | Ver a reconciliação | Diferença mostrada com as duas parcelas, sem ajuste silencioso |

---

## Out of Scope

- Deploy, repositório remoto, push, autenticação (apenas documentada)
- Leitores de Codex, Grok e Gemini (só a interface)
- Instalar hooks, mudar `~/.claude` ou configs do Orca
- Ler os bancos internos do Orca em `~/.orca/*.db` (usar só a CLI)
- Agir sobre os agentes (enviar mensagem, parar, aprovar): o painel só lê
- Mensalidade da assinatura, rateio, conversão para reais, alertas e orçamento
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

Todos os projetos são ingeridos. A lista de execuções abre filtrada em `*caixa*` (configurável); a FinOps abre com tudo.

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
| Consulta FinOps de 6 meses | ≤ 2 s | eval E-FIN-PERF |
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
| Goals | 3 | R1 a R21 priorizados |
| Success | 3 | Numéricos e executáveis |
| Scope | 3 | P1 a P8 decididas pelo dono |
| **Total** | **15/15** | |

---

## Open Questions

Nenhuma bloqueia o desenho. O dono aprovou a abordagem A e os padrões:

| # | Decisão |
|---|---------|
| P1 | Períodos de calendário (hoje; semana de segunda a domingo; mês corrente; 6 meses de calendário, contando o corrente) e De/Até |
| P2 | FinOps cobre todos os projetos, com filtro |
| P3 | Dinheiro só como equivalente em API em US$ (preço oficial, pois a assinatura é subsidiada) |
| P4 | Mensalidade não aparece |
| P5 | Contexto guardado, redigido |
| P6 | 32 KiB por corpo, com aviso de corte |
| P7 | "Ver a fonte" e relatório de reconciliação |
| P8 | Dados reais na tela, só local |

---

## Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-12-12 | define-agent | Versão inicial, com os quatro pareceres |
| 2.0 | 2026-12-12 | define-agent | Conciliada com o BRAINSTORM e as decisões do dono: FinOps, confiança, cartão do agente; R5 sem total em dinheiro; mensalidade removida |

---

## Next Step

**Ready for:** `/build .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, somente após a aprovação do dono.
