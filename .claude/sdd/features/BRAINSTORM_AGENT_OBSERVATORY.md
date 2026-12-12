# BRAINSTORM: Agent Observatory

> Exploração antes dos requisitos. As perguntas abertas aguardam o dono; nada foi implementado.

## Metadata

| Attribute | Value |
|-----------|-------|
| **Feature** | AGENT_OBSERVATORY |
| **Date** | 2026-12-12 |
| **Author** | brainstorm-agent (Claude) |
| **Status** | Approaches Identified (falta a confirmação do dono para "Ready for Define") |

---

## Initial Idea

**Raw Input:** painel local para ver arquiteturas e andamento de agentes de IA (sozinho, ou supervisor com workers), o papel dos bots do Orca, histórico completo (contexto, entradas, saídas, ferramentas, tokens, estimativa em dinheiro, decisões, modelos), ao vivo e bonito. Depois: **confiança como requisito central** e uma **aba FinOps** no estilo do caixa-forte-app.

**Context Gathered:**
- Repo novo, sem código.
- ~225 transcripts, ~400 MB, ~5,3 mil chamadas de modelo. Todos os carimbos de tempo estão em UTC (`Z`).
- Subagentes têm arquivo próprio e `meta.json` (tipo, `toolUseId`, modelo).
- O raciocínio aparece quase sempre vazio. O contexto aparece em parte (`api-request-shape` e `api-request-blob`).
- O Claude Code grava `cost-state` por sessão; numa sessão conferida, a tabela oficial de preços reproduz o valor exato. Isso serve de gabarito externo.
- O id de sessão do Orca não é o nome do transcript: ligar bot a execução é feito pela pasta.
- No caixa-forte-app: `PeriodFilter` (pílulas de período, De/Até, rótulo do intervalo), gráficos com `recharts`, cartões com rótulo em caixa alta e números tabulares.

**Technical Context Observed (for Define):**

| Aspect | Observation | Implication |
|--------|-------------|-------------|
| Likely Location | `src/`, `config/`, `tests/`; `data/` fora do git | Repo único |
| Relevant KB Domains | testing, data-modeling, genai | Sem KB de Next.js |
| IaC Patterns | N/A | Tudo local |

---

## Discovery Questions & Answers

### Já respondidas (pelo pedido do dono e pelos pareceres)

| # | Question | Answer | Impact |
|---|----------|--------|--------|
| 1 | Para que serve? | Ver arquitetura, andamento e histórico dos agentes | Grafo e histórico são o núcleo |
| 2 | Onde roda? | Local; Vercel depois | 127.0.0.1, sem envio externo |
| 3 | Quais agentes na v1? | Claude Code; outros depois | Leitor de fonte isolado |
| 4 | O que é sucesso? | Poder confiar em cada número e em cada arquitetura | Evals de fidedignidade e procedência na tela |
| 5 | Quem escreve os evals? | Nós, não o dono | Gabarito independente do código (abaixo) |

### Abertas, para o dono (com o padrão que eu recomendo)

| # | Pergunta | Opções | Padrão |
|---|----------|--------|--------|
| P1 | O que significa "semana", "mês" e "6 meses" na aba FinOps? | (a) calendário: hoje, semana de segunda a domingo, mês corrente, últimos 6 meses de calendário; (b) janelas móveis de 1, 7, 30 e 182 dias | (a), com De/Até como no caixa-forte |
| P2 | A aba FinOps cobre o quê? | (a) todos os projetos, com filtro por projeto; (b) só `*caixa*` | (a): "toda a operação" |
| P3 | Que dinheiro aparece? | (a) só "equivalente em API (estimativa)" em US$, e sua mensalidade à parte; (b) também em reais, com câmbio informado por você | (a) |
| P4 | Quanto custa a sua assinatura por mês e quando renova? | valor e dia, ou não mostrar | não mostrar |
| P5 | Guardar o contexto (system prompt e blocos enviados ao modelo)? | (a) sim, redigido; (b) só tamanho e nomes | (a) |
| P6 | Limite por mensagem ou saída guardada? | 32 KiB; 256 KiB; sem limite | 32 KiB, com aviso de corte |
| P7 | Para confiar, você quer conferir o quê à mão? | (a) um botão "ver a fonte" (arquivo e linha); (b) também um relatório de reconciliação | (a) e (b) |
| P8 | Os screenshots e a tela usam seus dados reais? | (a) sim, só local; (b) ter um modo demonstração sintético | (a) |

