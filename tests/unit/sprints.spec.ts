// Sprints (tarefa 302), folha de dados: calendário ISO, registro que só cresce e a rota. Três blocos, cada um com a sua pasta temporária.
// Dados inventados ("Loja Aurora"). Nenhum caso grava na pasta real da Factory: o registro vai para OBS_AGILE, numa pasta nova.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { diaDeSP, proximaSprint, semanasDoAno, sprintDe, sprintsDoAno } from "../../src/lib/sprint";
import { pasta } from "../../src/server/agile/registro";
import { estadoDasSprints, fechaSprint, iniciaSprint, type HistoriaDaRevisao } from "../../src/server/agile/sprints";
import { GET, POST } from "../../src/app/api/agile/sprints/route";
import { tmp } from "./helpers";

describe("calendário (CAL)", () => {
// CAL-1 (B-1): 2025 começa numa quarta e não é bissexto: 52 semanas. 2026 começa numa quinta: 53. 2027 começa numa sexta: 52.
test("CAL-1 B-1 o ano tem 52 ou 53 semanas ISO conforme o dia em que começa", () => {
  expect([semanasDoAno(2025), semanasDoAno(2026), semanasDoAno(2027)]).toEqual([52, 53, 52]);
});

// CAL-2 (B-2, A-1): a semana 1 de 2026 começa em 29/12/2025 (segunda). 14/12/2026 é a segunda da semana 51
// (29/12/2025 + 50 semanas = 14/12/2026). 22/12/2026 é terça da semana 52. Semanas 51 e 52 formam a Sprint 26: sexta 25/12.
test("CAL-2 B-2 22/12/2026 cai na Sprint 26, de 14/12 a 25/12", () => {
  expect(sprintDe("2026-12-22")).toEqual({ ano: 2026, numero: 26, inicio: "2026-12-14", fim: "2026-12-25", semanas: 2 });
});

// CAL-3 (B-1, A-1): a semana 53 de 2026 é de 28/12 (segunda) a 03/01/2027 (domingo). Pela R-1, a sprint termina na sexta: 01/01/2027.
// Sozinha, de uma semana, é a Sprint 27. (A D3 da spec escreve "3/01"; ver Open Questions.)
test("CAL-3 A-1 28/12/2026 e 01/01/2027 são a Sprint 27 de uma semana, de 28/12 a 01/01", () => {
  const sprint27 = { ano: 2026, numero: 27, inicio: "2026-12-28", fim: "2027-01-01", semanas: 1 };
  expect(sprintDe("2026-12-28")).toEqual(sprint27);
  expect(sprintDe("2027-01-01")).toEqual(sprint27);
});

// CAL-4 (A-1): 04/01/2027 é a segunda da semana 1 de 2027. Sprint 1 de 2027: 04/01 a sexta 15/01 (semanas 1 e 2).
test("CAL-4 A-1 a Sprint 1 de 2027 começa em 04/01/2027", () => {
  expect(sprintDe("2027-01-04")).toEqual({ ano: 2027, numero: 1, inicio: "2027-01-04", fim: "2027-01-15", semanas: 2 });
});

// CAL-5 (B-1): 2025 tem 52 semanas, então a Sprint 26 de 2025 são as semanas 51 e 52: 15/12 a 26/12 (sexta).
// 29/12/2025 é a semana 1 de 2026: a Sprint 1 de 2026 começa aí, sem buraco entre os dois anos.
test("CAL-5 B-1 ano de 52 semanas fecha na Sprint 26, e a Sprint 1 seguinte começa em 29/12/2025", () => {
  expect(sprintDe("2025-12-22")).toEqual({ ano: 2025, numero: 26, inicio: "2025-12-15", fim: "2025-12-26", semanas: 2 });
  expect(sprintDe("2025-12-29")).toEqual({ ano: 2026, numero: 1, inicio: "2025-12-29", fim: "2026-01-09", semanas: 2 });
});

// CAL-6 (B-1, A-1): 52 semanas dão 26 sprints; 53 dão 27, a última de uma semana. Depois da 27 de 2026 vem a 1 de 2027.
test("CAL-6 B-1 2025 tem 26 sprints, 2026 tem 27, e a 27 de 2026 é seguida pela 1 de 2027", () => {
  expect(sprintsDoAno(2025)).toHaveLength(26);
  const de2026 = sprintsDoAno(2026);
  expect(de2026).toHaveLength(27);
  expect(de2026[26]).toEqual({ ano: 2026, numero: 27, inicio: "2026-12-28", fim: "2027-01-01", semanas: 1 });
  expect(proximaSprint({ ano: 2026, numero: 26 })).toEqual({ ano: 2026, numero: 27 });
  expect(proximaSprint({ ano: 2026, numero: 27 })).toEqual({ ano: 2027, numero: 1 });
});

// CAL-7 (tempo): São Paulo está em UTC-3 sem horário de verão. 26/12/2026 02:30 UTC é 25/12 23:30 em São Paulo: ainda é o dia 25, da Sprint 26.
test("CAL-7 o dia é o de São Paulo: 23:30 de 25/12 ainda conta na Sprint 26", () => {
  expect(diaDeSP(new Date("2026-12-26T02:30:00Z"))).toBe("2026-12-25");
  expect(diaDeSP(new Date("2026-12-26T03:00:00Z"))).toBe("2026-12-26");
  expect(sprintDe(diaDeSP(new Date("2026-12-26T02:30:00Z"))).numero).toBe(26);
});
});

