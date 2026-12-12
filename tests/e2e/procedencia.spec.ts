import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Locator, Page } from "@playwright/test";
import { type App, dateTime, duration, expect, expected, int, noChartPopups, node, noDigitFields, openCard, openDetailTab, openFinops, openRun, panelOf, S, screenText, test, usd } from "./app";

/** "ver a fonte" da métrica: o próprio elemento, um filho ou o irmão ao lado. */
async function source(metric: Locator) {
  const where = await metric.evaluate((el) => {
    const mark = (t: Element) => (document.querySelectorAll("[data-e2e-fonte]").forEach((x) => x.removeAttribute("data-e2e-fonte")), t.setAttribute("data-e2e-fonte", ""), true);
    if (el.matches('button, [data-testid="ver-fonte"]')) return mark(el);
    const near = el.querySelector(':scope [data-testid="ver-fonte"]') ?? el.parentElement?.querySelector(':scope > [data-testid="ver-fonte"]');
    return near ? mark(near) : false;
  });
  expect(where, `"ver a fonte" de ${await metric.evaluate((e) => e.outerHTML)}`).toBe(true);
  return metric.page().locator("[data-e2e-fonte]");
}

// ---------- gabarito de arquivo e linha, lido das fixtures (preços à mão, em nano por token) ----------

const PRICE: Record<string, [number, number, number, number, number]> = {
  "claude-sonnet-5-5": [2000, 10000, 2500, 4000, 100],
  "claude-opus-5-5": [4000, 20000, 5000, 8000, 200],
  "claude-haiku-5-5": [100, 500, 125, 200, 10], // faixa <= 100 mil
  "gpt-6.3-astra": [8000, 40000, 10000, 10000, 400], // faixa <= 272 mil
};
interface Call { id: string; run: string; model: string; reasoning: number; t: number[] } // t = input, output, write curto, write longo, read
interface Line { path: string; line: number; run: string; at: number; call?: string }

const files = (dir: string) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".jsonl")).map((f) => join(dir, f));

/** Todas as linhas dos transcripts Claude e do rollout codex-main. */
function truth(dir: string) {
  const lines: Line[] = [];
  const calls = new Map<string, Call>();
  const paths = [...files(join(dir, "claude")), ...files(join(dir, "codex")).filter((f) => f.endsWith("-codex-main.jsonl"))];
  for (const path of paths) {
    const run = path.includes("rollout-") ? "codex-main" : basename(path, ".jsonl");
    readFileSync(path, "utf8").split("\n").forEach((text, i) => {
      let r: any;
      try {
        r = JSON.parse(text);
      } catch {
        return;
      }
      const line: Line = { path, line: i + 1, run, at: Date.parse(r.timestamp) };
      let call: Call | undefined;
      if (r.type === "assistant" && r.message.model !== "<synthetic>") {
        const u = r.message.usage;
        const w1 = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
        const w5 = u.cache_creation?.ephemeral_5m_input_tokens ?? u.cache_creation_input_tokens ?? 0;
        call = { id: r.message.id, run, model: r.message.model, reasoning: u.output_tokens_details?.thinking_tokens ?? 0, t: [u.input_tokens, u.output_tokens, w5, w1, u.cache_read_input_tokens] };
      } else if (r.type === "token_usage_record") {
        const u = r.payload.usage;
        call = { id: r.payload.response_id, run, model: r.payload.model, reasoning: u.reasoning_output_tokens ?? 0, t: [u.input_tokens - u.cached_input_tokens - u.cache_write_input_tokens, u.output_tokens, u.cache_write_input_tokens, 0, u.cached_input_tokens] };
      }
      if (call) {
        line.call = call.id;
        // id repetido: maior valor por categoria, como manda o DESIGN
        const old = calls.get(call.id);
        calls.set(call.id, old ? { ...call, t: call.t.map((n, k) => Math.max(n ?? 0, old.t[k] ?? 0)) } : call);
      }
      lines.push(line);
    });
  }
  // identificadores (letra + dígito) e textos das fixtures: os únicos dígitos que a tela pode ter fora de data-metric
  const words = new Set<string>();
  const texts = new Set<string>();
  const add = (s: string) => {
    for (const [w] of s.matchAll(WORD)) for (const part of [w, ...w.split(/[\/:]/)]) if (/^\p{L}/u.test(part) && /\d/.test(part)) words.add(part.replace(/[.\-:/]+$/, ""));
    if (/\d/.test(s) && /\p{L}/u.test(s) && /\s/.test(s) && !/^\d{4}-\d\d-/.test(s)) texts.add(s.trim());
  };
  const visit = (v: unknown): void => {
    if (typeof v === "string") add(v);
    else if (v && typeof v === "object") Object.values(v).forEach(visit);
  };
  for (const f of readdirSync(dir, { recursive: true }) as string[]) {
    if (!/\.(jsonl?|md|ya?ml)$|orca[^/]*$/.test(f) || /expected|fixtures-manifest/.test(f) || !statSync(join(dir, f)).isFile()) continue;
    for (const text of readFileSync(join(dir, f), "utf8").split("\n")) {
      try {
        visit(JSON.parse(text));
      } catch {
        add(text);
      }
    }
  }
  visit([Object.keys(expected.sessions), expected.edges]);
  return { lines, calls, words, texts: [...texts].sort((a, b) => b.length - a.length), read: [0, 0] as [number, number], missing: [] as number[] };
}
const WORD = /\p{L}[\p{L}\p{N}_.\-\/:]*/gu;
type Truth = ReturnType<typeof truth>;

