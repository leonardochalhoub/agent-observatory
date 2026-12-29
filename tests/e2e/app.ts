// Apoio dos e2e: fixtures em diretório temporário, servidor de produção (`npm run build` antes) e leitura do DOM do CONTRACT.
// Não reusa tests/integration/server.ts: ele importa o vitest, que não carrega dentro do Playwright.
import { type ChildProcess, spawn } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page, test as base } from "@playwright/test";
import { makeFixtures } from "../fixtures/make";

export { expect };

/** Resposta de `/api/runs` para uma lista sintética: sem `limit` é a lista inteira; com `id`, só essa execução; com `limit`, a página do servidor (busca, "só com workers", ordem por data e contagens). */
export function respostaDeLista(url: string, body: any, runs: any[]) {
  const p = new URL(url).searchParams;
  if (!p.has("limit")) return { ...body, runs };
  // F5e: a execução aberta pede só a sua (?id=N&limit=1), no mesmo formato de uma página
  if (p.has("id")) {
    const achada = runs.filter((r) => String(r.id) === p.get("id"));
    return { runs: achada.slice(0, Number(p.get("limit"))), count: achada.length, all: runs.length };
  }
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const q = fold((p.get("q") ?? "").trim());
  const at = (r: any) => Date.parse(r.startedAt ?? "") || 0;
  const achadas = [...runs]
    .sort((a, b) => at(b) - at(a))
    .filter((r) => (p.get("workers") !== "1" || r.workers > 0) && (!q || [r.label, r.repo, r.branch, r.taskId].some((v) => v && fold(v).includes(q))));
  return { runs: achadas.slice(0, Number(p.get("limit"))), count: achadas.length, all: runs.length };
}
export const REPO = fileURLToPath(new URL("../../", import.meta.url));
export const expected: any = JSON.parse(readFileSync(join(REPO, "tests/fixtures/expected.json"), "utf8"));
export const S = expected.sessions;
export const SUB = expected.subtrees.nodes;

export interface StartOpts {
  /** altera a cópia das fixtures antes de o servidor subir */
  prepare?: (dir: string) => void;
  env?: Record<string, string | undefined>;
  /** chamadas esperadas depois da ingestão inicial */
  calls?: number;
  /** sobe por `npm run start` em vez do binário do next */
  npm?: boolean;
}
export interface App {
  dir: string;
  port: number;
  origin: string;
  url: (path: string) => string;
  runId: (externalId: string) => number;
  json: (path: string) => Promise<any>;
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const s = createServer();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
  });

export const test = base.extend<{ start: (o?: StartOpts) => Promise<App> }>({
  start: async ({}, use, testInfo) => {
    testInfo.setTimeout(240_000);
    const temps: string[] = [];
    const procs: ChildProcess[] = [];
    // F15b: a porta solta por freePort pode ser tomada antes do `next start` (EADDRINUSE); repete com outra porta, até 3 vezes
    const lancar = async (opts: StartOpts = {}): Promise<App> => {
      const tmp = mkdtempSync(join(tmpdir(), "obs-e2e-"));
      temps.push(tmp);
      // F61: a pasta de escrita da Agile é sempre a temporária desta rodada, nunca a do dono
      const agile = join(tmp, "agile");
      mkdirSync(agile, { recursive: true });
      // o Vigia (F297) também lê a pasta do dono por padrão: a de cada rodada é uma pasta que não existe, e o teste põe a sua por `env`
      const vigia = join(tmp, "vigia");
      const { configPath, dir } = makeFixtures(join(tmp, "fx"));
      opts.prepare?.(dir);
      // F330: o registro da fila também é do computador de quem roda; `fila.log` da pasta temporária não existe
      const port = await freePort();
      const cfg = join(tmp, "observatory.json");
      writeFileSync(cfg, JSON.stringify({ ...JSON.parse(readFileSync(configPath, "utf8")), port }));
      const env: any = {
        ...process.env, NODE_ENV: "production", TZ: "UTC", NEXT_TELEMETRY_DISABLED: "1", PORT: String(port),
        OBS_CONFIG: cfg, OBS_DB: join(tmp, "obs.db"), OBS_FACTORIES: join(tmp, "factories.yaml"), OBS_AGILE: agile, OBS_NOW: expected.periods.now, FABRICA_VIGIA_DIR: vigia, OBS_FILA: join(tmp, "fila.log"), OBS_VAGAS: undefined, OBS_AGENTES: join(tmp, "sem-catalogo.jsonl"), ...opts.env,
      };
      for (const k of Object.keys(env)) if (env[k] === undefined) delete env[k];
      const [cmd, args] = opts.npm
        ? ["npm", ["run", "start"]]
        : [join(REPO, "node_modules/.bin/next"), ["start", "-H", "127.0.0.1", "-p", String(port)]];
      const child = spawn(cmd as string, args as string[], { cwd: REPO, env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
      procs.push(child);
      let logs = "";
      child.stdout!.on("data", (c) => (logs += c));
      child.stderr!.on("data", (c) => (logs += c));

      const origin = `http://127.0.0.1:${port}`;
      const json = async (path: string) => {
        const r = await fetch(origin + path);
        if (!r.ok) throw new Error(`${path} respondeu ${r.status}\n${logs}`);
        return r.json() as Promise<any>;
      };
      const calls = opts.calls ?? expected.totals.calls;
      let runs: any[] = [];
      let last = "";
      await expect
        .poll(async () => {
          if (child.exitCode !== null) throw new Error(`servidor saiu (rodou "npm run build"?)\n${logs}`);
          try {
            const body = await json("/api/runs");
            const now = JSON.stringify(body);
            const stable = now === last && body.total.calls >= calls;
            last = now;
            runs = body.runs;
            return stable;
          } catch {
            return false;
          }
        }, { timeout: 90_000, intervals: [700], message: "servidor não ficou pronto" })
        .toBe(true);
      return {
        dir, port, origin, json,
        url: (path: string) => origin + path,
        runId: (externalId: string) => {
          const r = runs.find((x) => x.externalId === externalId);
          if (!r) throw new Error(`execução ${externalId} não está em /api/runs`);
          return r.id;
        },
      };
    };
    await use(async (opts = {}) => {
      for (let i = 0; ; i++) {
        try {
          return await lancar(opts);
        } catch (e) {
          if (i >= 2 || !/EADDRINUSE/.test(String(e))) throw e;
        }
      }
    });
    for (const child of procs) {
      const exited = child.exitCode !== null ? Promise.resolve() : new Promise((r) => child.once("close", r));
      const kill = (s: NodeJS.Signals) => {
        try {
          process.kill(-child.pid!, s);
        } catch {
          /* já saiu */
        }
      };
      kill("SIGTERM");
      const hard = setTimeout(() => kill("SIGKILL"), 5_000);
      await exited;
      clearTimeout(hard);
    }
    for (const t of temps) rmSync(t, { recursive: true, force: true });
  },
});

// ---------- fixtures extras ----------

export function writeRows(path: string, rows: unknown[]) {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, rows.map((r) => JSON.stringify(r) + "\n").join(""));
}
export const asstRow = (session: string, ts: string | null, id: string, output: number, model = "claude-sonnet-5-5", content?: any[]) => ({
  type: "assistant", uuid: `${session}-${id}`, sessionId: session, cwd: `/home/fake/${session}`, gitBranch: "main",
  ...(ts ? { timestamp: ts } : {}),
  message: {
    id, type: "message", role: "assistant", model, content: content ?? [{ type: "text", text: `ok ${id}` }],
    usage: { input_tokens: 0, output_tokens: output, cache_creation_input_tokens: 0, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 }, cache_read_input_tokens: 0 },
  },
});

