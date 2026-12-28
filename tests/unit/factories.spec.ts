// F17 factories-dados: cada factory se declara no factories.yaml e o painel junta os registros por ela, sem palpite.
// Dados sintéticos, com a forma dos registros reais; relógio fixo.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { finops } from "../../src/server/metrics";
import { periodRange } from "../../src/lib/period";
import { tmp } from "./helpers";

// a rota roda com o banco do teste, sem ligar a leitura contínua
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, now: () => new Date("2026-12-22T22:00:00.000Z"), reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const AGORA = new Date("2026-12-22T22:00:00.000Z"); // terça-feira, 19h em São Paulo
const YAML = `
- id: principal
  nome: Factory
  resumo: A principal.
  repos: [fabrica, factory_engineering]
- id: horta
  nome: Factory Horta
  resumo: O app da horta.
  repos: [horta-app]
- id: padaria
  nome: Factory Padaria
  resumo: O site da padaria.
  repos: [padaria-site]
- id: museu
  nome: Factory Museu
  resumo: O acervo do museu.
  repos: [museu]
`;
const modulo = async (): Promise<any> => {
  const mod: any = await import("../../src/server/factories").catch(() => ({}));
  expect(typeof mod.factories, "src/server/factories.ts exporta factories").toBe("function");
  return mod;
};
const arquivo = (texto: string) => {
  const p = join(tmp(), "factories.yaml");
  writeFileSync(p, texto);
  return p;
};

let db: Db;
let caminho: string;
const min = (n: number) => new Date(AGORA.getTime() - n * 60_000).toISOString();
type Linha = { cwd?: string; kind?: string; role?: string | null; ini?: string; fim?: string | null; vivo?: boolean };
/** Uma execução com uma chamada (entrada `tokens`); `vivo`: turno aberto, escrita há 1 minuto. */
function run(id: number, { cwd = "/home/fake/avulsa", kind = "main", role = null, ini = min(120), fim = min(100), vivo = false }: Linha = {}, tokens = 1000 * id, model = "claude-sonnet-5-5") {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', ?, ?, '', ?, ?, ?, ?, ?)")
    .run(id, `r${id}`, kind, role, cwd, ini, vivo ? min(1) : fim, vivo ? null : "done", vivo ? AGORA.getTime() - 60_000 : AGORA.getTime() - 100 * 60_000);
  if (tokens) db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, ?, 10, 0, 0, 0, 'fake.jsonl', 1, ?, '{}')`).run(`m${id}`, id, ini, model, tokens, ini);
}
const liga = (de: number, para: number, kind = "spawn") => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, ?, 'teste', 0, 'teste')").run(de, para, kind);
const despacho = (ref: string, startedAt: string, state = "completed") => ({ ref, latest: null, title: `Despacho ${ref}`, state, startedAt, settledAt: null });
const tarefa = (number: number, status: string, dispatches: any[] = [], updatedAt = min(60)) => ({ number, title: `Tarefa ${number}`, description: null, status, bot: "bot-a", createdAt: min(600), updatedAt, dispatches });
const orca = (items: any[]) => db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ items }));
/** O 1º pedido do supervisor traz o `--dispatch-id`: é o que liga a tarefa à execução. */
const pedido = (id: number, ref: string) =>
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'fake.jsonl', 1, ?, ?)")
    .run(id, min(120), `You are working inside Orca. Use --dispatch-id ${ref} here.\n=== TASK ===\nfaça`, min(120), `e${id}`);

beforeEach(() => {
  caminho = join(tmp(), "obs.db");
  db = openDb(caminho);
});

test("FD-1 a declaração sai do factories.yaml na ordem do arquivo; sem arquivo, ou com ele quebrado, diz o que houve", async () => {
  const { lerDeclaracao } = await modulo();
  const lida = lerDeclaracao(arquivo(YAML));
  expect(lida.avisos).toEqual([]);
  expect(lida.declaradas.map((d: any) => d.id)).toEqual(["principal", "horta", "padaria", "museu"]);
  expect(lida.declaradas[0]).toEqual({ id: "principal", nome: "Factory", resumo: "A principal.", repos: ["fabrica", "factory_engineering"] });
  expect(lerDeclaracao(join(tmp(), "nao-existe.yaml"))).toEqual({ declaradas: [], avisos: ["Não encontrei o arquivo factories.yaml."] });
  expect(lerDeclaracao(arquivo("- id: [aberto"))).toEqual({ declaradas: [], avisos: ["Não consegui ler o arquivo factories.yaml."] });
  expect(lerDeclaracao(arquivo("nome: solto"))).toEqual({ declaradas: [], avisos: ["O arquivo factories.yaml precisa ser uma lista de factories."] });
  expect(lerDeclaracao(arquivo(""))).toEqual({ declaradas: [], avisos: ["O arquivo factories.yaml precisa ser uma lista de factories."] });
});

test("FD-2 uma factory mal declarada vira aviso com a posição, e as outras continuam valendo", async () => {
  const { lerDeclaracao } = await modulo();
  const { declaradas, avisos } = lerDeclaracao(arquivo(`
