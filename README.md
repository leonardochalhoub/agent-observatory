<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-escuro.svg">
    <img src="docs/img/logo-claro.svg" alt="agent-observatory" width="360">
  </picture>
</p>

<p align="center">
  <img src="docs/img/bandeira-en.svg" alt="United States flag" width="28" height="20"> <strong>English</strong>
  &nbsp;&nbsp;
  <a href="README.pt-BR.md"><img src="docs/img/bandeira-pt.svg" alt="Brazil flag" width="28" height="20"></a> <a href="README.pt-BR.md">Português</a>
  &nbsp;&nbsp;
  <a href="README.es.md"><img src="docs/img/bandeira-es.svg" alt="Spain flag" width="28" height="20"></a> <a href="README.es.md">Español</a>
</p>

<p align="center">
  <a href="#how-to-run">🚀 Run it on your computer</a><br>
  <a href="#get-to-know-the-screens">🔍 Get to know the screens</a><br>
  <a href="#questions">❓ Questions</a>
</p>

## What it is

A dashboard that runs on your computer. It shows what your coding agents did, how long they took and what that would be worth in dollars.
It is for people who use **Claude Code** or **Codex** and want to follow the work without opening file after file.

![Each column is a task status. Tap the image to enlarge.](docs/img/quadro-en.png)

_Each column is a task status. Tap the image to enlarge._

## What you need

- 🔀 **Git** (download the project): `git --version`
- 🟢 **Node.js 22.13 or newer** (run the dashboard; the database uses `node:sqlite`, which ships with Node): `node --version`
- 📦 **npm** (install the dependencies; comes with Node): `npm --version`
- 🤖 **Claude Code or Codex** (they are the sources; without their sessions, the dashboard opens empty): `claude --version` or `codex --version`
- 🎛️ **Orca** (optional; tasks, task board and links between agents): `orca --help`
- 🐍 **python3** (optional; only for the number check and its tests): `python3 --version`

## How to run

There are six steps. Run one command at a time.

> [!WARNING]
> **Systems:** it has been used on Linux (WSL2). The commands in `package.json` use Linux and macOS shell syntax. macOS has not been tested. On Windows, use WSL. The regular Windows terminal does not understand these commands.

### 1. Download 📦

```bash
git clone https://github.com/leonardochalhoub/agent-observatory.git
```

**✅ What you should see**

```text
Cloning into 'agent-observatory'...
```

When it ends, the terminal goes back to normal and there is an `agent-observatory` folder.

**🛠️ If you don't see it**

- `git: command not found`: install Git.
- `already exists and is not an empty directory`: you already downloaded it. Go into the folder or pick another place.

### 2. Install 🔧

```bash
cd agent-observatory
npm ci
```

**✅ What you should see**

A line that starts with `added` and says how many packages went in. The number changes from one version to another.

**🛠️ If you don't see it**

- `npm: command not found`: install Node.js.
- Network error: check your internet connection and run it again.
- An `EBADENGINE` warning or a version error: update Node to 22.13 or newer.

### 3. Point to your folders 📁

The folders in the file that ships with the project are already the Claude Code and Codex defaults. **Usually you do not need to change anything: you can skip this step.** If you skip it, the dashboard also shows the records of its own construction (`factory/`) and, without Orca, warns that it cannot read it. To avoid both, copy the whole block, down to the final `EOF`:

```bash
cat >config/observatory.json \
  <<'EOF'
{
  "port": 4317,
  "claude_projects":
    "~/.claude/projects",
  "codex_roots": [
    "~/.codex/sessions",
    "~/.codex/archived_sessions"
  ],
  "factory_repos": [],
  "orca_bin": null,
  "orca_dados": null,
  "nascimentos": null,
  "default_project_filter": [],
  "timezone":
    "America/Sao_Paulo",
  "max_body_bytes": 32768,
  "billing_override": {}
}
EOF
```

If you prefer, open the file in your editor. To turn on Orca, replace `"orca_bin": null` with `"orca_bin": "orca"` and `"orca_dados": null` with `"orca_dados": "~/.orca"`.

**✅ What you should see**

Nothing. The terminal goes back to normal, and no message means the file was saved.

**🛠️ If you don't see it**

- `No such file or directory`: you are outside the project folder. Run `cd agent-observatory`.

All accepted fields (`~` means your home folder):