// ---------- DOM ----------

export const node = (page: Page, externalId: string) => page.locator(`[data-testid="node"][data-external-id="${externalId}"]`);

export async function openRun(page: Page, app: App, root: string) {
  await page.goto(app.url(`/?run=${app.runId(root)}`));
  await page.getByTestId("tab-arquitetura").click();
  // abaixo de 900 px a execução abre como árvore: o grafo abre pelo botão
  if ((page.viewportSize()?.width ?? 1280) < 900) await page.getByRole("button", { name: "Abrir o grafo", exact: true }).click();
  await expect(page.getByTestId("graph")).toBeVisible();
  await expect(node(page, root)).toBeVisible();
}

/** F9a: os workers abrem um a um no contêiner "N workers" (aberto); quem testa o grupo recolhido fecha o contêiner antes */
export async function recolher(page: Page) {
  const abrir = page.getByRole("button", { name: "Abrir o grafo", exact: true });
  if ((await abrir.isVisible()) && !(await page.getByTestId("graph").isVisible())) await abrir.click();
  const abertos = page.locator('[data-testid="workers-toggle"][aria-expanded="true"]');
  await page.getByTestId("graph").waitFor();
  const mais = page.locator('.barra-mais[aria-expanded="false"]').first();
  if ((await abertos.count()) > 0 && (await mais.isVisible())) await mais.click();
  for (let i = 0; i < 5 && (await abertos.count()) > 0; i++) await abertos.first().click();
}

/** mais de 4 irmãos abrem recolhidos num grupo: o clique no nó abre a lista no painel de detalhe */
export async function abrirGrupo(page: Page, texto?: RegExp) {
  await recolher(page);
  const grupos = page.getByTestId("node-group");
  const alvo = texto ? grupos.filter({ hasText: texto }) : grupos.first();
  await expect(alvo).toBeAttached();
  // tela estreita: o grafo fica fechado (sem foco) até o botão
  const botao = page.getByRole("button", { name: "Abrir o grafo", exact: true });
  if ((await botao.isVisible()) && !(await page.getByTestId("graph").isVisible())) await botao.click();
  await alvo.click();
  await expect(page.getByTestId("grupo-lista")).toBeVisible();
}

/** abre o grupo e, nele, a linha do agente: o painel passa a ser o do agente */
export async function abrirDoGrupo(page: Page, externalId: string) {
  await page.keyboard.press("Escape");
  await abrirGrupo(page);
  await page.locator(`[data-testid="grupo-linha"][data-external-id="${externalId}"] button`).click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
}