- { id: horta, nome: Factory Horta, resumo: a, repos: [horta-app] }
- { nome: Sem id, repos: [x1] }
- { id: Com Espaço, nome: B, repos: [x2] }
- { id: sem-factory, nome: C, repos: [x3] }
- { id: horta, nome: D, repos: [x4] }
- { id: sem-nome, repos: [x5] }
- { id: sem-repo, nome: E }
- { id: outra, nome: Factory Outra, repos: [novo, horta-app] }
- solto
- { id: museu, nome: Factory Museu, repos: [museu] }
`));
  expect(declaradas.map((d: any) => [d.id, d.resumo])).toEqual([["horta", "a"], ["museu", ""]]);
  expect(avisos).toEqual([
    "factories.yaml: a 2ª factory está sem um id válido.",
    "factories.yaml: a 3ª factory está sem um id válido.",
    "factories.yaml: a 4ª factory está sem um id válido.",
    "factories.yaml: a 5ª factory repete o id horta.",
    "factories.yaml: a 6ª factory (sem-nome) está sem nome.",
    "factories.yaml: a 7ª factory (sem-repo) está sem repositório.",
    "factories.yaml: a 8ª factory (outra) usa o repositório horta-app, que já é da Factory Horta.",
    "factories.yaml: a 9ª factory está sem um id válido.",
  ]);
});

test("FD-3 cada agente é da factory de quem o chamou; sem isso, da do próprio repositório; sem prova, de nenhuma", async () => {
  const { factoryDasExecucoes, lerDeclaracao } = await modulo();
  run(1, { cwd: "/home/fake/.orca/bots/bot-a", kind: "bot" }); // conversa de um bot
  run(2, { cwd: "/home/fake/orca/workspaces/horta-app/canteiro" }); // supervisor que o bot chamou
  run(3, { cwd: "/tmp/cvg-wt-abc" }); // worker em pasta temporária
  run(4, { cwd: "/tmp/cvg-judge-abc", role: "judge" });
  run(5, { cwd: "/home/fake/padaria-site" }); // worker do supervisor da horta, na pasta de outra factory
  run(6, { cwd: "/home/fake/padaria-site" }); // aberto à mão, sem ninguém acima
  run(7, { cwd: "/tmp/cvg-wt-solto" });
  run(8, { cwd: "/home/fake/fabrica" });
  run(9, { cwd: "/home/fake/avulsa" });
  run(10, { cwd: "/home/fake/avulsa" });
  liga(1, 2); liga(2, 3); liga(3, 4, "participated"); liga(2, 5);
  liga(9, 10); liga(10, 9); // um laço nos registros não prende a leitura
  const f = factoryDasExecucoes(db, lerDeclaracao(arquivo(YAML)).declaradas);
  expect(Object.fromEntries(f)).toEqual({ 1: "sem-factory", 2: "horta", 3: "horta", 4: "horta", 5: "horta", 6: "padaria", 7: "sem-factory", 8: "principal", 9: "sem-factory", 10: "sem-factory" });
});

test("FD-4 a soma das factories com o que não é de nenhuma é o total do FinOps, em todo período", async () => {
  const { factories, lerDeclaracao } = await modulo();
  const dia = (d: string) => `2026-${d}T15:00:00.000Z`;
  run(1, { cwd: "/home/fake/.orca/bots/bot-a", kind: "bot", ini: dia("12-22"), fim: dia("12-22") });
  run(2, { cwd: "/home/fake/horta-app", ini: dia("12-22"), fim: dia("12-22") });
  run(3, { cwd: "/tmp/cvg-wt-abc", ini: dia("12-21"), fim: dia("12-21") });
  run(4, { cwd: "/home/fake/padaria-site", ini: dia("12-05"), fim: dia("12-05") });
  run(5, { cwd: "/tmp/cvg-wt-solto", ini: dia("12-21"), fim: dia("12-21") });
  run(6, { cwd: "/home/fake/avulsa", ini: dia("10-10"), fim: dia("10-10") });
  run(7, { cwd: "/home/fake/horta-app", ini: dia("12-22"), fim: dia("12-22") }, 500, "modelo-sem-preco");
  liga(2, 3);
  const declaracao = lerDeclaracao(arquivo(YAML));
  for (const p of ["dia", "semana", "mes", "6meses"] as const) {
    const r = factories(db, p, AGORA, declaracao);
    const total = finops(db, { period: p, now: AGORA }).total;
    const soma = (k: string, de = [...r.factories, r.sem]) => de.reduce((s: number, x: any) => s + (x[k] ?? 0), 0);
    expect([soma("execucoes"), soma("nanoUsd"), soma("semPreco"), soma("tokens")], p).toEqual([total.agents, total.nanoUsd, total.missing, total.tokens.total]);
    for (const k of ["execucoes", "nanoUsd", "semPreco", "tokens"]) expect(soma(k, r.sem.partes), `${p}: ${k} das partes`).toBe(r.sem[k] ?? 0);
  }
  const r = factories(db, "6meses", AGORA, declaracao);
  expect(r.sem.partes.map((x: any) => [x.nome, x.execucoes])).toEqual([["Conversas com os bots", 1], ["Agentes sem SUPERVISOR conhecido", 1], ["Outras pastas", 1]]);
  expect(r.factories.find((f: any) => f.id === "horta")).toMatchObject({ execucoes: 3, semPreco: 1, partes: [] });
  // sem chamada no período é vazio, nunca zero
  expect(factories(db, "dia", AGORA, declaracao).factories.find((f: any) => f.id === "padaria")).toMatchObject({ execucoes: 0, nanoUsd: null, tokens: null });
  expect(r.periodo).toEqual({ chave: "6meses", rotulo: "01/07/2026 a 31/12/2026" });
});

test("FD-5 o estado é de agora: trabalhando, esperando o dono, parada ou sem registro, e a lista sai nessa ordem", async () => {
  const { factories, lerDeclaracao } = await modulo();
  run(1, { cwd: "/home/fake/museu", fim: min(5000) }); // parada, a mais antiga
  run(2, { cwd: "/home/fake/padaria-site", fim: min(300) });
  run(3, { cwd: "/home/fake/horta-app", vivo: true });
  run(4, { cwd: "/tmp/cvg-wt-abc", vivo: true });
  run(5, { cwd: "/home/fake/horta-app", fim: min(2) }); // já terminou: não trabalha agora
  liga(3, 4);
  const declaracao = lerDeclaracao(arquivo(YAML));
  const antes = factories(db, "mes", AGORA, declaracao);
  expect(antes.factories.map((f: any) => [f.id, f.estado, f.agentesAgora])).toEqual([["horta", "trabalhando", 2], ["padaria", "parada", 0], ["museu", "parada", 0], ["principal", "sem-registro", 0]]);
  expect(antes.factories.map((f: any) => f.ultimaAtividade)).toEqual([min(1), min(300), min(5000), null]);
  // o museu passa a esperar o dono: sobe, mesmo parado há mais tempo
  pedido(1, "ctx_a1");
  orca([tarefa(1, "needs_you", [despacho("ctx_a1", min(120))])]);
  expect(factories(db, "mes", AGORA, declaracao).factories.map((f: any) => [f.id, f.estado])).toEqual([["horta", "trabalhando"], ["museu", "esperando-voce"], ["padaria", "parada"], ["principal", "sem-registro"]]);
});

test("FD-6 a tarefa é da factory do último supervisor que trabalhou nela; sem supervisor, de nenhuma", async () => {
  const { factories, lerDeclaracao } = await modulo();
  run(1, { cwd: "/home/fake/padaria-site" });
  run(2, { cwd: "/home/fake/horta-app", vivo: true });
  run(3, { cwd: "/tmp/cvg-wt-abc", vivo: true });
  run(4, { cwd: "/home/fake/horta-app" });
  liga(2, 3);
  pedido(1, "ctx_a1"); pedido(2, "ctx_b2"); pedido(4, "ctx_c4");
  orca([
    tarefa(10, "in_progress", [despacho("ctx_a1", min(500)), despacho("ctx_b2", min(120), "working")], min(30)), // começou na padaria, está na horta
    tarefa(11, "done", [despacho("ctx_c4", min(400))], min(200)),
    tarefa(12, "planned", [], min(10)),
    tarefa(13, "in_progress", [despacho("ctx_nunca", min(5))], min(5)), // despacho sem sessão: ainda não se sabe
  ]);
  const r = factories(db, "mes", AGORA, lerDeclaracao(arquivo(YAML)));
  const de = (id: string) => [...r.factories, r.sem].find((f: any) => f.id === id).tarefas;
  expect(de("horta")).toEqual([
    { numero: 10, titulo: "Tarefa 10", estado: "in_progress", atualizadaEm: min(30), execucoes: 3, agora: true, marcos: { pedida: "2026-12-22T12:00:00.000Z", comecou: "2026-12-22T13:40:00.000Z", esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null } },
    { numero: 11, titulo: "Tarefa 11", estado: "done", atualizadaEm: min(200), execucoes: 1, agora: false, marcos: { pedida: "2026-12-22T12:00:00.000Z", comecou: "2026-12-22T15:20:00.000Z", esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null } },
  ]);
  expect(de("padaria")).toEqual([]);
  expect(de("sem-factory").map((t: any) => [t.numero, t.agora])).toEqual([[13, false], [12, false]]);
});

test("FD-7 /api/factories usa a semana quando não se diz o período (Periodo factories-desempenho, B-2), lê o arquivo de OBS_FACTORIES e recusa período desconhecido", async () => {
  run(1, { cwd: "/home/fake/horta-app" });
  vi.stubEnv("OBS_DB", caminho);
  vi.stubEnv("OBS_FACTORIES", arquivo(YAML));
  const rota: any = await import("../../src/app/api/factories/route").catch(() => ({}));
  expect(typeof rota.GET, "src/app/api/factories/route.ts exporta GET").toBe("function");
  const pede = (q: string) => rota.GET(new Request(`http://127.0.0.1/api/factories${q}`)) as Response;
  const corpo = await (await pede("")).json();
  // a semana de AGORA (terça, 22/12/2026): o rótulo sai do mesmo cálculo do período, não de um texto copiado
  expect(corpo.periodo).toEqual({ chave: "semana", rotulo: periodRange("semana", AGORA).label });
  expect((await (await pede("?periodo=mes")).json()).periodo.chave).toBe("mes");
  expect(corpo.factories.map((f: any) => f.nome)).toEqual(["Factory Horta", "Factory", "Factory Museu", "Factory Padaria"]);
  expect(corpo.avisos).toEqual([]);
  expect((await (await pede("?periodo=dia")).json()).periodo.chave).toBe("dia");
  expect((await pede("?periodo=ano")).status).toBe(400);
});
