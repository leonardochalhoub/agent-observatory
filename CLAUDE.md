# agent-observatory

Painel local das arquiteturas e execuções de agentes: lê os registros do Claude Code, do Codex, do Orca e da Factory, grava num SQLite e mostra na web.
Next.js 16, React 19 e TypeScript. O REPOSITÓRIO É PÚBLICO.

Antes de agir, leia `.claude/rules/limites.md`: escopo, o que exige o ok do dono e o que nunca pode vazar.

## Regras de trabalho

- Código de produto só pela Factory, com o contrato (Task-Spec) assinado antes de escrever.
- A base é `painel-v1`. `main` só recebe no fim, depois do julgamento final do painel.
- Nada real em commit, teste, PR, log ou foto: nem conversa, nem nome de projeto, nem título de tarefa, nem custo, nem caminho pessoal. Invente ("Loja Aurora").
- Teste antes de dizer que está pronto; falha se relata como falha.
- Factory: plano em `factory/TASKPLAN.md`, registro em `factory/runs.jsonl`, lições em `factory/LESSONS.md`, contratos em `cvg/tasks/` e `tasks/`. `cvg` roda com `CVG_HOME=~/fabrica/.agents`.

## Comandos

Requer Node 22.13 ou mais novo (`node:sqlite`) e `python3` para a conferência.

| Para | Comando |
|---|---|
| instalar | `npm ci` |
| ler as fontes e gravar o banco | `npm run ingest` |
| compilar | `npm run build` |
| servir o compilado | `npm run start` (`http://127.0.0.1:4317`) |
| desenvolver | `npm run dev` |
| tipos | `npm run typecheck` |
| unidade e integração (vitest) | `npm test` |
| um arquivo de vitest | `npx vitest run tests/unit/static.spec.ts` |
| tela (Playwright) | `npm run build && npm run e2e` |
| um arquivo de tela | `npx playwright test tests/e2e/casca.spec.ts` |
| conferir o banco com um segundo leitor | `npm run reconcile` (depois do `ingest`) |

Conferência completa: `npm run typecheck && npm run build && npm test && npm run e2e`.

| Variável | Vale para | Sem ela |
|---|---|---|
| `OBS_CONFIG` | arquivo de configuração | `config/observatory.json` |
| `OBS_DB` | banco | `data/obs.db` |
| `OBS_FACTORIES` | declaração das factories | `factories.yaml` em `~/fabrica` |
| `OBS_NOW` | relógio fixo (data ISO), para teste | agora |
| `OBS_REPORT` | relatório do `reconcile` | `data/reconcile.json` |
| `FABRICA_DESEMPENHO_DIR` | pasta do registro de estimativas da Factory | `~/.local/share/factory` |
| `PORT` | porta de `start` e `dev` | 4317 |

Se o navegador dos testes reclamar de `libasound.so.2`, aponte `LD_LIBRARY_PATH` para a pasta `lib` do ambiente conda `dev-env`.
Falta o Chromium: `npx playwright install chromium`.

## Mapa

| Pasta | O que tem | Comece por |
|---|---|---|
| `src/app` | páginas: início, `tarefas`, `execucoes`, `traces`, `factories`, `desempenho`, `finops`, `ingestao` | `layout.tsx`, `globals.css` (tokens de cor) |
| `src/app/api` | rotas JSON e o aviso ao vivo (`stream`) | `runs`, `tarefas`, `desempenho`, `finops`, `provenance` |
| `src/components` | telas em React e seus CSS | `data.ts` (busca e ao vivo), `format.ts` (números) |
| `src/lib` | funções puras, servem na tela e no servidor | `idioma.ts`, `period.ts` (calendário de São Paulo) |
| `src/server` | leitura, banco, contas e redação | `ingest.ts`, `db.ts`, `metrics.ts`, `runtime.ts` |
| `src/server/adapters` | um leitor por fonte | `claude-code.ts`, `codex.ts`, `orca.ts`, `fabrica.ts` |
| `src/i18n` | tabelas de tradução em JSON | `casca.json`, `principal.json`, `fonte.json` |
| `config` | fontes a ler e tabela de preços | `observatory.json`, `prices.json` |
| `scripts` | comandos fora do site | `ingest.ts`, `reconcile.ts`, `horas.ts` |
| `tests/unit` | vitest sem servidor, com as varreduras do repositório | `helpers.ts` |
| `tests/integration` | vitest contra o servidor compilado | `server.ts` |
| `tests/e2e` | Playwright contra o servidor compilado | `app.ts` |
| `tests/fixtures` | dados inventados e gabarito | `make.ts`, `expected.json`, `idioma/` |
| `tests/oracle` | segundo leitor independente, em Python | `reconcile.py` |
| `cvg`, `tasks` | contratos e estado do Converge | `cvg/STATE.md`, `tasks/_state.yaml` |
| `factory` | registro e plano da Factory | `TASKPLAN.md`, `runs.jsonl` |
| `docs` | fotos do README (`docs/img`) e total de horas (`docs/horas.json`) | |