export async function openCard(page: Page, target: Locator) {
  // o cartão é uma seção do painel de detalhe: Esc fecha o painel, o clique no nó o abre
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("agent-card")).toBeHidden();
  await target.click();
  const card = page.getByTestId("agent-card");
  await expect(card).toBeVisible();
  return card;
}

/** Abre /finops e os dois blocos que nascem recolhidos ("Mais números" e "Qualidade do dado"): quase todo teste lê o que há neles. */
export async function openFinops(page: Page, app: App) {
  await page.goto(app.url("/finops"));
  await expect(page.getByTestId("finops-total")).toBeVisible();
  await expect(page.getByTestId("period-label")).toBeVisible();
  for (const id of ["finops-mais-numeros", "finops-avisos"]) {
    const fechado = page.locator(`details[data-testid="${id}"]:not([open])`);
    if (await fechado.count()) await fechado.locator("> summary").click();
  }
}

export async function setProject(page: Page, project: string) {
  const field = page.getByTestId("finops-project");
  if ((await field.evaluate((e) => e.tagName)) === "SELECT") await field.selectOption(project);
  else {
    await field.fill(project);
    await field.press("Enter");
  }
}

/** O painel Personalizado (De e Até): abre se estiver fechado. A barra antiga de De e Até saiu da faixa (periodo-finops-tokenomics). */
export async function painelPersonalizado(page: Page) {
  const painel = page.getByRole("dialog", { name: "Personalizado", exact: true });
  if (!(await painel.isVisible())) await page.getByTestId("periodo-intervalo").click();
  return painel;
}

/** Intervalo pelo painel Personalizado (dd/mm/aaaa). */
export async function setRange(page: Page, from: string, to: string) {
  const br = (iso: string) => iso.split("-").reverse().join("/");
  const painel = await painelPersonalizado(page);
  await painel.getByLabel("De", { exact: true }).fill(br(from));
  await painel.getByLabel("Até", { exact: true }).fill(br(to));
  await painel.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(painel).toHaveCount(0);
}

// ---------- valores (pt-BR, São Paulo) calculados do gabarito ----------

export const int = (n: number) => n.toLocaleString("pt-BR");

export function dateTime(iso: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
}

/** "1 min 55 s", "2 h 03 min", "9 s" (segundos zerados podem ser omitidos): o texto do elemento é SÓ a duração. */
export function duration(from: string, to: string): RegExp {
  const total = (Date.parse(to) - Date.parse(from)) / 1000;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const body = h ? `${h} h ${String(m).padStart(2, "0")} min` : m ? `${m} min${s ? ` 0?${s} s` : "( 00? s)?"}` : `${s} s`;
  return new RegExp(`^\\s*${body.replaceAll(" ", "\\s")}\\s*$`);
}

/** CONTRACT: 2 casas; abaixo de 1 centavo (e acima de zero), 2 algarismos significativos, sem zeros à direita, mínimo 2 casas. */
export function usd(nano: number) {
  const v = nano / 1e9;
  const r = Number(v.toPrecision(2));
  const casas = v > 0 && r < 0.01 ? -Math.floor(Math.log10(r)) + 1 : 2;
  return `≈ US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: casas })}`;
}

/** O(s) elemento(s) data-metric de um escopo (ele mesmo ou descendentes): o texto de cada um é só o valor. */
export const metric = (scope: Locator) => scope.locator("xpath=descendant-or-self::*[@data-metric]");
const SUFFIX = "(\\s\\(?parcial\\s\\(\\d+\\ssem\\sdado\\)\\)?)?";
/** Expressão ancorada: o valor exato, com no máximo a marca de parcial. */
export const exact = (value: string) =>
  new RegExp(`^\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll(" ", "\\s")}${SUFFIX}\\s*$`);

/**
 * Texto que o usuário vê INTEIRO: pintado, sem reticências nem corte (scrollWidth <= clientWidth até o card)
 * e com os dois lados do retângulo pintados pelo próprio elemento. `cut` traz os trechos que falham.
 */
export const inspect = (target: Locator) =>
  target.evaluate((root) => {
    const card = root.closest('[data-testid="node"], [data-testid="agent-card"]');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let shown = "";
    const cut: string[] = [];
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.textContent!.trim()) {
        shown += t.textContent;
        continue;
      }
      const el = t.parentElement!;
      const css = getComputedStyle(el);
      let ok = el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && parseFloat(css.fontSize) >= 8 &&
        !/^transparent$|rgba\([^)]*,\s*0\)$|\/\s*0\)$/.test(css.color);
      for (let a: Element | null = el; a; a = a.parentElement) {
        const s = getComputedStyle(a);
        // o próprio card pode ter alças para fora: só conta se ele cortar
        if (s.textOverflow === "ellipsis" || ((a !== card || s.overflowX !== "visible") && a.clientWidth > 0 && a.scrollWidth > a.clientWidth)) ok = false;
        if (a === (card ?? root)) break;
      }
      const range = document.createRange();
      range.selectNodeContents(t);
      const painted = () => {
        const rects = [...range.getClientRects()];
        return rects.length > 0 && rects.every((r) => r.width > 1 && r.height > 1 && [r.left + 1, r.right - 1].every((x) => {
          const before = el.style.pointerEvents;
          el.style.pointerEvents = "auto";
          const hit = document.elementFromPoint(x, r.top + r.height / 2);
          el.style.pointerEvents = before;
          return !!hit && el.contains(hit);
        }));
      };
      if (ok && !painted()) {
        el.scrollIntoView({ block: "center", inline: "nearest" });
        ok = painted();
      }
      if (ok) shown += t.textContent;
      else cut.push(t.textContent!);
    }
    return { shown: shown.replace(/\s+/g, " "), cut };
  });

