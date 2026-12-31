<p align="center">
  <img src="docs/img/capa-neon-v1.jpg" alt="The dashboard on one screen, the work on another. Illustration in purple, pink and orange." width="720">
</p>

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

## A Word from the First Author

Hi, community! I'm Léo, the first author of this project.
Here I've put together my own experience, some books and a lot of testing, so that a lot of things can run on their own.
Nothing is rigid: if a rule wastes time or tokens for no reason in your case, change the rule.
Every test needs a reason, and what is learned in one task saves the next similar one.
**Factory Engineering** is a new paradigm, like the computer was for the typewriter, and the idea is to help you get into it.
Grab the repository, drop in your specs, watch them turn into runs and cards, and contribute.
On your company laptop, connect your official Claude Code license in Orca: agent-observatory reads the telemetry locally, and what goes to the model follows your company's rules.

### Warnings

1. **This repository is highly addictive.** Laptops end up running 24 hours a day, for days on end. At worst, you sometimes have to restart because the memory runs out.
2. **Be responsible with the DATA you generate and put in transit.** You can't use your personal Anthropic account at your company or at your client. You can use the corporate account, on the company's or the client's laptop.

**AI governance** is very important. This repository is powerful, and everyone who uses it must look after everything that is going on, even if only at a macro level (Dark Factory). If you spend 15 thousand euros of the company's money in one day, it's your fault. The whole idea is exactly the opposite: that we become badass and make the work more and more efficient and cheap.

To wrap up: data security matters, and that's why I like the 100% local model. Can you send the logs to a storage service? You can. But do you need to? Do you really? The logs allow a full audit of your work, if that is ever necessary or useful.

**Be responsible with this repository and with the use of AI, especially in the corporate world.**

## The Big Recap: 21 Lessons for the 21st Century

One of the books behind this conversation is *21 Lessons for the 21st Century*, by **Yuval Noah Harari** (2018). Its thesis: information technology and biotechnology have arrived together, and they are shaking up work, liberty and equality faster than politics can keep up.

**Those who build are also accountable.** The message for those of us in engineering is direct:

> "Philosophers are very patient people, but engineers are far less patient, and investors are the least patient of all." (Harari, 2018, p. xiv)

> "The revolutions in biotech and infotech are made by engineers, entrepreneurs and scientists who are hardly aware of the political implications of their decisions, and who certainly don't represent anyone." (Harari, 2018, p. 7)

**Jobs are at stake, but the future isn't written.** Harari sounds the alarm and, in the same book, admits the doubt:

> "The technological revolution might soon push billions of humans out of the job market, and create a massive new useless class, leading to social and political upheavals that no existing ideology knows how to handle." (Harari, 2018, p. 18)

> "We have no idea what the job market will look like in 2050." (Harari, 2018, p. 19)

> "Obviously, most of this is just speculation." (Harari, 2018, p. 32)

**People with AI, and people before jobs.** One possible path is partnership, and what gets protected is people:

> "If so, the job market of 2050 might well be characterised by human–AI cooperation rather than competition." (Harari, 2018, p. 29)

> "These models should be guided by the principle of protecting humans rather than jobs." (Harari, 2018, p. 37)

**The danger lies in who commands the machine.** That is why governance exists:

> "The real problem with robots is not their own artificial intelligence, but rather the natural stupidity and cruelty of their human masters." (Harari, 2018, p. 62)

> "[...] for every dollar and every minute we invest in improving artificial intelligence, it would be wise to invest a dollar and a minute in advancing human consciousness." (Harari, 2018, pp. 70–71)

**Data is the new power.** One more reason to like what runs locally:

> "If we want to prevent the concentration of all wealth and power in the hands of a small elite, the key is to regulate the ownership of data." (Harari, 2018, p. 77)

> "If you get your news for free, you might well be the product." (Harari, 2018, p. 243)

**Reinvent yourself, with clarity.** The skill that never goes out of style is learning again:

> "In order to keep up with the world of 2050, you will need not merely to invent new ideas and products – you will above all need to reinvent yourself again and again." (Harari, 2018, p. 262)

> "In a world deluged by irrelevant information, clarity is power." (Harari, 2018, p. ix)

**Reference:** Harari, Yuval Noah. *21 Lessons for the 21st Century*. London: Jonathan Cape, 2018. E-book: Vintage, ISBN 978-1-4735-5471-9. Page numbers are those of the printed English edition, as marked in the e-book. Quotes are in the original English.

<p align="center">
  <a href="#how-to-run">🚀 Run it on your computer</a><br>
  <a href="#get-to-know-the-screens">🔍 Get to know the screens</a><br>
  <a href="#roadmap">🧭 Roadmap</a><br>
  <a href="#questions">❓ Questions</a>