describe("registro (REG)", () => {
const j = (o: object) => JSON.stringify(o);
const FABRICAS = [
  { tipo: "factory", id: "loja-aurora", sigla: "LAU" },
  { tipo: "factory", id: "loja-lume", sigla: "LUM" },
];
// Calendário: 22/12/2026 é a Sprint 26 (14/12 a 25/12); 18:00 UTC é 15:00 em São Paulo.
const DIA_22 = new Date("2026-12-22T18:00:00Z");
const DIA_22_TARDE = new Date("2026-12-22T19:00:00Z");
const DIA_25_FIM = new Date("2026-12-25T20:00:00Z");

let dir = "";
const arquivo = (): string => join(dir, "sprints.jsonl");
const linhas = (): string[] => (existsSync(arquivo()) ? readFileSync(arquivo(), "utf8").split("\n").filter(Boolean) : []);

// Histórias como a rota as entrega: a coluna null é cancelada e não entra na revisão.
const historias = (): HistoriaDaRevisao[] => [
  { numero: 101, titulo: "Vitrine no ar", pontos: 3, coluna: "concluida" },
  { numero: 102, titulo: "Carrinho", pontos: 5, coluna: "andamento" },
  { numero: 103, titulo: "Frete", pontos: 2, coluna: "planejada" },
  { numero: 104, titulo: "Cupom (cancelada)", pontos: 1, coluna: null },
];

beforeEach(() => {
  dir = tmp();
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "factory.jsonl"), FABRICAS.map(j).join("\n") + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  // a pasta que o código vai usar é a temporária, não a da Factory
  expect(pasta()).toBe(dir);
});
afterEach(() => vi.unstubAllEnvs());

// REG-1 (A-2): iniciar grava dia e hora; com a Sprint 26 aberta, outra não inicia.
test("REG-1 A-2 iniciar grava dia e hora, e com uma sprint aberta a outra não inicia", () => {
  expect(iniciaSprint("loja-aurora", DIA_22)).toEqual({ ok: true, valor: { ano: 2026, numero: 26, iniciouEm: "2026-12-22T18:00:00.000Z" } });
  expect(iniciaSprint("loja-aurora", DIA_22_TARDE)).toEqual({ ok: false, motivo: "ja-aberta" });
  expect(linhas()).toHaveLength(1);
});

// REG-2 (B-3, por factory): a sprint aberta de uma factory não impede a outra de iniciar.
test("REG-2 B-3 uma sprint aberta por factory: a outra factory inicia a dela", () => {
  expect(iniciaSprint("loja-aurora", DIA_22).ok).toBe(true);
  expect(iniciaSprint("loja-lume", DIA_22)).toEqual({ ok: true, valor: { ano: 2026, numero: 26, iniciouEm: "2026-12-22T18:00:00.000Z" } });
});

// REG-3 (A-3): as não terminadas vêm marcadas para passar; desmarcar manda para o backlog; a cancelada fica de fora.
test("REG-3 A-3 não terminadas passam por padrão; desmarcada vai ao backlog; cancelada não entra", () => {
  iniciaSprint("loja-aurora", DIA_22);
  const r = fechaSprint("loja-aurora", DIA_25_FIM, { "102": "backlog" }, historias());
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.valor.feitas).toEqual([{ numero: 101, titulo: "Vitrine no ar", pontos: 3 }]);
  expect(r.valor.naoTerminadas).toEqual([
    { numero: 102, titulo: "Carrinho", pontos: 5, coluna: "andamento", destino: "backlog" },
    { numero: 103, titulo: "Frete", pontos: 2, coluna: "planejada", destino: "proxima" },
  ]);
});