/** Todo número (ou "sem dado") do alvo está inteiro na tela. */
export async function painted(target: Locator, label = "") {
  await expect(target, label).toBeVisible();
  await expect.poll(async () => (await inspect(target)).cut.filter((t) => /\d|sem dado/.test(t)), { message: `inteiro na tela: ${label}` }).toEqual([]);
}

export async function expectUsd(target: Locator, nano: number, timeout = 10_000) {
  const money = metric(target).filter({ hasText: /US\$/ });
  const until = Date.now() + timeout;
  await expect(money).toHaveCount(1, { timeout });
  await expect(money).toHaveText(exact(usd(nano)), { timeout: Math.max(1, until - Date.now()) });
  await painted(money, usd(nano));
}

/**
 * Varredura de texto de um escopo (roda no navegador, via locator.evaluate): innerText, svg text/title,
 * title, aria-*, alt, placeholder, value atual de campos e conteúdo de ::before/::after. `skip` isenta esses elementos.
 */
export const screenText = (root: Element, skip?: string) => {
  const hidden = skip ? [...root.querySelectorAll<HTMLElement>(skip)].map((e) => [e, e.style.display] as const) : [];
  for (const [e] of hidden) e.style.display = "none";
  const out = [(root as HTMLElement).innerText];
  for (const e of [root, ...root.querySelectorAll("*")]) {
    if (skip && e.closest(skip)) continue;
    if (e.matches("svg text, svg title")) out.push(e.textContent ?? "");
    for (const a of ["title", "aria-label", "aria-description", "aria-valuetext", "aria-roledescription", "alt", "placeholder"]) out.push(e.getAttribute(a) ?? "");
    // value atual (propriedade, não atributo): não entra no innerText
    if (e instanceof HTMLInputElement && e.type !== "hidden") out.push(e.value);
    if (e instanceof HTMLTextAreaElement) out.push(e.value);
    if (e instanceof HTMLSelectElement) out.push(...[...e.selectedOptions].map((o) => o.label));
    for (const pseudo of ["::before", "::after"]) {
      const content = getComputedStyle(e, pseudo).content;
      if (content !== "none" && content !== "normal") out.push(content.replace(/^"(.*)"$/s, "$1"));
    }
  }
  for (const [e, d] of hidden) e.style.display = d;
  return out.filter(Boolean).join("\n");
};

/**
 * Nenhum campo de texto exibe dígito fora de data-metric (só date e o filtro de projeto, um nome, são campos legítimos),
 * nem há onde esconder número da varredura: canvas, frame, shadow root ou counter() de CSS.
 */
export async function noDigitFields(scope: Locator, label: string) {
  const bad = await scope.evaluate((root) =>
    [root, ...root.querySelectorAll("*")].flatMap((e) => {
      if (e.matches("canvas, iframe, object, embed") || e.shadowRoot) return [e.localName];
      if (["::before", "::after", "::marker"].some((p) => /counters?\(/.test(getComputedStyle(e, p).content))) return [`counter em ${e.localName}`];
      if (e.closest('[data-metric], [data-testid="finops-project"]') || !e.checkVisibility()) return [];
      const text = e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && !["date", "hidden", "checkbox", "radio"].includes(e.type))
        ? e.value
        : e.matches('[contenteditable]:not([contenteditable="false"])') ? e.textContent! : "";
      return /\p{N}/u.test(text) ? [`${e.localName}: ${text}`] : [];
    }));
  expect(bad, `${label}: número em campo de texto`).toEqual([]);
}

export const numbers = (text: string) =>
  text.replace(/parcial\s*\(\d+[^)]*sem dado\)|\(\d+[^)]*sem dado\)/gi, "").match(/\d+(?:\.\d{3})*(?:,\d+)?/g) ?? [];

export const field = (scope: Locator, name: string) => scope.locator(`[data-field="${name}"]`);

/**
 * Campo ausente: cada data-field é (ou tem) exatamente um data-metric, que diz "sem dado", e a linha inteira
 * (texto, atributos, pseudo-elementos, values), tirado o rótulo, não tem número nenhum.
 */
