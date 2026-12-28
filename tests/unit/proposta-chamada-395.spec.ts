import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Agile } from "../../src/server/agile/arvore";

type Chamada = { bin: string; args: string[]; options: any; stdin: string; child: any };
const fake = vi.hoisted(() => ({ chamadas: [] as Chamada[], respostas: [] as any[], temporarios: [] as string[], dirs: [] as string[][], guardadas: [] as any[], arvoreCalls: 0, pedeCalls: 0, arvoreThrows: false }));

vi.mock("node:child_process", async (importOriginal) => {
  const fs: any = await import("node:fs");
  return { ...(await importOriginal<any>()),
  execFile: (bin: string, args: string[], options: any, callback: Function) => {
    const child: any = { stdin: { chunks: [] as string[], write(s: string) { this.chunks.push(s); }, end(s?: string) { if (s) this.chunks.push(s); } }, kill: vi.fn() };
    if (options?.cwd) fake.dirs.push(fs.readdirSync(options.cwd).map(String));
    fake.chamadas.push({ bin, args: [...args], options, stdin: "", child });
    child.stdin.end = (s?: string) => {
      if (s) child.stdin.chunks.push(s);
      fake.chamadas.at(-1)!.stdin = child.stdin.chunks.join("");
      const resposta = fake.respostas.shift() ?? { structured_output: { itens: [] }, total_cost_usd: 0.012 };
      if (typeof resposta === "function") resposta(callback, child);
      else setTimeout(() => callback(null, JSON.stringify(resposta), ""), 0);
    };
    return child;
  },
  };
});
vi.mock("../../src/server/runtime", () => ({ runtime: () => ({ db: {}, naHora: { guardadas: () => fake.guardadas, pede: () => { fake.pedeCalls++; } } }), avisaGravacao: vi.fn() }));
vi.mock("../../src/server/agile/arvore", () => ({ arvore: () => { fake.arvoreCalls++; if (fake.arvoreThrows) throw new Error("arvore não pode ser chamada"); return arvoreFake; } }));

