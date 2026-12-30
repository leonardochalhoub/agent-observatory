import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Locator, Page } from "@playwright/test";
import { type App, dateTime, duration, expect, expected, int, noChartPopups, node, noDigitFields, openCard, abrirDoGrupo, openDetailTab, openFinops, openRun, recolher, panelOf, S, screenText, test, usd } from "./app";
import { abrirGrupos } from "./grupos";

test.describe.configure({ mode: "parallel" });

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
interface Call { id: string; run: string; model: string; reasoning?: number; t: number[] } // t = input, output, write curto, write longo, read
interface Line { path: string; line: number; run: string; at: number; call?: string; t?: number[]; reasoning?: number }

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
        const w1 = u.cache_creation?.ephemeral_1h_input_tokens;
        const w5 = u.cache_creation?.ephemeral_5m_input_tokens ?? u.cache_creation_input_tokens;
        call = { id: r.message.id, run, model: r.message.model, reasoning: u.output_tokens_details?.thinking_tokens, t: [u.input_tokens, u.output_tokens, w5, w1, u.cache_read_input_tokens] };
      } else if (r.type === "token_usage_record") {
        const u = r.payload.usage;
        call = { id: r.payload.response_id, run, model: r.payload.model, reasoning: u.reasoning_output_tokens, t: [u.input_tokens - u.cached_input_tokens - u.cache_write_input_tokens, u.output_tokens, u.cache_write_input_tokens, 0, u.cached_input_tokens] };
      }
      if (call) {
        line.call = call.id;
        line.t = call.t;
        line.reasoning = call.reasoning;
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
    // o nome curto do modelo, como a tela o escreve ("Sonnet 5.5"), é nome, não número
    for (const [, familia, maior, menor] of s.matchAll(/\bclaude-([a-z]+)-(\d+)-(\d+)/g)) texts.add(`${familia![0]!.toUpperCase()}${familia!.slice(1)} ${maior}.${menor}`);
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

const cost = (c: Call) => c.t.reduce((a, n, i) => a + (n || 0) * (PRICE[c.model]?.[i] ?? 0), 0); // modelo sem preço (claude-fake-9) não soma
// T5 total-handoff: os Passos somam também quem veio por handoff; o subtotal é só dessas execuções
const alcancadas = (id: string) => {
  const reach = new Set([id]);
  for (const from of reach) for (const e of expected.edges) if (e.from === from) reach.add(e.to);
  return [...reach];
};
const spawned = (id: string) => {
  const reach = new Set([id]);
  for (const from of reach) for (const e of expected.edges) if (e.from === from && e.kind === "spawn") reach.add(e.to);
  return [...reach];
};

function aggregate(list: Call[]) {
  const sum = (i: number) => list.reduce((a, c) => a + (c.t[i] || 0), 0); // categoria ausente não vira NaN
  const [input, output, short, long, read] = [0, 1, 2, 3, 4].map(sum) as [number, number, number, number, number];
  return {
    input, output, cache_write: short + long, cache_read: read, total: input + output + short + long + read,
    nano: list.reduce((a, c) => a + cost(c), 0),
    cache_write_short: short, cache_write_long: long, reasoning: list.reduce((a, c) => a + (c.reasoning || 0), 0),
    nanoByKind: Object.fromEntries(Object.entries({ input: [0], output: [1], cache_write: [2, 3], cache_write_short: [2], cache_write_long: [3], cache_read: [4] })
      .map(([k, is]) => [k, list.reduce((a, c) => a + is.reduce((b, i) => b + (c.t[i] || 0) * (PRICE[c.model]?.[i] ?? 0), 0), 0)])) as Record<string, number>,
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
  // a janela da fonte não tem métrica própria: número ali só em arquivo:linha, regra, leitura e conteúdo original
  await expect(panel.locator("xpath=descendant-or-self::*[@data-metric]")).toHaveCount(0);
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
  "trabalho-resumo": "União dos trechos de trabalho das execuções da árvore",
  "espera-resumo": "Tempo decorrido menos trabalho",
  "agente-horas-resumo": "Soma das vidas dos agentes da árvore, sem unir sobreposições",
  contexto: "Maior contexto de uma chamada: entrada, escrita e leitura de cache",
  ferramenta: "Instante do resultado − instante da chamada",
  modelo: "Instante da chamada − instante do registro anterior da execução (inferida)",
};
/** Dinheiro de uma categoria só (US$ em data-field de tokens). */
const MONEY_RULE: Record<string, string> = Object.fromEntries(
  Object.entries({
    input: "entrada", output: "saída", cache_write: "escrita de cache", cache_write_short: "escrita de cache de 5 min",
    cache_write_long: "escrita de cache de 1 h", cache_read: "leitura de cache",
  }).map(([k, name]) => [k, `Equivalente em API (estimativa) de ${name}: tokens × preço vigente na data da chamada`]),
);

interface Ctx { passos: "total" | "handoff" | null; step: string | null; inTab: boolean; group: boolean; rowGroup: boolean; field: string | null; face: "own" | "subtree" | null; node: string | null; column: "own" | "subtree" | null; runTotal: boolean; finopsTotal: boolean }
const context = (metric: Locator): Promise<Ctx> =>
  metric.evaluate((el) => {
    const up = (s: string) => el.closest(s) ?? el.querySelector(s);
    return {
      passos: el.closest('[data-testid="spans-total"]') ? "total" : el.closest('[data-testid="spans-handoff"]') ? "handoff" : null,
      step: el.closest('[data-testid="span"]')?.querySelector('td[data-coluna="tipo"]')?.textContent ?? null,
      group: !!el.closest('[data-testid="node-group"]'),
      // F7a: linha de grupo dos Passos (a raiz com mais de 10 filhos diretos também): o equivalente é a soma dos modelos de baixo
      rowGroup: !!el.closest('[data-testid="span"]')?.querySelector(".grupo-btn"),
      // só o painel que a aba Entrada e saída controla
      inTab: !!document.querySelector('[data-testid="detail-tab-io"]')?.getAttribute("aria-controls") &&
        !!el.closest(`[id="${document.querySelector('[data-testid="detail-tab-io"]')!.getAttribute("aria-controls")}"]`),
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
  // os Passos listam a árvore inteira: filhos e também quem veio por handoff
  const reach = new Set(scope.runs);
  for (const from of reach) for (const e of expected.edges) if (e.from === from) reach.add(e.to);
  if (ctx.step && ctx.rowGroup && ctx.field === "usd") {
    // soma de um grupo: as linhas são de vários agentes, todos da árvore do escopo
    const runs = [...new Set(refs.map((x) => x.run))];
    for (const r of runs) expect([...reach], `${label}: passo de outra execução`).toContain(r);
    scope = { runs, exact: false };
  } else if (ctx.step) {
    // um passo é de um agente só; modelo e ferramenta são de um registro só dele
    const runs = [...new Set(refs.map((x) => x.run))];
    expect(runs.length, `${label}: passo de mais de um agente`).toBe(1);
    expect([...reach], `${label}: passo de outra execução`).toContain(runs[0]);
    scope = { runs, exact: ctx.step === "agente" };
    if (ctx.field === "duracao" && ctx.step !== "agente") {
      expect([...new Set(rules)], `${label}: regra do passo`).toEqual([`Regra: ${RULE[ctx.step]}`]);
      const at = refs.map((x) => x.at);
      return expect(raw.trim(), label).toMatch(duration(new Date(Math.min(...at)).toISOString(), new Date(Math.max(...at)).toISOString()));
    }
  }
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
  expect([...new Set(rules)], `${label}: regra de ${kind}`).toEqual([`Regra: ${kind === "cache_write" && scope.runs.every((x) => x.startsWith("codex")) ? "Tokens de escrita de cache (trinta min, suposição), cada chamada uma vez" : rule}`]);
  for (const r of refs) expect(scope.runs, `${label}: ${basename(r.path)}:${r.line} é de outra execução`).toContain(r.run);
  // os tempos do resumo saem de trechos calculados: aqui valem a regra e as execuções das linhas
  if (kind!.endsWith("-resumo")) return;
  const stamps = gold.lines.filter((l) => scope.runs.includes(l.run)).map((l) => l.at).filter((n) => !Number.isNaN(n));
  const start = new Date(Math.min(...stamps)).toISOString();
  const end = new Date(Math.max(...stamps)).toISOString();
  const has = (iso: string) => expect(refs.some((r) => r.at === Date.parse(iso)), `${label}: falta a linha de ${iso}`).toBe(true);

  if (kind === "inicio" || kind === "fim") {
    const iso = kind === "inicio" ? start : end;
    // só as linhas que explicam o valor: nenhuma com outro horário
    for (const r of refs) expect(r.at, `${label}: ${basename(r.path)}:${r.line} não explica ${kind}`).toBe(Date.parse(iso));
    // na aba Tabela a data é curta ("dd/mm hh:mm"; F6d linhas-densas); nas demais telas, a completa
    const completa = dateTime(iso);
    expect(text, `${label} ${kind}`).toBe(label.startsWith("tab-tabela") ? `${completa.slice(0, 5)} ${completa.slice(11, 16)}` : completa);
    return has(iso);
  }
  if (kind === "instante") {
    for (const r of refs) expect(text, `${label}: ${basename(r.path)}:${r.line}`).toBe(dateTime(new Date(r.at).toISOString()));
    return;
  }
  if (kind === "duracao") {
    expect(text, label).toMatch(duration(start, end));
    for (const r of refs) expect([Date.parse(start), Date.parse(end)], `${label}: ${basename(r.path)}:${r.line} não explica a duração`).toContain(r.at);
    has(start);
    return has(end);
  }
  if (kind === "contexto") {
    const size = (c: Call) => (c.t[0] || 0) + (c.t[2] || 0) + (c.t[3] || 0) + (c.t[4] || 0);
    const max = Math.max(...[...gold.calls.values()].filter((c) => scope.runs.includes(c.run)).map(size));
    for (const x of refs) expect(size(gold.calls.get(x.call!)!), `${label}: ${basename(x.path)}:${x.line} não é a maior chamada`).toBe(max);
    return expect(text, label).toBe(int(max));
  }
  // tokens, dinheiro e contagens: só linhas de chamada
  for (const r of refs) expect(r.call, `${label}: ${basename(r.path)}:${r.line} não traz uso`).toBeTruthy();
  const ids = [...new Set(refs.map((r) => r.call!))].sort();
  // fora do agregado, só valor de UMA chamada: subconjunto qualquer não é explicação
  if (scope.exact || ids.length !== 1)
    expect(ids, `${label}: chamadas apontadas`).toEqual([...gold.calls.values()].filter((c) => scope.runs.includes(c.run)).map((c) => c.id).sort());
  // o número sai das linhas APONTADAS (maior valor por categoria de cada chamada), não do gabarito da chamada
  const shownCalls = new Map<string, Call>();
  for (const r of refs) {
    const old = shownCalls.get(r.call!);
    shownCalls.set(r.call!, { ...gold.calls.get(r.call!)!, reasoning: Math.max(r.reasoning || 0, old?.reasoning ?? 0), t: r.t!.map((n, k) => Math.max(n || 0, old?.t[k] ?? 0)) });
  }
  // ausência não é zero: se alguma linha da chamada registra a categoria do número, uma das apontadas tem de registrá-la
  const WANTS: Record<string, number[]> = { input: [0], output: [1], cache_write: [2, 3], cache_write_short: [2], cache_write_long: [3], cache_read: [4] };
  const wanted = text.includes("US$") && kind === "usd" ? [0, 1, 2, 3, 4] : (WANTS[kind!] ?? (kind === "total" ? [0, 1, 2, 3, 4] : []));
  const records = (list: Line[], id: string, k: number) => list.some((l) => l.call === id && Number.isFinite(l.t![k]));
  for (const id of ids)
    for (const k of wanted)
      if (records(gold.lines.filter((l) => scope.runs.includes(l.run)), id, k))
        expect(records(refs, id, k), `${label}: nenhuma linha apontada de ${id} registra a categoria ${k}`).toBe(true);
  // e sem registro nenhum no recorte não existe número, nem zero
  const inScope = gold.lines.filter((l) => l.call && ids.includes(l.call) && scope.runs.includes(l.run));
  if (kind === "reasoning") expect(refs.some((r) => Number.isFinite(r.reasoning)), `${label}: nenhuma linha registra raciocínio`).toBe(true);
  else if (WANTS[kind!] && !text.includes("US$")) expect(WANTS[kind!]!.some((k) => inScope.some((l) => Number.isFinite(l.t![k]))), `${label}: ${kind} sem registro tem de ser sem dado`).toBe(true);
  // duas contas, e as duas têm de dar o texto: o gabarito das chamadas (maior valor de todas as repetições) e só as linhas apontadas
  for (const [from, a] of [["gabarito", aggregate(ids.map((id) => gold.calls.get(id)!))], ["linhas apontadas", aggregate([...shownCalls.values()])]] as const) {
    if (kind === "usd") {
      expect(text, `${label} (${from})`).toBe(usd(a.nano));
      continue;
    }
    if (text.includes("US$")) {
      expect(Object.keys(a.nanoByKind), `${label}: dinheiro em data-field="${kind}"`).toContain(kind);
      expect(text, `${label} ${kind} (${from})`).toBe(usd(a.nanoByKind[kind!]!));
      continue;
    }
    const counts = ["input", "output", "cache_write", "cache_write_short", "cache_write_long", "cache_read", "reasoning", "total", "calls", "agents"] as const;
    expect(counts as readonly string[], `${label}: data-field desconhecido`).toContain(kind);
    expect(text, `${label} ${kind} (${from})`).toBe(int(a[kind as (typeof counts)[number]]));
  }
}

/** O próprio contêiner e os descendentes. */
const SELF = "xpath=descendant-or-self::*[@data-metric]";

/** Métricas com número no texto que se VÊ (o mesmo critério do percurso). */
const valued = async (list: Locator) => (await list.locator("visible=true").allInnerTexts()).filter((t) => /\d/.test(t)).length;
/** Os da aba, só se o painel dela estiver DENTRO do detalhe (o que o percurso alcança). */
const tabValued = async (page: Page, panel: Locator) => valued(page.getByTestId("detail").locator(`[id="${await panel.getAttribute("id")}"]`).locator("[data-metric]"));

/** O mínimo da v5, no seletor da v5 e só com valor visível: o percurso mais largo não o dilui. */
const atLeast = (list: () => Locator, min: number) => () => expect.poll(() => valued(list()), { message: "mínimo da v5" }).toBeGreaterThanOrEqual(min);

/** Identidade de cada métrica na ordem da tela: o que é, onde está e o que mostra. */
const identities = (list: Locator) =>
  list.evaluateAll((els) => els.map((el) => [
    // o próprio elemento: trocar de lugar ou ser substituído muda a lista, mesmo com o mesmo valor
    // e a carga da página: recarregar reinicia o contador, mas não repete este sorteio
    String(((window as any).__e2eDoc ??= Math.random())),
    el.getAttribute("data-e2e-id") ?? (el.setAttribute("data-e2e-id", String(((window as any).__e2eId = ((window as any).__e2eId ?? 0) + 1))), el.getAttribute("data-e2e-id")),
    el.getAttribute("data-metric"), el.getAttribute("data-field"), (el as HTMLElement).innerText,
    el.closest('[data-testid="node"]')?.getAttribute("data-external-id") ?? "",
    el.closest("[data-testid]")?.getAttribute("data-testid") ?? "",
  ].join("|")));

/** A lista estável em duas leituras seguidas. */
async function settled(list: Locator) {
  let last = "";
  await expect.poll(async () => {
    const now = JSON.stringify(await identities(list));
    const same = now === last;
    last = now;
    return same;
  }, { intervals: [500] }).toBe(true);
  return identities(list);
}

/**
 * Percorre os data-metric de UM contêiner, numa abertura só: `open` monta o estado uma vez e `within` devolve as métricas dele.
 * Esc fecha a procedência e mais nada; a lista (identidade e ordem) não muda entre os cliques.
 */
async function walk(page: Page, gold: Truth, name: string, open: () => Promise<unknown>, within: () => Promise<Locator> | Locator, min: number, scopeOf: (c: Ctx) => Scope, ready?: () => Promise<unknown>) {
  await open();
  await ready?.(); // exigência da abertura que vai ser percorrida, não de outra
  const metrics = (await within()).locator("visible=true");
  await expect.poll(() => metrics.count(), { message: name }).toBeGreaterThanOrEqual(min);
  const before = await settled(metrics);
  // o mínimo vale na lista assentada e conta só o que tem valor: "sem dado" não é conferido por clique
  await ready?.();
  expect((await metrics.allInnerTexts()).filter((t) => /\d/.test(t)).length, `${name}: métricas com valor`).toBeGreaterThanOrEqual(min);
  for (let i = 0; i < before.length; i++) {
    const metric = metrics.nth(i);
    const text = await metric.innerText();
    if (!/\d/.test(text)) {
      expect(text, `${name} #${i}`).toMatch(/sem dado|ainda não rodou|sem descendentes|em andamento|Não registrado|\(outro\)$/i);
      continue;
    }
    const ctx = await context(metric);
    const proof = await openSource(page, metric, gold);
    explains(text, ctx, proof, scopeOf(ctx), gold, `${name} #${i}`);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("provenance"), `${name} #${i}: Esc fecha a procedência`).toBeHidden();
    expect(await identities(metrics), `${name} #${i}: a tela percorrida mudou`).toEqual(before);
  }
  expect(await settled(metrics), `${name}: métrica que chegou depois`).toEqual(before);
}

/** Abre o detalhe de um nó e só segue quando os dados dele chegaram (CONTRACT: GET /api/runs/:id). */
async function openDetail(page: Page, app: App, id: string) {
  const loaded = page.waitForResponse((r) => new RegExp(`^/api/runs/\\d+/agentes/${app.runId(id)}$`).test(new URL(r.url()).pathname));
  if (await node(page, id).count()) await node(page, id).click();
  else await abrirDoGrupo(page, id); // agente de grupo: a lista do grupo o abre
  await (await loaded).finished();
}

/** Preços da tabela, o único dinheiro permitido fora de data-metric. */
const PRICES = new Set(Object.values(PRICE).flat().map((n) => n / 1000));
const CACHE_LABEL = /((escrita|cache|write)[^\n\d]{0,30}?)(5 ?m(in)?|1 ?h)(?![\p{L}\d])/giu;
const VALUE = /^(≈ US\$ [\d.]+(,\d+)?|\d{1,3}(\.\d{3})*|\d\d\/\d\d\/\d{4},? \d\d:\d\d(:\d\d)?|\d\d\/\d\d \d\d:\d\d|\d+ h \d\d min|\d+ min( \d+ s)?|\d+ s|sem dado|parcial \(\d+ sem dado\)|ainda não rodou|sem descendentes|em andamento|Não registrado( pela fonte)?|[\w-]+ \(outro\))( \(?parcial \(\d+ sem dado\)\)?)?$/;

/** Sobra da tela sem os [data-metric]: nenhum número além de eixos do gráfico, identificadores, textos das fixtures e rótulos fixos. */
async function nothingOutside(page: Page, name: string, gold: Truth, { pureNumbers = true } = {}) {
  await abrirGrupos(page); // os passos dentro dos grupos recolhidos continuam varridos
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
    // a hora do instantâneo do FinOps: só o formato exato fica isento
    const loaded = location.pathname !== "/finops" ? [] : [...document.querySelectorAll<HTMLElement>('[data-testid="loaded-at"]')].filter((e) => /^dados de \d\d\/\d\d\/\d{4},? \d\d:\d\d:\d\d$/.test(e.innerText.trim()));
    // o rótulo fixo do filtro de período; "6 meses" em qualquer outro lugar continua sendo número solto
    const pill = location.pathname === "/finops" ? [...document.querySelectorAll<HTMLElement>('[data-testid="periodo-6meses"]')].filter((b) => b.innerText.trim() === "6 meses") : [];
    const hidden = [...document.querySelectorAll<HTMLElement>('[data-metric], [data-testid="finops-avisos"] > summary, [data-testid="finops-fatia"], [data-testid="finops-operacoes"] :is(time, .estreita), [data-testid="operacoes-soma"], [data-testid="operacoes-quantas"], .aba-n, [aria-label="Caminho"], [data-testid="provenance"], #recharts_measurement_span, [data-testid="rodape"], [data-testid="finops-nota-leitura"], [data-testid="finops-fontes"], [data-testid="graph-header"], [data-testid="cab-contagem"], [data-testid="grupo-resumo"], [data-testid="workers-toggle"], [data-testid="detail-chamada"], .passos .grupo-btn, [data-testid="passos-contador"], .passos-mais'), ...dated, ...loaded, ...heads]
      .map((e) => [e, e.style.display] as const);
    for (const [e] of hidden) e.style.display = "none";
    for (const b of pill) b.style.visibility = "hidden"; // só o rótulo: o title continua varrido
    // eixos: o innerText do Chrome ignora display:none em <g> de SVG, mas respeita visibility;
    // o Recharts 3 desenha os rótulos numa camada fora de .recharts-cartesian-axis
    const AXIS = ".recharts-cartesian-axis, .recharts-cartesian-axis-tick-labels";
    const axes = [...document.querySelectorAll<SVGElement>(AXIS)];
    for (const e of axes) e.style.visibility = "hidden";
    const extra = [
      ...[...document.querySelectorAll("svg text")].filter((e) => e.checkVisibility() && !e.closest(AXIS)).map((e) => e.textContent ?? ""),
      // o title da célula de início/fim da Tabela traz a data completa do número que a própria célula mostra, e aponta, em "dd/mm hh:mm" (F6d linhas-densas)
      ...[...document.querySelectorAll<HTMLElement>("[title]")].filter((e) => e.checkVisibility() && !e.matches('td[data-coluna="inicio"], td[data-coluna="fim"]')).map((e) => e.title),
    ];
    const text = [document.body.innerText, ...extra].join("\n").replace(/a API recusa (outro valor \(400\)|o parâmetro \(400\))|1,0 · padrão fixo da API/g, " ");
    for (const [e, d] of hidden) e.style.display = d;
    for (const e of axes) e.style.visibility = "";
    for (const b of pill) b.style.visibility = "";
    return { text, dated: datedText, metrics };
  });
  for (const fonte of await page.locator('[data-testid="detail-chamada"] code').allTextContents()) pointed(fonte, gold);
  expect(await page.locator('[data-testid="detail-chamada"]:not(:has(code))').count(), `${name}: chamada sem fonte`).toBe(0);
  for (const m of metrics) {
    for (const [, n] of m.text.matchAll(/parcial \((\d+) sem dado\)/g)) expect(gold.missing, `${name}: N de "${m.text}"`).toContain(Number(n));
    expect(m.text, `${name}: data-metric é só o valor`).toMatch(VALUE);
    if (/\d/.test(m.text.replace(/parcial \(\d+ sem dado\)/, ""))) expect(m.source, `${name}: "${m.text}" sem "ver a fonte"`).toBe(true);
  }
  expect(dated.replace(/\d\d\/\d\d(\/\d{4})?|(\p{L}{3}\.?|\p{L}+ de) \d{4}/gu, ""), `${name}: número no intervalo`).not.toMatch(/\d/);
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
    .replace(/US\$\s*(\d+(,\d+)?)\s*(\/|por)\s*(1 )?(milhão|M)(?!\p{L})/giu, (m, v) => (PRICES.has(Number(v.replace(",", "."))) ? " " : m)); // "parcial (N sem dado)" só dentro do data-metric (já escondido)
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

test("E-PROV-TEMPO: o resumo do grafo explica cada duração", async ({ page, start }) => {
  const run = "solo-main";
  const before = Date.now();
  const app = await start({ prepare: only(run), calls: S[run].calls });
  const after = Date.now();
  const gold = truth(app.dir);
  gold.read = [before, after];
  gold.missing = [];
  await openRun(page, app, run);
  const resumo = page.getByTestId("cab-resumo-tempo");
  await expect(resumo.getByTestId("cab-espera")).toContainText("0 s");
  for (const id of ["cab-trabalho", "cab-espera", "cab-agente-horas"]) {
    const campo = resumo.getByTestId(id);
    const acionavel = campo.getByRole("button").and(campo.locator("[data-metric]"));
    await expect(acionavel, id).toHaveCount(1);
    const { refs } = await openSource(page, acionavel, gold);
    expect([...new Set(refs.map((r) => r.run))], id).toEqual([run]);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("provenance")).toBeHidden();
  }
});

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
      await page.goto(app.url("/execucoes"));
      await expect(page.getByTestId("run-item").first()).toBeVisible();
    };
    await walk(page, gold, "lista", list, all, 0, solo(true));
    // exec-lista: o dono pediu contagem e selos na lista; dinheiro e tokens continuam proibidos ali
    const listed = (await app.json("/api/runs")).runs.find((r: any) => r.id === app.runId(run));
    const item = page.getByTestId("run-item");
    await expect(item).toHaveCount(1);
    await expect(page.getByTestId("run-count")).toHaveText("1 execução");
    // F3: o cartão tem também o selo de status (ícone e texto)
    expect((await item.locator(".badge").allInnerTexts()).filter((t) => !/(concluído|falhou|em andamento|inativo|desconhecido)$/.test(t))).toEqual([
      ...(listed.workers ? [`${listed.workers} ${listed.workers === 1 ? "worker" : "workers"}`] : []),
      ...(listed.judges ? [`${listed.judges} ${listed.judges === 1 ? "juiz" : "juízes"}`] : []),
      ...(listed.over200k ? [`${listed.over200k} acima de 200k`] : []),
    ]);
    await expect(page.locator("main")).not.toContainText(/tokens|chamadas/);
    // F3: o cartão mostra o equivalente em US$, e todo número dele aponta a fonte
    if ((await item.getByTestId("run-custo").innerText()) !== "sem dado") {
      await expect(item.getByTestId("run-custo").locator("button[data-metric]")).toHaveCount(1);
      await item.getByTestId("run-custo").locator("button[data-metric]").click();
      await expect(page.getByTestId("provenance")).toContainText(/:\d+/);
      await page.keyboard.press("Escape");
    }

    const graph = () => openRun(page, app, run);
    // toda métrica da tela, também as do cabeçalho da execução
    // focar um número do nó abre o cartão daquele nó (dono, cartao-b B-2): o cartão é percorrido à parte, não aqui
    const inGraph = () => page.locator('[data-metric]:not([data-testid="agent-card"] *)');
    const v5Graph = () => page.locator('[data-testid="graph"] [data-metric]');
    // um nó só: o total não se repete no cabeçalho (dono: nenhum dado duplicado na mesma tela)
    await walk(page, gold, "grafo", graph, inGraph, 1, solo(true), atLeast(v5Graph, 1));
    await nothingOutside(page, "grafo", gold);
    await expect(page.getByTestId("graph-total")).toHaveCount(0);
    for (const id of ["node-own-usd"])
      expect(await page.getByTestId(id).evaluate((e) => !!(e.closest("[data-metric]") ?? e.querySelector("[data-metric]"))), id).toBe(true);

    const card = async () => {
      await graph();
      await openCard(page, node(page, run));
    };
    await walk(page, gold, "cartão", card, () => page.getByTestId("agent-card").locator(SELF), 9, solo(true),
      atLeast(() => page.getByTestId("agent-card").locator("[data-metric]"), 9));
    await nothingOutside(page, "cartão", gold);

    // presença mínima em cada painel: contexto e decisões não registrados; uma métrica na conversa; cinco categorias nos tokens
    for (const [tab, min] of [["contexto", 0], ["io", 0], ["decisoes", 0], ["tokens", 5]] as const) {
      let panel: Locator;
      const detail = async () => {
        await graph();
        await openDetail(page, app, run);
        panel = await openDetailTab(page, tab);
      };
      // entrada e saída pode mostrar valores de uma chamada só
      await walk(page, gold, `detalhe ${tab}`, detail, () => page.getByTestId("detail").locator(SELF).or(panel.locator("[data-metric]")), min, (c) => ({ runs: [run], exact: !(tab === "io" && c.inTab) }), // só o conteúdo da aba io mostra valor de uma chamada
        () => expect.poll(() => tabValued(page, panel!), { message: `aba ${tab}` }).toBeGreaterThanOrEqual(min));
      // o mínimo é da aba, não do painel inteiro (o cabeçalho não conta)
      await expect.poll(() => tabValued(page, panel!), { message: `aba ${tab}` }).toBeGreaterThanOrEqual(min);
      expect((await panel!.innerText()).trim().length, tab).toBeGreaterThan(0);
      if (run === "solo-main" && (tab === "contexto" || tab === "decisoes")) await expect(panel!).toContainText(/não registrad[oa]/i);
      await nothingOutside(page, `detalhe ${tab}`, gold);
    }
    for (const [tab, min] of [["tab-linha", 1], ["tab-tabela", 3]] as const) {
      let panel: Locator;
      const view = async () => {
        await graph();
        await page.getByTestId(tab).click();
        panel = await panelOf(page, tab);
      };
      await walk(page, gold, tab, view, () => panel.locator(SELF), min, solo(true), atLeast(() => panel.locator("[data-metric]"), min));
      await nothingOutside(page, tab, gold);
    }
    const finops = () => openFinops(page, app);
    await walk(page, gold, "finops", finops, all, 5, solo(true));
    await expect(page.locator(".recharts-wrapper").first()).toBeVisible();
    await nothingOutside(page, "finops", gold);
    await noChartPopups(page, "finops");
    await page.goto(app.url("/ingestao"));
    await expect(page.getByTestId("fontes-situacao")).toBeVisible();
    // contadores de ingestão não são métrica de agente: números soltos são permitidos só aqui
    await nothingOutside(page, "ingestao", gold, { pureNumbers: false });
    await expect(page.locator("main [data-metric]")).toHaveCount(0);
  });
}