- `claude_projects`: Claude Code sessions. Default: `~/.claude/projects`. If it does not exist: nothing is read, no error.
- `codex_roots`: list of Codex session folders. Default: `~/.codex/sessions` and `~/.codex/archived_sessions`. If it does not exist: nothing is read, no error.
- `factory_repos`: list of repositories with records from a factory (`factory/`, `cvg/`, `docs/adr/`). Accepts `[]`. Default: a folder of the author. Always write this field. If it does not exist: the folder is skipped, no error.
- `orca_bin`: Orca command. `null` turns it off. Default: `orca`. If it does not exist: reading goes on. The dashboard warns that it cannot read Orca.
- `orca_dados`: Orca data folder, used only to notice changes. `null` turns it off. Default: `~/.orca`. If it does not exist: no change notice. Orca is read again every 10 seconds.
- `nascimentos`: file that says which agent created which. `null` turns it off. Default: `~/.local/state/fabrica/nascimentos.jsonl`. If it does not exist: goes on without it.
- `codex_state`: Codex state file, used only by `npm run reconcile`. Default: off. If it does not exist: that comparison is not made.
- `default_project_filter`: it is read and validated, but **nothing in the dashboard uses it today**. Accepts `[]`. Default: a filter of the author.
- `port`: it is validated, but **does not change the port**. Use `PORT` for that. Default: `4317`.
- `timezone`: time zone for dates. Only accepts `America/Sao_Paulo`. Default: `America/Sao_Paulo`. If it does not exist: any other value is an error.
- `max_body_bytes`: maximum size of the text stored in each record. Default: `32768`.
- `billing_override`: says whether a project is paid per use (`"api"`) or by subscription (`"subscription"`). E.g. `{ "loja-aurora": "api" }`. Default: `{}`. If it does not exist: an unknown project changes nothing.

Even with an empty `factory_repos`, the dashboard looks for `factory/runs.jsonl` in the repositories where you used Claude Code and, with Orca on, in Orca's repositories.

To leave the project file alone, make a copy and point to it with `OBS_CONFIG=caminho/do/arquivo.json` (that is, the path to your file) in front of the commands.

### 4. Read the sources 📥

```bash
npm run ingest
```

**✅ What you should see**

Before the result line, two lines starting with `>` come out. That is npm repeating the command.

Real output with folders that have nothing yet:

```text
arquivos: 0; linhas lidas: 0; registros novos: 0; ignoradas: 0
```

It means: files, lines read, new records, ignored.

Real output with the made-up sessions that come with the tests:

```text
arquivos: 49; linhas lidas: 214; registros novos: 219; ignoradas: 2
```

Your numbers will be different. `ignoradas` are lines the dashboard did not understand. The Ingestion tab says which ones. Running it again reads only what is new.

**🛠️ If you don't see it**

| Message | Cause and fix |
|---|---|
| `ENOENT: no such file or directory, open '...'` | The configuration file was not found. Run inside the project folder or check `OBS_CONFIG` |
| `Expected double-quoted property name in JSON at position ...` | The JSON has an error, usually an extra comma. Fix it |
| `configuração inválida em ...: factory_repos` (invalid configuration) | The field named at the end has the wrong type. See the list above |
| `No such built-in module: node:sqlite` | Node is too old. Update it |
| All zeros | The folders have no sessions or the path is wrong. Check `claude_projects` and `codex_roots` |

💡 **Want to see a full dashboard without using your data?** Generate the made-up sessions in a new folder and read only those. In step 6, repeat `OBS_CONFIG` and `OBS_DB` in front of the command.

```bash
npx tsx tests/fixtures/make.ts /tmp/loja-aurora
OBS_CONFIG=/tmp/loja-aurora/observatory.json OBS_DB=/tmp/loja-aurora/obs.db npm run ingest
```

### 5. Build 🧱

```bash
npm run build
```

**✅ What you should see**

Among other lines:

```text
▲ Next.js 16.5.1 (Turbopack)
  Creating an optimized production build ...
✓ Compiled successfully in 10.4s
```

The time changes. Warnings along the way (`warnings`, `deprecated`, `agentUpgrade`) are expected and there may be many. What counts is `Compiled successfully` and the list of pages at the end.

**🛠️ If you don't see it**

- `next: not found`: go back to step 2.
- Out of memory or killed process: close other heavy programs and run it again.

### 6. Open 🚀

```bash
npm run start
```

**✅ What you should see**

```text
▲ Next.js 16.5.1
- Local:         http://127.0.0.1:4317
- Network:       http://127.0.0.1:4317
✓ Ready in 569ms
```

The time varies. Leave the terminal open and go to `http://127.0.0.1:4317` in your browser. While the server is up, it keeps reading the sources on its own.

The `Network` line is the same address, reachable only from this computer. The dashboard opens on the current week. If it shows zeros, your sessions are older: click **Month** or **6 months** (**Mês** or **6 meses** if the screen is in Portuguese).

**🛠️ If you don't see it**

| What happened | Cause and fix |
|---|---|
| `Could not find a production build` | Step 5 is missing |
| `Error: listen EADDRINUSE: address already in use 127.0.0.1:4317` | The port is taken. Use another one (below) |
| The page shows `acesso recusado` (access denied) | Use exactly `127.0.0.1` or `localhost`, with the right port |