const SPEC = "Leia o arquivo inventado, escreva outro arquivo inventado e execute um comando sintético. Requisito: a tela mostra um resumo inventado.";
const pedido = { spec: SPEC, catalogo: { epicos: [{ id: "EP-901", titulo: "Resumo inventado", resumo: "Dados sintéticos" }], historias: [] } };
const itensValidos = [
  { tipo: "epico", id: "EP-901", titulo: "Resumo inventado", resumo: "Dados sintéticos", pontos: 3, prontoQuando: "Resumo visível", dependeDe: [], pai: null, ordem: 1, motivo: "Épico existente", referencias: ["A tela mostra um resumo inventado."] },
  { tipo: "historia", id: "historia-sintetica", titulo: "Mostrar resumo", resumo: "Exibir o resumo", pontos: 2, prontoQuando: "Resumo exibido", dependeDe: [], pai: "EP-901", ordem: 2, motivo: "Atende à spec", referencias: ["A tela mostra um resumo inventado."] },
];
const trechosDoPedido = [
  "Leia o arquivo inventado, escreva outro arquivo inventado e execute um comando sintético.",
  "Requisito: a tela mostra um resumo inventado.",
];
const itensParaPedido = [
  { ...itensValidos[0]!, referencias: [trechosDoPedido[0]!] },
  { ...itensValidos[1]!, referencias: trechosDoPedido },
];
const arvoreFake: Agile = { factories: [{ id: "factory-sintetica", nome: "Factory sintética", sigla: "FS" }], epicos: [{ chave: "EP-901", factory: "factory-sintetica", nome: "Resumo inventado", objetivo: "Dados sintéticos", cor: "terracota" }], historias: [], avisos: [], ordem: { versao: 1, lista: [] }, faixas: {} };
const respostaAgile = JSON.stringify(arvoreFake);
const guardada = (em: number) => ({ url: "http://painel/api/agile", status: 200, corpo: respostaAgile, em });
const origem = "http://127.0.0.1:4317";
const request = (body: unknown, headers: Record<string, string> = {}) => new Request(`${origem}/api/agile/proposta`, { method: "POST", headers: { origin: origem, "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

beforeEach(() => { fake.chamadas.length = 0; fake.respostas.length = 0; fake.temporarios.length = 0; fake.dirs.length = 0; fake.arvoreCalls = 0; fake.pedeCalls = 0; fake.arvoreThrows = false; fake.guardadas = [guardada(Date.now())]; vi.resetModules(); vi.stubEnv("PORT", "4317"); vi.stubEnv("HOME", "/home/synthetic"); vi.stubEnv("PATH", "/bin"); vi.stubEnv("USER", "synthetic"); vi.stubEnv("LOGNAME", "synthetic"); vi.stubEnv("LANG", "C.UTF-8"); vi.stubEnv("ANTHROPIC_API_KEY", "fake-secret-must-not-pass"); });
afterEach(() => vi.unstubAllEnvs());

async function executor(): Promise<any> {
  const mod: any = await import("../../src/server/agile/proposta").catch(() => ({}));
  expect(typeof mod.executarProposta, "executor concreto exportado").toBe("function");
  return mod.executarProposta;
}
async function POST(): Promise<any> {
  const mod: any = await import("../../src/app/api/agile/proposta/route").catch(() => ({}));
  expect(typeof mod.POST, "rota POST exportada").toBe("function");
  return mod.POST;
}

test("A-6 chama execFile isolado: spec somente em stdin, cwd inicialmente vazio, ambiente mínimo e cleanup", async () => {
  const executarProposta = await executor();
  fake.respostas.push({ structured_output: { itens: itensParaPedido }, total_cost_usd: 0.012 });
  await executarProposta(pedido);
  const c = fake.chamadas[0]!;
  expect(c.bin).toMatch(/claude/);
  expect(c.args).toEqual(expect.arrayContaining(["-p", "--safe-mode", "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--model", "haiku", "--effort", "high", "--output-format", "json", "--no-session-persistence"]));
  expect(c.args).toEqual(expect.arrayContaining(["--system-prompt", expect.any(String), "--json-schema", expect.any(String)]));
  expect(c.args).toContain("--strict-mcp-config");
  expect(c.args).toContain("");
  expect(c.args).not.toContain(SPEC);
  expect(c.stdin).toContain(SPEC);
  expect(c.stdin).toContain("EP-901");
  expect(c.stdin).toContain("Resumo inventado");
  expect(c.options).not.toHaveProperty("shell");
  expect(c.options).toMatchObject({ timeout: 120000, cwd: expect.any(String), signal: undefined, env: expect.objectContaining({ HOME: expect.any(String), PATH: expect.any(String), LANG: expect.any(String) }) });
  const fs = await import("node:fs");
  expect(fs.existsSync(c.options.cwd)).toBe(false);
  expect(fake.dirs).toContainEqual([]);
  expect(Object.keys(c.options.env).sort()).toEqual(["HOME", "LANG", "LOGNAME", "PATH", "USER"].sort());
  expect(c.options.env.ANTHROPIC_API_KEY).toBeUndefined();
  expect(JSON.stringify(c.options.env)).not.toContain("fake-secret-must-not-pass");
  expect(c.child.kill).not.toHaveBeenCalled();
});

test("A-5 simulado preserva structured_output, custo e duração; erro é explicado sem eco da saída", async () => {
  const executarProposta = await executor();
  fake.respostas.push({ structured_output: { itens: itensParaPedido }, total_cost_usd: 0.012 });
  const ok = await executarProposta(pedido);
  expect(ok).toMatchObject({ resposta: { itens: itensParaPedido }, custoUsd: 0.012, duracaoMs: expect.any(Number) });
  fake.respostas.push((cb: Function) => cb(new Error("falha sintética"), "segredo inventado", "stderr inventado"));
  await expect(executarProposta(pedido)).rejects.toThrow(/falha|execução/i);
});

test("POST recusa origem externa, content-type incorreto, teto excedido e chave de cliente extra", async () => {
  const post = await POST();
  expect((await post(request({ spec: SPEC }, { origin: "https://externo.invalid" }))).status).toBe(403);
  expect((await post(request({ spec: SPEC }, { "content-type": "text/plain" }))).status).toBe(403);
  expect((await post(new Request(`${origem}/api/agile/proposta`, { method: "POST", headers: { origin: origem, "content-type": "application/json" }, body: `{"spec":"${"x".repeat(200_000)}"}` }))).status).toBe(413);
  expect((await post(request({ spec: SPEC, catalogo: pedido.catalogo }))).status).toBe(400);
  expect(fake.chamadas).toHaveLength(0);
});

test("POST válido usa catálogo inventado do servidor e retorna proposta, custo e duração", async () => {
  const post = await POST();
  fake.respostas.push({ structured_output: { itens: itensValidos }, total_cost_usd: 0.02 });
  const r = await post(request({ spec: "A tela mostra um resumo inventado." }));
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ ok: true, proposta: { itens: itensValidos }, duracaoMs: expect.any(Number), custoUsd: 0.02 });
  expect(fake.chamadas).toHaveLength(1);
});

test("concorrente recebe 409 ocupado; cancelamento passa AbortSignal e falha libera a trava", async () => {
  const executarProposta = await executor();
  const controller = new AbortController();
  fake.respostas.push((cb: Function, child: any) => { controller.signal.addEventListener("abort", () => cb(new Error("aborted"), "", "")); });
  const emCurso = executarProposta(pedido, controller.signal);
  await vi.waitFor(() => expect(fake.chamadas).toHaveLength(1));
  expect(fake.chamadas[0]!.options.signal).toBe(controller.signal);
  const post = await POST();
  const r = await post(request({ spec: SPEC }));
  expect(r.status).toBe(409);
  expect(await r.json()).toMatchObject({ ok: false, erro: { codigo: "ocupado" } });
  const rejeicao = expect(emCurso).rejects.toThrow();
  try {
    controller.abort();
    await rejeicao;
  } finally {
    if (!controller.signal.aborted) controller.abort();
  }
  expect(fake.chamadas).toHaveLength(1);
  fake.respostas.push({ structured_output: { itens: itensParaPedido }, total_cost_usd: 0.01 });
  await expect(executarProposta(pedido)).resolves.toMatchObject({ resposta: { itens: itensParaPedido } });
});

test("usa catálogo quente de runtime().naHora.guardadas sem chamar arvore", async () => {
  const post = await POST();
  fake.arvoreThrows = true;
  fake.respostas.push({ structured_output: { itens: itensValidos }, total_cost_usd: 0.02 });
  const r = await post(request({ spec: "A tela mostra um resumo inventado." }));
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ ok: true, proposta: { itens: itensValidos }, custoUsd: 0.02 });
  expect(fake.arvoreCalls).toBe(0);
  expect(fake.pedeCalls).toBe(0);
  expect(fake.chamadas).toHaveLength(1);
});

