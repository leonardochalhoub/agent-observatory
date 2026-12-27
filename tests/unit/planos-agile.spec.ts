import { afterEach, beforeEach, expect, test, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const fake = vi.hoisted(() => ({ guardadas: [] as { url: string; status: number; corpo: string; em: number }[], pedeCalls: 0 }));
const fsMock = vi.hoisted(() => ({ failLinkOnce: false }));
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  const actualDefault = (actual as typeof actual & { default?: typeof actual }).default ?? actual;
  const linkSync: typeof actual.linkSync = (...args) => {
    if (fsMock.failLinkOnce) {
      fsMock.failLinkOnce = false;
      throw Object.assign(new Error("falha sintética de publicação"), { code: "EIO" });
    }
    return actual.linkSync(...args);
  };
  return {
    ...actual,
    default: { ...actualDefault, linkSync },
    linkSync,
  };
});
vi.mock("../../src/server/agile/proposta", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../src/server/agile/proposta")>();
  return { ...original, executarProposta: vi.fn(async () => ({ resposta: { itens }, duracaoMs: 1, custoUsd: 0 })) };
});
vi.mock("../../src/server/runtime", () => ({
  runtime: () => ({ db: {}, naHora: { guardadas: () => fake.guardadas, pede: () => { fake.pedeCalls++; } } }),
  avisaGravacao: vi.fn(),
}));

const origem = "http://127.0.0.1:4396";
const spec = "A tela mostra resumo diário. O servidor calcula totais. A atualização fica auditável.";
const itens = [
  { tipo: "epico", id: "totais", titulo: "Totais diários", resumo: "Calcula e apresenta totais", pontos: 8, prontoQuando: "Resumo diário disponível", dependeDe: [], pai: null, ordem: 1, motivo: "Agrupa o trabalho", referencias: ["A tela mostra resumo diário."] },
  { tipo: "historia", id: "calcular", titulo: "Conferir exibição dos valores", resumo: "Compara os valores apresentados", pontos: 3, prontoQuando: "Totais calculados", dependeDe: ["totais"], pai: "totais", ordem: 2, motivo: "Entrega os números do resumo", referencias: ["A tela mostra resumo diário.", "O servidor calcula totais."] },
  { tipo: "historia", id: "auditoria", titulo: "Registrar atualização", resumo: "Guarda cada atualização", pontos: 3, prontoQuando: "A atualização pode ser consultada", dependeDe: ["totais"], pai: "totais", ordem: 3, motivo: "Permite conferir mudanças", referencias: ["A atualização fica auditável."] },
];
const proposta = { itens };
const arvore = { factories: [], epicos: [{ chave: "totais", nome: "Totais diários", objetivo: "Calcula e apresenta totais" }], historias: [], avisos: [], ordem: { versao: 1, lista: [] }, faixas: {} };
const guardada = (em: number, corpo: unknown = arvore) => ({ url: "http://painel/api/agile", status: 200, corpo: JSON.stringify(corpo), em });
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
  const modulePath = "../../src/app/api/agile/planos/route";
  try { return await import(modulePath) as { POST?: (r: Request) => Promise<Response>; GET?: (r: Request) => Promise<Response> }; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ERR_MODULE_NOT_FOUND" && String(error).includes("agile/planos/route")) return {};
    throw error;
  }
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
  const generated = await propostaRoute.POST(request("proposta", { spec }));
  expect(generated.status).toBe(200);
  const generatedBody = await generated.json();
  expect(await arquivos()).toEqual([]);
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const recusa = await route.POST!(request("planos", { spec, proposta: generatedBody.proposta, aceitar: false }));
  expect(recusa.status).toBe(400);
  expect(await arquivos()).toEqual([]);
  expect((await route.POST!(request("planos", { spec, proposta: generatedBody.proposta }))).status).toBe(201);
  expect(await arquivos()).toHaveLength(1);
  expect((await bytesDeCerca()).map((b) => b.toString())).toEqual(antes.map((b) => b.toString()));
});

test("A-2 revalida proposta adulterada, ciclo, épico inexistente e história que agora existe com motivos sem gravar", async () => {
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const casos = [
    { proposta: { itens: itens.map((x, i) => i === 1 ? { ...x, referencias: ["adulterado"] } : x) }, codigo: "referencia_ausente" },
    { proposta: { itens: itens.map((x, i) => i === 1 ? { ...x, pai: "ausente" } : x) }, codigo: "pai_invalido" },
    { proposta: { itens: itens.map((x, i) => i === 0 ? { ...x, dependeDe: ["calcular"] } : x) }, codigo: "ciclo" },
    { proposta, codigo: "catalogo_conflito", historiaAgoraExiste: true },
  ];
  for (const caso of casos) {
    if (caso.historiaAgoraExiste) fake.guardadas = [guardada(Date.now(), { ...arvore, historias: [{ chave: "calcular", titulo: "Conferir exibição dos valores" }] })];
    else fake.guardadas = [guardada(Date.now())];
    const r = await route.POST!(request("planos", { spec, proposta: caso.proposta }));
    expect(r.status).toBe(422);
    expect(await r.json()).toMatchObject({ ok: false, erro: { codigo: caso.codigo, motivo: expect.any(String) } });
    expect(await arquivos()).toEqual([]);
  }
});

