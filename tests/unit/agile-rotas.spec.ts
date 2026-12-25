// Aba Agile, folha agile-muda-servidor, item C: POST /api/agile/historias/<n> e POST /api/agile/epicos, com a pasta de OBS_AGILE temporária.
// Dados inventados: loja "Aurora" (loja-aurora, sigla LAU), "Horta" (horta), tarefas 101 e 102, épicos EP-n. Nada toca o registro real.
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as runtime from "../../src/server/runtime";
import { lePainel } from "../../src/server/painel-arquivo";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, avisaGravacao: vi.fn() };
});

const ORIGEM = "http://127.0.0.1:4317";
const aviso = () => (runtime as any).avisaGravacao as ReturnType<typeof vi.fn>;
const YAML = "- id: loja-aurora\n  nome: Loja Aurora\n  resumo: Vitrines inventadas\n  repos:\n    - repo-aurora\n- id: horta\n  nome: Horta\n  resumo: ''\n  repos:\n    - repo-horta\n";
const LINHA_REGISTRO_EP7 = JSON.stringify({ tipo: "epico", chave: "EP-7", factory: "loja-aurora", nome: "Aurora", objetivo: "Vitrines", pronto_quando: "No ar", cor: "terracota" });

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-agile-rotas-"));
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("PORT", "4317");
  writeFileSync(join(dir, "factories.yaml"), YAML);
  // registro inventado: a factory Loja Aurora e o épico EP-7, chamado "Aurora"
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: "loja-aurora", sigla: "LAU" }) + "\n" + LINHA_REGISTRO_EP7 + "\n");
  aviso().mockClear();
});
afterEach(() => {
  for (const f of ["painel.jsonl", "factory.jsonl"]) if (existsSync(join(dir, f))) chmodSync(join(dir, f), 0o600);
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const arquivo = () => join(dir, "painel.jsonl");
const registro = () => readFileSync(join(dir, "factory.jsonl"));
const bytes = () => (existsSync(arquivo()) ? readFileSync(arquivo()) : Buffer.alloc(0));
const linhas = () => readFileSync(arquivo(), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const quantas = () => (existsSync(arquivo()) ? linhas().length : 0);

async function rotaHistoria(): Promise<(r: Request, c: { params: Promise<{ n: string }> }) => Promise<Response>> {
  const mod: any = await import("../../src/app/api/agile/historias/[n]/route").catch(() => ({}));
  expect(typeof mod.POST, "src/app/api/agile/historias/[n]/route.ts exporta POST").toBe("function");
  return mod.POST;
}
async function rotaEpicos(): Promise<(r: Request) => Promise<Response>> {
  const mod: any = await import("../../src/app/api/agile/epicos/route").catch(() => ({}));
  expect(typeof mod.POST, "src/app/api/agile/epicos/route.ts exporta POST").toBe("function");
  return mod.POST;
}

/** Um pedido com cabeçalhos padrão (origem do painel, JSON). `null` tira o cabeçalho. */
function pede(corpo: unknown, cabecalhos: Record<string, string | null> = {}, texto?: string): Request {
  const h: Record<string, string> = { "content-type": "application/json", origin: ORIGEM };
  for (const [k, v] of Object.entries(cabecalhos)) {
    if (v === null) delete h[k];
    else h[k] = v;
  }
  return new Request(`${ORIGEM}/api/agile/x`, { method: "POST", headers: h, body: texto ?? JSON.stringify(corpo) });
}
/** POST da história n, com o `params` da rota do Next. */
const naHistoria = (POST: Awaited<ReturnType<typeof rotaHistoria>>, n: string, corpo: unknown, cab: Record<string, string | null> = {}, texto?: string) =>
  POST(pede(corpo, cab, texto), { params: Promise.resolve({ n }) });
const EP40 = { factory: "loja-aurora", nome: "Boreal pronto", objetivo: "", cor: "ardosia" };

test("RT-1 (C) pontos na escala grava uma linha com o valor, a escala, o antes e o depois, responde a versão e avisa uma vez", async () => {
  const POST = await rotaHistoria();
  const r = await naHistoria(POST, "101", { pontos: 5, escala: "fib", antes: 3, depois: 5 });
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versao: 1 });
  expect(linhas()).toEqual([expect.objectContaining({ v: 1, quem: "dono", tipo: "pontos", tarefa: 101, valor: 5, escala: "fib", antes: 3, depois: 5 })]);
  expect(lePainel().pontos.get(101)?.valor).toBe(5);
  expect(aviso()).toHaveBeenCalledTimes(1);
});

test("RT-2 (C) pontos nulos voltam ao da Factory: a linha tem valor nulo, e o mapa tira a tarefa", async () => {
  const POST = await rotaHistoria();
  await naHistoria(POST, "101", { pontos: 5, escala: "fib", antes: 3, depois: 5 });
  // cancelar: sem valor e sem escala, e o antes e o depois ficam (linha nova, nada apagado; D2)
  const r = await naHistoria(POST, "101", { pontos: null, escala: null, antes: 5, depois: 3 });
  expect(await r.json()).toEqual({ versao: 2 });
  expect(linhas()[1]).toMatchObject({ tipo: "pontos", tarefa: 101, valor: null, escala: null, antes: 5, depois: 3 });
  expect(lePainel().pontos.has(101)).toBe(false);
});

test("RT-3 (C) épico da tarefa: a linha tem a chave nova, o antes e o depois; avisa uma vez", async () => {
  const POST = await rotaHistoria();
  const r = await naHistoria(POST, "101", { epico: "EP-7", antes: "EP-33", depois: "EP-7" });
  expect(r.status).toBe(200);
  expect(linhas()).toEqual([expect.objectContaining({ tipo: "epico-da-tarefa", tarefa: 101, valor: "EP-7", antes: "EP-33", depois: "EP-7" })]);
  expect(aviso()).toHaveBeenCalledTimes(1);
});

test("RT-4 (C) épico criado agora vale para a tarefa: o EP-8 do painel é aceito como épico existente", async () => {
  const POST = await rotaHistoria();
  const criar = await rotaEpicos();
  expect(await (await criar(pede(EP40))).json()).toEqual({ versao: 1 });
  // EP-7 é o maior do registro: o novo é EP-8 (7 + 1)
  const r = await naHistoria(POST, "101", { epico: "EP-8", antes: "EP-7", depois: "EP-8" });
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versao: 2 });
});

