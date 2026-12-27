// F26 caminho-dados: as abas conversam. O recorte (factory, tarefa, execução) vale nas três listas, e o caminho até um
// agente só mostra elo que o banco prova. Dados sintéticos com a forma dos registros reais; relógio fixo.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { listRuns } from "../../src/server/metrics";
import { tmp } from "./helpers";

// as rotas rodam com o banco do teste, sem ligar a leitura contínua; o que a rota não acha segue dando 404
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  const abertos = new Map<string, any>();
  const banco = () => abertos.get(process.env.OBS_DB!) ?? (abertos.set(process.env.OBS_DB!, abre(process.env.OBS_DB!)), abertos.get(process.env.OBS_DB!));
  return {
    ...real,
    now: () => new Date("2026-12-22T22:00:00.000Z"),
    reply: (make: any) => {
      const corpo = make(banco());
      return corpo === undefined ? Response.json({ erro: "não encontrado" }, { status: 404 }) : Response.json(corpo);
    },
  };
});

const AGORA = new Date("2026-12-22T22:00:00.000Z"); // terça-feira, 19h em São Paulo
const YAML = `
- { id: horta, nome: Factory Horta, resumo: O app da horta., repos: [horta-app] }
- { id: padaria, nome: Factory Padaria, resumo: O site da padaria., repos: [padaria-site] }
- { id: museu, nome: Factory Museu, resumo: O acervo do museu., repos: [museu] }
`;
const HORTA = "/home/fake/orca/workspaces/horta-app/canteiro";
const min = (n: number) => new Date(AGORA.getTime() - n * 60_000).toISOString();

let db: Db;
type Linha = { cwd?: string; kind?: string; role?: string | null; ini?: string; task?: string | null };
function run(id: number, { cwd = "/tmp/cvg-wt-abc", kind = "main", role = null, ini = min(400 - id), task = null }: Linha = {}) {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, task_id, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', ?, ?, '', ?, ?, ?, ?, 'done', ?)")
    .run(id, `r${id}`, kind, role, cwd, task, ini, ini, AGORA.getTime() - 100 * 60_000);
  db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', 100, 10, 0, 0, 0, 'fake.jsonl', 1, ?, '{}')`).run(`m${id}`, id, ini, ini);
}
const liga = (de: number, para: number, kind = "spawn") => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, ?, 'teste', 0, 'teste')").run(de, para, kind);
const despacho = (ref: string, startedAt: string) => ({ ref, latest: null, title: `Despacho ${ref}`, state: "completed", startedAt, settledAt: null });
const tarefa = (number: number, dispatches: any[] = []) => ({ number, title: `Tarefa ${number}`, description: null, status: "in_progress", bot: "bot-a", createdAt: min(600), updatedAt: min(60), dispatches });
/** O 1º pedido do supervisor traz o `--dispatch-id`: é o que liga a tarefa à execução. */
const pedido = (id: number, ref: string) =>
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'fake.jsonl', 1, ?, ?)")
    .run(id, min(300), `You are working inside Orca. Use --dispatch-id ${ref} here.\n=== TASK ===\nfaça`, min(300), `e${id}`);
const meta = (key: string, value: unknown) => db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)").run(key, JSON.stringify(value));

/**
 * Tarefa 10 (Horta): supervisores 2 e 6. O bot 1 chamou o 2; o 2 chamou o worker 3; o 3, o sub-worker 4; o juiz 5 avaliou o 3; o 6 chamou o worker 7.
 * Tarefa 11 (Padaria): supervisor 8. Tarefa 12: nenhum despacho. Tarefa 13: despacho sem sessão. Tarefa 14 (Horta): o mesmo supervisor 6, mais tarde.
 * Conversa 9, aberta à mão na Horta, com o agente 10. Executor 11, solto. Linha sintética 12 da Factory, na Horta.
 */
