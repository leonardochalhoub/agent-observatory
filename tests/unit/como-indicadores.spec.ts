// Indicadores de Como Trabalhamos (tarefa 394): B-1 a B-6. Dados 100% inventados ("Loja Aurora").
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { casosDeIndicadores, indicadores, recorta } from "../../src/server/agile/indicadores";
import { openDb, type Db } from "../../src/server/db";
import { tmp, writeLines } from "./helpers";

const cena = vi.hoisted(() => ({
  factory: {} as Record<number, string>,
  tarefas: [] as { numero: number; criadaEm: string; execucoes: number[]; despachos: never[] }[],
  mensagens: [] as number[],
  pedidas: [] as ({ de: string; ate: string } | undefined)[],
}));
vi.mock("../../src/server/factories", async (original) => ({
  ...(await original<typeof import("../../src/server/factories")>()),
  factoryDaTarefa: (t: { numero: number }) => cena.factory[t.numero] ?? "sem-factory",
}));
vi.mock("../../src/server/tarefas", async (original) => ({
  ...(await original<typeof import("../../src/server/tarefas")>()),
  tarefasDoOrca: () => cena.tarefas,
}));
vi.mock("../../src/server/tokenomics", async (original) => ({
  ...(await original<typeof import("../../src/server/tokenomics")>()),
  mensagensDoDono: (_db: unknown, janela?: { de: string; ate: string }) => {
    cena.pedidas.push(janela);
    return cena.mensagens;
  },
}));

// o dia 10/12 de São Paulo inteiro, com as duas bordas dentro
const DIA = { from: new Date("2026-12-10T03:00:00.000Z"), to: new Date("2026-12-11T02:59:59.999Z") };
const em = (hora: string) => `2026-12-10T${hora}:00.000Z`;

let dir = "";
beforeEach(() => {
  dir = tmp();
  cena.factory = {};
  cena.tarefas = [];
  cena.mensagens = [];
  cena.pedidas = [];
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("OBS_FACTORY_ROOTS", "");
  vi.stubEnv("OBS_AGILE", join(dir, "agile"));
  vi.stubEnv("OBS_AGENTES", join(dir, "indice.jsonl"));
  vi.stubEnv("FACTORY_SPECS_DIR", join(dir, "specs"));
  vi.stubEnv("FABRICA_AGORA_DIR", join(dir, "agora"));
});
afterEach(() => void vi.unstubAllEnvs());

/** Banco vazio. */
function banco(): Db {
  return openDb(join(dir, "obs.db"));
}

/** Uma chamada inventada em cada execução pedida, que é o que faz dela um agente da tarefa. */
function usa(db: Db, execucoes: number[]): void {
  const insere = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, provider, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, 'anthropic', 'x', 1, ?, '{}')",
  );
  for (const id of execucoes) insere.run(`m${id}`, id, em("04:00"));
}

/** A tarefa do Orca (simulada) com as execuções dela. */
const tarefa = (numero: number, criadaEm: string, execucoes: number[]) => ({ numero, criadaEm, execucoes, despachos: [] as never[] });

