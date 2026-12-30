// O topo da página e a comparação de tempo saem da resposta pronta, com a hora dela; tarefa encerrada já medida não é relida.
// Nas filas, o servidor e a linha de conta são de mentira; nas contas, o banco é de verdade, com dados inventados.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET as rotaComparacao } from "../../src/app/api/comparacao-tempo/route";
import { tmp } from "./helpers";

const cena = vi.hoisted(() => ({
  falso: true,
  quebra: false,
  aquece: vi.fn<(itens: { url: string }[]) => void>(),
  guardadas: [] as { url: string; status: number; corpo: string; em: number }[],
  presas: [] as string[],
  /** arquivos de verdade, na pasta do banco da cena */
  disco: false,
  versao: "v-teste",
}));

vi.mock("../../src/server/config", async (original) => {
  const real = await original<typeof import("../../src/server/config")>();
  return { ...real, loadConfig: (...a: Parameters<typeof real.loadConfig>) => (cena.falso ? {} : real.loadConfig(...a)) };
});
vi.mock("../../src/server/db", async (original) => {
  const real = await original<typeof import("../../src/server/db")>();
  return { ...real, openDb: (...a: Parameters<typeof real.openDb>) => (cena.falso ? {} : real.openDb(...a)) };
});
vi.mock("../../src/server/factories", async (original) => {
  const real = await original<typeof import("../../src/server/factories")>();
  return { ...real, lerDeclaracao: (...a: Parameters<typeof real.lerDeclaracao>) => (cena.falso ? { declaradas: [] } : real.lerDeclaracao(...a)) };
});
vi.mock("../../src/server/prontas", async (original) => ({ ...(await original<object>()), aquece: cena.aquece }));
vi.mock("../../src/server/respostas-arquivo", async (original) => {
  const real = await original<Record<string, unknown>>();
  return {
  ...real,
  caminhoDoArquivo: (db: string) => (cena.disco ? join(db, "..", "respostas-prontas.json") : "loja-aurora.json"),
  versaoDoBuild: () => cena.versao,
  leArquivo: (...a: unknown[]) => (cena.disco ? (real.leArquivo as (...b: unknown[]) => unknown)(...a) : cena.guardadas),
  gravaArquivo: (...a: unknown[]) => (cena.disco ? (real.gravaArquivo as (...b: unknown[]) => unknown)(...a) : true),
  };
});
vi.mock("node:worker_threads", () => ({
  Worker: class {
    ouvem = new Map<string, (m?: unknown) => void>();
    on(tipo: string, f: (m?: unknown) => void) {
      this.ouvem.set(tipo, f);
      return this;
    }
    unref() {}
    postMessage({ id, url }: { id: number; url: string }) {
      if (cena.quebra) queueMicrotask(() => this.ouvem.get("error")!());
      else if (!cena.presas.some((p) => url.includes(p))) queueMicrotask(() => this.ouvem.get("message")!({ id, status: 200, corpo: url }));
    }
  },
}));

const SITE = "http://127.0.0.1";
const GERAL = "http://painel/interno/comparacao";
const HORA = 60 * 60_000;
const logo = <T>(p: Promise<T>) => Promise.race([p, new Promise<"demorou">((ok) => setTimeout(() => ok("demorou"), 500))]);
const pedeComparacao = (tarefa: number) => Promise.resolve(rotaComparacao(new Request(`${SITE}/api/comparacao-tempo?tarefa=${tarefa}`))) as Promise<Response>;