beforeEach(() => {
  const banco = join(tmp(), "obs.db");
  db = openDb(banco);
  run(1, { cwd: "/home/fake/.orca/bots/bot-a", kind: "bot" });
  run(2, { cwd: HORTA, ini: "2026-12-22T00:10:00.000Z" }); // 21/12, 21h10 em São Paulo
  run(3); run(4); run(5, { cwd: "/tmp/cvg-judge-abc", role: "judge" });
  run(6, { cwd: HORTA, ini: "2026-12-22T14:05:00.000Z" }); // hoje, 11h05
  run(7);
  run(8, { cwd: "/home/fake/padaria-site" });
  run(9, { cwd: "/home/fake/horta-app" }); run(10);
  run(11, { cwd: HORTA, task: "T-20261222-regador" });
  run(12, { cwd: HORTA, kind: "fabrica_role", role: "supervisor" });
  liga(1, 2); liga(2, 3); liga(3, 4); liga(3, 5, "participated"); liga(6, 7); liga(9, 10);
  pedido(2, "ctx_a1"); pedido(6, "ctx_b2"); pedido(8, "ctx_c3");
  meta("orca", { items: [
    tarefa(10, [despacho("ctx_a1", min(390)), despacho("ctx_b2", min(380))]),
    tarefa(11, [despacho("ctx_c3", min(370))]),
    tarefa(12),
    tarefa(13, [despacho("ctx_nunca", min(5))]),
    tarefa(14, [despacho("ctx_b2", min(350))]),
  ] });
  meta("soltos", { 11: "sem supervisor no registro" });
  const declaracao = join(tmp(), "factories.yaml");
  writeFileSync(declaracao, YAML);
  vi.stubEnv("OBS_DB", banco);
  vi.stubEnv("OBS_FACTORIES", declaracao);
  vi.stubEnv("OBS_NOW", AGORA.toISOString());
});

const ROTAS: Record<string, () => Promise<any>> = {
  "/api/runs": () => import("../../src/app/api/runs/route"),
  "/api/traces": () => import("../../src/app/api/traces/route"),
  "/api/tarefas": () => import("../../src/app/api/tarefas/route"),
  "/api/caminho": () => import(`../../src/app/api/${"caminho"}/route`).catch(() => ({})),
};
async function pede(url: string): Promise<{ status: number; corpo: any }> {
  const rota = await ROTAS[url.split("?")[0]!]!();
  expect(typeof rota.GET, `${url.split("?")[0]} responde GET`).toBe("function");
  const r: Response = await rota.GET(new Request(`http://127.0.0.1${url}`));
  return { status: r.status, corpo: await r.json() };
}
const ids = (linhas: any[]) => linhas.map((r) => r.id);
const execucoes = async (q: string) => (await pede(`/api/runs?limit=50${q}`)).corpo;
const traces = async (q: string) => (await pede(`/api/traces?limit=200&${q}`)).corpo;
const caminho = async (q: string) => (await pede(`/api/caminho?${q}`)).corpo;

test("CD-1 as execuções de uma tarefa são os supervisores chamados para ela, mesmo que a conversa de um bot os tenha chamado", async () => {
  const da10 = await execucoes("&tarefa=10");
  expect(ids(da10.runs)).toEqual([6, 2]);
  expect([da10.count, da10.all]).toEqual([2, 2]);
  expect(da10.runs[1]).toMatchObject({ workers: 2, judges: 1 });
  expect(ids((await execucoes("&tarefa=12")).runs)).toEqual([]);
  expect((await execucoes("&tarefa=13")).count).toBe(0);
  // sem recorte a lista segue como sempre: o supervisor 2 vem dentro da conversa do bot
  expect(ids((await execucoes("")).runs)).toEqual([9, 8, 1, 6]);
});

