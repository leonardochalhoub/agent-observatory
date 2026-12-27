import { afterEach, beforeEach, expect, test, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const fake = vi.hoisted(() => ({ guardadas: [] as any[], pedeCalls: 0 }));
vi.mock("../../src/server/runtime", () => ({
  runtime: () => ({ db: {}, naHora: { guardadas: () => fake.guardadas, pede: () => { fake.pedeCalls++; } } }),
  avisaGravacao: vi.fn(),
}));

const origem = "http://127.0.0.1:4396";
const spec = "Spec sintética: criar uma tela de exemplo e organizar seu fluxo.";
const itens = [
  { tipo: "epico", id: "EP-901", titulo: "Tela de exemplo", resumo: "Organizar a tela sintética", pontos: 3, prontoQuando: "Tela organizada", dependeDe: [], pai: null, ordem: 1, motivo: "Entrega coerente", referencias: ["criar uma tela de exemplo"] },
  { tipo: "historia", id: "historia-sintetica", titulo: "Exibir fluxo", resumo: "Mostrar o fluxo de exemplo", pontos: 2, prontoQuando: "Fluxo visível", dependeDe: ["EP-901"], pai: "EP-901", ordem: 2, motivo: "Completa o épico", referencias: ["organizar seu fluxo"] },
];
const proposta = { itens };
const arvore = { factories: [], epicos: [{ chave: "EP-901", nome: "Tela de exemplo", objetivo: "Organizar a tela sintética" }], historias: [], avisos: [], ordem: { versao: 1, lista: [] }, faixas: {} };
const guardada = (em: number, corpo: unknown = arvore) => ({ url: `${origem}/api/agile`, status: 200, corpo: JSON.stringify(corpo), em });
let temp: string;

beforeEach(() => {
  temp = fs.mkdtempSync(path.join(os.tmpdir(), "obs-agile-"));
  vi.stubEnv("OBS_AGILE", temp);
  vi.stubEnv("PORT", "4396");
  fake.guardadas = [guardada(Date.now())];
  fake.pedeCalls = 0;
  vi.resetModules();
});
afterEach(() => { vi.unstubAllEnvs(); fs.rmSync(temp, { recursive: true, force: true }); });

function request(route: "proposta" | "planos", body?: unknown) {
  return new Request(`${origem}/api/agile/${route}`, { method: body === undefined ? "GET" : "POST", headers: { origin: origem, ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
async function planos() {
  return await import("../../src/app/api/agile/planos/route").catch(() => ({})) as any;
}
async function arquivos() {
  const dir = path.join(temp, "planos");
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith(".jsonl")).sort() : [];
}
async function bytesDeCerca() {
  return ["factory.jsonl", "painel.jsonl"].map((name) => {
    const file = path.join(temp, name);
    return fs.existsSync(file) ? fs.readFileSync(file) : Buffer.from("missing");
  });
}

test("A-1 proposta e recusa não escrevem; POST separado só grava com aceite explícito", async () => {
  const antes = await bytesDeCerca();
  const propostaRoute: any = await import("../../src/app/api/agile/proposta/route");
  expect(typeof propostaRoute.POST).toBe("function");
  expect(await arquivos()).toEqual([]);
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const recusa = await route.POST(request("planos", { spec, proposta, aceitar: false }));
  expect([200, 422]).toContain(recusa.status);
  expect(await arquivos()).toEqual([]);
  expect((await route.POST(request("planos", { spec, proposta, aceitar: true }))).status).toBe(201);
  expect((await bytesDeCerca()).map((b) => b.toString())).toEqual(antes.map((b) => b.toString()));
});

test("A-2 revalida proposta adulterada, ciclo, épico inexistente e história que agora existe com motivos sem gravar", async () => {
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const casos = [
    { proposta: { itens: [{ ...itens[0], titulo: "adulterado" }] }, motivo: /valida|catálogo|proposta/i },
    { proposta: { itens: [{ ...itens[0], dependeDe: ["historia-sintetica"] }, itens[1]] }, motivo: /ciclo|depend/i },
    { proposta: { itens: [{ ...itens[0], id: "EP-999" }] }, motivo: /épico|catálogo|exist/i },
    { proposta: { itens: [itens[0], { ...itens[1], id: "H-901" }] }, motivo: /história|exist|conflito/i },
  ];
  for (const caso of casos) {
    const r = await route.POST(request("planos", { spec, ...caso }));
    expect(r.status).toBe(422);
    expect(await r.json()).toMatchObject({ ok: false, erro: { motivo: expect.stringMatching(caso.motivo) } });
    expect(await arquivos()).toEqual([]);
  }
});

test("A-3 falha injetada na publicação não aparece no GET e o aceite seguinte funciona", async () => {
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const escrita = vi.spyOn(fs, "renameSync").mockImplementationOnce(() => { throw new Error("falha sintética de publicação"); });
  try {
    await expect(route.POST(request("planos", { spec, proposta, aceitar: true }))).rejects.toThrow();
    expect(await arquivos()).toEqual([]);
    expect((await route.GET(request("planos"))).status).toBe(200);
    await expect((await route.GET(request("planos"))).json()).resolves.toMatchObject({ ok: true, planos: [] });
  } finally { escrita.mockRestore(); }
  expect((await route.POST(request("planos", { spec, proposta, aceitar: true }))).status).toBe(201);
});

test("A-4 aceites sequenciais e concorrentes com a mesma data e conteúdo retornam um único plano", async () => {
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const body = { spec, proposta, aceitar: true };
  const primeiro = await route.POST(request("planos", body));
  const segundo = await route.POST(request("planos", body));
  expect([primeiro.status, segundo.status]).toEqual([201, 200]);
  const [a, b] = await Promise.all([route.POST(request("planos", body)), route.POST(request("planos", body))]);
  expect([a.status, b.status].sort()).toEqual([200, 200]);
  expect(await arquivos()).toHaveLength(1);
  expect(await a.json()).toEqual(await b.json());
  expect(await segundo.json()).toEqual(await primeiro.json());
});

test("A-5 GET devolve proposta integral, data, origem da spec, pai, dependências e ordem", async () => {
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const aceito = await route.POST(request("planos", { spec, proposta, aceitar: true }));
  const resposta = await route.GET(request("planos"));
  expect(resposta.status).toBe(200);
  const plano = (await resposta.json()).planos[0];
  expect(plano).toMatchObject({ proposta, origem: expect.any(String), data: expect.any(String) });
  expect(plano.proposta.itens).toEqual(itens);
  expect(plano.proposta.itens[1]).toMatchObject({ pai: "EP-901", dependeDe: ["EP-901"], ordem: 2 });
  expect(await aceito.json()).toMatchObject({ ok: true, plano });
});

test("A-6 lePedido autoriza GET e factory.jsonl/painel.jsonl permanecem byte a byte iguais", async () => {
  const cerca = await bytesDeCerca();
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  await route.POST(request("planos", { spec, proposta, aceitar: true }));
  expect((await route.GET(request("planos"))).status).toBe(200);
  expect((await bytesDeCerca()).map((b) => b.toString())).toEqual(cerca.map((b) => b.toString()));
  expect(fake.pedeCalls).toBe(0);
});