## Como o dado anda

1. Fontes: as pastas e a CLI que `config/observatory.json` aponta, mais os `factory/runs.jsonl`.
2. Leitura: `server/ingest.ts` chama os adapters; só linhas completas, idempotente. `redact.ts` limpa antes de gravar.
3. Banco: SQLite (`db.ts`). O que depende de vários arquivos é refeito em `derive.ts`.
4. No servidor, `ingest-worker.ts` relê as fontes periodicamente e `/api/stream` avisa a tela.
5. Contas, rotas em `src/app/api`, componentes.

Onde cada conta mora (procure antes de criar outra):

| Conta | Arquivo em `src/server` |
|---|---|
| tokens, custo, execuções, FinOps, procedência | `metrics.ts` (preço em `pricing.ts`) |
| números do alto da página inicial | `dashboard.ts` |
| tarefas do Orca e Quadro | `tarefas.ts`, `quadro.ts` |
| traces e passos | `traces.ts`, `spans.ts` |
| estado de cada agente | `estado.ts` (regra pura), `estados.ts` (provas) |
| tempo e estimado contra real | `relogio.ts`, `desempenho.ts`, `etapas.ts` |
| factories | `factories.ts` |

- `metrics.ts` é a fonte única dos números: tela e conferência somam ali.
- Número na tela tem fonte que a pessoa abre (`/api/provenance`, `components/Provenance.tsx`).
- Falta de dado aparece como falta ("sem dado", "custo não calculado", "parcial"), nunca como zero.
- Dólar é estimativa em equivalente de API, não é cobrança.

## Convenções

- Texto de tela: a chave é o texto em português, usado com `t("...")`. Texto pronto que vem do servidor passa por `traduz`.
- Texto novo: acrescente em um JSON de `src/i18n` como `"Português": ["Espanhol", "Inglês"]`, com os mesmos `{lugares}` e sem repetir a chave em outro arquivo.
- Arquivo de tela novo: liste-o em um `tests/fixtures/idioma/*.arquivos`, para o teste procurar texto solto nele.
- Cores: token no CSS (`var(--...)`), claro e escuro. Nunca cor fixa em `.ts` ou `.tsx`.
- `src` sem `dangerouslySetInnerHTML`, `innerHTML` ou shell. De `child_process`, só `execFile` e `execFileSync` (`static.spec.ts`).
- `db.ts`, `metrics.ts`, `src/app` e `src/components` não importam um adapter específico (`adapter.spec.ts`).

Testes que varrem o repositório, em `tests/unit`:
- `static.spec.ts`: as proibições de `src`.
- `docs.spec.ts`: os três README existem, apontam um para o outro e têm os mesmos comandos; o em português tem `Como rodar` e `Antes de qualquer deploy`; as imagens citadas estão em `docs/img`, com até 300 KB; horas, versão e data batem com `docs/horas.json`; nenhum traz pasta pessoal; `data/`, bancos e `test-results/` seguem no `.gitignore`. Mudou o que ele confere, o teste muda junto.
- `idioma.spec.ts` e `idioma-principal.spec.ts`: tabela completa e nenhum texto fora dela.

## Documentação

- README em três idiomas: `README.md` (inglês), `README.pt-BR.md` e `README.es.md`. Mudou comando, campo ou aba, mude nos três.
- Fotos em `docs/img`, só com dados inventados.

## Versão e horas

- O total de horas da Factory fica em `docs/horas.json` e nos três README.
- `npm run horas` lê o banco (`OBS_DB`, só leitura) e atualiza os quatro. Não edite o número à mão.
- `npm version` e a entrega com versão nova (`factory/versao.sh`) chamam esse comando sozinhas, e um teste reprova versão sem horas novas.

## Armadilhas

- Testes de tela e parte dos de integração usam o `.next` compilado. Mudou `src`, rode `npm run build` antes; sem ele, o erro é "servidor não subiu" ou "servidor saiu".
- O vitest roda um arquivo por vez (`fileParallelism: false`): a integração divide portas e banco. Não ligue o paralelismo.
- `start` e `dev` usam `PORT`. O campo `port` da configuração não muda a porta deles.
- O servidor só aceita `127.0.0.1` ou `localhost` na porta de `PORT`; outro `Host` ou `Origin` recebe 403 (`middleware.ts`).
- O servidor no ar grava no banco. Para experimentar, use outro `OBS_DB` e outra porta.
- O Next regrava `next-env.d.ts` (`dev` aponta para `.next/dev/types`, `build` para `.next/types`). Não leve essa mudança no commit.

## Nunca

- Escrever nas fontes (sessões, registros, Orca).
- Pôr dado real, segredo ou caminho pessoal em algo que vai para o repositório.
- Codar produto sem contrato assinado, ou mergear com defeito conhecido.
- Levar mudança para `main` antes do julgamento final.
- Apagar ou sobrescrever dado sem o ok do dono.
- Mostrar zero ou um palpite onde falta dado.
