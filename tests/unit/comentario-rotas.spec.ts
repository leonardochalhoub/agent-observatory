// Rota do comentário (POST /api/tarefas/[n]/comentarios): origem, tipo, campos, tamanho e o arquivo. Tarefa 77 e textos inventados ("Loja Aurora").
// A rota grava o arquivo e avisa as telas; o aviso ao bot é coberto em comentario-aviso.spec.ts. O estado vem de `runtime()`, trocado por uma cena própria.
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as runtime from "../../src/server/runtime";
import { cenaDoComentario } from "./comentario-orca-falso";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, avisaGravacao: vi.fn(), runtime: vi.fn() };
});

const ORIGEM = "http://127.0.0.1:4317";
type Cena = Awaited<ReturnType<typeof cenaDoComentario>>;
let cena: Cena;
let travadas: string[] = [];

beforeEach(async () => {
  cena = await cenaDoComentario();
  vi.mocked(runtime.runtime).mockReturnValue({ db: cena.db, config: cena.config } as any);
  vi.mocked(runtime.avisaGravacao).mockClear();
});
afterEach(() => {
  for (const f of travadas) chmodSync(f, 0o600);
  travadas = [];
  vi.unstubAllEnvs();
});

const bytes = () => (existsSync(cena.painel) ? readFileSync(cena.painel) : Buffer.alloc(0));
const aviso = () => vi.mocked(runtime.avisaGravacao);

async function rota(): Promise<(r: Request, c: { params: Promise<{ n: string }> }) => Promise<Response>> {
  const mod: any = await import("../../src/app/api/tarefas/[n]/comentarios/route").catch(() => ({}));
  expect(typeof mod.POST, "src/app/api/tarefas/[n]/comentarios/route.ts exporta POST").toBe("function");
  return mod.POST;
}

/** Um pedido com cabeçalhos padrão (origem do painel, JSON). `null` tira o cabeçalho. */
function pede(corpo: unknown, cabecalhos: Record<string, string | null> = {}, texto?: string): Request {
  const h: Record<string, string> = { "content-type": "application/json", origin: ORIGEM };
  for (const [k, v] of Object.entries(cabecalhos)) {
    if (v === null) delete h[k];
    else h[k] = v;
  }
  return new Request(`${ORIGEM}/api/tarefas/77/comentarios`, { method: "POST", headers: h, body: texto ?? JSON.stringify(corpo) });
}
async function envia(corpo: unknown, n = "77", cabecalhos: Record<string, string | null> = {}, texto?: string): Promise<Response> {
  const POST = await rota();
  return POST(pede(corpo, cabecalhos, texto), { params: Promise.resolve({ n }) });
}

const comAvisoDesligado = { texto: "Loja Aurora: revisar o pedido 12.", avisar: false };

test("R-1 (B-1, A-1): comentário vira uma linha nova em painel.jsonl; responde versão e motivo nao-pedido; avisa as telas uma vez", async () => {
  const r = await envia(comAvisoDesligado);
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versao: 1, avisado: false, motivo: "nao-pedido" });
  expect(aviso()).toHaveBeenCalledTimes(1);
  const linhas = readFileSync(cena.painel, "utf8").trimEnd().split("\n");
  expect(linhas).toHaveLength(1);
  expect(JSON.parse(linhas[0]!)).toMatchObject({ v: 1, tipo: "comentario", tarefa: 77, quem: "dono", texto: "Loja Aurora: revisar o pedido 12." });
  const linha = JSON.parse(linhas[0]!);
  expect(typeof linha.id).toBe("string");
  expect(Number.isNaN(Date.parse(linha.em)), "em é uma data ISO").toBe(false);
});

test("R-1 (B-1): a segunda linha entra no fim e a primeira fica byte a byte igual", async () => {
  await envia(comAvisoDesligado);
  const primeira = bytes();
  const r = await envia({ texto: "Segundo comentário da Loja Aurora.", avisar: false });
  expect(await r.json()).toEqual({ versao: 2, avisado: false, motivo: "nao-pedido" });
  expect(bytes().subarray(0, primeira.length).equals(primeira), "a primeira linha não mudou").toBe(true);
});