const cost = (c: Call) => c.t.reduce((a, n, i) => a + n * PRICE[c.model]![i]!, 0);
const spawned = (id: string) => {
  const reach = new Set([id]);
  for (const from of reach) for (const e of expected.edges) if (e.from === from && e.kind === "spawn") reach.add(e.to);
  return [...reach];
};

function aggregate(list: Call[]) {
  const sum = (i: number) => list.reduce((a, c) => a + c.t[i]!, 0);
  const [input, output, short, long, read] = [0, 1, 2, 3, 4].map(sum) as [number, number, number, number, number];
  return {
    input, output, cache_write: short + long, cache_read: read, total: input + output + short + long + read,
    nano: list.reduce((a, c) => a + cost(c), 0),
    cache_write_short: short, cache_write_long: long, reasoning: list.reduce((a, c) => a + c.reasoning, 0),
    nanoByKind: Object.fromEntries(Object.entries({ input: [0], output: [1], cache_write: [2, 3], cache_write_short: [2], cache_write_long: [3], cache_read: [4] })
      .map(([k, is]) => [k, list.reduce((a, c) => a + is.reduce((b, i) => b + c.t[i]! * PRICE[c.model]![i]!, 0), 0)])) as Record<string, number>,
    calls: list.length, agents: new Set(list.map((c) => c.run)).size,
  };
}