test("CD-2 a lista de execuções filtra por factory: supervisores e conversas dela, e o que rodou sem supervisor vai para o grupo", async () => {
  const horta = await execucoes("&factory=horta");
  expect(ids(horta.runs)).toEqual([9, 6, 2]);
  expect(horta.count).toBe(3);
  expect(horta.grupos.flatMap((g: any) => ids(g.runs))).toEqual([11]);
  expect(ids((await execucoes("&factory=padaria")).runs)).toEqual([8]);
  expect(ids((await execucoes("&factory=sem-factory")).runs)).toEqual([1]);
  for (const vazia of ["museu", "nao-existe"]) expect(await execucoes(`&factory=${vazia}`), vazia).toMatchObject({ runs: [], count: 0, all: 0 });
});

test("CD-3 a lista de traces filtra por factory, por tarefa e por execução, junto dos outros filtros; o título da folha segue valendo", async () => {
  expect(ids((await traces("factory=horta")).rows).sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7, 9, 10, 11]);
  expect(ids((await traces("tarefa=10")).rows).sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7]);
  expect(ids((await traces("run=2")).rows).sort((a, b) => a - b)).toEqual([2, 3, 4, 5]);
  const juizes = await traces("tarefa=10&papel=juiz");
  expect(ids(juizes.rows)).toEqual([5]);
  expect(juizes.stats.traces).toBe(1);
  expect((await traces("factory=museu")).count).toBe(0);
  // sem recorte, todas; e o título de uma folha não é confundido com o número de uma tarefa
  expect((await traces("")).count).toBe(11);
  expect(await traces("tarefa=Regador%20novo")).toMatchObject({ total: 11, count: 0 });
});

test("CD-4 a lista de tarefas filtra por factory", async () => {
  const numeros = async (q: string) => (await pede(`/api/tarefas${q}`)).corpo.tarefas.map((t: any) => t.numero);
  expect(await numeros("")).toEqual([14, 13, 12, 11, 10]);
  expect(await numeros("?factory=horta")).toEqual([14, 10]);
  expect(await numeros("?factory=padaria")).toEqual([11]);
  expect(await numeros("?factory=sem-factory")).toEqual([13, 12]);
  expect(await numeros("?factory=museu")).toEqual([]);
});

test("CD-5 o caminho sobe do agente ao supervisor mais próximo, à tarefa e à factory, cada passo com o seu endereço", async () => {
  const [horta, tarefa10] = [
    { tipo: "factory", nome: "Factory Horta", href: "/factories/horta" },
    { tipo: "tarefa", nome: "Tarefa 10", href: "/tarefas/10" },
  ];
  const execucao = { tipo: "execucao", nome: "de 21/12 às 21:10", href: "/?run=2" };
  expect((await caminho("factory=horta")).passos).toEqual([horta]);
  expect((await caminho("tarefa=10")).passos).toEqual([horta, tarefa10]);
  expect((await caminho("run=2")).passos).toEqual([horta, tarefa10, execucao]);
  // worker, sub-worker e juiz: a execução é a do supervisor deles, não a conversa do bot que o chamou
  for (const id of [3, 4, 5]) {
    const { passos } = await caminho(`trace=${id}`);
    expect(passos.slice(0, 3), `trace ${id}`).toEqual([horta, tarefa10, execucao]);
    expect(passos[3], `trace ${id}`).toMatchObject({ tipo: "trace", href: `/traces/${id}` });
    expect(passos[3].nome, `trace ${id} tem nome`).toBeTruthy();
  }
  // o trace do próprio supervisor também é um passo; aberto na arquitetura, o supervisor é a execução
  expect((await caminho("trace=2")).passos.map((p: any) => p.href)).toEqual(["/factories/horta", "/tarefas/10", "/?run=2", "/traces/2"]);
  expect((await caminho("run=3")).passos.map((p: any) => p.href)).toEqual(["/factories/horta", "/tarefas/10", "/?run=2", "/traces/3"]);
  // o nome do trace é o da lista
  const linha = (await traces("run=2")).rows.find((r: any) => r.id === 3);
  expect((await caminho("trace=3")).passos[3].nome).toBe(linha.name);
  // o supervisor que serviu a duas tarefas fica na do chamado mais novo; hoje mostra só a hora
  expect((await caminho("trace=7")).passos.slice(1, 3)).toEqual([{ tipo: "tarefa", nome: "Tarefa 14", href: "/tarefas/14" }, { tipo: "execucao", nome: "das 11:05", href: "/?run=6" }]);
});