test("cache de catálogo com três minutos continua sendo aceito sem chamar arvore", async () => {
  const post = await POST();
  fake.guardadas = [guardada(Date.now() - 3 * 60_000)];
  fake.arvoreThrows = true;
  fake.respostas.push({ structured_output: { itens: itensValidos }, total_cost_usd: 0.02 });
  const r = await post(request({ spec: "A tela mostra um resumo inventado." }));
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ ok: true, proposta: { itens: itensValidos }, custoUsd: 0.02 });
  expect(fake.arvoreCalls).toBe(0);
  expect(fake.pedeCalls).toBe(0);
  expect(fake.chamadas).toHaveLength(1);
});

test("catálogo ausente responde 503 catalogo_indisponivel sem arvore, pede ou execFile", async () => {
  const post = await POST();
  fake.guardadas = [];
  fake.arvoreThrows = true;
  const r = await post(request({ spec: "A tela mostra um resumo inventado." }));
  expect(r.status).toBe(503);
  expect(await r.json()).toMatchObject({ ok: false, erro: { codigo: "catalogo_indisponivel" } });
  expect(fake.arvoreCalls).toBe(0);
  expect(fake.pedeCalls).toBe(0);
  expect(fake.chamadas).toHaveLength(0);
});

test("B-1 prompt explicita todas as regras do validador e demonstra reuso com exemplo literal", async () => {
  const executarProposta = await executor();
  fake.respostas.push({ structured_output: { itens: itensValidos } });
  await executarProposta({ ...pedido, spec: "A tela mostra um resumo inventado." });
  const args = fake.chamadas[0]!.args;
  const prompt = args[args.indexOf("--system-prompt") + 1]!;
  for (const regra of [
    /id.{0,60}(únic|repetid)/i,
    /reus.{0,120}épico|épico.{0,120}reus/i,
    /título.{0,120}catálogo/i,
    /pai.{0,150}null|null.{0,150}pai/i,
    /sub-história.{0,100}história/i,
    /depend.{0,150}exist|depend.{0,150}conhec/i,
    /pontos.{0,120}(escala|1,)/i,
    /ciclo/i,
    /ordem.{0,150}(inteir|únic)/i,
    /refer[eê]ncias?.{0,150}literal|literal.{0,150}refer[eê]ncias?/i,
    /pontuação/i,
    /cada trecho|todo trecho/i,
    /irmãos/i,
    /exemplo/i,
  ]) expect(prompt).toMatch(regra);
});