test("RT-5 (C) corpo de pontos que não tem exatamente as quatro chaves (pontos, escala, antes, depois), ou não é objeto, ou não é JSON: 400, arquivo igual, sem aviso", async () => {
  const POST = await rotaHistoria();
  await naHistoria(POST, "101", { pontos: 1, escala: "fib", antes: 1, depois: 1 });
  const antes = bytes();
  const ruins: unknown[] = [
    {},
    { pontos: 5, antes: 3, depois: 5 }, // falta a escala: três chaves, de antes desta folha
    { pontos: 5, escala: "fib", antes: 3 }, // falta o depois
    { pontos: 5, escala: "fib", antes: 3, depois: 5, nome: "x" }, // chave a mais: cinco
    { pontos: 5, epico: "EP-7", antes: 3, depois: 5 }, // pontos e épico juntos, e sem escala
    [5, "fib", 3, 5], // lista, não objeto
  ];
  for (const corpo of ruins) expect((await naHistoria(POST, "101", corpo)).status, JSON.stringify(corpo)).toBe(400);
  expect((await naHistoria(POST, "101", null, {}, "isto não é json")).status).toBe(400);
  expect(bytes().equals(antes), "o arquivo ficou byte a byte igual").toBe(true);
  expect(aviso()).toHaveBeenCalledTimes(1); // só a gravação válida acima avisou
});