test("A-3 falha injetada na publicação não aparece no GET e o aceite seguinte funciona", async () => {
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const namedFs = await import("node:fs");
  fsMock.failLinkOnce = true;
  expect(() => namedFs.linkSync("unused-source", "unused-destination")).toThrow(expect.objectContaining({ code: "EIO" }));
  fsMock.failLinkOnce = true;
  expect((await route.POST!(request("planos", { spec, proposta }))).status).toBe(500);
  expect(await arquivos()).toEqual([]);
  expect((await route.GET!(request("planos"))).status).toBe(200);
  await expect((await route.GET!(request("planos"))).json()).resolves.toMatchObject({ ok: true, planos: [] });
  expect((await route.POST!(request("planos", { spec, proposta }))).status).toBe(201);
});

test("A-4 aceites sequenciais e concorrentes com a mesma data e conteúdo retornam um único plano", async () => {
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const body = { spec, proposta };
  const [a, b] = await Promise.all([route.POST!(request("planos", body)), route.POST!(request("planos", body))]);
  expect([a.status, b.status].sort()).toEqual([200, 201]);
  const sequencial = await route.POST!(request("planos", body));
  expect(sequencial.status).toBe(200);
  const [planoA, planoB, planoSequencial] = await Promise.all([a.json(), b.json(), sequencial.json()]);
  expect(planoA).toEqual(planoB);
  expect(planoSequencial).toEqual(planoA);
  expect(planoSequencial.plano.em).toBe(planoA.plano.em);
  expect(await arquivos()).toHaveLength(1);
});

test("A-5 GET devolve proposta integral, data, origem da spec, pai, dependências e ordem", async () => {
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const aceito = await route.POST!(request("planos", { spec, proposta }));
  const resposta = await route.GET!(request("planos"));
  expect(resposta.status).toBe(200);
  const plano = (await resposta.json()).planos[0];
  expect(plano).toMatchObject({ origem: { impressaoSpec: expect.any(String) }, em: expect.any(String) });
  expect(plano.itens).toEqual(itens);
  expect(plano.itens[1]).toMatchObject({ pai: "totais", dependeDe: ["totais"], ordem: 2 });
  expect(await aceito.json()).toMatchObject({ ok: true, plano });
  const file = path.join(temp, "planos", `${plano.id}.jsonl`);
  const line = fs.readFileSync(file, "utf8");
  expect(line.trim().split("\n")).toHaveLength(1);
  expect(line).not.toContain(spec);
  expect(fs.statSync(file).mode & 0o777).toBe(0o600);
  expect(fs.statSync(path.dirname(file)).mode & 0o777).toBe(0o700);
});

test("A-6 proteção do POST rejeita origem/tipo incorretos e preserva factory.jsonl/painel.jsonl byte a byte", async () => {
  fs.writeFileSync(path.join(temp, "factory.jsonl"), "factory-sentinel\n");
  fs.writeFileSync(path.join(temp, "painel.jsonl"), "painel-sentinel\n");
  const cerca = await bytesDeCerca();
  const route = await planos();
  expect(typeof route.POST, "POST de aceite explícito").toBe("function");
  const externa = new Request(`${origem}/api/agile/planos`, { method: "POST", headers: { origin: "https://externo.invalid", "content-type": "application/json" }, body: JSON.stringify({ spec, proposta }) });
  expect((await route.POST!(externa)).status).toBe(403);
  const tipoRuim = new Request(`${origem}/api/agile/planos`, { method: "POST", headers: { origin: origem, "content-type": "text/plain" }, body: JSON.stringify({ spec, proposta }) });
  expect((await route.POST!(tipoRuim)).status).toBe(403);
  expect((await route.POST!(request("planos", { spec, proposta }))).status).toBe(201);
  expect((await route.GET!(request("planos"))).status).toBe(200);
  expect((await bytesDeCerca()).map((b) => b.toString())).toEqual(cerca.map((b) => b.toString()));
  expect(fake.pedeCalls).toBe(0);
});