### Change the port and stop 🔌

```bash
PORT=4318 npm run start
```

Then open `http://127.0.0.1:4318`. To stop, go back to the server's terminal and press `Ctrl+C`.

To develop without building, there is `npm run dev`, at the same address.

## Declare your factories 🏭

The Factories tab reads a `factories.yaml` file. By default it lives at `~/fabrica/factories.yaml`. The `OBS_FACTORIES` variable points somewhere else. Example with a made-up store:

```yaml
- id: loja-aurora
  nome: Loja Aurora
  resumo: Store website and inventory.
  repos:
    - loja-aurora-site
    - loja-aurora-estoque
```

```bash
OBS_FACTORIES=~/factories.yaml npm run start
```

- `id`: lowercase letters, numbers and hyphen. `nome` (name) and `repos` are required. `resumo` (summary) is optional.
- `repos` takes the **name** of the repository (the folder name), not the path. A repository can belong to only one factory.
- Without the file, the screen warns `Não encontrei o arquivo factories.yaml.` (I could not find the file) and everything goes under "Sem factory" (no factory).

## Privacy 🔒

- 👀 **Read only.** Source files are opened for reading, never changed.
- 🏠 **Only on your computer.** The server listens on `127.0.0.1`.
- 🙅 **No account and no telemetry.** The commands also turn off Next.js telemetry.
- 💾 **What is stored:** the `data/obs.db` database (change it with `OBS_DB`), readable only by your user. It keeps excerpts of conversations and tool calls, plus folder paths. `npm run reconcile` writes `data/reconcile.json`.
- 🧽 **Cleanup before saving:** known keys and tokens, passwords in URLs or in `password` fields, private keys, CPF (Brazilian tax ID) and card numbers are replaced with `[REDIGIDO:...]` (redacted).

The cleanup follows patterns and **is not a guarantee**. A secret in another format, a name or an email address can get through. Treat the `data/` folder as sensitive: do not send it or commit it.

### Before any deploy

⚠️ **Do not publish it as it is.** There is no authentication: anyone who can reach the port reads everything the dashboard shows. Listening on `127.0.0.1` and checking `Host` and `Origin` does not identify who is on the other side. Publishing it requires, at the very least, authentication, an encrypted connection and a review of what the data exposes.

## Tests 🧪

| Command | What it proves | What it needs |
|---|---|---|
| `npm run typecheck` | The types check out | `npm ci` |
| `npm test` | Calculations, reading and server | `npm ci`. Some tests use `python3` |
| `npm run e2e` | The screens in a real browser | `npm run build` and the Playwright browser |
| `npm run reconcile` | Compares the database with a second, independent reader | `npm run ingest` first, and `python3` |

To install the browser, only once:

```bash
npx playwright install chromium
```

If it does not open because a system library is missing (such as `libasound.so.2`), run `npx playwright install-deps chromium`.

Real output of `npm run reconcile` with the made-up sessions:

```text
sessões: 43; divergências: 0; externas: 1 de 2; parciais ou sem dado: 0; relatório: /tmp/.../rep.json
```

It means: sessions, mismatches, external comparisons (1 of 2), partial or without data, report file.

With no mismatch between the two readers, the command ends successfully. That does not confirm the dollar values. `externas` are comparisons with other records, which only go to the report.

## Get to know the screens

### What each tab answers

- 📊 **Dashboard** (with the Kanban board, labelled "Task board" on screen): What is happening now, and how did the period go?
- 🏭 **Factories**: How much did each agent team work and spend?
- ⏰ **Performance**: Did each task take the expected time? If it ran over, where and why?
- 📋 **Tasks**: What was asked, where does it stand and what is waiting for me?
- 🚀 **Runs**: Which agents ran and who called whom?
- 🔍 **Traces**: What did the agent do, step by step?
- 💰 **FinOps**: What would this usage be worth, by model and by project?
- 📥 **Ingestion**: Were the files read? What was left out?

### Words you will see

| Word | What it means |
|---|---|
| **Agent** | An AI program that carries out a piece of work, such as writing code. |
| **Session** | One conversation of an agent, from start to end. |
| **Factory** | A team of agents that works on a set of repositories. |
| **Trace** | The step by step record of what an agent did. |
| **Token** | A small piece of text. Models count and charge usage in tokens. |
| **Ingestion** | Reading the session files into the local database. |
| **API equivalent** | What the usage would cost in dollars if paid through the API. It is an estimate. |
| **Orca** | An optional program that manages tasks and the agents working on them. |
| **SUPERVISOR / WORKER / JUDGE** | The one who decides and hands out work, the one who does it and the one who checks it. |

The Ingestion tab shows the files that were read and the lines that were left out. The Dashboard warning counts only files that could not be read or have an invalid usage record. Ignored lines are not counted.

