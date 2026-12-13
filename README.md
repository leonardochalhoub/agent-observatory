# agent-observatory

Painel local das arquiteturas e execuções de agentes.

## Estado nesta árvore

- Há a ingestão, a API local (`/api/...`) e a reconciliação.
- `/` mostra só o título; `/finops` e `/ingestao` são provisórias (só o título).
- As telas de execuções não estão nesta árvore.

Valores em dólar são **estimativa em equivalente de API**, calculada com a tabela `config/prices.json`. Não são cobrança nem fatura.

## Como rodar

Requer Node 22.13 ou mais novo (usa `node:sqlite`) e, para a reconciliação, `python3`.

```bash
npm ci              # instala
npm run ingest      # lê as fontes e grava data/obs.db
npm run build       # build de produção
npm run start       # serve o build em http://127.0.0.1:4317
npm run dev         # alternativa de desenvolvimento, sem build
npm test            # testes de unidade e integração (vitest)
npm run e2e         # testes no navegador (playwright); rode `npm run build` antes
npm run reconcile   # compara o banco com um segundo leitor
```

- `start` e `dev` escutam só em `127.0.0.1`. A porta é 4317; para mudar, use a variável `PORT`. O campo `port` da configuração não muda a porta desses dois comandos.
- O servidor também ingere: enquanto está no ar, relê as fontes periodicamente e grava no banco.
- `npm run e2e` precisa do Chromium do Playwright (`npx playwright install chromium`). Parte dos testes espera telas que ainda não estão nesta árvore e falha.

### Configuração

`config/observatory.json` (outro arquivo: variável `OBS_CONFIG`) aponta:

| Campo | O que é |
|---|---|
| `claude_projects` | transcripts do Claude Code (`~/.claude/projects`) |
| `codex_roots` | sessões do Codex (`~/.codex/sessions` e `~/.codex/archived_sessions`) |
| `factory_repos` | repositórios cujo `factory/runs.jsonl` é lido (`~/caixa-forte-app`) |
| `orca_bin` | CLI do Orca (`orca`); `null` desliga |
| `timezone` | só aceita `America/Sao_Paulo` |
| `max_body_bytes` | limite do texto guardado por evento |
| `billing_override` | por projeto, `api` ou `subscription` |

O campo opcional `codex_state` (caminho do `state_5` do Codex) não vem no arquivo; sem ele, essa comparação não é feita.

O banco é `data/obs.db` (variável `OBS_DB`).

### Reconciliação

`npm run reconcile` usa um banco já criado (rode `npm run ingest` antes).

- **Código de saída:** só as divergências com o segundo leitor (`tests/oracle/reconcile.py` e a releitura das ligações entre execuções) decidem. Sem divergência, sai com 0; com divergência, sai com 1. Uma falha na própria execução também dá erro.
- **Comparações externas:** TODAS (o cost-state do Claude Code e o `state_5` do Codex, este pelo campo `codex_state` da configuração) vão só para o relatório. Elas não mudam o código de saída.
- **Sair com 0 não confirma valores nem custos.** Leia `external` e `checked` no relatório.

O relatório vai para `data/reconcile.json` (variável `OBS_REPORT`).

## Antes de qualquer deploy

**Não faça deploy como está.**

- **Não há autenticação.** Quem alcança a porta lê tudo o que o servidor expõe. As proteções são escutar em `127.0.0.1` e checar `Host` e `Origin`; nenhuma delas identifica o usuário.
- **Os dados são transcripts locais** e podem conter código, caminhos e segredos. Há redação antes de gravar, mas não conte com ela como garantia.
- `data/` (banco e relatório) é sensível: não versione nem compartilhe.

Expor o painel exige antes, no mínimo, autenticação, TLS e uma revisão do que os dados expõem.
