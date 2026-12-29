// r1-fluxo (tarefa 329): a conta do fluxo da Factory, com uma cena conhecida. Tudo inventado (Loja Aurora); relógio fixo.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";
import { orcaStub } from "./tarefas-fixture";

// FX-6: conta quantas vezes a leitura do fluxo chama o quadro inteiro (a conta que pesa 20 s na cópia do banco real)
const quadroChamadas = vi.hoisted(() => ({ n: 0 }));
vi.mock("../../src/server/quadro", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../src/server/quadro")>();
  return { ...real, quadro: (...args: Parameters<typeof real.quadro>) => { quadroChamadas.n++; return real.quadro(...args); } };
});

// quinta, 2026-12-24 12:00 de São Paulo; a semana começa na segunda, 21
const AGORA = new Date("2026-12-24T12:00:00-03:00");
const M = "claude-sonnet-5-5";
const antes = (s: number) => new Date(AGORA.getTime() - s * 1000).toISOString();
const vivos: ChildProcess[] = [];
beforeAll(() => { process.env.OBS_NOW = AGORA.toISOString(); });
afterAll(() => {
  for (const f of vivos) f.kill();
  delete process.env.OBS_NOW;
  vi.unstubAllEnvs();
});

const modulo = async (): Promise<any> => {
  const caminho = "../../src/server/fluxo";
  const mod: any = await import(/* @vite-ignore */ caminho).catch(() => ({}));
  expect(typeof mod.fluxo, "src/server/fluxo.ts exporta fluxo").toBe("function");
  return mod.fluxo;
};

/** Um passo vivo, como a Factory grava: o pid é de um processo de verdade. */
function passo(pasta: string, etapa: string, over: Record<string, unknown> = {}) {
  const filho = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"], { stdio: "ignore" });
  vivos.push(filho);
  const stat = readFileSync(`/proc/${filho.pid}/stat`, "utf8");
  const nasceu = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19]);
  writeFileSync(join(pasta, `${filho.pid}.json`), JSON.stringify({
    pid: filho.pid, nasceu, etapa, desde: antes(180), folha: "T-20261222-vitrine", titulo: "Vitrine", projeto: "loja-aurora", pasta: "/caminho/inventado",
    supervisor: "sup", worker: "Nina", especialista: "especialista-telas", ...over,
  }));
}