---

## Sample Data Inventory

| Type | Location | Count | Notes |
|------|----------|-------|-------|
| Input files | `~/.claude/projects/**` | ~225 | Só leitura; nunca vira fixture |
| Output examples | N/A | 0 | Nenhum mockup do dono |
| Ground truth | registros `cost-state` dos transcripts | 170 registros | Gabarito externo de tokens e estimativa por sessão |
| Related code | caixa-forte-app: `PeriodFilter.tsx`, `SavingsRateTrend.tsx`, `PeriodCard.tsx` | 3 | Referência de estilo |

**How samples will be used:** fixtures sintéticas imitam só a forma; o `cost-state` entra numa reconciliação local sobre dados reais, que não vai para o git.

---

## Approaches Explored

### Approach A: ingerir para SQLite local e servir o painel ⭐ Recommended

**Description:** um processo Next.js lê as fontes, redige, grava em SQLite e mostra, com atualização ao vivo.

**Pros:** o histórico sobrevive ao apagamento; consultas de 6 meses são rápidas; cada número guarda sua procedência.

**Cons:** o banco vira dado sensível; o leitor precisa acompanhar mudanças de formato.

**Why Recommended:** é a única que atende histórico, FinOps e procedência sem tocar nas fontes (confiança 0,80: sem precedente no repo).

### Approach B: ler os arquivos na hora, sem banco

**Pros:** simples, sem cópia de dados.

**Cons:** perde o que o Claude Code apaga; relê centenas de MB; não atende o requisito de histórico.

### Approach C: coletar por hooks ou OpenTelemetry

**Pros:** eventos ao vivo, formato mais estável.

**Cons:** exige mudar `~/.claude`, o que está proibido; não recupera o passado.

---

## Confiança: como provar cada número (requisito central)

Como nós escrevemos o código e os evals, o gabarito não pode sair do mesmo código.

| Camada | O que compara | Aprova quando |
|--------|---------------|---------------|
| 1. Sintético | fixtures geradas com respostas declaradas à mão | diferença 0 |
| 2. Segundo leitor | um script separado, sem importar nada de `src/`, recalcula a partir dos mesmos arquivos | painel e script iguais, campo a campo |
| 3. Gabarito externo | `cost-state` do próprio Claude Code, nos dados reais | igual; toda divergência aparece na tela com o motivo |
| 4. Olho do dono | amostra de execuções com "ver a fonte" | o dono reconhece |

| Campo | Fonte | Regra | Sem dado quando |
|-------|-------|-------|-----------------|
| Início e fim | primeiro e último `timestamp` da execução | exibidos em `America/Sao_Paulo`, com data, hora e fuso | não há carimbo |
| Duração | fim − início | inclui esperas; rotulada "tempo de parede". `totalAPIDuration` é outro número | execução ainda aberta: "em andamento" |
| Pai e filho | `meta.json` + `tool_use`; `parentWorktreeId` do Orca; `runs.jsonl` | cada aresta mostra sua evidência | sem evidência, não há aresta |
| Modelo | `message.model` por chamada | vários modelos aparecem todos | ausente |
| Tokens | `usage`, uma vez por message id | quatro categorias | campo ausente, nunca 0 |
| Estimativa | tokens × preço vigente na data | "Equivalente em API (estimativa)", com versão da tabela | sem preço ou sem contagem |
| Decisões | `runs.jsonl`, aceites, ADRs, lições, respostas a perguntas | quem, o quê, por quê, evidência | o porquê não foi registrado |

Na tela, cada número abre a procedência: arquivo, linha, regra de cálculo e hora da leitura. Status deduzido é marcado "inferido". Total com buracos diz "parcial" e conta quantos.