/** Arquivo e linha apontados, resolvidos contra as fixtures. */
function pointed(panel: string, gold: Truth) {
  const refs = [...panel.matchAll(/([^\s"'():]+\.jsonl)(?:\s*[:·,|—-]?\s*(?:linha:?\s*)?)(\d+)/gi)];
  return refs.map(([, path, line]) => {
    const tail = path!.replace(/^(…|\.\.\.)/, "");
    const matches = gold.lines.filter((l) => l.line === Number(line) && (l.path === tail || l.path.endsWith(`/${tail.replace(/^\//, "")}`)));
    expect(matches.length, `linha esperada para ${path}:${line}`).toBe(1);
    return matches[0]!;
  });
}

async function openSource(page: Page, metric: Locator, gold: Truth) {
  await (await source(metric)).click();
  const panel = page.getByTestId("provenance");
  await expect(panel).toBeVisible();
  const text = await panel.innerText();
  // a hora da leitura é a da ingestão deste teste (relógio real), não a do evento nem OBS_NOW
  const reads = [...text.matchAll(/(?:lido em|hora da leitura)\s*:?\s*(\d{2}\/\d{2}\/\d{4}),? (\d{2}:\d{2}:\d{2})/gi)].map((m) => `${m[1]} ${m[2]}`);
  expect(reads.length, `"Lido em" em "${text}"`).toBeGreaterThan(0);
  const at = (s: string) => Date.parse(s.replace(/(\d\d)\/(\d\d)\/(\d{4}) (.*)/, "$3-$2-$1T$4-03:00"));
  const refs = pointed(text, gold);
  expect(refs.length, `arquivo e linha em "${text}"`).toBeGreaterThan(0);
  for (const read of reads) {
    expect(at(read), `leitura ${read} antes da ingestão`).toBeGreaterThanOrEqual(Math.floor(gold.read[0] / 1000) * 1000);
    expect(at(read), `leitura ${read} depois da ingestão`).toBeLessThanOrEqual(gold.read[1]);
    expect(refs.map((r) => dateTime(new Date(r.at || 0).toISOString())), "leitura ≠ evento").not.toContain(read);
  }
  const rules = text.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => /^regra\b/i.test(l));
  expect(rules.length, `"Regra: …" em "${text}"`).toBeGreaterThan(0);
  await nothingOutsideProvenance(panel, refs, gold);
  return { refs, rules };
}

/** No painel, número fora de data-metric só em arquivo:linha, "Regra:", "Lido em:" e no conteúdo original da fonte. */
async function nothingOutsideProvenance(panel: Locator, refs: Line[], gold: Truth) {
  await noDigitFields(panel, "procedência");
  let rest = await panel.evaluate(screenText, "[data-metric]");
  // conteúdo original: a linha apontada, crua ou como JSON reindentado
  const originals = refs.map((r) => readFileSync(r.path, "utf8").split("\n")[r.line - 1]!.trim());
  for (const raw of originals) rest = rest.replaceAll(raw, " ");
  const objects = originals.map((raw) => JSON.parse(raw));
  for (let i = rest.indexOf("{"); i >= 0; i = rest.indexOf("{", i + 1))
    for (let j = rest.indexOf("}", i); j >= 0; j = rest.indexOf("}", j + 1)) {
      let value: unknown;
      try {
        value = JSON.parse(rest.slice(i, j + 1));
      } catch {
        continue;
      }
      if (objects.some((o) => isDeepStrictEqual(o, value))) rest = rest.slice(0, i) + " " + rest.slice(j + 1);
      break;
    }
  for (const t of gold.texts) rest = rest.replaceAll(t, " ");
  rest = rest
    .replace(/^\s*regra\b.*$/gim, " ")
    .replace(/(lido em|hora da leitura)\s*:?\s*\d{2}\/\d{2}\/\d{4},? \d{2}:\d{2}:\d{2}/gi, " ")
    .replace(/[^\s"'():]+\.jsonl(\s*[:·,|—-]?\s*(linha:?\s*)?\d+)?/gi, " ")
    .replace(WORD, (w) => (gold.words.has(w.replace(/[.\-:/]+$/, "")) ? " " : w));
  expect(rest.match(/.{0,30}\d.{0,15}/g), "procedência: número fora de data-metric").toBeNull();
}

/** A linha "Regra: …" exata de cada métrica (DESIGN, Decision 9). */
const RULE: Record<string, string> = {
  usd: "Equivalente em API (estimativa): tokens × preço vigente na data da chamada, somando entrada, saída, escrita de cache e leitura de cache",
  input: "Tokens de entrada, cada chamada uma vez",
  output: "Tokens de saída, cada chamada uma vez",
  cache_write: "Tokens de escrita de cache (5 min e 1 h), cada chamada uma vez",
  cache_write_short: "Tokens de escrita de cache de 5 min, cada chamada uma vez",
  cache_write_long: "Tokens de escrita de cache de 1 h, cada chamada uma vez",
  cache_read: "Tokens de leitura de cache, cada chamada uma vez",
  reasoning: "Tokens de raciocínio, já incluídos na saída, cada chamada uma vez",
  total: "Soma das quatro categorias: entrada, saída, escrita de cache e leitura de cache",
  calls: "Contagem de chamadas distintas",
  agents: "Contagem de execuções distintas com chamadas",
  inicio: "Menor timestamp da execução",
  fim: "Maior timestamp da execução",
  duracao: "Fim − início (tempo de parede, inclui esperas)",
  instante: "Timestamp do registro",
};
/** Dinheiro de uma categoria só (US$ em data-field de tokens). */
const MONEY_RULE: Record<string, string> = Object.fromEntries(
  Object.entries({
    input: "entrada", output: "saída", cache_write: "escrita de cache", cache_write_short: "escrita de cache de 5 min",
    cache_write_long: "escrita de cache de 1 h", cache_read: "leitura de cache",
  }).map(([k, name]) => [k, `Equivalente em API (estimativa) de ${name}: tokens × preço vigente na data da chamada`]),
);

interface Ctx { field: string | null; face: "own" | "subtree" | null; node: string | null; column: "own" | "subtree" | null; runTotal: boolean; finopsTotal: boolean }
const context = (metric: Locator): Promise<Ctx> =>
  metric.evaluate((el) => {
    const up = (s: string) => el.closest(s) ?? el.querySelector(s);
    return {
      field: up("[data-field]")?.getAttribute("data-field") ?? null,
      face: up('[data-testid="node-subtree-usd"]') ? "subtree" : up('[data-testid="node-own-usd"]') ? "own" : null,
      node: el.closest('[data-testid="node"]')?.getAttribute("data-external-id") ?? null,
      column: el.closest('[data-testid="card-subtree"]') ? "subtree" : el.closest('[data-testid="card-own"]') ? "own" : null,
      runTotal: !!up('[data-testid="run-total-usd"]'),
      finopsTotal: !!up('[data-testid="finops-total"]'),
    };
  });

/** A execução (ou união) que a métrica representa; `exact` = é um agregado do escopo inteiro. */
interface Scope { runs: string[]; exact: boolean }

/** A categoria vem do data-field; as linhas apontadas têm de ser do escopo certo e dar exatamente o texto do elemento. */
function explains(raw: string, ctx: Ctx, { refs, rules }: { refs: Line[]; rules: string[] }, scope: Scope, gold: Truth, label: string) {
  const full = raw.replace(/\s+/g, " ").trim();
  const text = full.replace(/ \(?parcial \(\d+ sem dado\)\)?$/, "");
  // N = chamadas sem dado do escopo (expected.json); num recorte (uma chamada), nunca mais que isso
  const missing = scope.runs.reduce((a, r) => a + (S[r]?.missing ?? 0), 0);
  const shown = Number(/parcial \((\d+) sem dado\)/.exec(full)?.[1] ?? 0);
  if (!scope.exact) expect(shown, `${label}: N de "${full}"`).toBeLessThanOrEqual(missing);
  else if (shown || ctx.face || ctx.runTotal || ctx.finopsTotal || ctx.field === "usd") expect(shown, `${label}: N de "${full}"`).toBe(missing);
  const kind = ctx.face || ctx.runTotal || ctx.finopsTotal ? "usd" : ctx.field;
  expect(kind, `${label}: "${text}" sem data-field`).toBeTruthy();
  const rule = kind !== "usd" && text.includes("US$") ? MONEY_RULE[kind!] : RULE[kind!];
  expect(rule, `${label}: sem regra declarada para ${kind}`).toBeTruthy();
  expect([...new Set(rules)], `${label}: regra de ${kind}`).toEqual([`Regra: ${rule}`]);
  for (const r of refs) expect(scope.runs, `${label}: ${basename(r.path)}:${r.line} é de outra execução`).toContain(r.run);
  const stamps = gold.lines.filter((l) => scope.runs.includes(l.run)).map((l) => l.at).filter((n) => !Number.isNaN(n));
  const start = new Date(Math.min(...stamps)).toISOString();
  const end = new Date(Math.max(...stamps)).toISOString();
  const has = (iso: string) => expect(refs.some((r) => r.at === Date.parse(iso)), `${label}: falta a linha de ${iso}`).toBe(true);

  if (kind === "inicio" || kind === "fim") {
    const iso = kind === "inicio" ? start : end;
    expect(text, `${label} ${kind}`).toBe(dateTime(iso));
    return has(iso);
  }
  if (kind === "instante") {
    for (const r of refs) expect(text, `${label}: ${basename(r.path)}:${r.line}`).toBe(dateTime(new Date(r.at).toISOString()));
    return;
  }
  if (kind === "duracao") {
    expect(text, label).toMatch(duration(start, end));
    has(start);
    return has(end);
  }
  // tokens, dinheiro e contagens: só linhas de chamada
  for (const r of refs) expect(r.call, `${label}: ${basename(r.path)}:${r.line} não traz uso`).toBeTruthy();
  const ids = [...new Set(refs.map((r) => r.call!))].sort();
  if (scope.exact)
    expect(ids, `${label}: chamadas apontadas`).toEqual([...gold.calls.values()].filter((c) => scope.runs.includes(c.run)).map((c) => c.id).sort());
  const a = aggregate(ids.map((id) => gold.calls.get(id)!));
  if (kind === "usd") return expect(text, label).toBe(usd(a.nano));
  if (text.includes("US$")) {
    expect(Object.keys(a.nanoByKind), `${label}: dinheiro em data-field="${kind}"`).toContain(kind);
    return expect(text, `${label} ${kind}`).toBe(usd(a.nanoByKind[kind!]!));
  }
  const counts = ["input", "output", "cache_write", "cache_write_short", "cache_write_long", "cache_read", "reasoning", "total", "calls", "agents"] as const;
  expect(counts as readonly string[], `${label}: data-field desconhecido`).toContain(kind);
  expect(text, `${label} ${kind}`).toBe(int(a[kind as (typeof counts)[number]]));
}

/** Percorre os data-metric de UM contêiner. `open` recompõe o estado e `within` devolve as métricas dele. */
async function walk(page: Page, gold: Truth, name: string, open: () => Promise<unknown>, within: () => Promise<Locator> | Locator, min: number, scopeOf: (c: Ctx) => Scope) {
  const get = async () => {
    await open();
    return (await within()).locator("visible=true");
  };
  let metrics = await get();
  await expect.poll(() => metrics.count(), { message: name }).toBeGreaterThanOrEqual(min);
  const total = await metrics.count();
  for (let i = 0; i < total; i++) {
    const metric = metrics.nth(i);
    const text = await metric.innerText();
    if (!/\d/.test(text)) {
      expect(text, `${name} #${i}`).toMatch(/sem dado|ainda não rodou|sem descendentes|em andamento|Não registrado/i);
      continue;
    }
    const ctx = await context(metric);
    const proof = await openSource(page, metric, gold);
    explains(text, ctx, proof, scopeOf(ctx), gold, `${name} #${i}`);
    await page.keyboard.press("Escape");
    if ((await page.getByTestId("provenance").isVisible()) || !(await metrics.nth(i).isVisible())) metrics = await get();
  }
}

/** Preços da tabela, o único dinheiro permitido fora de data-metric. */
const PRICES = new Set(Object.values(PRICE).flat().map((n) => n / 1000));
const CACHE_LABEL = /((escrita|cache|write)[^\n\d]{0,30}?)(5 ?m(in)?|1 ?h)(?![\p{L}\d])/giu;
const VALUE = /^(≈ US\$ [\d.]+(,\d+)?|\d{1,3}(\.\d{3})*|\d\d\/\d\d\/\d{4},? \d\d:\d\d(:\d\d)?|\d+ h \d\d min|\d+ min( \d+ s)?|\d+ s|sem dado|parcial \(\d+ sem dado\)|ainda não rodou|sem descendentes|em andamento|Não registrado( pela fonte)?)( \(?parcial \(\d+ sem dado\)\)?)?$/;

/** Sobra da tela sem os [data-metric]: nenhum número além de eixos do gráfico, identificadores, textos das fixtures e rótulos fixos. */
async function nothingOutside(page: Page, name: string, gold: Truth, { pureNumbers = true } = {}) {
  const { text, dated, metrics } = await page.evaluate(() => {
    const metrics = [...document.querySelectorAll<HTMLElement>("[data-metric]")].filter((e) => e.checkVisibility()).map((e) => ({
      text: e.innerText.replace(/\s+/g, " ").trim(),
      source: e.matches('button, [data-testid="ver-fonte"]') || !!e.querySelector('[data-testid="ver-fonte"]') || !!e.parentElement?.querySelector(':scope > [data-testid="ver-fonte"]'),
    }));
    const dated = [...document.querySelectorAll<HTMLElement>('[data-testid="data-since"], [data-testid="period-label"]')];
    // cabeça de linha que é só o balde (dia ou hora) das tabelas do FinOps
    const bucket = /^(\d\d\/\d\d(\/\d{4})?( ?[–-] ?\d\d\/\d\d(\/\d{4})?|,? \d{1,2}(h|:00))?|\d{4}-\d\d-\d\d(T\d\d(:00)?)?|\d{1,2}(h|:00)|(\d\d|\p{L}{3}\.?)\/\d{4})$/u;
    const heads = location.pathname === "/finops" ? [...document.querySelectorAll<HTMLElement>("tr > :first-child")].filter((c) => bucket.test(c.innerText.trim())) : [];
    const datedText = dated.map((e) => e.innerText).join("\n");
    const hidden = [...document.querySelectorAll<HTMLElement>('[data-metric], [data-testid="provenance"], .recharts-cartesian-axis, #recharts_measurement_span'), ...dated, ...heads]
      .map((e) => [e, e.style.display] as const);
    for (const [e] of hidden) e.style.display = "none";
    const extra = [
      ...[...document.querySelectorAll("svg text")].filter((e) => e.checkVisibility()).map((e) => e.textContent ?? ""),
      ...[...document.querySelectorAll<HTMLElement>("[title]")].filter((e) => e.checkVisibility()).map((e) => e.title),
    ];
    const text = [document.body.innerText, ...extra].join("\n");
    for (const [e, d] of hidden) e.style.display = d;
    return { text, dated: datedText, metrics };
  });
  for (const m of metrics) {
    for (const [, n] of m.text.matchAll(/parcial \((\d+) sem dado\)/g)) expect(gold.missing, `${name}: N de "${m.text}"`).toContain(Number(n));
    expect(m.text, `${name}: data-metric é só o valor`).toMatch(VALUE);
    if (/\d/.test(m.text.replace(/parcial \(\d+ sem dado\)/, ""))) expect(m.source, `${name}: "${m.text}" sem "ver a fonte"`).toBe(true);
  }
  expect(dated.replace(/\d\d\/\d\d(\/\d{4})?|(\p{L}{3}\.?|\p{L}+ de) \d{4}|6 meses/gu, ""), `${name}: número no intervalo`).not.toMatch(/\d/);
  expect(text.trim().length, name).toBeGreaterThan(0);
  expect(text.replace(/US\$\s*[\d.,]+\s*(\/|por)\s*(1 )?(milhão|M)/gi, ""), `${name}: dinheiro`).not.toMatch(/US\$\s*\d/);
  const all = [...gold.calls.values()];
  const sum = aggregate(all);
  const tokens = [...all.flatMap((c) => c.t), sum.input, sum.output, sum.cache_write_short, sum.cache_write_long, sum.cache_write, sum.cache_read, sum.total];
  for (const v of [...new Set(tokens.filter((n) => n >= 100))].map(int))
    expect(text, `${name}: ${v} tokens fora de data-metric`).not.toMatch(new RegExp(`(?<![\\p{L}\\d_.,/:-])${v.replace(".", "\\.")}(?![\\p{L}\\d_.,/:%-])`, "u"));
  expect(text, `${name}: contagem`).not.toMatch(/(?<![\d.,])\d+\s*(chamadas?|agentes?|filhos?|execuç(ão|ões))(?!\p{L})/iu);
  expect(text, `${name}: contagem`).not.toMatch(/(chamadas|agentes):\s*\d/i);
  const stamps = gold.lines.map((l) => l.at).filter((n) => !Number.isNaN(n));
  for (const iso of [Math.min(...stamps), Math.max(...stamps)].map((n) => new Date(n).toISOString())) {
    const [date, time] = dateTime(iso).split(" ");
    expect(text, `${name}: instante`).not.toMatch(new RegExp(`${date!.slice(0, 5)}(/\\d{4})?,? ${time!.slice(0, 5)}`));
  }
  // "cache 5 min / 1 h" é rótulo, não duração
  const labeled = text.replace(CACHE_LABEL, "$1");
  expect(labeled, `${name}: duração`).not.toMatch(/(?<![\d.,])(\d+ h \d\d min|\d+ min( \d+ s)?|1?\d{1,3} s)(?![\p{L}\d])/u);
  if (!pureNumbers) {
    expect(text, `${name}: número rotulado`).not.toMatch(/(tokens?|chamadas|agentes|entrada|saída|cache|total|duração|equivalente)\s*[:=]?\s*\d/i);
    return;
  }
  let rest = labeled;
  for (const t of gold.texts) rest = rest.replaceAll(t, " ");
  rest = rest
    .replace(/[^\s]+\.jsonl:\d+/g, " ") // referência de evidência (arquivo:linha)
    .replace(WORD, (w) => (w.replace(/[.\-:/]+$/, "").split(/[\/:]/).every((p) => !/\d/.test(p) || gold.words.has(p)) || gold.words.has(w.replace(/[.\-:/]+$/, "")) ? " " : w))
    .replace(/US\$\s*(\d+(,\d+)?)\s*(\/|por)\s*(1 )?(milhão|M)(?!\p{L})/giu, (m, v) => (PRICES.has(Number(v.replace(",", "."))) ? " " : m))
    .replace(/6 meses/g, " "); // "parcial (N sem dado)" só dentro do data-metric (já escondido)
  expect(rest.match(/.{0,30}\d.{0,15}/g), `${name}: número fora de data-metric`).toBeNull();
}

/** Fixtures reduzidas a UMA execução: em toda tela, toda métrica é explicada pelas linhas dela. */
const only = (run: "solo-main" | "codex-main") => (dir: string) => {
  for (const p of readdirSync(join(dir, "claude"))) if (run !== "solo-main" || p !== "f-solo") rmSync(join(dir, "claude", p), { recursive: true });
  for (const f of files(join(dir, "codex"))) if (run !== "codex-main" || !f.endsWith("-codex-main.jsonl")) rmSync(f);
  const path = join(dir, "observatory.json");
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, "utf8")), factory_repos: [], orca_bin: null }));
};

