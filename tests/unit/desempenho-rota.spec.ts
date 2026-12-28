// F58 desempenho-rota: período, factory, 400 e a linha em ROTAS. Relógio e etapas de mentira; tudo inventado (Horta).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/desempenho/route";
import { openDb } from "../../src/server/db";
import { REPO, tmp } from "./helpers";

const AGORA = "2026-12-23T18:00:00.000Z";
const h = (dia: number, mes = 11) => Date.UTC(2026, mes, dia, 15);

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  return { ...real, now: () => new Date("2026-12-23T18:00:00.000Z"), reply: (make: any) => Response.json(make(abre(process.env.OBS_DB!))) };
});
vi.mock("../../src/server/etapas", async (real) => ({ ...(await real<object>()), etapasPorTarefa: () => new Map() }));
vi.mock("../../src/server/relogio", () => ({
  relogioPorTarefa: () => {
    const r = (de: number, aberta = false) => ({
      inicio: de, fim: aberta ? Date.parse("2026-12-23T18:00:00.000Z") : de + 1_800_000, aberta,
      faixas: [], esperaRegistrada: true, vaga: [], juizes: [], repetidas: [],
    });
    // 1 hoje; 2 no começo do mês; 3 em novembro; 4 aberta desde novembro; 5 cancelada; o 6 não tem relógio
    return new Map([[1, r(h(23))], [2, r(h(2))], [3, r(h(10, 10))], [4, r(h(10, 10), true)], [5, r(h(23))]]);
  },
}));
afterEach(() => void vi.unstubAllEnvs());

function prepara() {
  const dir = tmp();
  const banco = join(dir, "obs.db");
  const db = openDb(banco);
  const items = [1, 2, 3, 4, 5, 6].map((number) => ({
    uid: `u${number}`, number, title: `Horta ${number}`, description: null, status: number === 5 ? "canceled" : number === 4 ? "in_progress" : "done",
    bot: "bot-a", createdAt: AGORA, updatedAt: AGORA, dispatches: [],
  }));
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
  writeFileSync(join(dir, "factories.yaml"), "factories: []\n");
  vi.stubEnv("OBS_DB", banco);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
}
const pede = async (q = "") => GET(new Request(`http://localhost/api/desempenho${q}`));
const numeros = async (q: string) => ((await (await pede(q)).json()) as any).tarefas.map((t: any) => t.tarefa).sort();

test("R-1 o período corta pelo fim; a aberta sempre entra; cancelada e sem relógio ficam fora; sem período, a semana", async () => {
  prepara();
  expect(await numeros("?periodo=dia")).toEqual([1, 4]);
  expect(await numeros("")).toEqual([1, 4]);
  expect(await numeros("?periodo=mes")).toEqual([1, 2, 4]);
  expect(await numeros("?periodo=6meses")).toEqual([1, 2, 3, 4]);
});

test("R-2 factory filtra; a resposta tem a forma inteira e avisa que falta o arquivo", async () => {
  prepara();
  expect(await numeros("?periodo=mes&factory=sem-factory")).toEqual([1, 2, 4]);
  expect(await numeros("?periodo=mes&factory=horta")).toEqual([]);
  const corpo = (await (await pede("?periodo=mes")).json()) as any;
  expect(Object.keys(corpo).sort()).toEqual(["avisos", "causas", "ciclo", "licoes", "numeros", "partida", "pedidoEntrega", "porFactory", "tarefas"]);
  expect(corpo.avisos).toEqual([{ tipo: "sem-arquivo" }]);
  expect(corpo.tarefas.find((t: any) => t.tarefa === 1)).toMatchObject({ titulo: "Horta 1", factory: null, previstoMin: null, realMin: 30 });
});

test("R-3 parâmetro inválido dá 400", async () => {
  prepara();
  for (const q of ["?periodo=intervalo", "?periodo=ano", "?periodo=", "?factory=../x", "?factory=Horta%20A"]) expect((await pede(q)).status, q).toBe(400);
});

// Periodo factories-desempenho (B-4, B-8): o intervalo De e Até vai pela mesma regra de /api/factories (from e to, dias que existem, from não depois de to).
// Relógio de mentira do arquivo: a 2 de dezembro (fim 30 min depois) e a aberta entram no intervalo de 1 a 10; a 23 de dezembro e a de novembro ficam de fora.
test("R-5 intervalo com from e to corta pelo fim (dias incluídos); a aberta sempre entra; from depois de to, dia que não existe, falta to e formato ruim dão 400", async () => {
  prepara();
  expect((await pede("?periodo=intervalo&from=2026-12-01&to=2026-12-10")).status, "intervalo aceito").toBe(200);
  expect(await numeros("?periodo=intervalo&from=2026-12-01&to=2026-12-10")).toEqual([2, 4]);
  expect(await numeros("?periodo=intervalo&from=2026-12-02&to=2026-12-02")).toEqual([2, 4]);
  for (const q of ["?periodo=intervalo&from=2026-12-10&to=2026-12-01", "?periodo=intervalo&from=2026-02-31&to=2026-12-10", "?periodo=intervalo&from=2026-12-01", "?periodo=intervalo&from=01/12/2026&to=10/12/2026"]) {
    expect((await pede(q)).status, q).toBe(400);
  }
});

test("R-4 a rota está em ROTAS", () => {
  const fonte = readFileSync(join(REPO, "src/server/respostas-worker.ts"), "utf8");
  expect(fonte).toMatch(/import \{ GET as desempenho \} from "@\/app\/api\/desempenho\/route"/);
  expect(fonte).toMatch(/\["\/api\/desempenho", desempenho\]/);
});
