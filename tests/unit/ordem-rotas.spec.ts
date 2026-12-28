// Rotas que gravam a ordem (POST /api/quadro/ordem) e a Revisão (POST /api/quadro/revisao). Números inventados (tarefas 101 a 103).
// As rotas só gravam o arquivo e avisam as telas; o aviso é um espião, e o banco não entra aqui.
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as runtime from "../../src/server/runtime";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, avisaGravacao: vi.fn() };
});

const ORIGEM = "http://127.0.0.1:4317";
const aviso = () => (runtime as any).avisaGravacao as ReturnType<typeof vi.fn>;
let dir = "";
let travadas: string[] = [];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-rotas-"));
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("PORT", "4317");
  aviso().mockClear();
});
afterEach(() => {
  for (const d of travadas) chmodSync(d, 0o700);
  travadas = [];
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const arquivo = () => join(dir, "painel.jsonl");
const bytes = () => (existsSync(arquivo()) ? readFileSync(arquivo()) : Buffer.alloc(0));

async function rota(nome: "ordem" | "revisao"): Promise<(r: Request) => Promise<Response>> {
  const mod: any = nome === "ordem"
    ? await import("../../src/app/api/quadro/ordem/route").catch(() => ({}))
    : await import("../../src/app/api/quadro/revisao/route").catch(() => ({}));
  expect(typeof mod.POST, `src/app/api/quadro/${nome}/route.ts exporta POST`).toBe("function");
  return mod.POST;
}

/** Um pedido com cabeçalhos padrão (origem do painel, JSON). `null` tira o cabeçalho. */
function pede(corpo: unknown, cabecalhos: Record<string, string | null> = {}, texto?: string): Request {
  const h: Record<string, string> = { "content-type": "application/json", origin: ORIGEM };
  for (const [k, v] of Object.entries(cabecalhos)) {
    if (v === null) delete h[k];
    else h[k] = v;
  }
  return new Request(`${ORIGEM}/api/quadro/x`, { method: "POST", headers: h, body: texto ?? JSON.stringify(corpo) });
}

test("R-1 (B-8) topo válido grava, responde a versão e avisa as telas uma vez", async () => {
  const POST = await rota("ordem");
  const r = await POST(pede({ topo: [103, 101] }));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versao: 1 });
  expect(aviso()).toHaveBeenCalledTimes(1);
  expect(readFileSync(arquivo(), "utf8")).toContain('"lista":[103,101]');
});

test("R-2 (B-8) automática e Revisão também gravam; a versão só cresce e cada gravação avisa", async () => {
  const ordem = await rota("ordem");
  const revisao = await rota("revisao");
  await ordem(pede({ topo: [103, 101] }));
  expect(await (await ordem(pede({ automatica: [103] }))).json()).toEqual({ versao: 2 });
  expect(await (await revisao(pede({ tarefa: 101, posta: true }))).json()).toEqual({ versao: 3 });
  expect(aviso()).toHaveBeenCalledTimes(3);
});

test("R-3 (B-9) pedido de outra origem, sem origem, de outra porta ou de outro tipo: 403, arquivo igual e sem aviso", async () => {
  writeFileSync(arquivo(), '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n');
  const antes = bytes();
  const casos: Record<string, string | null>[] = [
    { origin: "http://evil.example" },
    { origin: null },
    { origin: "http://127.0.0.1:9999" },
    { "content-type": "text/plain" },
  ];
  const ordem = await rota("ordem");
  const revisao = await rota("revisao");
  for (const c of casos) {
    expect((await ordem(pede({ topo: [103] }, c))).status, JSON.stringify(c)).toBe(403);
    expect((await revisao(pede({ tarefa: 103, posta: true }, c))).status, JSON.stringify(c)).toBe(403);
  }
  expect(bytes().equals(antes), "o arquivo ficou byte a byte igual").toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("R-4 (B-9) corpo inválido, na ordem ou na Revisão: 400, arquivo igual e sem aviso", async () => {
  writeFileSync(arquivo(), '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n');
  const antes = bytes();
  const ordem = await rota("ordem");
  const revisao = await rota("revisao");
  const ordemRuins: unknown[] = [{}, { topo: [] }, { topo: [1, 1] }, { topo: [0] }, { topo: [1.5] }, { topo: [-3] }, { topo: "103" }, { topo: [1], automatica: [2] }, { topo: Array.from({ length: 2001 }, (_, i) => i + 1) }];
  for (const corpo of ordemRuins) expect((await ordem(pede(corpo))).status, JSON.stringify(corpo).slice(0, 60)).toBe(400);
  expect((await ordem(pede(null, {}, "isto não é json"))).status).toBe(400);
  const revisaoRuins: unknown[] = [{ tarefa: 0, posta: true }, { tarefa: 101, posta: "sim" }, { tarefa: 101 }, { tarefa: 1.5, posta: true }];
  for (const corpo of revisaoRuins) expect((await revisao(pede(corpo))).status, JSON.stringify(corpo)).toBe(400);
  expect(bytes().equals(antes), "o arquivo ficou byte a byte igual").toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("R-5 (B-9) não conseguiu gravar: 500, o arquivo fica igual e as telas não são avisadas", async () => {
  writeFileSync(arquivo(), '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n');
  chmodSync(arquivo(), 0o400);
  const antes = bytes();
  const POST = await rota("ordem");
  expect((await POST(pede({ topo: [103] }))).status).toBe(500);
  expect(bytes().equals(antes)).toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("R-6 (B-8) content-type com charset também vale; sem arquivo, a primeira gravação cria o arquivo", async () => {
  const POST = await rota("revisao");
  const r = await POST(pede({ tarefa: 102, posta: true }, { "content-type": "application/json; charset=utf-8" }));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versao: 1 });
  expect(existsSync(arquivo())).toBe(true);
});

test("R-7 (T375-B-2) POST com coluna grava v1 e POST legado continua aceito", async () => {
  const POST = await rota("ordem");
  const nova = await POST(pede({ topo: [103, 101], coluna: "planejada" }));
  expect(nova.status).toBe(200);
  expect(JSON.parse(readFileSync(arquivo(), "utf8").trim())).toMatchObject({ v: 1, moveu: 101, lista: [103, 101], coluna: "planejada" });
  const antiga = await POST(pede({ topo: [102] }));
  expect(antiga.status).toBe(200);
  await expect(antiga.json()).resolves.toEqual({ versao: 2 });
  expect(readFileSync(arquivo(), "utf8").trim().split("\n").map((x) => JSON.parse(x).lista)).toEqual([[103, 101], [102, 103, 101]]);
});

test("R-8 (T375-B-3) POST automático remove só IDs enviados e preserva os de fora", async () => {
  const POST = await rota("ordem");
  const global = [103, 101, 102, 104];
  writeFileSync(arquivo(), JSON.stringify({ v: 1, tipo: "ordem", moveu: 104, lista: global }) + "\n");
  const r = await POST(pede({ automatica: [101, 104] }));
  expect(r.status).toBe(200);
  const ultima = JSON.parse(readFileSync(arquivo(), "utf8").trim().split("\n").at(-1)!);
  expect(ultima.lista).toEqual([103, 102]);
  expect(global.filter((id) => ![101, 104].includes(id))).toEqual(ultima.lista);
});