let ordem = 0;
/** Grava um acontecimento e devolve o id dele. */
function ev(db: Db, numero: number, quando: string, tipo: string, dados: unknown = {}, quem = "bot-a"): string {
  const id = `e${++ordem}`;
  db.raw
    .prepare("INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(`u${numero}`, numero, id, ordem, quando, tipo, quem, typeof dados === "string" ? dados : JSON.stringify(dados));
  return id;
}

const ciclo = (folha: string, inicio: string | null, fim: string | null, aceita: boolean) => ({
  task_id: folha, ...(inicio ? { started_at: inicio } : {}), ...(fim ? { ended_at: fim } : {}), accepted: aceita, size: "S",
});

/** O `runs.jsonl` de um projeto, achado pelo cursor como na ingestão. */
function medidor(db: Db, projeto: string, linhas: unknown[]): string {
  const arquivo = join(dir, projeto, "factory", "runs.jsonl");
  writeLines(arquivo, linhas);
  db.raw.prepare(`INSERT INTO cursor (path, "offset", line, state, updated_at) VALUES (?, 0, 0, '{}', ?)`).run(arquivo, em("04:00"));
  return join(dir, projeto);
}

/** Declara as factories, cada uma com um repositório. */
function declara(repos: Record<string, string>): void {
  writeFileSync(join(dir, "factories.yaml"), Object.entries(repos).map(([id, repo]) => `- id: ${id}\n  nome: ${id}\n  repos:\n    - ${JSON.stringify(repo)}\n`).join(""));
}

/** Tarefa criada às 04:00 e concluída `minutos` depois. */
function pronta(db: Db, numero: number, minutos: number): void {
  ev(db, numero, em("04:00"), "made", { status: "in_progress" });
  ev(db, numero, new Date(Date.parse(em("04:00")) + minutos * 60_000).toISOString(), "status", { from: "in_progress", to: "done" });
}

test("B-1 com 9 casos saem mediana e maior; com 10 saem os quatro", () => {
  const db = banco();
  for (let i = 1; i <= 9; i++) pronta(db, i, i * 10);
  const nove = indicadores(db, { trecho: DIA }).tempos.cicloTarefaMin;
  expect(nove).toEqual({ casos: 9, mediana: 50, p90: null, p99: null, maior: 90 });
  pronta(db, 10, 100);
  const dez = indicadores(db, { trecho: DIA }).tempos.cicloTarefaMin!;
  // posições 9 x 0,9 = 8,1 e 9 x 0,99 = 8,91 na lista 10..100
  expect([dez.casos, dez.mediana, dez.maior]).toEqual([10, 55, 100]);
  expect(dez.p90).toBeCloseTo(91);
  expect(dez.p99).toBeCloseTo(99.1);
});

test("B-2 banco vazio e factory inexistente: tudo nulo com motivo, nunca zero", () => {
  const db = banco();
  for (const factory of [undefined, "nao-existe"]) {
    const r = indicadores(db, { trecho: DIA, factory });
    for (const [campo, valor] of [...Object.entries(r.tempos), ...Object.entries(r.contagens), ...Object.entries(r.falhas)]) {
      expect(valor, campo).toBeNull();
      expect(r.semDado[campo], campo).toBeTruthy();
    }
  }
  expect(indicadores(db, { trecho: DIA }).semDado.agentes).toBe("catalogo-nao-lido");
  expect(indicadores(db, { trecho: DIA, factory: "nao-existe" }).semDado.agentes).toBe("sem-ligacao-com-factory");
});

test("B-3 recusada e depois aceita conserta; sem aceita fica sem conserto; a mesma folha em outro projeto não conserta", () => {
  const db = banco();
  medidor(db, "aurora", [
    ciclo("f1", em("04:00"), em("04:10"), false),
    ciclo("f1", em("04:20"), em("04:30"), false),
    ciclo("f1", em("04:40"), em("05:00"), true),
    ciclo("f2", em("05:00"), em("05:10"), false),
  ]);
  medidor(db, "boreal", [ciclo("f2", em("06:00"), em("06:10"), true)]);
  const r = indicadores(db, { trecho: DIA });
  expect(r.falhas).toEqual({ etapasRecusadas: 3, consertadas: 1, semConserto: 1, tarefasReabertas: null });
  expect(r.tempos.consertoMin).toEqual({ casos: 1, mediana: 60, p90: null, p99: null, maior: 60 });
});

test("nova tentativa (-c2, -d) conserta a mesma folha; final parecido (b-dados) não é cortado", () => {
  const db = banco();
  medidor(db, "aurora", [
    ciclo("a", em("04:00"), em("04:10"), false),
    ciclo("a-c2", em("04:20"), em("04:30"), true),
    ciclo("e-c2", em("05:00"), em("05:10"), false),
    ciclo("e-d", em("05:20"), em("05:50"), true),
    ciclo("g-c2-d", em("06:00"), em("06:10"), false),
    ciclo("g-c3", em("06:20"), em("06:40"), true),
    // se o final de "b-dados" fosse cortado, a aceita "b" a consertaria
    ciclo("b-dados", em("07:00"), em("07:10"), false),
    ciclo("b", em("07:20"), em("07:30"), true),
  ]);
  const r = indicadores(db, { trecho: DIA });
  expect(r.falhas).toMatchObject({ etapasRecusadas: 4, consertadas: 3, semConserto: 1 });
  // do início da recusada ao fim da aceita: a = 30, e = 50, g = 40
  expect(r.tempos.consertoMin).toEqual({ casos: 3, mediana: 40, p90: null, p99: null, maior: 50 });
  // cada ciclo continua sendo uma etapa
  expect([r.contagens.etapas, r.contagens.etapasAceitas]).toEqual([8, 4]);
});

test("B-4 a soma por factory bate com o total; repositório que não lê vira sem-factory", () => {
  const db = banco();
  cena.factory = { 1: "horta", 2: "padaria" };
  cena.tarefas = [1, 2, 3].map((numero) => tarefa(numero, em("04:00"), [numero * 10, numero * 10 + 1]));
  usa(db, [10, 11, 20, 21, 30, 31]);
  for (const n of [1, 2, 3]) pronta(db, n, 30);
  const horta = medidor(db, "horta-app", [ciclo("f", em("04:00"), em("04:10"), false), ciclo("f", em("04:20"), em("04:30"), true)]);
  medidor(db, "solta", [ciclo("f", em("05:00"), em("05:10"), false)]);
  declara({ horta, padaria: join(dir, "nao-existe") });
  const total = indicadores(db, { trecho: DIA });
  const partes = ["horta", "padaria", "sem-factory"].map((factory) => indicadores(db, { trecho: DIA, factory }));
  const soma = (valores: (number | null | undefined)[]) => valores.reduce<number>((a, v) => a + (v ?? 0), 0);
  for (const campo of Object.keys(total.contagens) as (keyof typeof total.contagens)[]) {
    if (campo === "diasComODono" || campo === "agentes") continue;
    expect(soma(partes.map((p) => p.contagens[campo])), campo).toBe(total.contagens[campo]);
  }
  for (const campo of Object.keys(total.falhas) as (keyof typeof total.falhas)[]) expect(soma(partes.map((p) => p.falhas[campo])), campo).toBe(total.falhas[campo]);
  for (const campo of Object.keys(total.tempos) as (keyof typeof total.tempos)[])
    expect(soma(partes.map((p) => p.tempos[campo]?.casos)), campo).toBe(total.tempos[campo]?.casos ?? 0);
  expect(partes.map((p) => p.contagens.etapas)).toEqual([2, null, 1]);
});

test("B-5 um dia calculado à mão, com bordas, linha repetida e linha sem data", () => {
  const db = banco();
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "indice.jsonl"), JSON.stringify({ nome: "a", especialidade: "dados", fonte: "x" }) + "\n");
  // 1: criada na primeira borda, pergunta, resposta 2,5 min depois, edição no meio, pronta na última borda
  ev(db, 1, DIA.from.toISOString(), "made", { status: "planned" });
  ev(db, 1, em("04:00"), "status", { from: "planned", to: "in_progress" });
  const pergunta = ev(db, 1, em("05:00"), "commented", { ask: { questions: ["qual?"] } });
  ev(db, 1, "2026-12-10T05:02:30.000Z", "commented", { answers: pergunta, text: "sim" }, "owner");
  ev(db, 1, em("06:00"), "edited", { fields: { title: { from: "a", to: "b" } } });
  ev(db, 1, DIA.to.toISOString(), "status", { from: "in_progress", to: "done" });
  // depois da janela: não conta
  ev(db, 1, "2026-12-11T03:00:00.000Z", "commented", { text: "tarde" });
  // 2: criada antes da janela, reaberta nela; um dado que não é JSON conta só como comentário
  ev(db, 2, "2026-12-09T10:00:00.000Z", "made", { status: "in_progress" });
  ev(db, 2, "2026-12-09T11:00:00.000Z", "status", { from: "in_progress", to: "done" });
  ev(db, 2, em("12:00"), "status", { from: "done", to: "in_progress" });
  ev(db, 2, em("12:05"), "commented", "isto não é JSON");
  // 3: criada e não concluída
  ev(db, 3, em("13:00"), "made", { status: "planned" });
  // a tarefa 3 tem duas execuções, mas só uma com chamada: não é time
  cena.tarefas = [tarefa(1, DIA.from.toISOString(), [1, 2, 3]), tarefa(3, em("13:00"), [4, 5])];
  usa(db, [1, 2, 3, 4]);
  const repetida = ciclo("f1", em("04:00"), em("04:12"), true);
  medidor(db, "aurora", [repetida, repetida, ciclo("f2", null, null, true), ciclo("f3", "2026-12-09T04:00:00.000Z", "2026-12-09T04:10:00.000Z", false)]);

  const r = indicadores(db, { trecho: DIA });
  expect(r.periodo).toEqual({ de: "2026-12-10", ate: "2026-12-10" });
  expect(r.contagens).toEqual({
    historias: 2, pararam: 0, semParar: 2, mudouNoMeio: 1, reabertas: 1, prontas: 1, comentarios: 3, perguntas: 1, respostas: 1,
    comTime: 1, diasComODono: 1, etapas: 1, etapasAceitas: 1, etapasRecusadas: 0, agentes: 1,
  });
  // 00:00 às 23:59:59,999 de São Paulo = 1439,99998 min, arredondado a 1440
  expect(r.tempos.cicloTarefaMin?.mediana).toBe(1440);
  expect(r.tempos.respostaDonoMin?.mediana).toBe(2.5);
  expect(r.tempos.etapaMin?.mediana).toBe(12);
  expect(r.tempos.consertoMin).toBeNull();
});

