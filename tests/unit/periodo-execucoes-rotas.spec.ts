// Periodo execuções e traces (item 243 v10, parte 3): /api/runs e /api/traces aceitam periodo=intervalo com from e to (as regras de
// /api/factories, com 400 fora delas); periodo=semana segue valendo; sem periodo a API segue como antes (a lista inteira); a busca por id
// (`id=`) não aplica o período. Dados sintéticos (nenhum dado real). Relógio fixo: OBS_NOW 2026-12-12 12:00 UTC.
// Semana de São Paulo: 07/12 a 13/12. Intervalo de teste: 30/11 a 06/12 (os dois dias incluídos).
// Mensagens esperadas na base: PX-1 e PX-6 "expected 400 to be 200" (intervalo não existe nestas rotas hoje).
// PX-2, PX-3, PX-4, PX-5, PX-7, PX-8 e PX-9 passam na base: são guardas do que já vale e não podem regredir.
import { join } from "node:path";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { config, tmp } from "./helpers";

// as rotas rodam com o banco aberto direto (como em runs-pagina.spec.ts); sem árvore de execução pronta (o caminho `naHora` fica de fora)
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, runtime: () => ({ naHora: undefined }), reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});
// a conta de fábricas lê o arquivo de declaração: aqui é vazio, para o teste ficar só com o período
vi.mock("../../src/server/factories", async (orig) => ({
  ...(await orig<object>()),
  donasDe: () => ({ dona: new Map(), declaradas: [] }),
  lerDeclaracao: () => ({ declaradas: [], avisos: [] }),
}));

// id, início (UTC) e o dia civil de São Paulo que ele cai (a fronteira 00:00 de SP é 03:00 UTC)
const SESSOES: [number, string, string][] = [
  [1, "sessao-a", "2026-11-30T12:00:00Z"], // 30/11 (SP): antes da semana; dentro de 30/11 a 06/12
  [2, "sessao-b", "2026-12-06T12:00:00Z"], // 06/12 (SP): antes da semana; dentro de 30/11 a 06/12
  [3, "sessao-c", "2026-12-07T02:59:00Z"], // 06/12 23:59 (SP): ainda fora da semana; dentro de 30/11 a 06/12 (último minuto)
  [4, "sessao-d", "2026-12-07T03:00:00Z"], // 07/12 00:00 (SP): primeiro instante da semana; fora do intervalo
  [5, "sessao-e", "2026-12-12T12:00:00Z"], // 12/12 (SP): na semana
  [6, "sessao-f", "2026-12-13T02:30:00Z"], // 12/12 23:30 (SP): na semana, perto da virada
];
const SEMANA = [4, 5, 6];
const INTERVALO = [1, 2, 3];
const TODAS = [1, 2, 3, 4, 5, 6];

let GET_RUNS: (r: Request) => Promise<Response> | Response;
let GET_TRACES: (r: Request) => Promise<Response> | Response;

beforeAll(async () => {
  const dir = tmp();
  process.env.OBS_CONFIG = config(dir);
  process.env.OBS_DB = join(dir, "obs.db");
  process.env.OBS_NOW = "2026-12-12T12:00:00Z";
  const db = openDb(process.env.OBS_DB);
  const run = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, title, project, cwd, branch, billing, started_at, ended_at, outcome, inferred, role) VALUES (?, ?, 'claude-code', 'main', ?, 'loja-aurora', '/home/fake/loja-aurora', 'main', 'unknown', ?, ?, 'done', 0, NULL)",
  );
  const use = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-4', 100, 50, 0, 0, 0, 'x.jsonl', ?, '2026-12-01T00:00:00Z', '{}')",
  );
  db.raw.exec("BEGIN");
  for (const [id, externo, inicio] of SESSOES) {
    const fim = new Date(Date.parse(inicio) + 60_000).toISOString();
    run.run(id, externo, `Sessão sintética ${id}`, inicio, fim);
    use.run(`m-${id}`, id, inicio, id);
  }
  db.raw.exec("COMMIT");
  db.raw.close();
  ({ GET: GET_RUNS } = await import("../../src/app/api/runs/route"));
  ({ GET: GET_TRACES } = await import("../../src/app/api/traces/route"));
});