test("E-PROV cartões, faces e topo apontam as linhas da execução certa, também com filhos, irmãos iguais, handoff e Codex", async ({ page, start }) => {
  const before = Date.now();
  const app = await start();
  const after = Date.now();
  test.setTimeout(900_000); // cada número do cenário é clicado e conferido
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
  const faces = () => page.locator('[data-metric]:not([data-testid="agent-card"] *)'); // faces e cabeçalho; o cartão que o foco abre é percorrido à parte

  // mais de 4 irmãos abrem agrupados: o grafo tem o supervisor e o grupo; cada agente se abre pela lista do grupo
  await openRun(page, app, "six-main");
  await recolher(page); // F9a: o contêiner dos workers abre aberto; este trecho confere o grupo recolhido
  await expect(page.getByTestId("node")).toHaveCount(1);
  await expect(page.getByTestId("node-group")).toHaveCount(1);

  for (const [root, id, hasChildren] of [
    ["sup-main", "sup-main", true], ["six-main", "agent-six-3", false], ["tree-bot-a", "tree-bot-a", true], ["codex-main", "codex-main", false],
    ["dup-main", "dup-main", false], // chamada repetida com valores que divergem (10, 500, 20): só a linha dos 500 sustenta
  ] as const) {
    const graph = async () => {
      await openRun(page, app, root);
      if (root === "six-main") await recolher(page);
      if (root === "six-main") await expect(page.getByTestId("node-group")).toBeVisible();
      else await expect(node(page, id)).toBeVisible();
    };
    const scope = (c: Ctx): Scope => {
      if (c.column) return { runs: c.column === "own" ? [id] : spawned(id), exact: true };
      if (c.node) return { runs: c.face === "subtree" ? spawned(c.node) : [c.node], exact: true };
      if (c.passos === "total") return { runs: alcancadas(root), exact: true };
      if (c.passos === "handoff") return { runs: alcancadas(root).filter((r) => !spawned(root).includes(r)), exact: true };
      return { runs: spawned(root), exact: true };
    };
    // o mínimo da v5 continua nas faces dos nós e no total, não no que o cabeçalho tiver a mais
    const nodeFaces = () => page.locator('[data-testid="node"] [data-metric], [data-testid="node"][data-metric], [data-testid="run-total-usd"][data-metric], [data-testid="run-total-usd"] [data-metric]');
    await walk(page, gold, `faces ${root}`, graph, faces, hasChildren || root === "six-main" ? 2 : 1, scope,
      () => expect.poll(() => valued(nodeFaces()), { message: `faces ${root}` }).toBeGreaterThanOrEqual(hasChildren || root === "six-main" ? 2 : 1));
    await nothingOutside(page, `grafo ${root}`, gold);
    const card = async () => {
      await graph();
      if (root === "six-main") await abrirDoGrupo(page, id);
      else await openCard(page, node(page, id));
    };
    await walk(page, gold, `cartão ${id}`, card, () => page.getByTestId("agent-card").locator(SELF), hasChildren ? 18 : 9, scope,
      atLeast(() => page.getByTestId("agent-card").locator("[data-metric]"), hasChildren ? 18 : 9));
    await nothingOutside(page, `cartão ${id}`, gold);
    // o detalhe de cada execução do cenário, com ou sem filhos, nas quatro abas
    for (const [tab, min] of [["contexto", 0], ["io", 0], ["decisoes", 0], ["tokens", 5]] as const) {
      let panel: Locator;
      const detail = async () => {
        await graph();
        await openDetail(page, app, id);
        panel = await openDetailTab(page, tab);
      };
      await walk(page, gold, `${tab} ${id}`, detail, () => page.getByTestId("detail").locator(SELF).and(page.locator(':not([data-testid="agent-card"] *)')).or(panel.locator("[data-metric]")), min, (c) => ({ runs: [id], exact: !(tab === "io" && c.inTab) }),
        () => expect.poll(() => tabValued(page, panel!), { message: `${tab} ${id}` }).toBeGreaterThanOrEqual(min));
      await nothingOutside(page, `${tab} ${id}`, gold);
    }
  }
});