test("B-5 parada, reabertura cancelada e campos em lista; mensagens só dos dias sem acontecimento da pessoa responsável", () => {
  const db = banco();
  vi.stubEnv("OBS_NOW", "2026-12-20T00:00:00.000Z");
  // 1: antiga, para na janela; a pergunta da 2 não é parada
  ev(db, 1, "2026-12-09T10:00:00.000Z", "made", { status: "planned" });
  ev(db, 1, em("04:00"), "status", { from: "planned", to: "needs_you" });
  ev(db, 2, em("04:00"), "made", { status: "in_progress" }, "owner");
  ev(db, 2, em("05:00"), "commented", { ask: { questions: ["a", "b", "c"] } });
  ev(db, 2, em("06:00"), "status", { from: "in_progress", to: "done" });
  ev(db, 2, em("07:00"), "status", { from: "done", to: "canceled" });
  ev(db, 3, em("04:00"), "made", { status: "in_progress" });
  ev(db, 3, em("05:00"), "edited", { fields: ["doneMeans"] });
  cena.mensagens = [Date.parse("2026-12-11T12:00:00.000Z")];
  const r = indicadores(db, { trecho: { from: DIA.from, to: new Date("2026-12-12T02:59:59.999Z") } });
  expect(r.contagens).toMatchObject({ historias: 2, pararam: 1, semParar: 2, mudouNoMeio: 1, reabertas: 1, prontas: 0, perguntas: 3, diasComODono: 2 });
  // as mensagens são lidas uma vez, sem janela: quem corta é o recorte
  expect(cena.pedidas).toEqual([undefined]);
  // a mensagem do dia seguinte fica fora da janela curta
  expect(indicadores(db, { trecho: DIA }).contagens.diasComODono).toBe(1);
});