Tasks and the task board depend on Orca. Without it, those areas have no tasks.

You can switch the dashboard's language at the top of the screen (português, español, English). On the first visit, it picks one from the country of the time zone of the computer it runs on. Today only the top bar and the Dashboard change language. The other screens stay in Portuguese. Terminal messages come out in Portuguese.

![Each card is an agent, with model, status and value; the lines show who called whom. Tap to enlarge.](docs/img/arquitetura-en.png)

_Each card is an agent, with model, status and value; the lines show who called whom. Tap to enlarge._

![On top, the period's value; below, day by day. Tap to enlarge.](docs/img/finops-en.png)

_On top, the period's value; below, day by day. Tap to enlarge._

FinOps shows the estimated value of the period, how much came from the subscription and how much was paid per use, and the day by day. Further down the same screen comes the split by model and by project.

## Where each number comes from 📊

| Number | Source | Calculation |
|---|---|---|
| **API equivalent** | Session tokens and `config/prices.json` | Tokens of each type times the model's price on the date of the call, added up |
| **Tasks completed** | Orca | Tasks in the "Done" column of the Dashboard's task board in the period (other screens show `Concluída`, done) |
| **Agents** | Sessions read | How many worked in the period. Each session counts once |
| **Agent time** | Start and end time of the sessions | Sum of each one's time. Agents that ran together count separately |
| **Accepted on 1st try** | `factory/runs.jsonl` | Steps accepted on the first try over all steps in the period |
| **Pela assinatura** (by subscription) / **Pago por uso** (paid per use) | What the session records, or `billing_override` | Splits the equivalent by how it is paid |
| **Actual time** | Agent sessions and the Orca item history | From the start to completion, without the wait for the owner of the project |
| **Estimate, causes and lessons** | `~/.local/share/factory/desempenho.jsonl` (the `FABRICA_DESEMPENHO_DIR` variable points to another folder) | Estimated time, causes noted and lessons from the local Factory record |
| **Ingestion** | The reader itself | Files, lines read and lines ignored |

**Without this record, the Performance tab warns that there are no estimates.** What was not recorded shows as "not recorded", never as zero.

**The dollar value is an estimate.** It answers "how much would this cost if paid through the API, at the prices in the table". It is not a charge or an invoice, and it can be very different from what you pay on a subscription.

When something is missing, the dashboard says so instead of showing zero. The Dashboard shows these texts in your language. The other screens show them in Portuguese:

- `custo não calculado` (cost not calculated), or `not calculated` on the Dashboard: the model's price or the token count is missing. For a new model, add its line to `config/prices.json`.
- `parcial (N sem dado)` (partial, N without data): the sum left N calls out.
- `sem dado` (no data): the source did not record it.

## How it works inside 🧩

```mermaid
flowchart TB
  F["Sources<br>Claude Code, Codex,<br>factory, Orca"] --> L["Reading<br>and cleanup"]
  L --> B[("Local database<br>data/obs.db")]
  B --> S["Server<br>127.0.0.1"]
  S --> T["Screens<br>in the browser"]
```

| Folder | What is in it |
|---|---|
| `config/` | Your configuration and the price table |
| `scripts/` | The `ingest`, `reconcile` and `horas` (hours) commands |
| `src/server/` | Source reading, database and calculations |
| `src/app/` | Pages and API addresses |
| `src/components/` | The screens |
| `src/i18n/` | The texts in other languages |
| `tests/` | Tests |
| `factory/` | Records of how the dashboard itself was built |

## How this dashboard was built 🏗️

It was built by a factory of agents: the SUPERVISOR decides what to do. The WORKERS write the code. An automated check runs before each change goes in.

**<!-- horas -->357.84<!-- /horas --> hours** of agent work, up to version <!-- versao -->0.1.0<!-- /versao --> (<!-- data -->2026-12-23<!-- /data -->).

How it is counted: for each agent of this factory that made at least one model call, the end minus the start of its session, all added up. Agents that ran together each count, so the total is higher than the hours on the clock. The whole session counts, waits included. The rule that decides whether an agent belongs to this factory is the same as in the Factories tab (the caller's factory comes first; without it, the repository's). These are not people's hours. It updates on its own with each new version (`npm run horas`).

## Questions

- **The dashboard opened empty. Did I break something?** No. Your sessions may be from before the current week. Click **Month** or **6 months**.
- **The build showed many warnings. Is that normal?** Yes. Warnings like `warnings` and `deprecated` are expected. What counts is `Compiled successfully`.
- **`EADDRINUSE` appeared, port busy.** Use another port: `PORT=4318 npm run start`, and open `http://127.0.0.1:4318`.
- **A value shows `custo não calculado` (cost not calculated).** The price of that model is missing. Add its line to `config/prices.json`.