export async function expectAbsent(row: Locator, label: string) {
  await expect(row.first(), label).toBeVisible();
  for (const one of await row.all()) {
    await expect(one.locator("[data-field]"), `${label}: data-field aninhado`).toHaveCount(0);
    const m = metric(one);
    await expect(m, label).toHaveCount(1);
    await expect(m, label).toHaveText(/^\s*sem dado\s*$/);
    await painted(m, label);
    await noDigitFields(one, label);
    let text = await one.evaluate(screenText);
    // os únicos dígitos que um rótulo tem: a validade da escrita de cache
    if ((await one.getAttribute("data-field"))?.startsWith("cache_write"))
      text = text.replace(/(?<![\p{N}.,])(5[\s\u00a0]?min|1[\s\u00a0]?h)(?![\p{L}\p{N}])/gu, " ");
    expect(text.match(/.{0,20}\p{N}.{0,20}/gu), `${label}: número na linha sem dado`).toBeNull();
  }
}

/** O valor de tokens de uma linha data-field (o data-metric sem "US$"; a linha pode trazer também o equivalente da categoria). */
export async function expectTokens(row: Locator, value: number, label: string) {
  const m = metric(row).filter({ hasNotText: /US\$|sem dado/ });
  await expect(m, label).toHaveCount(1);
  await expect(m, label).toHaveText(exact(int(value)));
  await painted(m, label);
}

/** Confere as nove linhas de uma coluna do cartão contra um Metric do gabarito. */
export async function expectColumn(column: Locator, m: any, label: string) {
  await expect(column, label).toBeVisible();
  // o cabeçalho visível dentro da coluna (e o nome acessível dela) é o dela, e as linhas ficam dentro da coluna
  const own = (await column.getAttribute("data-testid")) === "card-own";
  const [title, other] = own ? ["Só este agente", "Com os filhos"] : ["Com os filhos", "Só este agente"];
  await expect(column, label).toHaveAccessibleName(title!);
  await expect(column.getByText(title!, { exact: true }), label).toBeVisible();
  await painted(column.getByText(title!, { exact: true }), label);
  await expect(column, label).not.toContainText(other!);
  await expect
    .poll(() => column.evaluate((c) => {
      const box = c.getBoundingClientRect();
      return [...c.querySelectorAll("[data-field]")].filter((f) => {
        const r = f.getBoundingClientRect();
        return r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1;
      }).map((f) => f.getAttribute("data-field"));
    }), { message: `${label}: linha fora da coluna` })
    .toEqual([]);
  const rows: [string, number | null][] = [
    ["input", m.tokens.input], ["output", m.tokens.output],
    ["cache_write", m.tokens.cacheWriteShort === null ? null : m.tokens.cacheWriteShort + m.tokens.cacheWriteLong],
    ["cache_read", m.tokens.cacheRead], ["total", m.tokens.total],
  ];
  for (const [name, value] of rows) {
    await expect(field(column, name), `${label}.${name}`).toBeVisible();
    if (value === null) {
      await expectAbsent(field(column, name), `${label}.${name}`);
    } else await expectTokens(field(column, name), value, `${label}.${name}`);
  }
  const money = field(column, "usd");
  await expect(money, `${label}.usd`).toBeVisible();
  if (m.nanoUsd === null) {
    await expectAbsent(money, `${label}.usd`);
  } else {
    await expectUsd(money, m.nanoUsd);
    if (m.missing) await expect(money, `${label}.usd`).toContainText(`parcial (${m.missing} sem dado)`);
    else await expect(money, `${label}.usd`).not.toContainText(/parcial|sem dado/i);
  }
  await expect(metric(field(column, "inicio")), `${label}.inicio`).toHaveText(exact(dateTime(m.startedAt)));
  await expect(metric(field(column, "fim")), `${label}.fim`).toHaveText(exact(dateTime(m.endedAt)));
  await expect(metric(field(column, "duracao")), `${label}.duracao`).toHaveText(duration(m.startedAt, m.endedAt));
  for (const name of ["inicio", "fim", "duracao"]) await painted(metric(field(column, name)), `${label}.${name}`);
}

/** O painel (role="tabpanel") que a aba já selecionada controla por aria-controls. */
export async function panelOf(page: Page, tab: string) {
  const button = page.getByTestId(tab);
  await expect(button).toHaveAttribute("aria-selected", "true");
  const id = await button.getAttribute("aria-controls");
  expect(id, `${tab}: aria-controls`).toBeTruthy();
  const panel = page.locator(`[id="${id}"]`);
  await expect(panel).toBeVisible();
  await expect(panel).toHaveRole("tabpanel");
  return panel;
}

export async function openDetailTab(page: Page, tab: string) {
  await page.getByTestId(`detail-tab-${tab}`).click();
  return panelOf(page, `detail-tab-${tab}`);
}

/** Arestas do grafo como "de>para:tipo" (externalId). */
export const edges = (page: Page) =>
  page.locator('[data-testid="edge"]').evaluateAll((els) => els.map((e) => `${e.getAttribute("data-from")}>${e.getAttribute("data-to")}:${e.getAttribute("data-kind")}`).sort());
export const edgesFrom = (...froms: string[]) =>
  expected.edges.filter((e: any) => froms.includes(e.from)).map((e: any) => `${e.from}>${e.to}:${e.kind}`).sort();

// ---------- ponta do traço, por pixels ----------