const pede = async (get: typeof GET_RUNS, caminho: string) => {
  const r = await get(new Request(`http://127.0.0.1${caminho}`));
  return { status: r.status, body: r.status === 200 ? ((await r.json()) as any) : null };
};
const idsDasExecucoes = (body: any) => body.runs.map((r: any) => r.id).sort((a: number, b: number) => a - b);
const idsDosTraces = (body: any) => body.rows.map((r: any) => r.id).sort((a: number, b: number) => a - b);

describe("execuções com período (PX-)", () => {
  test("PX-1 /api/runs?periodo=intervalo&from&to traz só as execuções que começaram nos dois dias (dia civil de SP, B-8)", async () => {
    const r = await pede(GET_RUNS, "/api/runs?limit=50&periodo=intervalo&from=2026-11-30&to=2026-12-06");
    expect(r.status).toBe(200);
    expect(idsDasExecucoes(r.body)).toEqual(INTERVALO);
  });

  test("PX-2 intervalo sem from e to, com dia que não existe, de depois de até ou com formato errado responde 400 (B-8, entrada)", async () => {
    for (const q of ["periodo=intervalo", "periodo=intervalo&from=2026-12-06", "periodo=intervalo&from=2026-02-30&to=2026-03-01", "periodo=intervalo&from=2026-12-06&to=2026-11-30", "periodo=intervalo&from=06/12/2026&to=07/12/2026"]) {
      const r = await pede(GET_RUNS, `/api/runs?limit=50&${q}`);
      expect(r.status, q).toBe(400);
    }
  });

  test("PX-3 periodo=semana segue sendo a semana de São Paulo (07/12 a 13/12): fora dela, 06/12 23:59 não entra (B-1, tempo)", async () => {
    const r = await pede(GET_RUNS, "/api/runs?limit=50&periodo=semana");
    expect(r.status).toBe(200);
    expect(idsDasExecucoes(r.body)).toEqual(SEMANA);
  });

  test("PX-4 sem periodo a lista inteira segue como antes (legado: RunTabs, grafo e FinOps procuram execuções sem período)", async () => {
    const r = await pede(GET_RUNS, "/api/runs?limit=50");
    expect(r.status).toBe(200);
    expect(idsDasExecucoes(r.body)).toEqual(TODAS);
  });

  test("PX-5 a busca por id não aplica o período: a execução 2, fora da semana, volta com periodo=semana (B-9)", async () => {
    const r = await pede(GET_RUNS, "/api/runs?id=2&limit=1&periodo=semana");
    expect(r.status).toBe(200);
    expect(idsDasExecucoes(r.body)).toEqual([2]);
  });
});

describe("traces com período (PX-)", () => {
  test("PX-6 /api/traces?periodo=intervalo&from&to traz só os traces que começaram nos dois dias (B-8)", async () => {
    const r = await pede(GET_TRACES, "/api/traces?limit=50&periodo=intervalo&from=2026-11-30&to=2026-12-06");
    expect(r.status).toBe(200);
    expect(idsDosTraces(r.body)).toEqual(INTERVALO);
  });

  test("PX-7 /api/traces com intervalo sem from e to, dia inexistente ou de depois de até responde 400 (B-8, entrada)", async () => {
    for (const q of ["periodo=intervalo", "periodo=intervalo&from=2026-02-30&to=2026-03-01", "periodo=intervalo&from=2026-12-06&to=2026-11-30"]) {
      const r = await pede(GET_TRACES, `/api/traces?${q}`);
      expect(r.status, q).toBe(400);
    }
  });

  test("PX-8 /api/traces?periodo=semana traz a semana de São Paulo (B-1)", async () => {
    const r = await pede(GET_TRACES, "/api/traces?limit=50&periodo=semana");
    expect(r.status).toBe(200);
    expect(idsDosTraces(r.body)).toEqual(SEMANA);
  });

  test("PX-9 /api/traces sem periodo segue sem filtro de período (legado)", async () => {
    const r = await pede(GET_TRACES, "/api/traces?limit=50");
    expect(r.status).toBe(200);
    expect(idsDosTraces(r.body)).toEqual(TODAS);
  });
});