// REG-4 (A-4): a revisão guardada é como ficou no dia. Mudar a história depois não muda o que foi gravado.
test("REG-4 A-4 mudar a história depois do fechamento não muda a revisão guardada", () => {
  iniciaSprint("loja-aurora", DIA_22);
  const hs = historias();
  fechaSprint("loja-aurora", DIA_25_FIM, {}, hs);
  hs[0]!.titulo = "Vitrine trocada";
  hs[1]!.coluna = "concluida";
  const [revisao] = estadoDasSprints("loja-aurora", DIA_25_FIM).revisoes;
  expect(revisao?.feitas).toEqual([{ numero: 101, titulo: "Vitrine no ar", pontos: 3 }]);
  expect(revisao?.naoTerminadas.map((h) => [h.numero, h.coluna])).toEqual([
    [102, "andamento"],
    [103, "planejada"],
  ]);
});

// REG-5 (A-5, R-5 e D2): o registro só ganha linhas. O que foi escrito antes continua igual, e nenhum outro arquivo aparece na pasta.
test("REG-5 A-5 o registro só cresce: o começo fica igual e só a pasta do registro ganha arquivo", () => {
  iniciaSprint("loja-aurora", DIA_22);
  const antes = readFileSync(arquivo(), "utf8");
  fechaSprint("loja-aurora", DIA_25_FIM, { "102": "backlog" }, historias());
  const depois = readFileSync(arquivo(), "utf8");
  expect(depois.startsWith(antes)).toBe(true);
  expect(linhas()).toHaveLength(2);
  expect(readdirSync(dir).sort()).toEqual(["factory.jsonl", "sprints.jsonl"]);
});

// REG-6 (B-3, B-4): fechada a 26, a próxima é a 27 de uma semana, e fechar de novo sem sprint aberta é recusado.
test("REG-6 B-3 depois de fechar a 26, a próxima é a 27; fechar sem sprint aberta é recusado", () => {
  expect(fechaSprint("loja-aurora", DIA_25_FIM, {}, historias())).toEqual({ ok: false, motivo: "sem-aberta" });
  iniciaSprint("loja-aurora", DIA_22);
  expect(fechaSprint("loja-aurora", DIA_25_FIM, {}, historias()).ok).toBe(true);
  expect(estadoDasSprints("loja-aurora", DIA_25_FIM).proxima).toMatchObject({ ano: 2026, numero: 27, inicio: "2026-12-28", fim: "2027-01-01" });
  expect(iniciaSprint("loja-aurora", new Date("2026-12-28T12:00:00Z"))).toEqual({
    ok: true,
    valor: { ano: 2026, numero: 27, iniciouEm: "2026-12-28T12:00:00.000Z" },
  });
});

// REG-7 (recusas): destino fora de "proxima" e "backlog", número que não está nas não terminadas (a 104 é cancelada) e factory que não existe: nada é gravado.
test("REG-7 recusas: destino inválido, história que não está na lista e factory desconhecida não gravam nada", () => {
  iniciaSprint("loja-aurora", DIA_22);
  expect(fechaSprint("loja-aurora", DIA_25_FIM, { "102": "apagar" }, historias())).toEqual({ ok: false, motivo: "destino-invalido" });
  expect(fechaSprint("loja-aurora", DIA_25_FIM, { "104": "proxima" }, historias())).toEqual({ ok: false, motivo: "destino-invalido" });
  expect(iniciaSprint("loja-nova", DIA_22)).toEqual({ ok: false, motivo: "factory-desconhecida" });
  expect(linhas()).toHaveLength(1);
});