</p>

## First steps

Every new project must create a new Factory. For each new project, always use `/factory` (Claude) or `$factory` (Codex); the idea is that each Factory has its own Git repository.

Rules:

- Every SUPERVISOR and every WORKER is summoned with a specialist agent cataloged by the repository.
- Do not make up agents for a task. If there is no suitable specialist, talk to the person responsible for the project so a new one can be created.
- Never start a WORKER on its own, without a SUPERVISOR.
- The SUPERVISOR must call at least one WORKER within 90 seconds at most; it may call more and run work in parallel if it considers that appropriate.

## What it is

**agent-observatory** is a local platform for **Agentic Factory Engineering**. These are not "normal", old-style software factories: this is a different concept.

The **Factory Engineer** works with several factories, for different projects, and uses architectural agentic engineering to manage a **swarm of agents** in real time, with costs estimated and/or controlled to the cent.

A factory's flow ingests the specs, breaks them into less complex tasks, executes them, tests them, finds errors and looks for solutions that become lessons for future loops, almost automatically.

When the human controls the flow at every step, it is as if all the **lights** were on. Now imagine stepping out of that flow, leaving decisions more automatic, as if you were switching the lights off and taking part only in what is essential up to a delivery: the well-known **HITL** (human in the loop). That is called a **Dark Factory**.

In one place, you install the Factory, follow each task live and see how long it took, what it would cost in dollars and what was learned. It works with **Claude Code** and **Codex**. It is a path to **AI-Native Engineering**: agents are part of the process from the start, and people decide what to build and approve what carries risk.

## Project and human role

This is an initial prototype, with the goal of becoming open source and helping the community advance AI engineering. It is specialized for a local database. Cloud database support is a natural candidate for suggested future work, with latency taken into account. A Dark Factory is a direction, not the current state: today the Factory does not run entirely on its own, and a person adjusts the task, specification and model along the way, and reviews the work.