test("RT-6 (C) valor fora do que vale: pontos fora da escala dada, escala que não existe, antes e depois ruins, épico que não existe, n que não são dígitos: 400, arquivo igual", async () => {
  const POST = await rotaHistoria();
  await naHistoria(POST, "101", { pontos: 1, escala: "fib", antes: 1, depois: 1 });
  const antes = bytes();
  // cada linha tem a escala e é ruim só pelo que se diz errado: o 400 vem do valor, não da falta de chave
  const ruins: [string, unknown][] = [
    ["101", { pontos: 4, escala: "fib", antes: 3, depois: 4 }], // 4 não está na escala atual (é da de 1 a 5)
    ["101", { pontos: 8, escala: "cinco", antes: 3, depois: 8 }], // 8 não está na escala de 1 a 5
    ["101", { pontos: 5, escala: "xpto", antes: 3, depois: 5 }], // escala que não existe
    ["101", { pontos: 5, escala: null, antes: 3, depois: 5 }], // valor sem escala
    ["101", { pontos: "5", escala: "fib", antes: 3, depois: 5 }], // texto em vez de número
    ["101", { pontos: 0, escala: "fib", antes: 3, depois: 0 }],
    ["101", { pontos: 34, escala: "fib", antes: 3, depois: 34 }],
    ["101", { pontos: 5, escala: "fib", antes: 4, depois: 5 }], // antes fora da escala
    ["101", { pontos: 5, escala: "fib", antes: 3, depois: "XX" }], // depois que não é escala nem chave
    ["101", { epico: "EP-99", antes: "EP-7", depois: "EP-99" }], // EP-99 não existe no registro nem no painel
    ["101", { epico: "EP-x", antes: "EP-7", depois: "EP-x" }],
    ["101", { epico: 7, antes: "EP-7", depois: 7 }],
    ["abc", { pontos: 5, escala: "fib", antes: 3, depois: 5 }], // n com letras
    ["-3", { pontos: 5, escala: "fib", antes: 3, depois: 5 }],
    ["1.5", { pontos: 5, escala: "fib", antes: 3, depois: 5 }],
  ];
  for (const [n, corpo] of ruins) expect((await naHistoria(POST, n, corpo)).status, `${n} ${JSON.stringify(corpo)}`).toBe(400);
  expect(bytes().equals(antes), "o arquivo ficou byte a byte igual").toBe(true);
  expect(aviso()).toHaveBeenCalledTimes(1);
});

test("RT-7 (C) pedido de outra origem, sem origem, de outra porta ou de outro tipo: 403 nas duas rotas, arquivo igual e sem aviso", async () => {
  const POST = await rotaHistoria();
  const criar = await rotaEpicos();
  const antes = bytes();
  const casos: Record<string, string | null>[] = [
    { origin: "http://evil.example" },
    { origin: null },
    { origin: "http://127.0.0.1:9999" },
    { "content-type": "text/plain" },
  ];
  for (const c of casos) {
    expect((await naHistoria(POST, "101", { pontos: 5, escala: "fib", antes: 3, depois: 5 }, c)).status, JSON.stringify(c)).toBe(403);
    expect((await criar(pede(EP40, c))).status, JSON.stringify(c)).toBe(403);
  }
  expect(bytes().equals(antes), "o arquivo ficou byte a byte igual").toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("RT-8 (C) não conseguiu gravar a história: 500, arquivo igual e sem aviso", async () => {
  const POST = await rotaHistoria();
  await naHistoria(POST, "101", { pontos: 1, escala: "fib", antes: 1, depois: 1 });
  chmodSync(arquivo(), 0o400);
  const antes = bytes();
  expect((await naHistoria(POST, "101", { pontos: 5, escala: "fib", antes: 3, depois: 5 })).status).toBe(500);
  expect(bytes().equals(antes)).toBe(true);
  expect(aviso()).toHaveBeenCalledTimes(1); // só a primeira gravação avisou
});

test("RT-9 (C) criar épico: chave é o maior EP-n dos dois arquivos mais um, a linha tem o formato do item B, e o registro da Factory fica byte a byte igual", async () => {
  const criar = await rotaEpicos();
  const registroAntes = registro();
  const r = await criar(pede(EP40));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versao: 1 });
  // EP-7 é o único no registro: o novo é EP-8 (7 + 1)
  expect(linhas()).toEqual([{ v: 1, id: expect.any(String), em: expect.any(String), quem: "dono", tipo: "epico", chave: "EP-8", factory: "loja-aurora", nome: "Boreal pronto", objetivo: "", cor: "ardosia" }]);
  expect(registro().equals(registroAntes), "o registro da Factory não mudou").toBe(true);
  expect(aviso()).toHaveBeenCalledTimes(1);
});

