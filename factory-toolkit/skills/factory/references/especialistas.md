# Especialista por tipo de folha

Todo agente da Factory tem **nome** (curto, próprio, único na folha) e **especialista**
(um id das tabelas abaixo ou um `agent:` do `factory/catalog.yaml` do projeto). Quem cobra
é `folha.py preflight`, pela seção `## Papéis` do spec.

O supervisor é sempre `agentspec:architect:genai-architect`, salvo motivo escrito no spec.

| Tipo de folha | Worker | Juiz |
|---|---|---|
| SQL, query, plano de execução | `agentspec:data-engineering:sql-optimizer` | `agentspec:data-engineering:sql-optimizer` |
| modelo de dados, tabela, migration | `agentspec:architect:schema-designer` | `agentspec:test:data-contracts-engineer` |
| Supabase, RLS, auth | `agentspec:cloud:supabase-specialist` | `agentspec:python:code-reviewer` |
| pipeline, ETL, Spark, dbt | `agentspec:data-engineering:spark-engineer`, `agentspec:data-engineering:dbt-specialist`, `agentspec:architect:pipeline-architect` | `agentspec:test:data-quality-analyst` |
| Python | `agentspec:python:python-developer` | `agentspec:python:code-reviewer` |
| teste (pytest) | `agentspec:test:test-generator` | `agentspec:python:code-reviewer` |
| shell, hook, gate | `agentspec:dev:shell-script-specialist` | `claude-best-practices-specialist` |
| CI/CD | `agentspec:cloud:ci-cd-specialist` | `agentspec:python:code-reviewer` |
| IA, prompt, agentes, processo da Factory | `agentspec:architect:genai-architect`, `agentspec:python:llm-specialist` | `claude-best-practices-specialist` |
| spec e Task-Spec | `agentspec:workflow:define-agent`, `agentspec:workflow:design-agent`, `task-architect` | `claude-best-practices-specialist` |
| documentação | `agentspec:python:code-documenter` | `claude-best-practices-specialist` |
| tela: React, CSS, acessibilidade | `especialista-telas` | `agentspec:python:code-reviewer` |
| servidor em TypeScript: rotas, consultas, cálculos | `especialista-dados-ts` | `agentspec:python:code-reviewer` |

## Especialista de projeto (dono, 2026-12-20): worker sem especialidade não age

Quando nenhum da tabela serve (ex.: conteúdo de curso), o projeto cria o especialista e o guarda no git:
entrada em `factory/catalog.yaml` com `origin: projeto` e `definicao: <arquivo no repo>`. O arquivo tem as
seções `## Papel`, `## Escopo`, `## Entradas`, `## Saídas` e `## Não faz`. O `folha.py preflight` recusa o
spec cujo papel use especialista de projeto sem `definicao` existente ou com seção faltando (teste:
`bin/test_folha.py`, `Papeis`). O mecanismo é daqui; as definições de cada projeto ficam no repo dele.

Fontes instaladas: AgentSpec (github.com/luanmorenommaciel/agentspec, MIT, `dea4b97`) e
`~/.claude/agents` (claude-best-practices-specialist, task-architect).

## Biblioteca completa (dono, 2026-12-22)

As tabelas acima são o atalho. **Todo agente do índice `agentes/indice.jsonl` vale como especialista**, em qualquer
projeto, sem ler outro repositório. Não abra o índice inteiro: consulte por especialidade, da raiz da Factory em uso:

```bash
A="$HOME/.claude/skills/factory/../../bin/agentes.py"
python "$A" categorias
python "$A" buscar front typescript    # uma linha por agente: nome | especialidade | fonte | escreve ou só-lê
python "$A" ver designer               # origem, commit, licença, hash, ferramentas
```

A escolha é do supervisor. Worker que edita código precisa de agente que **escreve**; só-lê serve para revisão.
Na dúvida entre variantes: o nome sem sufixo é o padrão; sufixo de repo ou fonte é variante; `_vN` é versão antiga
(não é oferecida). Os ids antigos (`agentspec:python:python-developer`) seguem como alias.

**Origem e licença:** AgentSpec, VoltAgent, wshobson e Understand-Anything (MIT), claude-plugins-official
(Apache-2.0), os do dono (próprios). Fonte sem licença não entra. Por isso os 37 agentes do
`contains-studio` saíram em 2026-12-23 e ficam em `~/.local/share/factory/agentes-uso-interno/`: **só uso interno, nunca
publicar**. Para tirar uma fonte: apague-a em `agentes/fontes.json`, `agentes/def/<fonte>/` e as linhas dela no índice.

**Atualização:** `python bin/agentes.py sync --pr` relê as fontes. Agente mudado mantém o nome e a versão anterior vira
`<nome>_v1`, `_v2`... Ferramenta, URL, comando ou leitura de segredo novos deixam a versão **pendente**
(`agentes/pendentes/`): o supervisor lê o diff e roda `python bin/agentes.py aprovar <nome>`, ou a deixa como está.