/**
 * Prova a ponta de um traço SVG pelo que está pintado: tirar o marker-end muda, na extremidade de destino, uma área
 * em forma de seta (mais larga atrás do ápice, simétrica na direção final do traço, ápice a <= 3 px da extremidade); na origem, tirar os marcadores
 * não muda nada. A ponta é medida com tudo visível; a medida com os outros traços ocultos serve só de referência:
 * o visível tem de ter >= 80% dessa área. Devolve o defeito ou null.
 */
export async function tipDefect(path: Locator): Promise<string | null> {
  const page = path.page();
  await page.mouse.move(0, 0);
  const { from, to, back } = await path.evaluate((el) => {
    const p = el as SVGGeometryElement;
    p.scrollIntoView({ block: "nearest", inline: "nearest" });
    const length = p.getTotalLength();
    const [from, to, back] = [0, length, Math.max(0, length - 2)].map((at) => {
      const q = p.getPointAtLength(at).matrixTransform(p.getScreenCTM()!);
      return { x: q.x, y: q.y };
    });
    return { from: from!, to: to!, back: back! };
  });
  const own = await path.getAttribute("style");
  // meio lado do recorte: nunca alcança a outra extremidade
  const half = Math.max(8, Math.min(24, Math.floor(Math.hypot(to.x - from.x, to.y - from.y) / 2) - 1));
  /** pixels (relativos ao ponto) que mudam ao tirar os marcadores dados; restaura o estilo */
  const changed = async (at: { x: number; y: number }, markers: string[]) => {
    const clip = { x: Math.round(at.x) - half, y: Math.round(at.y) - half, width: 2 * half, height: 2 * half };
    const shot = async () => (await page.screenshot({ clip, animations: "disabled", scale: "css" })).toString("base64");
    const before = await shot();
    await path.evaluate((el, names) => names.forEach((n) => (el as SVGElement).style.setProperty(n, "none", "important")), markers);
    const after = await shot();
    await path.evaluate((el, style) => (style === null ? el.removeAttribute("style") : el.setAttribute("style", style)), own);
    const pixels = await page.evaluate(async (pngs) => {
      const [a, b] = await Promise.all(pngs.map(async (png) => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: "image/png" }));
        const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
        ctx.drawImage(bitmap, 0, 0);
        return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      }));
      const out: [number, number][] = [];
      // diferença abaixo disso não se vê
      for (let i = 0; i < a!.data.length; i += 4)
        if ([0, 1, 2].some((k) => Math.abs(a!.data[i + k]! - b!.data[i + k]!) > 24)) out.push([(i / 4) % a!.width, Math.floor(i / 4 / a!.width)]);
      return out;
    }, [before, after]);
    return pixels.map(([x, y]) => ({ x: clip.x + x + 0.5 - at.x, y: clip.y + y + 0.5 - at.y }));
  };
  // antes de ocultar qualquer coisa: o que o usuário de fato vê da ponta
  const tip = await changed(to, ["marker-end"]);
  const styles = await path.evaluate((el) => {
    const others = [...document.querySelectorAll<SVGElement>("svg :is(path, line, polyline)")].filter(
      (o) => o !== el && !o.closest('marker, pattern, defs, mask, button, [data-testid="node"], [data-testid="node-group"], [data-testid="graph-legend"]'));
    const styles = others.map((o) => o.getAttribute("style"));
    others.forEach((o) => o.style.setProperty("display", "none", "important"));
    return styles;
  });
  try {
    if ((await changed(from, ["marker-start", "marker-mid", "marker-end"])).length) return "marcador na origem";
    const isolated = (await changed(to, ["marker-end"])).length;
    if (tip.length < 8) return `ponta sem área visível (${tip.length} px)`;
    if (tip.length < isolated * 0.8) return `ponta encoberta (${tip.length} de ${isolated} px visíveis)`;
    const norm = Math.hypot(to.x - back.x, to.y - back.y);
    const [ux, uy] = [(to.x - back.x) / norm, (to.y - back.y) / norm];
    // t: ao longo da direção final do traço; v: perpendicular
    const points = tip.map((p) => ({ t: p.x * ux + p.y * uy, v: p.y * ux - p.x * uy }));
    const width = (end: number) => {
      const vs = points.filter((p) => p.t <= end && p.t > end - 1.5).map((p) => p.v);
      return vs.length ? Math.max(...vs) - Math.min(...vs) + 1 : 0;
    };
    const [tmin, tmax] = [Math.min(...points.map((p) => p.t)), Math.max(...points.map((p) => p.t))];
    // fatias de 1,5 px, da traseira ao ápice; at = centro da fatia
    const slices: { at: number; w: number }[] = [];
    for (let end = tmin + 1.5; end < tmax + 0.5; end += 0.5) slices.push({ at: Math.min(end, tmax) - 0.75, w: width(Math.min(end, tmax)) });
    const widest = (list: typeof slices) => Math.max(0, ...list.map((c) => c.w));
    const mean = (list: typeof slices) => list.reduce((sum, c) => sum + c.w, 0) / list.length;
    const [apex, base, middle] = [width(tmax), widest(slices), (tmin + tmax) / 2];
    const rear = widest(slices.filter((c) => c.at <= tmin + (tmax - tmin) / 3));
    const ratio = mean(slices.filter((c) => c.at < middle)) / mean(slices.filter((c) => c.at >= middle));
    // losango, círculo, quadrado, seta invertida e ponta com o ápice coberto não passam (4,7 px: o ápice mais obtuso do React Flow)
    if (!(base >= 4 && apex <= Math.min(4.7, base * 0.6) && rear >= base - 0.5 && ratio >= 1.5))
      return `ponta não se alarga para trás do ápice (ápice ${apex.toFixed(1)}, base ${base.toFixed(1)}, traseira ${rear.toFixed(1)}, razão ${ratio.toFixed(2)})`;
    const mirrored = points.filter((p) => points.some((q) => Math.hypot(q.t - p.t, q.v + p.v) <= 1.2)).length / points.length;
    if (mirrored < 0.8) return "ponta fora da direção final do traço";
    // ápice pintado (tmax) junto à extremidade de destino (t = 0): com refX na ponta sobra só o traço/antialias do marker
    if (Math.abs(tmax) > 3) return `ápice a ${tmax.toFixed(1)} px da extremidade de destino (máximo 3)`;
    return null;
  } finally {
    await path.evaluate((el, styles) => {
      const others = [...document.querySelectorAll<SVGElement>("svg :is(path, line, polyline)")].filter(
        (o) => o !== el && !o.closest('marker, pattern, defs, mask, button, [data-testid="node"], [data-testid="node-group"], [data-testid="graph-legend"]'));
      others.forEach((o, i) => (styles[i] == null ? o.removeAttribute("style") : o.setAttribute("style", styles[i]!)));
    }, styles);
  }
}