test("CD-6 quando falta um elo, o caminho diz o que falta e não inventa endereço", async () => {
  const conversa = await caminho("trace=10");
  expect(conversa.passos.map((p: any) => [p.tipo, p.href])).toEqual([["factory", "/factories/horta"], ["tarefa", null], ["execucao", "/?run=9"], ["trace", "/traces/10"]]);
  expect(conversa.passos[1].nome).toBe("Sem tarefa registrada");
  expect((await caminho("run=1")).passos.slice(0, 2)).toEqual([{ tipo: "factory", nome: "Sem factory", href: "/factories/sem-factory" }, { tipo: "tarefa", nome: "Sem tarefa registrada", href: null }]);
  expect((await caminho("tarefa=12")).passos).toEqual([{ tipo: "factory", nome: "Sem factory", href: "/factories/sem-factory" }, { tipo: "tarefa", nome: "Tarefa 12", href: "/tarefas/12" }]);
  // sem horário no registro
  db.raw.prepare("UPDATE run SET started_at = NULL WHERE id = 9").run();
  expect((await caminho("run=9")).passos[2].nome).toBe("sem horário registrado");
});

test("CD-7 cada aba do caminho leva à lista do elo logo acima dela, com o número que essa lista mostra", async () => {
  const conta = async (href: string) => {
    const q = href.split("?")[1]!;
    if (href.startsWith("/tarefas?")) return (await pede(`/api/tarefas?${q}`)).corpo.tarefas.length;
    if (href.startsWith("/execucoes?")) return (await execucoes(`&${q}`)).count;
    expect(href).toMatch(/^\/traces\?/);
    return (await traces(q)).count;
  };
  const alvos = ["factory=horta", "factory=padaria", "factory=museu", "factory=sem-factory", "tarefa=10", "tarefa=11", "tarefa=12", "tarefa=13", "tarefa=14", ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap((n) => [`run=${n}`, `trace=${n}`])];
  for (const alvo of alvos) {
    const { abas } = await caminho(alvo);
    expect(Object.keys(abas), alvo).toEqual(["tarefas", "execucoes", "traces"]);
    for (const [nome, aba] of Object.entries<any>(abas)) expect(await conta(aba.href), `${alvo}: aba ${nome} (${aba.href})`).toBe(aba.n);
  }
  const { abas } = await caminho("trace=4");
  expect(abas).toEqual({
    tarefas: { href: "/tarefas?factory=horta", n: 2, por: "Factory Horta" },
    execucoes: { href: "/execucoes?tarefa=10", n: 2, por: "Tarefa Tarefa 10" },
    traces: { href: "/traces?run=2", n: 4, por: "Execução de 21/12 às 21:10" },
  });
  expect((await caminho("trace=10")).abas.execucoes).toEqual({ href: "/execucoes?factory=horta", n: 3, por: "Factory Horta" });
  expect((await caminho("tarefa=12")).abas).toMatchObject({ execucoes: { href: "/execucoes?tarefa=12", n: 0 }, traces: { href: "/traces?tarefa=12", n: 0 } });
});