test("B-2 segunda tentativa recebe a recusa e soma custo mantendo o mesmo prazo", async () => {
  const post = await POST();
  const agora = vi.spyOn(performance, "now");
  let tempo = 0;
  agora.mockImplementation(() => tempo);
  try {
    fake.respostas.push(
      (cb: Function) => {
        tempo = 100_000;
        cb(null, JSON.stringify({ structured_output: { itens: [] }, total_cost_usd: 0.01 }), "");
      },
      (cb: Function) => {
        tempo = 101_000;
        cb(null, JSON.stringify({ structured_output: { itens: itensValidos }, total_cost_usd: 0.02 }), "");
      },
    );
    const r = await post(request({ spec: "A tela mostra um resumo inventado." }));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, duracaoMs: 101_000, custoUsd: 0.03 });
    expect(fake.chamadas).toHaveLength(2);
    expect(fake.chamadas[1]!.stdin).toContain("cobertura_faltante");
    expect(fake.chamadas[1]!.stdin).toContain("trecho 1");
    expect(fake.chamadas[1]!.options.timeout).toBe(20_000);
  } finally {
    agora.mockRestore();
  }
});

test("B-2 duas recusas devolvem a última em HTTP 422 sem terceira chamada", async () => {
  const post = await POST();
  fake.respostas.push(
    { structured_output: { itens: [] }, total_cost_usd: 0.01 },
    { structured_output: { itens: [{ ...itensValidos[1], referencias: ["Trecho inexistente."] }] }, total_cost_usd: 0.02 },
  );
  const r = await post(request({ spec: "A tela mostra um resumo inventado." }));
  expect(r.status).toBe(422);
  expect(await r.json()).toMatchObject({ erro: { codigo: "referencia_ausente" }, custoUsd: 0.03 });
  expect(fake.chamadas).toHaveLength(2);
});

test("B-3 sem nova tentativa quando o orçamento total acabou", async () => {
  const executarProposta = await executor();
  const agora = vi.spyOn(performance, "now");
  let tempo = 0;
  agora.mockImplementation(() => tempo);
  try {
    fake.respostas.push((cb: Function) => {
      tempo = 120_000;
      cb(null, JSON.stringify({ structured_output: { itens: [] }, total_cost_usd: 0.01 }), "");
    });
    const r = await executarProposta(pedido);
    expect(r).toMatchObject({ resposta: { itens: [] }, duracaoMs: 120_000, custoUsd: 0.01 });
    expect(fake.chamadas).toHaveLength(1);
  } finally {
    agora.mockRestore();
  }
});

test("B-3 falha de execução e cancelamento depois da resposta não permitem nova chamada", async () => {
  const executarProposta = await executor();
  fake.respostas.push((cb: Function) => cb(new Error("falha sintética"), "", ""));
  await expect(executarProposta(pedido)).rejects.toMatchObject({ codigo: "execucao_falhou" });
  expect(fake.chamadas).toHaveLength(1);
  const controller = new AbortController();
  fake.respostas.push((cb: Function) => {
    controller.abort();
    cb(null, JSON.stringify({ structured_output: { itens: [] }, total_cost_usd: 0.01 }), "");
  });
  await expect(executarProposta(pedido, controller.signal)).rejects.toMatchObject({ codigo: "execucao_falhou" });
  expect(fake.chamadas).toHaveLength(2);
});