const item = (number: number, status: string, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Loja Aurora ${number}`, description: null, status, links: [], createdAt: AGORA.getTime() - 40 * 86_400_000, updatedAt: AGORA.getTime() - 7_200_000, closedAt: null, question: null, wait: null, ...over,
});
const ms = (s: number) => AGORA.getTime() - s * 1000;

/**
 * Tarefa 7 (em andamento, da Factory Aurora pelo SUPERVISOR `sup`, repositório `p`); 1 e 2 planejadas, 3 esperando o dono,
 * 4 concluída na terça (dentro da semana), 5 concluída no dia 10 (fora), 6 cancelada; as outras não têm Factory.
 */
async function cena({ orca = true, registro = true, extra = [] as ReturnType<typeof item>[] } = {}) {
  const dir = tmp();
  const agora = join(dir, "agora");
  if (registro) mkdirSync(agora, { recursive: true });
  const desempenho = join(dir, "desempenho");
  mkdirSync(desempenho, { recursive: true });
  const yaml = join(dir, "factories.yaml");
  writeFileSync(yaml, "- { id: aurora, nome: Factory Aurora, resumo: Loja, repos: [p] }\n- { id: boreal, nome: Factory Boreal, resumo: Outra, repos: [boreal] }\n");
  vi.stubEnv("FABRICA_AGORA_DIR", agora);
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", desempenho);
  vi.stubEnv("FACTORY_SPECS_DIR", join(dir, "specs"));
  vi.stubEnv("OBS_FACTORIES", yaml);
  writeLines(join(dir, "claude", "p", "sup.jsonl"), [
    userRow("sup", antes(3 * 3600), "You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ctx_a10"),
    asstRow("sup", antes(3 * 3600 - 60), "sup-1", M, 5, 5),
  ]);
  const itens = [
    item(7, "in_progress", { links: [{ kind: "dispatch", ref: "ctx_a10", latest: null, title: "Vitrine", state: "working", agent: "claude", host: null, startedAt: ms(4 * 3600), settledAt: null, report: null, reason: null, pr: null }] }),
    item(1, "planned"), item(2, "planned"), item(3, "needs_you"),
    item(4, "done", { closedAt: Date.parse("2026-12-22T09:00:00-03:00") }),
    item(5, "done", { closedAt: Date.parse("2026-12-10T09:00:00-03:00") }),
    item(6, "canceled"),
    ...extra,
  ];
  const pages = { "bot-a": { "": { items: itens } }, "bot-b": { "": { items: [] } } };
  const { db } = await ingest(config(dir, { orca_bin: orca ? orcaStub(dir, "orca", pages) : null }));
  return { db, agora, desempenho };
}

const numeros = (f: any) => Object.fromEntries(Object.entries<any>(f.etapas).map(([k, e]) => [k, e.n]));
const nums = (f: any, id: string) => f.etapas[id].itens.map((i: any) => i.href);

describe("r1-fluxo", () => {
  test("FX-1 cena conhecida: cada etapa conta o que a fonte prova e a lista bate com o número", async () => {
    const fluxo = await modulo();
    const { db, agora, desempenho } = await cena();
    for (const etapa of ["fila", "escrevendo", "escrevendo", "testando", "conferindo", "entregando"]) passo(agora, etapa);
    const licao = (tarefa: number, hora: string, texto: string) => JSON.stringify({ fato: "licao", projeto: "loja-aurora", tarefa, hora, causa: "testes", licao: texto, onde: "skill" });
    writeFileSync(join(desempenho, "desempenho.jsonl"), [
      licao(7, "2026-12-22T10:00:00-03:00", "Rode o teste antes"),
      licao(4, "2026-12-23T10:00:00-03:00", "Rode o teste antes"), // a mesma lição conta uma vez
      licao(4, "2026-12-23T11:00:00-03:00", "Meça a frase"),
      licao(4, "2026-12-01T11:00:00-03:00", "Antiga, fora da semana"),
    ].join("\n") + "\n");
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.registro).toBe("lido");
    // a tarefa em andamento (7) tem passos de escrever, conferir e testar: conta uma vez, em implementa (a primeira etapa com passo)
    expect(numeros(f)).toEqual({ pedido: 2, spec: null, aprova: null, plano: null, implementa: 1, verifica: 0, evidencia: 0, pr: 0, release: 1, retorno: 2 });
    for (const [id, e] of Object.entries<any>(f.etapas)) {
      expect(e.itens.length, id).toBe(e.n ?? 0);
      expect(e.parcial, id).toBe(false);
    }
    expect(nums(f, "pedido").sort()).toEqual(["/tarefas/1", "/tarefas/2"]);
    expect(nums(f, "release")).toEqual(["/tarefas/4"]);
    expect(f.etapas.implementa.itens[0]).toMatchObject({ href: "/tarefas/7", worker: "Nina", especialista: "especialista-telas", desde: antes(180) });
    expect(f.etapas.retorno.itens.map((i: any) => i.texto).sort()).toEqual(["Meça a frase", "Rode o teste antes"]);
    // a mesma conta das concluídas dos cartões
    const caminho = "../../src/server/factories";
    const { factories, lerDeclaracao } = await import(/* @vite-ignore */ caminho);
    const cartoes = factories(db, "semana", AGORA, lerDeclaracao());
    expect(f.etapas.release.n).toBe([...cartoes.factories, cartoes.sem].reduce((t: number, x: any) => t + x.concluidas, 0));
  });

  test("FX-2 o filtro de factory recorta etapas e listas; testando conta em Verifica", async () => {
    const fluxo = await modulo();
    const { db, agora } = await cena();
    passo(agora, "testando");
    const aurora = fluxo(db, "semana", AGORA, { factory: "aurora" });
    expect([aurora.etapas.verifica.n, aurora.etapas.evidencia.n, aurora.etapas.pedido.n, aurora.etapas.release.n]).toEqual([1, 0, 0, 0]);
    const boreal = fluxo(db, "semana", AGORA, { factory: "boreal" });
    expect([boreal.etapas.verifica.n, boreal.etapas.evidencia.n, boreal.etapas.pedido.n, boreal.etapas.spec.n]).toEqual([0, 0, 0, null]);
  });

  test("FX-2b conferindo conta em Evidência, não em Verifica", async () => {
    const fluxo = await modulo();
    const { db, agora } = await cena();
    passo(agora, "conferindo");
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect([f.etapas.verifica.n, f.etapas.evidencia.n]).toEqual([0, 1]);
  });

  test("FX-3 registro incompleto: sem a pasta dos passos, sem o Orca e sem o arquivo de fatos, é sem dado e nunca zero", async () => {
    const fluxo = await modulo();
    const { db } = await cena({ orca: false, registro: false });
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.registro).toBe("ausente");
    expect(Object.values(numeros(f)).every((n) => n === null), JSON.stringify(numeros(f))).toBe(true);
  });

  test("FX-4 arquivo de passo ruim: os bons contam como parcial, e a etapa sem nenhum fica sem dado, não zero", async () => {
    const fluxo = await modulo();
    const { db, agora } = await cena();
    passo(agora, "testando");
    writeFileSync(join(agora, "quebrado.json"), "{");
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.registro).toBe("parcial");
    expect(f.etapas.verifica).toMatchObject({ n: 1, parcial: true });
    expect(f.etapas.evidencia).toMatchObject({ n: null, parcial: false });
  });

  test("FX-5 a rota responde a semana por padrão e recusa período e factory inválidos", async () => {
    const caminho = "../../src/app/api/factories/fluxo/route";
    const rota: any = await import(/* @vite-ignore */ caminho).catch(() => ({}));
    expect(typeof rota.GET, "src/app/api/factories/fluxo/route.ts exporta GET").toBe("function");
    const { db } = await cena();
    vi.stubEnv("OBS_DB", (db.raw.prepare("PRAGMA database_list").get() as { file: string }).file);
    const pede = async (q: string) => (await rota.GET(new Request(`http://127.0.0.1/api/factories/fluxo${q}`))) as Response;
    const r = await pede("");
    expect([r.status, (await r.json()).periodo.chave]).toEqual([200, "semana"]);
    for (const q of ["?periodo=ano", "?periodo=intervalo", "?factory=A%20B"]) expect((await pede(q)).status, q).toBe(400);
  });

  test("FX-6 a leitura do fluxo não roda o quadro inteiro", async () => {
    const fluxo = await modulo();
    const { db, agora } = await cena();
    passo(agora, "testando");
    quadroChamadas.n = 0;
    fluxo(db, "semana", AGORA, { factory: null });
    expect(quadroChamadas.n).toBe(0);
  });

  test("FX-7 com o registro de passagens, Spec, Aprova a spec e Plano contam as tarefas vivas nelas, e nunca são sem dado", async () => {
    const fluxo = await modulo();
    const { db, agora } = await cena();
    // o registro fica na pasta vizinha da pasta dos passos (FABRICA_AGORA_DIR)
    const linhas = [
      { v: 1, evento: "entrada", passagem: "a1", etapa: "aprova", hora: "2026-12-24T11:00:00Z", modo: "humano", folha: "T-20261222-vitrine", supervisor: "sup", tarefa: 3 },
      { v: 1, evento: "entrada", passagem: "b1", etapa: "plano", hora: "2026-12-24T11:30:00Z", modo: "trabalho", folha: "T-20261222-vitrine", supervisor: "sup", tarefa: 7 },
    ];
    writeFileSync(join(agora, "..", "passagens.jsonl"), linhas.map((l) => JSON.stringify(l) + "\n").join(""));
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.passagens).toBe("lido");
    expect(numeros(f)).toMatchObject({ spec: 0, aprova: 1, plano: 1 });
    const lugarDe = (v: any) => (v.lugar.tipo === "etapa" ? v.lugar.etapa : `${v.lugar.de}>${v.lugar.ate}`);
    expect(f.vivas.map((v: any) => [v.tarefa, lugarDe(v)]).sort()).toEqual([[3, "aprova"], [7, "plano"]]);
  });

  test("FX-8 sem o registro de passagens, Spec, Aprova a spec e Plano seguem sem dado, e passagens diz ausente", async () => {
    const fluxo = await modulo();
    const { db } = await cena();
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.passagens).toBe("ausente");
    expect([f.etapas.spec.n, f.etapas.aprova.n, f.etapas.plano.n]).toEqual([null, null, null]);
  });

  test("FX-9 tarefa em andamento sem passagem nem passo aparece em vivas como deduzida, e a conta antiga de etapas não muda", async () => {
    const fluxo = await modulo();
    const { db } = await cena();
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.vivas.find((v: any) => v.tarefa === 7)).toMatchObject({ lugar: { tipo: "seta", de: "pedido", ate: "spec" }, deduzida: true });
    expect(Object.keys(f.etapas)).not.toContain("supervisor");
    expect(f.cartoes.map((c: any) => c.numero)).toContain(7);
  });

  test("FX-10 registro de passagens que não se lê deixa a resposta de pé, com passagens parcial", async () => {
    const fluxo = await modulo();
    const { db, agora } = await cena();
    mkdirSync(join(agora, "..", "passagens.jsonl"));
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.passagens).toBe("parcial");
    expect(f.etapas.pedido.n).toBe(2);
  });

  test("FX-11 A-1: com uma tarefa em cada etapa e uma numa seta, etapas mais setas somam o total de vivas, e cada tarefa aparece uma vez", async () => {
    const fluxo = await modulo();
    const extra = [11, 12, 13, 14, 15, 16, 17, 18].map((n) => item(n, n === 12 ? "needs_you" : "in_progress"));
    const { db, agora } = await cena({ extra });
    const l = (tarefa: number, passagem: string, evento: string, etapa: string, hora: string, over: Record<string, unknown> = {}) =>
      JSON.stringify({ v: 1, evento, passagem, etapa, hora, modo: "trabalho", folha: "T-20261222-vitrine", supervisor: "sup", tarefa, ...over });
    writeFileSync(join(agora, "..", "passagens.jsonl"), [
      l(11, "p11", "entrada", "spec", "2026-12-24T11:00:00Z"),
      l(12, "p12", "entrada", "aprova", "2026-12-24T11:05:00Z", { modo: "humano" }),
      l(13, "p13", "entrada", "plano", "2026-12-24T11:10:00Z"),
      l(14, "p14", "entrada", "implementa", "2026-12-24T11:15:00Z"),
      l(15, "p15", "entrada", "verifica", "2026-12-24T11:20:00Z"),
      l(16, "p16", "entrada", "evidencia", "2026-12-24T11:25:00Z"),
      l(17, "p17", "entrada", "pr", "2026-12-24T11:30:00Z"),
      l(18, "p18", "entrada", "implementa", "2026-12-24T11:35:00Z"),
      l(18, "p18", "saida", "implementa", "2026-12-24T11:40:00Z", { para: "verifica" }),
    ].join("\n") + "\n");
    const f = fluxo(db, "semana", AGORA, { factory: null });
    const etapas = ["spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr"];
    expect(etapas.map((id) => f.etapas[id].n)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    const setas = f.vivas.filter((v: any) => v.lugar.tipo === "seta").map((v: any) => v.tarefa).sort((a: number, b: number) => a - b);
    expect(setas).toEqual([7, 18]);
    expect(f.vivas.map((v: any) => v.tarefa).sort((a: number, b: number) => a - b)).toEqual([7, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(etapas.reduce((t, id) => t + f.etapas[id].n, 0) + setas.length).toBe(f.vivas.length);
  });

  test("FX-12 PR juntado (merged) entra deduzido em release; PR aberto (não merged nem closed) entra em pr; closed e sem estado não contam", async () => {
    const fluxo = await modulo();
    const pr = (n: number, state: string | null) => ({ kind: "pr", pr: { ref: `pr-${n}`, number: n, title: "Vitrine", state, url: null } });
    const extra = [
      item(21, "in_progress", { links: [pr(21, "merged")] }),
      item(22, "in_progress", { links: [pr(22, "closed")] }),
      item(23, "in_progress", { links: [pr(23, "outro-estado")] }),
      item(24, "in_progress", { links: [pr(24, null)] }),
    ];
    const { db } = await cena({ extra });
    const f = fluxo(db, "semana", AGORA, { factory: null });
    const lugar = (v: any) => (v.lugar.tipo === "etapa" ? v.lugar.etapa : `${v.lugar.de}>${v.lugar.ate}`);
    const quatro = f.vivas.filter((v: any) => v.tarefa >= 21 && v.tarefa <= 24).sort((a: any, b: any) => a.tarefa - b.tarefa);
    expect(quatro.map((v: any) => [v.tarefa, lugar(v), v.deduzida])).toEqual([
      [21, "release", true],
      [22, "pedido>spec", true],
      [23, "pr", true],
      [24, "pedido>spec", true],
    ]);
  });

  test("FX-13 passagem só com SUPERVISOR entra em vivas da tarefa dona da sessão; sessão sem dona fica de fora, sem tarefa inventada", async () => {
    const fluxo = await modulo();
    const { db, agora } = await cena();
    const registro = join(agora, "..", "passagens.jsonl");
    // sem `tarefa`: `sup` é a sessão da tarefa 7 (despacho ctx_a10); `sessao-sem-dona` não é de nenhuma tarefa
    const so = (supervisor: string) => JSON.stringify({ v: 1, evento: "entrada", passagem: `p-${supervisor}`, etapa: "verifica", hora: "2026-12-24T14:59:00Z", modo: "trabalho", folha: "T-20261222-vitrine", supervisor }) + "\n";
    writeFileSync(registro, so("sup"));
    const antes = fluxo(db, "semana", AGORA, { factory: null });
    expect(antes.vivas.find((v: any) => v.tarefa === 7)).toMatchObject({ lugar: { tipo: "etapa", etapa: "verifica" }, deduzida: false });
    writeFileSync(registro, so("sup") + so("sessao-sem-dona"));
    const depois = fluxo(db, "semana", AGORA, { factory: null });
    expect(depois.vivas).toEqual(antes.vivas);
  });
});