test("CD-10 cada factory traz quantas execuções e quantos traces as listas dela mostram no período escolhido: o dia deixa de fora o que começou antes, o 6 meses pega tudo", async () => {
  const { factories } = await import("../../src/server/factories");
  // dia (hoje, 22/12): a sessão 2 começou em 21/12 às 21h10, então sai da horta (execuções 3 → 2, traces 9 → 8); a 11 é solta e não conta em execuções.
  // 6 meses: todas as sessões começaram em dezembro, então é o total de sempre.
  const esperado = {
    dia: { horta: { execucoes: 2, traces: 8 }, padaria: { execucoes: 1, traces: 1 }, museu: { execucoes: 0, traces: 0 }, "sem-factory": { execucoes: 1, traces: 1 } },
    "6meses": { horta: { execucoes: 3, traces: 9 }, padaria: { execucoes: 1, traces: 1 }, museu: { execucoes: 0, traces: 0 }, "sem-factory": { execucoes: 1, traces: 1 } },
  } as const;
  for (const periodo of ["dia", "6meses"] as const) {
    const r: any = factories(db, periodo, AGORA);
    expect(Object.fromEntries([...r.factories, r.sem].map((f: any) => [f.id, f.listas])), periodo).toEqual(esperado[periodo]);
  }
  // CD-10 histórico: sem período, a aba conserva 3 execuções e 9 traces.
  const { abas } = await caminho("factory=horta");
  expect([abas.execucoes.n, abas.traces.n]).toEqual([3, 9]);

  // Semana contém as três execuções. No Dia, a 2 fica fora: 00:10Z em 22/12 é 21:10 de 21/12 em São Paulo.
  for (const [periodo, total] of [["semana", 3], ["dia", 2]] as const) {
    const lista = await execucoes(`&factory=horta&periodo=${periodo}`);
    expect(lista.count, periodo).toBe(total);
    const resposta = await caminho(`factory=horta&periodo=${periodo}`);
    expect(resposta.abas.execucoes.n, periodo).toBe(lista.count);
    expect(resposta.abas.traces, periodo).toEqual(abas.traces);
    expect(resposta.abas.tarefas, periodo).toEqual(abas.tarefas);
  }
});

test("CD-8 endereço malformado é 400, e alvo desconhecido responde um caminho vazio, sem virar falha na tela", async () => {
  const status = async (url: string) => (await pede(url)).status;
  for (const q of ["", "?run=abc", "?trace=1%20OR%201", "?tarefa=-1", "?factory=Horta%20App", "?factory=../x"]) expect(await status(`/api/caminho${q}`), `caminho${q}`).toBe(400);
  for (const q of ["?run=999", "?trace=999", "?trace=12", "?tarefa=999", "?factory=nao-existe"]) expect(await pede(`/api/caminho${q}`), `caminho${q}`).toEqual({ status: 200, corpo: { passos: [], abas: null } });
  for (const url of ["/api/runs?factory=A%20B", "/api/runs?limit=5&factory=..", "/api/traces?factory=A%20B", "/api/traces?run=x", "/api/tarefas?factory=A%20B"]) expect(await status(url), url).toBe(400);
});

test("CD-9 a lista de traces abre depressa mesmo com uma sessão enorme, e conta os erros certo", async () => {
  const poe = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, error, src_path, src_line, read_at, key) VALUES (3, ?, ?, 'Bash', '', ?, ?, 'fake.jsonl', 1, ?, ?)");
  db.raw.exec("BEGIN");
  for (let i = 0; i < 9000; i++) {
    poe.run(min(300), "tool_call", `u${i}`, 0, min(300), `c${i}`);
    poe.run(min(299), "tool_result", `u${i}`, i % 100 === 0 ? 1 : 0, min(299), `s${i}`);
  }
  db.raw.exec("COMMIT");
  const { listTraces } = await import("../../src/server/traces");
  const t0 = performance.now();
  const lista = listTraces(db, { limit: 200 }, AGORA);
  const ms = performance.now() - t0;
  expect(lista.rows.find((r) => r.id === 3)).toMatchObject({ tools: 9000, errors: 90 });
  expect(ms, "a busca do erro não percorre a sessão inteira a cada chamada").toBeLessThan(1_500);
  expect((listRuns as any)(db, { tarefa: 10, page: { limit: 50 } }).count).toBe(2);
});