// REG-8 (B-3): a próxima é a maior entre a sprint de hoje e a última fechada + 1. Conta: a Sprint 20 são as semanas 39 e 40 (21/09 a 02/10/2026);
// 23/09 cai na 20 e fechá-la deixa 20 + 1 = 21. Em 22/12/2026 é a 26: max(26, 21) = 26. Quem fechou a 20 e volta na semana da 26 inicia a 26.
test("REG-8 B-3 quem fechou a 20 e volta na semana da 26 inicia a 26, e não a 21", () => {
  expect(iniciaSprint("loja-aurora", new Date("2026-09-23T15:00:00Z"))).toEqual({ ok: true, valor: { ano: 2026, numero: 20, iniciouEm: "2026-09-23T15:00:00.000Z" } });
  expect(fechaSprint("loja-aurora", new Date("2026-09-25T20:00:00Z"), {}, historias()).ok).toBe(true);
  expect(iniciaSprint("loja-aurora", DIA_22)).toEqual({ ok: true, valor: { ano: 2026, numero: 26, iniciouEm: "2026-12-22T18:00:00.000Z" } });
});
});

describe("rota (ROTA)", () => {
const ORIGEM = "http://127.0.0.1:4317";
const URL_ROTA = "http://127.0.0.1:4317/api/agile/sprints";
let dir = "";

beforeEach(() => {
  dir = tmp();
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: "loja-aurora", sigla: "LAU" }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("PORT", "4317");
  // 22/12/2026 15:00 em São Paulo (CAL-2): Sprint 26
  vi.stubEnv("OBS_NOW", "2026-12-22T15:00:00-03:00");
});
afterEach(() => vi.unstubAllEnvs());

const pedido = (corpo: unknown, cabecalhos: Record<string, string> = { origin: ORIGEM, "content-type": "application/json" }) =>
  new Request(URL_ROTA, { method: "POST", headers: cabecalhos, body: typeof corpo === "string" ? corpo : JSON.stringify(corpo) });

// ROTA-1 (B-5): origem de outro site, corpo que não é JSON, factory faltando e ação desconhecida são recusados; nada é gravado.
test("ROTA-1 B-5 origem de outro site, tipo que não é JSON, factory faltando e ação inventada são recusados sem gravar", async () => {
  expect((await POST(pedido({ acao: "iniciar", factory: "loja-aurora" }, { origin: "http://evil.example", "content-type": "application/json" }))).status).toBe(403);
  expect((await POST(pedido({ acao: "iniciar", factory: "loja-aurora" }, { origin: ORIGEM, "content-type": "text/plain" }))).status).toBe(403);
  expect((await POST(pedido({ acao: "iniciar" }))).status).toBe(400);
  expect((await POST(pedido({ acao: "apagar", factory: "loja-aurora" }))).status).toBe(400);
  expect(existsSync(join(dir, "sprints.jsonl"))).toBe(false);
});

// ROTA-2 (B-1, B-3): iniciar responde com a sprint e o instante gravado; o segundo início, com a sprint aberta, responde 409.
test("ROTA-2 B-1 B-3 iniciar responde a sprint e o instante; com ela aberta, o segundo pedido responde 409", async () => {
  const primeiro = await POST(pedido({ acao: "iniciar", factory: "loja-aurora" }));
  expect(primeiro.status).toBe(200);
  // 15:00 em São Paulo é 18:00 UTC; a Sprint 26 vai de 14/12 a 25/12 (CAL-2)
  expect(await primeiro.json()).toEqual({ ano: 2026, numero: 26, iniciouEm: "2026-12-22T18:00:00.000Z" });
  expect((await POST(pedido({ acao: "iniciar", factory: "loja-aurora" }))).status).toBe(409);
});

// ROTA-3 (B-5): o estado da factory diz a sprint aberta, ou a que o botão Iniciar começa; uma factory que não existe responde 404.
test("ROTA-3 B-5 o estado diz o que o botão Iniciar começa e, aberta a sprint, a sprint aberta", async () => {
  const sem = await GET(new Request(`${URL_ROTA}?factory=loja-aurora`));
  expect(sem.status).toBe(200);
  expect(await sem.json()).toMatchObject({
    factory: "loja-aurora",
    aberta: null,
    proxima: { ano: 2026, numero: 26, inicio: "2026-12-14", fim: "2026-12-25" },
    revisoes: [],
  });
  await POST(pedido({ acao: "iniciar", factory: "loja-aurora" }));
  expect(await (await GET(new Request(URL_ROTA))).json()).toMatchObject({
    factory: "loja-aurora",
    aberta: { ano: 2026, numero: 26, iniciouEm: "2026-12-22T18:00:00.000Z" },
    proxima: null,
  });
  expect((await GET(new Request(`${URL_ROTA}?factory=loja-nova`))).status).toBe(404);
});
});