The learning behind this project draws on lessons from Luan Moreno and Rafael Rodrigues, professors at [Engenharia de Dados Academy](https://meuscursos.engenhariadedadosacademy.com.br/). This acknowledgment does not imply their review or approval of the project.

![Each column is a task state. Tap the image to enlarge.](docs/img/quadro-en.png)

_Each column is a task state. Tap the image to enlarge._

## What you need

- 🔀 **Git** (to download the project): `git --version`
- 🟢 **Node.js 22.13 or newer** (to run the dashboard; the database uses `node:sqlite`, which comes inside Node): `node --version`
- 💾 **SQLite** (where the records are kept, in `data/obs.db`): it comes inside Node 22.13 or newer. There is no other database option.
- 📦 **npm** (to install the dependencies; it comes with Node): `npm --version`
- 🤖 **Claude Code or Codex** (they are the sources; without their sessions, the dashboard opens empty): `claude --version` or `codex --version`
- 🎛️ **Orca** (optional; tasks, board and links between agents): `orca --help`
- 🐍 **python3** (optional; only for checking the numbers and the tests): `python3 --version`

## How to run

There are six steps. Run one command at a time.

> [!WARNING]
> **Systems:** it has been used on Linux (WSL2). The commands in `package.json` use the shell syntax of Linux and macOS. macOS has not been tested. On Windows, use WSL; the regular Windows terminal does not understand these commands.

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
- `Repository not found`: your account does not have access to the repository. Ask whoever maintains it to grant access, and run it again.

### 2. Install 🔧

```bash
cd agent-observatory
npm ci
npm run preparar
```

After `npm ci`, `npm run preparar` checks the environment and tells you what is missing (translation not validated by a person).

**✅ What you should see**

A line that starts with `added` and says how many packages went in. The number changes from one version to another.

**🛠️ If you don't see it**

- `npm: command not found`: install Node.js.
- Network error: check your internet connection and run it again.
- An `EBADENGINE` warning or a version error: update Node to 22.13 or newer.

### 3. Choose where to save 💾

The records are kept in a local **SQLite** database, on this computer, in the file `data/obs.db`. It is the only option. SQLite comes inside Node, so installing SQLite means having **Node 22.13 or newer**. The command below asks you to confirm this choice before the sources are read.

```bash
npm run onboarding
```

The command asks this question. It stays in Portuguese on purpose: the command shows the same messages whichever README you read.

```text
Os registros do painel ficam num banco SQLite local, neste computador, em data/obs.db (recomendado; é a única opção). Confirma? [s/N]
```

Answer `s` (yes). The command writes, reads it back and says `Pronto` (ready).

**✅ What you should see**

The first time, the command ends with `Pronto`. If there is already a database, it says `Já há registros` and changes nothing.

If you already have `data/obs.db`, the command goes on without the question. If you set the `OBS_DB` variable, `ingest`, `start` and `dev` do not ask for this step. Nothing is deleted, moved or overwritten. `OBS_DB` changes where the file is kept.

**🛠️ If you don't see it**

- Node older than 22.13: install Node 22 with `nvm install 22 && nvm use 22`, or from https://nodejs.org. Then run `npm ci` and this step again. The command does not install anything by itself.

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

Real output with the made-up sessions that come with the tests:

```text
arquivos: 49; linhas lidas: 214; registros novos: 219; ignoradas: 2
```

Your numbers will be different. `ignoradas` are lines the dashboard did not understand; the Ingestion tab says which ones. Running it again reads only what is new.

**🛠️ If you don't see it**

| Message | Cause and fix |
|---|---|
| `ENOENT: no such file or directory, open '...'` | The configuration file was not found. Run inside the project folder or check `OBS_CONFIG` |
| `Expected double-quoted property name in JSON at position ...` | The JSON has an error, usually an extra comma. Fix it |
| `configuração inválida em ...: factory_repos` | The field named at the end has the wrong type. See the section Use other folders |
| `No such built-in module: node:sqlite` | Node is too old. Update it |
| All zeros | The folders have no sessions or the path is wrong. Check `claude_projects` and `codex_roots` in the section Use other folders |
| `Falta escolher onde gravar os registros` | No database chosen yet: `ingest`, `start` and `dev` stop. Run `npm run onboarding` (step 3), answer `s` and try again |

💡 **Want to see a full dashboard without using your data?** Generate the made-up sessions in a new folder and read only those. In step 5, repeat `OBS_CONFIG`, `OBS_DB` and `OBS_AGILE` in front of the command.

```bash
npx tsx tests/fixtures/make.ts /tmp/loja-aurora
OBS_CONFIG=/tmp/loja-aurora/observatory.json OBS_DB=/tmp/loja-aurora/obs.db OBS_AGILE=/tmp/loja-aurora/agile npm run ingest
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

The time changes. Leave the terminal open and open `http://127.0.0.1:4317` in the browser. While the server is up, it keeps reading the sources on its own.

The `Network` line is the same address, only from this computer. The dashboard opens on the current week. If it comes up at zero, your sessions are from before: click **Month** or **6 months**.

**🛠️ If you don't see it**

| What happened | Cause and fix |
|---|---|
| `Could not find a production build` | Step 4 is missing |
| `Error: listen EADDRINUSE: address already in use 127.0.0.1:4317` | The port is taken. Use another one (below) |
| The page shows `acesso recusado` | Use exactly `127.0.0.1` or `localhost`, with the right port |

### Change the port and stop 🔌

```bash
PORT=4318 npm run start
```

Then open `http://127.0.0.1:4318`. To stop, go back to the server's terminal and press `Ctrl+C`.

To develop without building, there is `npm run dev`, at the same address.

## Use other folders 📁

None of this is needed to start: the dashboard already looks in the default folders of Claude Code and Codex. When you want other folders, open the file `config/observatory.json` in your editor and change the value of the field. To leave the project file alone, make a copy and point to it with `OBS_CONFIG=path/to/file.json` in front of the commands.

All accepted fields (`~` means your home folder):

- `claude_projects`: Claude Code sessions. Default: `~/.claude/projects`. If it does not exist: nothing is read, no error.
- `codex_roots`: list of Codex session folders. Default: `~/.codex/sessions` and `~/.codex/archived_sessions`. If it does not exist: nothing is read, no error.
- `factory_repos`: list of repositories with records from a factory (`factory/`, `cvg/`, `docs/adr/`). Accepts `[]`. Default: `[]`, no folder. If it does not exist: the folder is skipped, no error.
- `orca_bin`: Orca command. `null` turns it off. Default: `orca`. If it does not exist: reading goes on, and the Ingestion tab says that Orca is optional and was not found.
- `orca_dados`: Orca data folder, used only to notice changes. `null` turns it off. Default: `~/.orca`. If it does not exist: no change notice, and Orca is read again every 10 seconds.
- `nascimentos`: file that says which agent created which. `null` turns it off. Default: `~/.local/state/fabrica/nascimentos.jsonl`. If it does not exist: goes on without it.
- `codex_state`: Codex state file, used only by `npm run reconcile`. Default: off (`null`). If it does not exist: that comparison is not made.
- `default_project_filter`: is read and validated, but **nothing in the dashboard uses it today**. Accepts `[]`. Default: `[]`.
- `port`: is validated, but **does not change the port**. Use `PORT` for that. Default: `4317`.
- `timezone`: time zone of the dates. Only accepts `America/Sao_Paulo`. Default: `America/Sao_Paulo`. Any other value is an error.
- `max_body_bytes`: maximum size of the text stored in each record. Default: `32768`.
- `billing_override`: says whether a project is paid per use (`"api"`) or by subscription (`"subscription"`). E.g. `{ "loja-aurora": "api" }`. Default: `{}`. If it does not exist: an unknown project changes nothing.

Even with `factory_repos` empty, the dashboard looks for `factory/runs.jsonl` in the repositories where you used Claude Code and, with Orca on, in Orca's repositories.

## Declare your factories 🏭

The Factories tab reads a `factories.yaml` file. By default it lives in `~/fabrica/factories.yaml`; the `OBS_FACTORIES` variable points to another place. Example of a made-up store:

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

- `id`: lowercase letters, numbers and hyphen. `nome` and `repos` are required. `resumo` is optional.
- `repos` takes the **name** of the repository (the folder's name), not the path. A repository can belong to only one factory.
- Without the file, the screen warns `Não encontrei o arquivo factories.yaml.`; the factories found on disk still show, and the rest goes under "No factory".
- Above the cards, the Factory flow shows what is at each stage right now; click a stage to open its list. A stage with no source says "no data".
- The flow updates by itself every 5 s: each live task glows in the stage or arrow where it is, a lesson runs along the return arrow, and hovering (or tapping) a stage or arrow with activity opens a card with the tasks there. The passages come from `~/.local/state/fabrica/passagens.jsonl`, which the Factory writes; without that record, the place of a task opened before it is inferred, and the card says so.

The Factories tab also finds factories on disk by itself. It scans your home folder down to 3 levels. `OBS_FACTORY_ROOTS` lists the folders to scan instead, separated by `:`; empty turns the scan off. Hidden folders, `node_modules` and symbolic links are skipped. A project with `factory/factory.yaml` or `factory/runs.jsonl` appears on its own, and its `factory.yaml` can set `id`, `nome` and `resumo`:

```yaml
id: loja-aurora
nome: Loja Aurora
resumo: Store website and inventory.
```

- Without a `factory.yaml`, or with no valid `id` in it, the folder name gives the `id` (lowercase, without accents, other characters as hyphens). The screen warns about a `factory.yaml` with no valid `id`.
- A worktree is not counted: its main repository is. A copy with the same root commit and no `factory.yaml` joins the factory that has that commit. Two folders with their own `factory.yaml` and different `id`s are two factories.
- A folder without git, or without a commit, counts only with `factory.yaml`.
- The central list wins on `id` and `nome`.
- A project found only by the scan appears with no executions: `factory/runs.jsonl` is still read only from `factory_repos`, the Orca repositories and the Claude Code sessions' repositories.

## Queue slots 🎟️

The Kanban board says how many queue slots are taken and, for each free one, since when and why. The reason comes from the text log written by the program that runs the queue (not part of this project); the dashboard only reads it.

- `OBS_FILA`: path of the queue log. Default: `~/.local/state/professor/log/vaga-cheia.log`. Without the file, the reason shows as not recorded.
- `OBS_VAGAS`: number of slots, a whole number above zero. Default: `7`.

## Privacy 🔒

- 👀 **Read only.** The source files are opened to read, never to change.
- 🏠 **Only on your computer.** The server listens on `127.0.0.1`.
- 🙅 **No account and no telemetry.** The commands also turn off Next.js telemetry.
- 💾 **What is stored:** the `data/obs.db` database (change it with `OBS_DB`), readable only by your user. It keeps excerpts of conversations and tool calls, plus folder paths. `npm run reconcile` writes `data/reconcile.json`. `esperas.jsonl`, in the `OBS_AGILE` folder, keeps why each closed task took as long as it did (only numbers, times and fixed lists); `OBS_GRAVAR_ESPERAS=0` turns it off. `OBS_ESPERAS_CARGA` sets the machine load from which older tasks wait to be analysed (default `8`).
- 🧽 **Cleanup before saving:** known keys and tokens, passwords in URLs or in `password` fields, private keys, CPF (Brazilian tax ID) and card numbers are replaced with `[REDIGIDO:...]`.

The cleanup follows patterns and **is not a guarantee**. A secret in another format, a name or an email address can get through. Treat the `data/` folder as sensitive: do not send it or commit it.

### Before any deploy

⚠️ **Do not publish it as it is.** There is no authentication: anyone who can reach the port reads everything the dashboard shows. Listening on `127.0.0.1` and checking `Host` and `Origin` does not identify who is on the other side. Publishing requires, at the very least, authentication, an encrypted connection and a review of what the data exposes.

## Tests 🧪

| Command | What it proves | What it needs |
|---|---|---|
| `npm run typecheck` | The types check out | `npm ci` |
| `npm test` | Calculations, reading and server | `npm ci`; some tests use `python3` |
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

With no mismatch between the two readers, the command ends successfully. That does not confirm the dollar values. `externas` are comparisons with other records, which only go to the report.

## Get to know the screens

### What each tab answers

- 📊 **Dashboard**: what is happening now, and how did the period go? It shows the **Kanban board**, with one column for each task state.
- 🧭 **Agile**: how are the epics, the stories and the sprints going?
  - The tab opens on **Epics**. A button switches the view: **Epics**, **Board**, **Backlog**, **Timeline**, **Reports**, **How we work**, **Calendar** and **People**.
  - **People** keeps who does the work (name, role and optional contact) only on your computer. A story opened on the side accepts **subtasks** with name, due date, points, status and person; their points are not added to the story or the epic.
- 🏭 **Factories**: how much did each team of agents work and spend?
- 📋 **Tasks**: what was asked, what state is it in and what is waiting for me?
- 🚀 **Runs**: which agents ran and who called whom?
- 🧵 **Traces**: what did the agent do, step by step?
- 💰 **FinOps**: how much would this usage be worth, by model and by project?
- 🪙 **Tokenomics**: how many hours of one person are worth the hours of your team of agents, and how much does that person spend on tokens?

The three-dot button, at the end of the bar, holds the pages that do not fit in it:

- ⏰ **Performance**: did each task take the estimated time? If it ran over, where and why?
- 📥 **Ingestion**: were the files read? What was left out?
- 👥 **Agents**: who they are, how much they work and how much they cost?
- 🤖 **Bots**: which bots do we use, where, how, and what do they cost?
- 🧩 **Task Types**: how long, how much and how many tests does each task type take, and what falls outside the norm?
- 🔗 **Lineage**: where each table and column comes from, and how they connect.
- 👁️ **Vigia**: what Vigia did, analyzed and proposed in the period, with the orders it watched, the cost of the calls and the proposals.
- 🧪 **Simple Test**: ask a question through the current Factory flow and see the answer and timings.
- 🎓 **Factory School**: the lesson on how a request becomes a delivery and a lesson for the next task.

In the Simple Test, the **Full run** mode (the other is **Question**, the default) takes one word of 1 to 40 characters, with no spaces, through nine recorded steps: request, spec, automatic approval, plan, implementation, verification, evidence, simulated PR and simulated release. Nothing is opened or published. Two `claude-haiku-5-5` agents run without tools; time, tokens, calls and cost are measured, and what has no record shows as "no record". An HTML file is produced at the end. The history stays outside the repository, in `~/.local/state/agent-observatory/giro.jsonl`.

### Inside a task and a trace

**A task** opens with three tabs: **Architecture** (each agent in a card, and the lines show who called whom), **Spec** and **Conversation**. At the top is what is happening now.

![Each card is an agent, with model, state and value; the lines show who called whom. Tap to enlarge.](docs/img/arquitetura-en.png)

_Each card is an agent, with model, state and value; the lines show who called whom. Tap to enlarge._

**Comment on a task.** Under the list in **Conversation**, the **Your comment** field keeps your note in the panel, and it is still there after a reload. With **Notify the bot** checked (it starts checked), the panel also sends the note to the bot responsible for the task through Orca. Uncheck the box to keep one comment from notifying the bot. To turn it off for good, set `avisar_bot` to `false` in `config/observatory.json`. The panel notifies at most 10 times an hour; past that, the comment is still saved and the screen says it was not notified.

**Supervisor's draft.** `npm run rascunho -- <task number> <file or ->` saves a draft from the supervisor on the task. It reads the text from a file or from the standard input, never from an argument. A draft has at most 600 letters and needs at least one link `[name](address)`; only `http`, `https` or a path of this panel pass (anything else, such as `javascript:`, is refused, and on screen a link that does not pass shows as plain text). The draft waits in **Conversation** marked **Waiting for your OK**, with the buttons **Publish** and **Don't publish**. **Publish** puts the text in the conversation as the supervisor's message and notifies the bot responsible for the task with a short fixed message that does not include the draft's text; the 10-per-hour limit applies. **Don't publish** keeps the draft on hold and notifies no one. Nothing goes to Orca without your Publish.

**A trace** shows the request and the response at a glance. The rest sits behind buttons, such as **More details**, and the whole trace comes out in **Download JSON**.

![Each row is a step of the trace. Tap the image to enlarge.](docs/img/trace-en.png)

_Each row is a step of the trace. Tap the image to enlarge._

### Agile, FinOps and Tokenomics

![The Agile tab opens on the epics tree. Tap the image to enlarge.](docs/img/agile-en.png)

_The Agile tab opens on the epics tree. Tap the image to enlarge._

![On top, the period's value; below, day by day. Tap to enlarge.](docs/img/finops-en.png)

_On top, the period's value; below, day by day. Tap to enlarge._

FinOps shows the estimated value of the period, how much came from the subscription and how much was paid per use, and the day by day. Further down the same screen comes the split by model and by project. The **Download PDF** button prints that screen as the FinOps report, in portrait or landscape.

In FinOps (the Latest operations card) and in the Traces tab, the **Download CSV** button downloads every row of the chosen filter, data only, with no title, request or answer.

### Words that appear here

| Word | What it means |
|---|---|
| **Agent** | An AI program with a model that does a job for you |
| **Session** | One conversation of an agent, from start to end |
| **Factory** | A team of agents that works on the same repositories |
| **Epic** | A group of work stories, which appears in the Agile tab |
| **Sprint** | A work cycle of the Agile tab, with a start, an end and a review |
| **Trace** | The record, step by step, of what the agent did |
| **Token** | The piece of text that the model reads or writes, and that serves as a measure of usage |
| **Ingestion** | Reading the session files into the dashboard's database |
| **API equivalent** | What the usage would cost if paid through the API. It is an estimate |
| **Orca** | A separate program that organizes tasks and agents. It is optional |
| **SUPERVISOR, WORKER, JUDGE** | Who decides, who does the work and who evaluates |

The Ingestion tab shows the files read and the lines that were left out. The Dashboard warning counts only files that could not be read or that have an invalid usage record; ignored lines are not counted.

Tasks and the Kanban board depend on Orca. Without it, those areas have no tasks.

The dashboard switches language at the top of the screen (português, español, English) and, on the first visit, picks by the country of the time zone of the computer where it runs. The screens follow the chosen language. Terminal messages come out in Portuguese.

## Where each number comes from 📊

| Number | Source | Calculation |
|---|---|---|
| **API equivalent** | Session tokens and `config/prices.json` | Tokens of each type times the model's price on the date of the call, added up |
| **Tasks completed** | Orca | Tasks in the "Done" column in the period |
| **Agents** | Sessions read | How many worked in the period; each session counts once |
| **Agent time** | Start and end time of the sessions | Work of the agents in the factories and in No factory, added up. Agents that ran together count separately. What is left of the total is **open time only**, which costs nothing |
| **Accepted on 1st try** | `factory/runs.jsonl` | Steps accepted on the first try over the total of steps in the period |
| **By subscription** / **Pay as you go** | What the session records, or `billing_override` | Splits the equivalent by how it is paid |
| **Actual time** | Agent sessions and the Orca item history | From the start to completion, not counting the wait for the person responsible for the project |
| **Estimate, causes and lessons** | `~/.local/share/factory/desempenho.jsonl` (the `FABRICA_DESEMPENHO_DIR` variable points to another folder) | Estimated time, causes noted and lessons from the local Factory record |
| **Ingestion** | The reader itself | Files, lines read and lines ignored |

**Without this record, the Performance tab says: "There is no estimate log on this computer."** What was not recorded shows as "not recorded", never as zero.

**The dollar value is an estimate.** It answers "how much it would cost if paid through the API, at the prices in the table". It is not a charge or an invoice, and it can be very different from what you pay on a subscription.

When something is missing, the dashboard says so instead of showing zero. These texts come out in the language you chose:

- `cost not calculated` or `not calculated`: the model's price or the token count is missing. For a new model, add its line to `config/prices.json`.
- `partial (N without data)`: the sum left N calls out.
- `no data`: the source did not record it.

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
| `scripts/` | The `ingest`, `reconcile`, `horas` and `rascunho` commands |
| `src/server/` | Reading of the sources, database and calculations |
| `src/app/` | Pages and API addresses |
| `src/components/` | The screens |
| `src/i18n/` | The texts in other languages |
| `tests/` | Tests |

## How this dashboard was built 🏗️

It was built by a factory of agents: the SUPERVISOR decides what to do. The WORKERS write the code. An automatic check runs before each change goes in.

The factory follows this flow:

![Flow diagram: 1. Human: request. 2. Agents: spec; human gate 1 approves it. 3. Agents: plan, implementation, verification. 4. Gate: evidence (tests, judge, PR risk); human gate 2 decides the PR. 5. Release; what failed and what it cost goes back as skill and pipeline fixes.](docs/img/arquitetura-fluxo-en.svg)

1. Human: request.
2. Agents: spec; human gate 1 approves it.
3. Agents: plan, implementation, verification.
4. Gate: evidence (tests, judge, PR risk); human gate 2 decides the PR.
5. Release; what failed and what it cost goes back as skill and pipeline fixes.

_Based on material by Luan Moreno._

**<!-- horas -->1,476.05<!-- /horas --> hours** of agent work, up to version <!-- versao -->0.7.246<!-- /versao --> (<!-- data -->2026-12-31<!-- /data -->).

How it is counted: the work of each agent of this factory, that is, the stretches with a usage signal, all added up; a wait of more than 10 min with no signal is left out. Agents that ran together each count, so the total is higher than the hours on the clock. The rule that decides whether an agent belongs to this factory is the same as in the Factories tab (the caller's factory comes first; without it, the repository's). These are not people's hours. It updates on its own with each new version (`npm run horas`).

Version history: [CHANGELOG.md](CHANGELOG.md).

## Next versions 🔭

- 💸 **Cost of the conversations between agents**: a point to improve in future versions.

## Roadmap

### In progress

Open work; part of it is paused for now.

- Factory installable from the repository: prove it on a clean computer, with a real pull request, and fix the tests that still fail
- Kanban board: adjustments to the cards and the Agents tab, and a compact header for the columns
- Live Factory flow, showing each task's movement
- Instant opening of each task's detail
- Board capacity and live machine usage
- Viewing traces and spans
- Hours and costs split by source
- Tokenomics easier to read and cross-checked
- Indicators with metadata and sources, and agents identified in the lists
- Factory cheaper and with fewer errors: reject early what would fail at the end, a SUPERVISOR that only coordinates, WORKERS without a queue, specialists, and a cost ceiling

### Next steps

- Rewrite in Rust
- RAG module
- Cloud database and connection to data platforms
- Model choice also across Codex and Antigravity
- Dashboard fully checked in PT-BR, EN-US and ES-ES
- Full test coverage, function documentation, and table governance
- Agile area: story pages, delivery indicators, Project Manager role, and a view by epic
- Analysis of task duration, waiting times, and estimates
- Comparison between a team and operations with Factories
- Better Vigia alerts and a JUDGE card showing what changed in each round
- Factory School lesson and the Factory version history
- Knowledge graph (Second Brain), the last step of Factory Engineering: not to be confused with the panel's charts and animations

## Questions

- **The dashboard opened with zeros. Did I break something?** No. Your sessions may be from before the current week. Click **Month** or **6 months**.
- **The build showed many warnings. Is that normal?** Yes. Warnings such as `warnings` and `deprecated` are expected. What counts is `Compiled successfully`.
- **`EADDRINUSE` appeared, port busy.** Use another port: `PORT=4318 npm run start`, and open `http://127.0.0.1:4318`.
- **A value came out as `cost not calculated`.** The price of that model is missing. Add its line to `config/prices.json`.

## First task in an ADE

Install an ADE (Orca on Windows, Super Engineering on Mac, or another), sign in with AI licenses you already hold, and clone this repository inside the ADE. Claude Code, Codex and Antigravity were used for this project; the dashboard collects Claude Code and Codex sessions.

Create a Software Engineering Technical Lead bot and ask it to study the repository, summarize its potential and suggest improvements, such as a RAG module. Ask the bot to verify the project’s Node SQLite support, then start the dashboard once with the command below; SQLite is built into Node unless the project says otherwise. WSL2 with Ubuntu 22.04 is recommended. Open localhost:4317 or your chosen port, then create Factories.

```bash
bash factory-toolkit/engines/task-spec/3.8.0/bin/taskspec demo
npm ci
npm run onboarding
npm run dev
```

You answer the `npm run onboarding` question yourself: type `s`. The bot does not answer it for you.

The package includes an MIT license for original content, 122/122 lessons and 444 of 522 agents; 78 were excluded during curation. Provenance and third-party licenses are in `factory-toolkit/ORIGEM.md` and `LICENCAS-DE-TERCEIROS.md`. Task-spec 3.8.0 is bundled at `factory-toolkit/engines/task-spec/3.8.0/`; its executable is `bin/taskspec`. The agent inventory is `factory-toolkit/agentes/INVENTARIO.md`; CVG is included as a versioned snapshot. Bash, Python 3, Git and ShellCheck are explicit workflow tools. This Factory is a prototype: lessons came from specific requests and were refined during runs. Sometimes the SUPERVISOR worked without a specialist. Fictional example only: estimated cost US$ 9.87 versus fictional actual result US$ 12.34; neither number is measured project data.

## Public Factory toolkit

Install the Factory with one command. It checks the required programs, copies the kit to `FACTORY_DIR` (default `$HOME/fabrica`), links the skills into `$HOME/.claude/skills` and keeps a dated copy of anything it replaces; running it again is safe. The Python used is `FABRICA_PY` (default `python3`). The second command tries it in an empty, throwaway home.

```bash
bash factory-toolkit/instala.sh
```

```bash
env -u XDG_CONFIG_HOME HOME="$(mktemp -d)" bash factory-toolkit/instala.sh
```

The installer also turns on two Claude Code `PreToolUse` hooks in `$HOME/.claude/settings.json`: only specialist agents can be started, and workers outside the model and effort table are refused. A session inside a bot folder (`$HOME/.orca/bots`) cannot start workers directly, in any folder. It adds to what is there, keeps a dated copy first and does not add them twice. `FACTORY_PASTAS` (folders separated by `:`) limits the worker lock to those folders; `FACTORY_SEM_TRAVAS=1` skips both hooks. It warns, without stopping, if `gh`, `claude` or `orca` are missing. To list your factories, copy `factories.example.yaml` to `factories.yaml` in the installed folder.

### The two user services

The installer always writes, enables and starts two systemd user services. A service with the same name and other content is copied first; running it again does not duplicate. It only says `ligado` (on) after checking `is-active` and `is-enabled`, and only starts or stops what systemd reads from the file it wrote, so a throwaway home does not touch a real service.

- `factory-vigia` (the Vigia) watches the tasks in progress and sends an order to the SUPERVISOR when a step takes too long. It only acts while switched on in the dashboard. It needs PyYAML in `FABRICA_PY` and your `factories.yaml`.
- `factory-para-worker` (the worker lock) checks the WORKERs in Orca every 15 s and **STOPS** (`worker-stop`) an irregular one: Opus, Sonnet outside `low` to `high`, or a request without a specialist. It only looks at registered SUPERVISORs of the bots named in `FABRICA_BOTS` (default `Bot Professor`); to name yours, run `systemctl --user edit factory-para-worker`, write `[Service]` and `Environment="FABRICA_BOTS=My bot"`, then restart it.
- Model usage: none for the lock. The Vigia calls `claude -p --model haiku --safe-mode` only while switched on, and only to judge a test running for more than 2 min with changed files (effort `low`, one step up when the same case returns). To run it without a model: `systemctl --user edit factory-vigia`, write `[Service]` and `Environment=FABRICA_VIGIA_SEM_MODELO=1`, then restart it.
- Without user systemd (Mac, WSL without systemd) the install finishes, warns that the services are not on and prints the command to run each one by hand.
- `loginctl enable-linger` is what keeps them running after you log out. The installer does not turn it on.

To see their state, and to stop and remove both (running the installer again turns them on again):

```bash
python3 ~/fabrica/bin/servicos.py estado
python3 ~/fabrica/bin/servicos.py desliga
```

Not proven by this install: turning the two services on in a real systemd, bots, the queue, automations, Teste Simples and an example task run by real agents. The kit ships the Factory's own Converge in `.agents` (the installer prints `CVG_HOME`) and the index of the 444 public agents. In an empty home, `cvg init`, `cvg loop --help` and five engine test suites passed; a real `cvg bind` or `cvg loop` run is not proven.

### Daily update

One command turns this computer's daily routine on and another turns it off (a user systemd timer; without systemd, one crontab line):

```bash
bash factory-toolkit/atualiza.sh liga
```

```bash
bash factory-toolkit/atualiza.sh desliga
```

Each day it moves this clone to `main` by fast-forward only, runs `npm ci` if `package-lock.json` changed and prepares the destination (`FACTORY_DIR` or `$HOME/fabrica`) for Claude Code and, when Codex is present, for Codex. A destination that is a Git clone only moves by fast-forward and gets the missing skill links, without replacing existing ones. A folder with local changes, on another branch, diverged or a worktree is left alone. The reason goes to `~/.local/state/agent-observatory/atualiza.log`, one line per run.

**Whoever merges into `main` gets to run code on every machine with the routine on.**

Engines and licenses: `factory-toolkit/engines/`. Templates: `factory-toolkit/templates/`. Provenance: `factory-toolkit/ORIGEM.md`.