test("RT-10 (C) a chave nova olha o painel também: EP-12 gravado antes no painel faz o novo ser EP-13 (12 + 1)", async () => {
  // o EP-7 do registro fica para trás: 12 é o maior dos dois arquivos
  writeFileSync(arquivo(), JSON.stringify({ v: 1, id: "12121212-1212-4121-8121-121212121212", em: "2026-12-24T17:30:00.000Z", quem: "dono", tipo: "epico", chave: "EP-12", factory: "horta", nome: "Horta pronta", objetivo: "", cor: "oliva" }) + "\n");
  const criar = await rotaEpicos();
  const r = await criar(pede(EP40));
  expect(await r.json()).toEqual({ versao: 2 });
  expect(lePainel().epicos.has("EP-13")).toBe(true);
  expect(linhas().at(-1)).toMatchObject({ tipo: "epico", chave: "EP-13" });
});

test("RT-11 (C) épico novo nasce numa tarefa: as duas linhas entram numa gravação só, com a mesma chave, e a resposta é a versão que a leitura vê", async () => {
  const criar = await rotaEpicos();
  const antes = quantas();
  const r = await criar(pede({ ...EP40, tarefa: 101, antes: "EP-7" }));
  expect(r.status).toBe(200);
  // 1 épico + 1 épico da tarefa = 2 linhas novas, as duas no fim do arquivo
  expect(linhas()).toHaveLength(antes + 2);
  const novas = linhas().slice(-2);
  expect(novas.map((l) => l.tipo).sort()).toEqual(["epico", "epico-da-tarefa"]);
  // a chave é EP-8 (7 + 1): o épico da tarefa aponta para ela, e o antes é o que a tela mostrava
  expect(novas.find((l) => l.tipo === "epico-da-tarefa")).toMatchObject({ tarefa: 101, valor: "EP-8", antes: "EP-7", depois: "EP-8" });
  expect(await r.json()).toEqual({ versao: lePainel().versao });
  expect(aviso()).toHaveBeenCalledTimes(1);
});