test("R-1 (legado): linha estragada e de outro tipo ficam como estão; a nova entra depois delas", async () => {
  const antigo = '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n{quebrada\n';
  writeFileSync(cena.painel, antigo);
  await envia(comAvisoDesligado);
  expect(readFileSync(cena.painel, "utf8").startsWith(antigo)).toBe(true);
  expect(readFileSync(cena.painel, "utf8").trimEnd().split("\n")).toHaveLength(3);
});

test("R-2 (B-2, A-2): origem de outro site, sem origem, outra porta e outro tipo: 403, arquivo igual e sem aviso", async () => {
  writeFileSync(cena.painel, '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n');
  const antes = bytes();
  const casos: Record<string, string | null>[] = [{ origin: "http://evil.example" }, { origin: null }, { origin: "http://127.0.0.1:9999" }, { "content-type": "text/plain" }];
  for (const c of casos) {
    expect((await envia(comAvisoDesligado, "77", c)).status, JSON.stringify(c)).toBe(403);
  }
  expect(bytes().equals(antes), "o arquivo ficou byte a byte igual").toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("R-2 (B-2, A-2): campo extra, avisar ausente ou não booleano, texto vazio, de espaço, com 2.001 letras, não texto, número de tarefa ruim: 400, arquivo igual", async () => {
  writeFileSync(cena.painel, '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n');
  const antes = bytes();
  const ruins: [string, unknown][] = [
    ["77", { texto: "a", avisar: false, extra: 1 }],
    ["77", { texto: "a" }],
    ["77", { texto: "a", avisar: "sim" }],
    ["77", { texto: "", avisar: false }],
    ["77", { texto: "   ", avisar: false }],
    ["77", { texto: "a".repeat(2001), avisar: false }],
    ["77", { texto: 5, avisar: false }],
    ["abc", comAvisoDesligado],
    ["0", comAvisoDesligado],
    ["1.5", comAvisoDesligado],
  ];
  for (const [n, corpo] of ruins) expect((await envia(corpo, n)).status, `${n} ${JSON.stringify(corpo).slice(0, 60)}`).toBe(400);
  expect((await envia(null, "77", {}, "isto não é json")).status).toBe(400);
  expect(bytes().equals(antes), "o arquivo ficou byte a byte igual").toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("R-2 (B-2): 2.000 letras acentuadas passam (a conta é por letra, não por byte)", async () => {
  const r = await envia({ texto: "ç".repeat(2000), avisar: false });
  expect(r.status).toBe(200);
});

test("R-2 (B-2, A-2): corpo acima de 16 KiB: 413, arquivo igual e sem aviso", async () => {
  writeFileSync(cena.painel, '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n');
  const antes = bytes();
  const r = await envia({ texto: "a".repeat(16_500), avisar: false });
  expect(r.status).toBe(413);
  expect(bytes().equals(antes)).toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("R-2 (B-2): não conseguiu gravar: 500, arquivo igual, sem aviso às telas", async () => {
  writeFileSync(cena.painel, '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n');
  chmodSync(cena.painel, 0o400);
  travadas.push(cena.painel);
  const antes = bytes();
  expect((await envia(comAvisoDesligado)).status).toBe(500);
  expect(bytes().equals(antes)).toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("R-3 (B-3, A-3 no arquivo): chave inventada no texto fica redigida no arquivo e nada mais é gravado", async () => {
  await envia({ texto: "Loja Aurora, chave sk-ant-sintetico0000000000 no texto.", avisar: false });
  const linha = readFileSync(cena.painel, "utf8");
  expect(linha).toContain("[REDIGIDO:anthropic]");
  expect(linha).not.toContain("sk-ant-sintetico");
  expect(cena.falso.pedidos(), "sem aviso, nada chamado").toHaveLength(0);
});
