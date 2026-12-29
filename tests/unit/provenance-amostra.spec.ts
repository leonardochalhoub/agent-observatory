import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { SQLInputValue } from "node:sqlite";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/provenance/route";
import { loadConfig } from "../../src/server/config";
import { openDb, type Db } from "../../src/server/db";
import { aquiMesmo } from "../../src/server/runtime";
import { config, tmp } from "./helpers";

const PRIMEIRA_HORA = "2026-01-15T11:00:00.000Z";
const HORA_AURORA = "2026-01-15T12:00:00.000Z";
const FORA = "2026-01-14T11:00:00.000Z";
const CAMINHO = "[REDIGIDO:fixture]/inventada.jsonl";
const CHAMADAS = 10_000;
const CANAIS = ["usage", "cursor"] as const;
let db: Db;
const lidas = { usage: 0, cursor: 0 };

/** Conta linhas entregues, inclusive leitura incremental. O plano interno do SQLite tem custo próprio. */
function medeLeituras(db: Db) {
  const prepare = db.raw.prepare.bind(db.raw);
  vi.spyOn(db.raw, "prepare").mockImplementation((sql) => {
    const stmt = prepare(sql);
    const canal = CANAIS.find((nome) => new RegExp(`\\bfrom\\s+${nome}\\b`, "i").test(sql));
    if (!canal) return stmt;
    const all = stmt.all.bind(stmt);
    const get = stmt.get.bind(stmt);
    const iterate = stmt.iterate.bind(stmt);
    stmt.all = ((...args: SQLInputValue[]) => {
      const rows = all(...args);
      lidas[canal] += rows.length;
      return rows;
    }) as typeof stmt.all;
    stmt.get = ((...args: SQLInputValue[]) => {
      const row = get(...args);
      if (row !== undefined) lidas[canal]++;
      return row;
    }) as typeof stmt.get;
    stmt.iterate = (function* (...args: SQLInputValue[]) {
      for (const row of iterate(...args)) {
        lidas[canal]++;
        yield row;
      }
      return undefined;
    }) as typeof stmt.iterate;
    return stmt;
  });
}

beforeAll(() => {
  const dir = tmp();
  const declaracao = join(dir, "factories.yaml");
  writeFileSync(declaracao, "- id: aurora\n  nome: Loja Aurora\n  repos: [loja-aurora]\n");
  vi.stubEnv("OBS_FACTORIES", declaracao);
  db = openDb(join(dir, "provas.db"));
  db.raw.exec(`
    INSERT INTO run(id, external_id, source, project) VALUES
      (1, 'cometa', 'claude', 'loja-cometa'), (2, 'aurora', 'claude', 'loja-aurora');
  `);
  db.raw.prepare("INSERT INTO cursor(path, offset, line, state, updated_at, removed) VALUES (?, 0, 0, '{}', ?, 1)")
    .run(CAMINHO, HORA_AURORA);
  const insert = db.raw.prepare(`
    INSERT INTO usage(source, message_id, run_id, ts, provider, src_path, src_line, read_at, origins)
    VALUES ('claude', ?, ?, ?, 'anthropic', ?, ?, ?, ?)
  `);
  db.raw.exec("BEGIN");
  insert.run("fora-do-periodo", 2, FORA, CAMINHO, 2 * CHAMADAS + 1, FORA, "{}");
  for (let i = 0; i < CHAMADAS; i++) {
    const aurora = i % 2 === 1;
    const hora = aurora ? HORA_AURORA : PRIMEIRA_HORA;
    const line = 2 * i + 1;
    const input = [CAMINHO, line, hora];
    const output = [CAMINHO, line + 1, hora];
    insert.run(`chamada-${i}`, aurora ? 2 : 1, hora, CAMINHO, line, hora, JSON.stringify({ input, output, ts: input }));
  }
  db.raw.exec("COMMIT");
  medeLeituras(db);
  aquiMesmo(db, loadConfig(config(dir)));
});

afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  db?.close();
});

async function consulta(query: string) {
  lidas.usage = 0;
  lidas.cursor = 0;
  const url = "http://localhost/api/provenance?period=intervalo&from=2026-01-15&to=2026-01-15";
  const resposta = await GET(new Request(url + "&" + query));
  expect(resposta.status).toBe(200);
  return resposta.json();
}

test("PROV-382 modo completo mantém as provas do custo no período", async () => {
  const corpo = await consulta("field=usd");
  expect(lidas).toEqual({ usage: CHAMADAS, cursor: 2 * CHAMADAS });
  expect(corpo.items).toHaveLength(2 * CHAMADAS);
  expect(corpo.items[0]).toMatchObject({ sourcePath: CAMINHO, line: 1, originRemoved: true });
});

test.each([
  { recorte: "global", filtro: "" },
  { recorte: "Aurora", filtro: "&factory=aurora" },
])("PROV-382 fonte agregada $recorte é textual e dispensa SQL", async ({ filtro }) => {
  const antes = vi.mocked(db.raw.prepare).mock.calls.length;
  const corpo = await consulta("field=usd&amostra=1" + filtro);
  expect(corpo).toEqual({
    rule: expect.any(String),
    source: "Registros de chamadas aos modelos no período",
    items: [],
  });
  expect(lidas).toEqual({ usage: 0, cursor: 0 });
  expect(vi.mocked(db.raw.prepare).mock.calls).toHaveLength(antes);
});

test.each(["aceite", "tarefas"])("PROV-382 %s mantém regra e nota sem leitura SQL", async (field) => {
  const antes = vi.mocked(db.raw.prepare).mock.calls.length;
  const corpo = await consulta("field=" + field + "&factory=aurora");
  expect(lidas).toEqual({ usage: 0, cursor: 0 });
  expect(vi.mocked(db.raw.prepare).mock.calls).toHaveLength(antes);
  expect(corpo).toMatchObject({ items: [], rule: expect.any(String), note: expect.any(String) });
});

test("PROV-382 procedência por chamada continua exibindo todas as linhas", async () => {
  const corpo = await consulta("field=usd&call=2&amostra=1");
  expect(corpo.items).toHaveLength(2);
  expect(corpo.items[0]).toMatchObject({ sourcePath: CAMINHO, line: 1, originRemoved: true });
});