/** Arquivo e linha de cada chamada, declarados à mão a partir de make.ts. */
const BY_HAND = {
  "solo-main": [[3, "msg_solo_1"], [4, "msg_solo_1"], [5, "msg_solo_1"], [7, "msg_solo_2"], [8, "msg_solo_3"], [9, "msg_solo_4"]],
  "codex-main": [[6, "resp_1"], [9, "resp_2"], [10, "resp_2"], [12, "resp_3"]],
};

for (const run of ["solo-main", "codex-main"] as const) {
  test(`E-PROV toda métrica de todas as telas aponta o arquivo e a linha que explicam o valor (${run})`, async ({ page, start }) => {
    const before = Date.now();
    const app = await start({ prepare: only(run), calls: S[run].calls });
    const after = Date.now();
    const gold = truth(app.dir);
    gold.read = [before, after];
    gold.missing = S[run].missing ? [S[run].missing] : [];
    expect(gold.lines.filter((l) => l.call).map((l) => [l.line, l.call])).toEqual(BY_HAND[run]);
    expect(aggregate([...gold.calls.values()]).nano).toBe(S[run].nanoUsd);
    const solo = (exact: boolean) => () => ({ runs: [run], exact });
    const all = () => page.locator("[data-metric]");

    const list = async () => {
      await page.goto(app.url("/"));
      await expect(page.getByTestId("run-item").first()).toBeVisible();
    };
    await walk(page, gold, "lista", list, all, 0, solo(true));
    await nothingOutside(page, "lista", gold);

    const graph = () => openRun(page, app, run);
    const inGraph = () => page.locator('[data-testid="graph"] [data-metric], [data-testid="run-total-usd"] [data-metric], [data-testid="run-total-usd"][data-metric]');
    await walk(page, gold, "grafo", graph, inGraph, 2, solo(true));
    await nothingOutside(page, "grafo", gold);
    for (const id of ["run-total-usd", "node-own-usd"])
      expect(await page.getByTestId(id).evaluate((e) => !!(e.closest("[data-metric]") ?? e.querySelector("[data-metric]"))), id).toBe(true);

    const card = async () => {
      await graph();
      await openCard(page, node(page, run));
    };
    await walk(page, gold, "cartão", card, () => page.getByTestId("agent-card").locator("[data-metric]"), 9, solo(true));
    await card();
    await nothingOutside(page, "cartão", gold);

    // presença mínima em cada painel: contexto e decisões não registrados; uma métrica na conversa; cinco categorias nos tokens
    for (const [tab, min] of [["contexto", 0], ["io", 1], ["decisoes", 0], ["tokens", 5]] as const) {
      let panel: Locator;
      const detail = async () => {
        await graph();
        await node(page, run).click();
        panel = await openDetailTab(page, tab);
      };
      // entrada e saída pode mostrar valores de uma chamada só
      await walk(page, gold, `detalhe ${tab}`, detail, () => panel.locator("[data-metric]"), min, solo(tab !== "io"));
      await detail();
      expect((await panel!.innerText()).trim().length, tab).toBeGreaterThan(0);
      if (run === "solo-main" && (tab === "contexto" || tab === "decisoes")) await expect(panel!).toContainText("Não registrado");
      await nothingOutside(page, `detalhe ${tab}`, gold);
    }
    for (const [tab, min] of [["tab-linha", 1], ["tab-tabela", 3]] as const) {
      let panel: Locator;
      const view = async () => {
        await graph();
        await page.getByTestId(tab).click();
        panel = await panelOf(page, tab);
      };
      await walk(page, gold, tab, view, () => panel.locator("[data-metric]"), min, solo(tab === "tab-tabela"));
      await view();
      await nothingOutside(page, tab, gold);
    }
    const finops = () => openFinops(page, app);
    await walk(page, gold, "finops", finops, all, 5, solo(true));
    await finops();
    await expect(page.locator(".recharts-wrapper").first()).toBeVisible();
    await nothingOutside(page, "finops", gold);
    await noChartPopups(page, "finops");
    await page.goto(app.url("/ingestao"));
    await expect(page.locator("main")).toBeVisible();
    // contadores de ingestão não são métrica de agente: números soltos são permitidos só aqui
    await nothingOutside(page, "ingestao", gold, { pureNumbers: false });
    await expect(page.locator("main [data-metric]")).toHaveCount(0);
  });
}