test("RT-12 (C) tarefa e antes vão juntos: tarefa sem antes, ou antes sem tarefa, é 400 e nada entra", async () => {
  const criar = await rotaEpicos();
  writeFileSync(arquivo(), "");
  const registroAntes = registro();
  expect((await criar(pede({ ...EP40, tarefa: 101 }))).status).toBe(400);
  expect((await criar(pede({ ...EP40, antes: "EP-7" }))).status).toBe(400);
  expect(bytes().length).toBe(0);
  expect(registro().equals(registroAntes)).toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("RT-13 (C) falha ao gravar o épico com a tarefa: 500 e nenhuma das duas linhas entra (não fica pela metade)", async () => {
  const criar = await rotaEpicos();
  writeFileSync(arquivo(), JSON.stringify({ v: 1, id: "13131313-1313-4131-8131-131313131313", em: "2026-12-24T17:30:00.000Z", quem: "dono", tipo: "ordem", moveu: 101, lista: [101] }) + "\n");
  chmodSync(arquivo(), 0o400);
  const antes = bytes();
  const r = await criar(pede({ ...EP40, tarefa: 101, antes: "EP-7" }));
  expect(r.status).toBe(500);
  expect(bytes().equals(antes), "o arquivo ficou byte a byte igual: sem o épico e sem a tarefa").toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("RT-14 (C) nome: vazio, com espaço nas pontas, de 71 letras, ou repetido na mesma factory (sem acento e sem maiúscula) é 400", async () => {
  const criar = await rotaEpicos();
  const antes = bytes();
  const ruins = ["", " Boreal", "Boreal ", "a".repeat(71), "aurora", "AURORA", "Áurora"];
  for (const nome of ruins) expect((await criar(pede({ ...EP40, nome }))).status, JSON.stringify(nome)).toBe(400);
  expect(bytes().equals(antes), "nada entrou").toBe(true);
  expect(aviso()).not.toHaveBeenCalled();
});

test("RT-15 (C) bordas de nome: 70 letras vale; o mesmo nome em outra factory vale; nome com marcação e aspas vale como veio", async () => {
  const criar = await rotaEpicos();
  expect((await criar(pede({ ...EP40, nome: "a".repeat(70) }))).status).toBe(200);
  expect((await criar(pede({ ...EP40, factory: "horta", nome: "Aurora" }))).status, "Aurora na factory Horta").toBe(200);
  expect((await criar(pede({ ...EP40, nome: '<b>"Boreal"</b>' }))).status).toBe(200);
  const nomes = [...lePainel().epicos.values()].map((e) => e.nome);
  expect(nomes).toEqual(["a".repeat(70), "Aurora", '<b>"Boreal"</b>']);
  expect(aviso()).toHaveBeenCalledTimes(3);
});

test("RT-16 (C) factory que não foi declarada é 400; sem-factory vale; cor fora das oito, cor faltando e campo a mais são 400", async () => {
  const criar = await rotaEpicos();
  expect((await criar(pede({ ...EP40, factory: "nao-declarada" }))).status).toBe(400);
  expect((await criar(pede({ ...EP40, cor: "azul" }))).status).toBe(400);
  expect((await criar(pede({ factory: "loja-aurora", nome: "Boreal", objetivo: "" }))).status).toBe(400);
  expect((await criar(pede({ ...EP40, dono: "x" }))).status).toBe(400);
  expect((await criar(pede({ ...EP40, nome: "Sem casa", factory: "sem-factory" }))).status).toBe(200);
  expect(lePainel().epicos.get("EP-8")?.factory).toBe("sem-factory");
});

test("RT-17 (C) objetivo: 300 letras vale e 301 é 400; três linhas valem e ficam com a quebra", async () => {
  const criar = await rotaEpicos();
  expect((await criar(pede({ ...EP40, nome: "Limite", objetivo: "b".repeat(300) }))).status).toBe(200);
  expect((await criar(pede({ ...EP40, nome: "Estouro", objetivo: "b".repeat(301) }))).status).toBe(400);
  expect((await criar(pede({ ...EP40, nome: "Tres linhas", objetivo: "Linha um\nLinha dois\nLinha três" }))).status).toBe(200);
  const epicos = [...lePainel().epicos.values()];
  expect(epicos.map((e) => e.nome)).toEqual(["Limite", "Tres linhas"]);
  expect(epicos[1]?.objetivo).toBe("Linha um\nLinha dois\nLinha três");
});

test("RT-18 (C) criar épico sem permissão de escrita: 500, arquivo igual, sem aviso", async () => {
  const criar = await rotaEpicos();
  expect((await criar(pede(EP40))).status).toBe(200); // o arquivo existe a partir daqui
  chmodSync(arquivo(), 0o400);
  const antes = bytes();
  expect((await criar(pede({ ...EP40, nome: "Outro" }))).status).toBe(500);
  expect(bytes().equals(antes)).toBe(true);
  expect(aviso()).toHaveBeenCalledTimes(1); // só a primeira criação avisou
});

test("RT-10 (C, R-2, R-10, A-10) 4 na escala de 1 a 5 grava com a escala 'cinco'; o 8 da atual vale na atual e continua 8 (sem conversão)", async () => {
  const POST = await rotaHistoria();
  // 4 só existe na escala de 1 a 5: a linha leva "cinco", e o antes é null (ainda não havia valor do dono)
  const r = await naHistoria(POST, "101", { pontos: 4, escala: "cinco", antes: null, depois: 4 });
  expect(r.status).toBe(200);
  expect(linhas()).toEqual([expect.objectContaining({ tipo: "pontos", tarefa: 101, valor: 4, escala: "cinco", antes: null, depois: 4 })]);
  // 8 da escala atual: a linha grava 8, sem converter para outra escala (A-10)
  const r2 = await naHistoria(POST, "101", { pontos: 8, escala: "fib", antes: 4, depois: 8 });
  expect(r2.status).toBe(200);
  expect(linhas()[1]).toMatchObject({ valor: 8, escala: "fib" });
  expect(lePainel().pontos.get(101)).toMatchObject({ valor: 8, escala: "fib" });
  expect(aviso()).toHaveBeenCalledTimes(2);
});

async function rotaArvore(): Promise<(r: Request) => Promise<Response>> {
  const mod: any = await import("../../src/app/api/agile/route").catch(() => ({}));
  expect(typeof mod.GET, "src/app/api/agile/route.ts exporta GET").toBe("function");
  return mod.GET;
}

test("RT-11 (D8): `GET /api/agile?tarefa=<n>` aceita só número de tarefa; outra consulta recebe 400 antes de ler o banco", async () => {
  const GET = await rotaArvore();
  // 'abc', '7x' e vazio não são número de tarefa: 400 (sem parâmetro, a árvore inteira continua igual, com o nosso)
  for (const consulta of ["?tarefa=abc", "?tarefa=7x", "?tarefa="]) {
    expect((await GET(new Request(`${ORIGEM}/api/agile${consulta}`))).status, consulta).toBe(400);
  }
});