beforeEach(() => {
  (globalThis as { observatory?: unknown }).observatory = undefined;
  process.env.OBS_DB = "loja-aurora.db";
  delete process.env.OBS_SO_CONTAS;
  cena.falso = true;
  cena.quebra = false;
  cena.guardadas.length = 0;
  cena.presas = [];
  cena.disco = false;
  cena.versao = "v-teste";
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("B-1: caminho e siglas prontos saem na hora, com a hora deles, e a conta nova presa", async () => {
  const em = Date.now() - 10 * 60_000;
  const alvos = ["/api/caminho?tarefa=205&periodo=semana", "/api/siglas"];
  for (const alvo of alvos) cena.guardadas.push({ url: `http://painel${alvo}`, status: 200, corpo: "pronta", em });
  cena.presas = ["/api/caminho", "/api/siglas", "/api/tarefas", "/api/tokenomics", "/interno"];
  const { reply } = await import("../../src/server/runtime");
  for (const alvo of alvos) {
    const r = await logo(Promise.resolve(reply(() => ({}), new Request(SITE + alvo)) as Response | Promise<Response>));
    expect(r).not.toBe("demorou");
    expect(await (r as Response).text()).toBe("pronta");
    expect((r as Response).headers.get("x-dados-de")).toBe(new Date(em).toISOString());
  }
});

test("B-2: a comparação guardada há 2 horas atende qualquer tarefa na hora, com a hora dela", async () => {
  const em = Date.now() - 2 * HORA;
  const numeros = { casos: 8, mediana: { trabalhoMs: 1, esperaMs: 2 }, p90: null, p99: null, href: "/desempenho" };
  cena.guardadas.push({ url: GERAL, status: 200, corpo: JSON.stringify({ grupos: { "": numeros }, tarefas: { 205: "", 319: "" } }), em });
  cena.presas = ["/interno"];
  for (const [tarefa, esperado] of [[205, numeros], [319, numeros], [999, null]] as const) {
    const r = await logo(pedeComparacao(tarefa));
    expect(r).not.toBe("demorou");
    expect((r as Response).headers.get("x-dados-de")).toBe(new Date(em).toISOString());
    expect(await (r as Response).json()).toEqual({ comparacao: esperado, dadosDe: new Date(em).toISOString() });
  }
});

test("B-2: a comparação guardada em arquivo vale um dia; as outras respostas seguem valendo 30 min", async () => {
  const { gravaArquivo, leArquivo } = await vi.importActual<typeof import("../../src/server/respostas-arquivo")>("../../src/server/respostas-arquivo");
  const arquivo = join(tmp(), "comparacao-guardada.json");
  gravaArquivo(arquivo, "forma-1", [{ url: GERAL, status: 200, corpo: "{}", em: Date.now() - 2 * HORA }]);
  expect(leArquivo(arquivo, "forma-1", Date.now())).toHaveLength(0);
  expect(leArquivo(arquivo, "forma-1", Date.now(), 24 * HORA)).toHaveLength(1);
  expect(leArquivo(arquivo, "forma-2", Date.now(), 24 * HORA)).toHaveLength(0);
});

test("B-1: sem conta geral guardada, a rota responde a conta só da tarefa, sem esperar a geral", async () => {
  cena.presas = ["/interno"];
  const r = await logo(pedeComparacao(205));
  expect(r).not.toBe("demorou");
  expect(await (r as Response).text()).toBe("http://painel/api/comparacao-tempo?tarefa=205");
});

test("falha: a linha da comparação cai sem nada guardado e a rota responde 500", async () => {
  cena.quebra = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
  const r = await logo(pedeComparacao(205));
  expect(r).not.toBe("demorou");
  expect((r as Response).status).toBe(500);
});

test("B-1: ao ligar, siglas e comparação não entram no aquecimento; a comparação entra 5 min depois", async () => {
  vi.useFakeTimers();
  try {
    const { runtime } = await import("../../src/server/runtime");
    cena.aquece.mockClear();
    runtime();
    const aquecidas = () => cena.aquece.mock.calls.flatMap(([itens]) => itens.map((i) => i.url));
    expect(aquecidas()).not.toContain("http://painel/api/siglas");
    expect(aquecidas()).not.toContain(GERAL);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(aquecidas()).toContain(GERAL);
  } finally {
    vi.useRealTimers();
  }
});

const DO_TOPO = ["/api/faixa", "/api/siglas", "/api/caminho?tarefa=7"];
/** Liga o runtime numa pasta nova, com o arquivo do topo que outro build deixou. */
async function topoGuardado(idade: number, formato = "topo-1") {
  const dir = tmp();
  cena.disco = true;
  cena.versao = "v-novo";
  cena.presas = ["/api/", "/interno"];
  process.env.OBS_DB = join(dir, "obs.db");
  const em = Date.now() - idade;
  const arquivo = join(dir, "topo-respostas-prontas.json");
  const guardadas = DO_TOPO.map((a) => ({ url: `http://painel${a}`, status: 200, corpo: JSON.stringify({ de: a }), em }));
  writeFileSync(arquivo, JSON.stringify({ versao: formato, guardadas }));
  vi.resetModules();
  const { reply } = await import("../../src/server/runtime");
  const pede = (alvo: string) => logo(Promise.resolve(reply(() => ({}), new Request(SITE + alvo)) as Response | Promise<Response>));
  return { em, arquivo, pede };
}

test("topo: depois de subir outro build, horas depois, a primeira visita recebe a guardada com a hora dela no cabeçalho e no JSON", async () => {
  const { em, pede } = await topoGuardado(2 * HORA);
  for (const alvo of DO_TOPO) {
    const r = await pede(alvo);
    expect(r, alvo).not.toBe("demorou");
    expect((r as Response).headers.get("x-dados-de")).toBe(new Date(em).toISOString());
    expect(await (r as Response).json()).toEqual({ de: alvo, dadosDe: new Date(em).toISOString() });
  }
});

test("topo: a conta nova vai para o arquivo do topo, com o formato e sem a hora dentro do corpo", async () => {
  const { arquivo, pede } = await topoGuardado(2 * HORA);
  cena.presas = [];
  await pede("/api/faixa");
  await vi.waitFor(() => {
    const lido = JSON.parse(readFileSync(arquivo, "utf8"));
    expect(lido.versao).toBe("topo-1");
    expect(lido.guardadas.find((g: { url: string }) => g.url === "http://painel/api/faixa").corpo).toBe("http://painel/api/faixa");
  });
});

test("topo: arquivo de outro formato ou com mais de 24 h não é servido", async () => {
  expect(await (await topoGuardado(2 * HORA, "topo-0")).pede("/api/faixa")).toBe("demorou");
  (globalThis as { observatory?: unknown }).observatory = undefined;
  expect(await (await topoGuardado(25 * HORA)).pede("/api/siglas")).toBe("demorou");
});

const MIN = 60_000;
/** Nove tarefas concluídas e uma cancelada da "Loja Aurora", cada uma com uma execução encerrada de 20 min. */
async function loja() {
  cena.falso = false;
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
  vi.stubEnv("OBS_NOW", "2026-12-21T12:00:00.000Z");
  const { openDb } = await import("../../src/server/db");
  const db = openDb(join(tmp(), "comparacao-geral.db"));
  const inicio = Date.parse("2026-12-20T10:00:00.000Z");
  const iso = (m: number) => new Date(inicio + m * MIN).toISOString();
  const items = Array.from({ length: 10 }, (_, i) => {
    const numero = 205 + i;
    const id = i + 1;
    const despacho = `ctx_${numero.toString(16).padStart(8, "0")}`;
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (?, ?, 'claude-code', ?, 'supervisor', ?, ?, 'loja-aurora', 'done')")
      .run(id, `run-${id}`, `Loja Aurora ${numero}`, iso(0), iso(20));
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'inventado.jsonl', 1, 'inventado', ?)")
      .run(id, iso(0), `You are working inside Orca.\n--task-id task_inventada --dispatch-id ${despacho}\n=== TASK ===\nLoja Aurora ${numero}`, `pedido-${id}`);
    for (const m of [0, 2 + i / 10, 15, 17]) usa(db, id, iso(m), `${id}-${m}`);
    return {
      uid: `aurora-${numero}`, number: numero, title: `Loja Aurora ${numero}`, description: null, status: i === 9 ? "canceled" : "done",
      bot: "aurora", createdAt: iso(0), updatedAt: iso(20), closedAt: iso(20),
      dispatches: [{ ref: despacho, latest: null, title: `Despacho ${numero}`, state: "completed", startedAt: iso(0), settledAt: iso(20), pr: null }],
    };
  });
  db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
  return { db, iso };
}

function usa(db: import("../../src/server/db").Db, run: number, ts: string, id: string) {
  db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-haiku-5-5', 10, 5, 'inventado.jsonl', 1, 'inventado', '{}')")
    .run(id, run, ts);
}

test("B-2: a conta geral dá, para cada tarefa, o mesmo número da conta por tarefa", async () => {
  const { db } = await loja();
  try {
    const { comparacaoDaTarefa, comparacaoTempo, comparacoesDeTempo } = await import("../../src/server/metrics");
    const geral = comparacoesDeTempo(db);
    expect(comparacaoDaTarefa(geral, 205)?.casos).toBe(9);
    expect(comparacaoDaTarefa(geral, 214)).toBeNull(); // cancelada: fora da coorte
    for (let numero = 205; numero <= 214; numero++) expect(comparacaoDaTarefa(geral, numero)).toEqual(comparacaoTempo(db, numero));
  } finally {
    db.close();
  }
});

test("B-3: tarefa encerrada sem mudança não é relida; mudou uma, só ela se refaz", async () => {
  const { db, iso } = await loja();
  try {
    const { comparacoesDeTempo } = await import("../../src/server/metrics");
    const prepara = vi.spyOn(db.raw, "prepare");
    // cada tarefa medida começa por ler o fim das execuções dela
    const medidas = () => prepara.mock.calls.filter(([sql]) => String(sql).startsWith("SELECT ended_at FROM run WHERE id IN")).length;
    const antes = comparacoesDeTempo(db);
    expect(medidas()).toBe(9);
    prepara.mockClear();
    expect(comparacoesDeTempo(db)).toEqual(antes);
    expect(medidas()).toBe(0);
    usa(db, 1, iso(19), "registro-novo");
    prepara.mockClear();
    comparacoesDeTempo(db);
    expect(medidas()).toBe(1);
  } finally {
    db.close();
  }
});