// ---------- FinOps ----------

export interface Bucket { input: number; output: number; cacheWrite: number; cacheRead: number; nano: number; missing: number }

/** Tooltip aberto (visível) ou balão nativo: sem gráfico com hover, nada disto aparece. */
export const TOOLTIP = ".recharts-tooltip-wrapper:visible, .recharts-wrapper title, .recharts-wrapper [title]";
const TITLES = ".recharts-wrapper title, .recharts-wrapper [title]";

/** Passa o ponteiro sobre cada barra, ponto, fatia e linha (e varre cada gráfico): só o tooltip do gráfico pode aparecer; nenhum balão nativo nem texto fora dele. */
export async function noChartPopups(page: Page, label: string) {
  // o tooltip é o único texto que o ponteiro pode trazer: fica de fora da comparação
  const text = () => page.evaluate(() => new Promise<string>((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const tips = [...document.querySelectorAll<HTMLElement>(".recharts-tooltip-wrapper")];
    tips.forEach((t) => (t.style.display = "none"));
    const s = [document.body.innerText, ...[...document.querySelectorAll("svg text")].filter((e) => e.checkVisibility()).map((e) => e.textContent)].join("\n");
    tips.forEach((t) => (t.style.display = ""));
    done(s);
  }))));
  await page.mouse.move(0, 0);
  const before = await text();
  let marks = 0;
  for (const chart of await page.locator(".recharts-wrapper").all()) {
    await chart.scrollIntoViewIfNeeded();
    const points = await chart.evaluate((el) => {
      const out: { x: number; y: number; mark: boolean }[] = [];
      for (const s of el.querySelectorAll<SVGGeometryElement>("svg :is(path, rect, circle)")) {
        if (s.closest("defs, clipPath, .recharts-cartesian-axis, .recharts-cartesian-grid, .recharts-legend-wrapper")) continue;
        const b = s.getBBox();
        if (!b.width && !b.height) continue;
        const to = (p: DOMPointInit) => DOMPoint.fromPoint(p).matrixTransform(s.getScreenCTM()!);
        if (getComputedStyle(s).fill === "none") {
          for (let i = 0; i <= 20; i++) out.push({ ...pick(to(s.getPointAtLength((s.getTotalLength() * i) / 20))), mark: true });
          continue;
        }
        search: for (let i = 1; i < 10; i++)
          for (let j = 1; j < 10; j++) {
            const p = new DOMPoint(b.x + (b.width * i) / 10, b.y + (b.height * j) / 10);
            if (s.isPointInFill(p)) {
              out.push({ ...pick(to(p)), mark: true });
              break search;
            }
          }
      }
      const r = el.getBoundingClientRect();
      for (let i = 1; i < 40; i++) out.push({ x: r.left + (r.width * i) / 40, y: r.top + r.height / 2, mark: false });
      function pick(p: DOMPoint) {
        return { x: p.x, y: p.y };
      }
      return out;
    });
    for (const p of points) {
      await page.mouse.move(p.x, p.y);
      marks += Number(p.mark);
      expect(await text(), `${label}: ponteiro em ${Math.round(p.x)},${Math.round(p.y)} mostrou algo`).toBe(before);
      await expect(page.locator(TITLES), label).toHaveCount(0); // balão nativo (title); o tooltip do gráfico é permitido
    }
  }
  expect(marks, `${label}: barras, pontos ou fatias`).toBeGreaterThan(0);
}