Casos que os evals precisam cobrir: virada de dia e de mês entre UTC e São Paulo (23:00 local já é o dia seguinte em UTC); semana que cruza o mês; sessão retomada depois de horas; subagente que termina depois do pai; arquivo apagado; histórico menor que 6 meses (a tela diz desde quando há dados).

---

## Aba FinOps (esboço)

Pílulas **Dia · Semana · Mês · 6 meses** e De/Até, com o intervalo escrito ao lado, no padrão do `PeriodFilter`. Abaixo:

1. Cartões: tokens nas quatro categorias, equivalente em API por modo de cobrança, execuções, tempo de parede.
2. Barras empilhadas no tempo: tokens por categoria (por hora no dia, por dia na semana e no mês, por semana nos 6 meses).
3. Quebras por modelo, por agente ou bot e por projeto, cada uma com tabela.
4. Qualidade do dado: chamadas sem preço, linhas ignoradas, sessões que não conferem com o `cost-state`.

Modos de cobrança nunca são somados. Gráficos com `recharts`, como no caixa-forte.

---

## Selected Approach

| Attribute | Value |
|-----------|-------|
| **Chosen** | Pendente (recomendada: A) |
| **User Confirmation** | Aguardando |
| **Reasoning** | — |

---

## Key Decisions Made

Propostas, sujeitas à confirmação.

| # | Decision | Rationale | Alternative Rejected |
|---|----------|-----------|----------------------|
| 1 | Redigir antes de gravar | segredo nunca vai ao disco | máscara só na tela |
| 2 | "Equivalente em API", por modo de cobrança | não é cobrança | somar tudo como "custo" |
| 3 | Evals com gabarito independente | somos autor e verificador | testar o código com ele mesmo |
| 4 | Guardar tempo em UTC, exibir e agrupar em São Paulo | períodos corretos | agrupar em UTC |

---

## Features Removed (YAGNI)

| Feature Suggested | Reason Removed | Can Add Later? |
|-------------------|----------------|----------------|
| Leitores de Codex, Grok, Gemini | pedido para depois | Sim |
| Alertas e orçamento | não pedido | Sim |
| Agir sobre agentes | o painel só lê | Sim |
| Rateio da assinatura por execução | número inventado | Não |
| Deploy e autenticação | futuro; só documentar | Sim |

---

## Incremental Validations

Nenhuma ainda: o dono responde pelo coordenador.

| Section | Presented | User Feedback | Adjusted? |
|---------|-----------|---------------|-----------|
| Abordagem e escopo | enviado | aguardando | — |
| Confiança e FinOps | enviado | aguardando | — |

---

## Suggested Requirements for /define

### Problem Statement (Draft)
O dono não consegue ver, nem conferir, como seus agentes se organizam e o que consomem, e o histórico some.

### Target Users (Draft)
| User | Pain Point |
|------|------------|
| Dono | Não confia em número sem procedência e não enxerga a operação inteira |

### Success Criteria (Draft)
- [ ] 100% dos números exibidos têm procedência ou "sem dado"
- [ ] Diferença 0 entre painel e segundo leitor
- [ ] FinOps responde dia, semana, mês e 6 meses em `America/Sao_Paulo`
- [ ] 0 segredos plantados no banco ou no navegador

### Constraints Identified
- Fontes somente leitura; sem hooks; só 127.0.0.1; fixtures sintéticas; evals antes do código

### Out of Scope (Confirmed)
- A confirmar: os itens da tabela YAGNI

---

## Session Summary

| Metric | Value |
|--------|-------|
| Questions Asked | 8 abertas, 5 já respondidas |
| Approaches Explored | 3 |
| Features Removed (YAGNI) | 5 |
| Validations Completed | 0 |

`DEFINE`, `DESIGN` e `EVALS` desta pasta foram escritos antes deste pedido e são **rascunhos**: ainda não têm a aba FinOps nem os evals de fidedignidade, e serão conciliados depois das respostas.

---

## Next Step

**Depois das respostas:** `/define .claude/sdd/features/BRAINSTORM_AGENT_OBSERVATORY.md`