test("casos guardados: com o banco fechado, recorta dá o mesmo que indicadores em qualquer período e factory", () => {
  const db = banco();
  cena.factory = { 1: "horta" };
  cena.tarefas = [tarefa(1, em("04:00"), [1, 2]), tarefa(2, em("04:00"), [3, 4])];
  usa(db, [1, 2, 3, 4]);
  pronta(db, 1, 30);
  pronta(db, 2, 90);
  const horta = medidor(db, "horta-app", [ciclo("f", em("04:00"), em("04:10"), true), ciclo("g", em("08:00"), em("08:20"), false)]);
  declara({ horta });
  cena.mensagens = [Date.parse(em("12:00"))];
  const curta = { from: DIA.from, to: new Date(em("05:00")) };
  const recortes = [{ trecho: DIA }, { trecho: DIA, factory: "horta" }, { trecho: curta }, { trecho: DIA, factory: "nao-existe" }];
  const antes = recortes.map((r) => indicadores(db, r));
  cena.pedidas = [];
  const casos = casosDeIndicadores(db);
  db.raw.close();
  expect(recortes.map((r) => recorta(casos, r))).toEqual(antes);
  expect(cena.pedidas).toEqual([undefined]);
  // à mão: tudo, só a horta, até as 05:00 e factory inexistente
  expect(antes.map((r) => [r.contagens.prontas, r.contagens.comTime, r.contagens.etapas])).toEqual([[2, 2, 2], [1, 1, 2], [1, 2, 1], [null, null, null]]);
  // o recorte não muda os casos: o primeiro, repetido depois dos outros, sai igual
  expect(recorta(casos, recortes[0]!)).toEqual(antes[0]);
});

test("B-6 os campos do GitHub e das fontes não lidas só aparecem em fora, sem número", () => {
  const r = indicadores(banco(), { trecho: DIA });
  expect(Object.keys(r.fora).sort()).toEqual(["ate400Pct", "checks", "checksVerdes", "diasComEntrega", "dora", "entregas", "licoes", "linhasMediana", "madrugadaPct", "projetos", "tarefasPorVez"]);
  expect(r.fora.entregas).toBe("github-nao-lido");
  expect(r.fora.licoes).toBe("fonte-nao-lida");
  for (const campo of Object.keys(r.fora)) {
    expect(r.contagens).not.toHaveProperty(campo);
    expect(r.tempos).not.toHaveProperty(campo);
  }
});