/** Abre "Ver como tabela" no card dos dias da FinOps (a cada carga ela volta fechada) e devolve o bloco. */
export async function abrirTabelaDeDias(page: Page) {
  const tabela = page.getByTestId("finops-dias-tabela");
  await expect(tabela).toBeAttached();
  if (!(await tabela.evaluate((e) => (e as HTMLDetailsElement).open))) await tabela.locator("summary").first().click();
  return tabela;
}

/** Os três painéis dos dias dividem uma tabela, que traz os baldes exatos, célula por célula (data-field). */
export async function expectCharts(page: Page, buckets: Record<string, Bucket>, label: string) {
  const charts = page.getByTestId("finops-dias").locator(".recharts-wrapper");
  await expect(async () => {
    await expect(charts, `${label}: custo, chamadas e tokens separados`).toHaveCount(3, { timeout: 1000 });
    await expect(page.locator(TOOLTIP), `${label}: gráfico sem tooltip`).toHaveCount(0, { timeout: 1000 });
    for (const chart of await charts.all()) {
      await expect(chart).toBeVisible({ timeout: 1000 });
      await expect(chart.locator(".recharts-yAxis")).toHaveCount(1, { timeout: 1000 });
    }
    const tabela = await abrirTabelaDeDias(page);
    const rows = await tabela.evaluate((el) =>
      [...el.querySelectorAll<HTMLTableRowElement>("tbody tr")].filter((tr) => tr.checkVisibility()).map((tr) => ({
        head: tr.cells[0]?.innerText.trim() ?? "",
        text: tr.innerText.replace(/\s+/g, " "),
        cells: Object.fromEntries([...tr.querySelectorAll<HTMLElement>("[data-metric]")].map((m) =>
          [(m.closest("[data-field]") ?? m).getAttribute("data-field"), m.innerText.replace(/\s+/g, " ").trim()])) as Record<string, string>,
      })));
    const rowsOf = (bucket: string) => {
      const [day, hour] = bucket.split("T");
      const [, mm, dd] = day!.split("-");
      const re = hour ? new RegExp(`(?<![\\d:/,])${hour}(h|:00)|${bucket}`) : new RegExp(`^(\\D*)${dd}/${mm}(?!\\d)|^${day}`);
      return rows.filter((r) => re.test(r.head));
    };
    const value = (text: string | undefined) => text?.replace(/\s\(?parcial \(\d+ sem dado\)\)?$/, "");
    for (const [key, b] of Object.entries(buckets)) {
      const r = rowsOf(key);
      expect(r.length, `${label} ${key}: uma linha`).toBe(1);
      expect(["input", "output", "cache_write", "cache_read"].map((f) => value(r[0]!.cells[f])), `${label} ${key}`)
        .toEqual([b.input, b.output, b.cacheWrite, b.cacheRead].map(int));
      expect(value(r[0]!.cells.usd), `${label} ${key}`).toBe(usd(b.nano));
      if (b.missing) expect(r[0]!.text, `${label} ${key}`).toContain(`parcial (${b.missing} sem dado)`);
    }
    for (const row of rows.filter((r) => !/^total/i.test(r.head) && !Object.keys(buckets).some((k) => rowsOf(k).includes(r))))
      expect(Object.values(row.cells).join(" "), `${label}: linha a mais "${row.text}"`).not.toMatch(/[1-9]/);
    expect(rows.some((r) => Object.keys(r.cells).length), `${label}: tabela sem valores`).toBe(true);
  }).toPass({ timeout: 15_000 });
}

/** F-TIME: entrada = saída = metade do total, sem cache. */
export const timeBuckets = (buckets: Record<string, any>): Record<string, Bucket> =>
  Object.fromEntries(Object.entries(buckets).map(([k, b]) => [k, { input: b.tokens.total / 2, output: b.tokens.total / 2, cacheWrite: 0, cacheRead: 0, nano: b.nanoUsd, missing: b.missing }]));

// F-CODEX por período, somado à mão de expected.json: tudo é de 12/12, das 14h (15 chamadas) e das 15h (codex-exec e codex-judge) de São Paulo
const CODEX_DAY: Bucket = { input: 548_311, output: 3_060, cacheWrite: 400, cacheRead: 5_800, nano: 6_703_536_000, missing: 4 };
export const CODEX_TOTAL = CODEX_DAY;
export const CODEX_PERIODS: Record<string, Record<string, Bucket>> = {
  dia: {
    "2026-12-12T14": { input: 548_111, output: 2_860, cacheWrite: 400, cacheRead: 5_800, nano: 6_697_536_000, missing: 4 },
    "2026-12-12T15": { input: 200, output: 200, cacheWrite: 0, cacheRead: 0, nano: 6_000_000, missing: 0 },
  },
  semana: { "2026-12-12": CODEX_DAY },
  mes: { "2026-12-12": CODEX_DAY },
  "6meses": { "2026-12-07": CODEX_DAY },
};

/** Abre cada aba do painel de detalhe e devolve o texto do painel de cada uma. */
export async function detailTexts(page: Page) {
  const out: Record<string, string> = {};
  await expect(page.getByTestId("detail")).toBeVisible();
  for (const tab of ["contexto", "io", "decisoes", "tokens"]) out[tab] = await (await openDetailTab(page, tab)).innerText();
  return out;
}