test("E-PROV cartões, faces e topo apontam as linhas da execução certa, também com filhos, irmãos iguais, handoff e Codex", async ({ page, start }) => {
  const before = Date.now();
  const app = await start();
  const after = Date.now();
  const gold = truth(app.dir);
  gold.read = [before, after];
  // na tela com várias execuções, N tem de ser o de alguma execução ou árvore do gabarito
  gold.missing = [...Object.values<any>(S), ...Object.values<any>(expected.subtrees.nodes).flatMap((n) => [n.own, n.subtree]), ...Object.values<any>(expected.subtrees.executionTotals), expected.totals]
    .map((m) => m?.missing).filter((n) => n > 0);
  // o gabarito de linhas concorda com o expected.json
  for (const id of ["sup-main", "agent-six-3", "tree-bot-a", "codex-main"]) {
    const a = aggregate([...gold.calls.values()].filter((c) => c.run === id));
    expect([a.total, a.nano], id).toEqual([S[id].tokens.total, S[id].nanoUsd]);
  }
  const faces = () => page.locator('[data-testid="node"] [data-metric], [data-testid="node"][data-metric], [data-testid="run-total-usd"][data-metric], [data-testid="run-total-usd"] [data-metric]');

  const six = [1, 2, 3, 4, 5, 6].map((i) => `agent-six-${i}`);
  const collapsed = async () => {
    await openRun(page, app, "six-main");
    await expect(page.getByTestId("node-group")).toBeVisible();
    await expect(node(page, "agent-six-1")).toHaveCount(0);
  };
  const grouped = () => page.locator('[data-testid="node-group"] [data-metric], [data-testid="node-group"][data-metric]');
  // ao menos a contagem (6) e o equivalente do grupo
  await walk(page, gold, "grupo recolhido", collapsed, grouped, 2, () => ({ runs: six, exact: true }));
  await collapsed();
  await nothingOutside(page, "grupo recolhido", gold);
  const groupCard = async () => {
    await collapsed();
    await openCard(page, page.getByTestId("node-group"));
  };
  await walk(page, gold, "cartão do grupo", groupCard, () => page.getByTestId("agent-card").locator("[data-metric]"), 9, () => ({ runs: six, exact: true }));
  await groupCard();
  await nothingOutside(page, "cartão do grupo", gold);

  for (const [root, id, hasChildren] of [
    ["sup-main", "sup-main", true], ["six-main", "agent-six-3", false], ["tree-bot-a", "tree-bot-a", true], ["codex-main", "codex-main", false],
  ] as const) {
    const graph = async () => {
      await openRun(page, app, root);
      if (root === "six-main") await page.getByTestId("node-group").click();
      await expect(node(page, id)).toBeVisible();
    };
    const scope = (c: Ctx): Scope => {
      if (c.column) return { runs: c.column === "own" ? [id] : spawned(id), exact: true };
      if (c.node) return { runs: c.face === "subtree" ? spawned(c.node) : [c.node], exact: true };
      return { runs: spawned(root), exact: true };
    };
    await walk(page, gold, `faces ${root}`, graph, faces, 2, scope);
    await graph();
    await nothingOutside(page, `grafo ${root}`, gold);
    const card = async () => {
      await graph();
      await openCard(page, node(page, id));
    };
    await walk(page, gold, `cartão ${id}`, card, () => page.getByTestId("agent-card").locator("[data-metric]"), hasChildren ? 18 : 9, scope);
    await card();
    await nothingOutside(page, `cartão ${id}`, gold);
    if (!hasChildren) {
      let panel: Locator;
      const detail = async () => {
        await graph();
        await node(page, id).click();
        panel = await openDetailTab(page, "tokens");
      };
      await walk(page, gold, `tokens ${id}`, detail, () => panel.locator("[data-metric]"), 5, () => ({ runs: [id], exact: true }));
    }
  }
});
