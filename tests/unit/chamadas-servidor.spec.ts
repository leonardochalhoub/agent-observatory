// T-20261222-centavo-chegada: a rota de chamadas (CH-1 a CH-6), `chegadaDe` e o teto. Bancos temporários com dados inventados.
// Nomes: factories "padaria-aurora" e "horta-vizinha"; bot "atendimento-vale". Nenhum dado real.
// Agora de referência: 2026-12-24T21:00:00Z (18h em São Paulo). Janela das três horas: 18:00Z a 21:00Z.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { GET } from "../../src/app/api/tokenomics/chamadas/route";
import { openDb, type Db } from "../../src/server/db";
import { chamadasRecentes, chegadaDe, lerFiltro } from "../../src/server/gastos";

const dir = mkdtempSync(join(tmpdir(), "chamadas-servidor-"));
const AGORA = new Date("2026-12-24T21:00:00Z");
const anteriores: Record<string, string | undefined> = {};
const abertos: Db[] = [];

// run: [id, kind, role, papel, especialista, project, cwd]
type Run = [number, string, string | null, string | null, string | null, string, string];
// uso: [run_id, ts, modelo, read_at]
type Uso = [number, string, string, string];

const PADARIA = "/t/orca/workspaces/padaria-aurora";
const RUNS: Run[] = [
  [1, "main", null, "supervisor", "agentspec:architect:genai-architect", "padaria-aurora", PADARIA],
  [2, "bot", null, null, null, "", "/t/.orca/bots/atendimento-vale"],
  [3, "main", null, "supervisor", "agentspec:python:<b>x</b>", "padaria-aurora", PADARIA],
];

function criaBanco(nome: string, runs: Run[], usos: Uso[]): Db {
  const db = openDb(join(dir, `${nome}.db`));
  abertos.push(db);
  const run = db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, papel, especialista, project, cwd, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  for (const [id, kind, role, papel, especialista, project, cwd] of runs) run.run(id, `r${id}`, "claude-code", kind, role, papel, especialista, project, cwd, "2026-12-24T11:00:00Z", "2026-12-24T23:00:00Z");
  const uso = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, request_id, purpose, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  usos.forEach(([runId, ts, modelo, leitura], i) => uso.run("teste", `m${nome}${i}`, runId, ts, "anthropic", modelo, 1_000_000, 100_000, 0, 0, 0, null, null, null, null, null, null, "teste.jsonl", i + 1, leitura, "[]"));
  return db;
}

beforeAll(() => {
  // a declaração de factories vem de um arquivo desta pasta, nunca do usuário
  writeFileSync(
    join(dir, "factories.yaml"),
    ["- id: padaria", "  nome: Padaria Aurora", "  resumo: Factory de teste.", "  repos: [padaria-aurora]", "- id: horta", "  nome: Horta Vizinha", "  resumo: Factory de teste.", "  repos: [horta-vizinha]", ""].join("\n"),
  );
  for (const k of ["OBS_FACTORIES", "FABRICA_DESEMPENHO_DIR"]) anteriores[k] = process.env[k];
  process.env.OBS_FACTORIES = join(dir, "factories.yaml");
  process.env.FABRICA_DESEMPENHO_DIR = dir;
});

afterAll(() => {
  for (const db of abertos) db.raw.close();
  for (const [k, v] of Object.entries(anteriores)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
  rmSync(dir, { recursive: true, force: true });
});

// a URL da rota com os obrigatórios (de, ate, corte) e o que o teste acrescenta ou troca
const BASE = { de: "2026-12-12", ate: "2026-12-24", corte: "2026-12-24T23:59:59Z" };
const url = (extra: Record<string, string> = {}) => new URL("http://127.0.0.1:4317/api/tokenomics/chamadas?" + new URLSearchParams({ ...BASE, ...extra }).toString());

describe("CH-1 (B-1, falha): validação da rota", () => {
  test("parâmetros malformados dão 400, sem tocar no banco", async () => {
    // cada caso é um parâmetro recusado: quantas, lado, papel fora do lado, factory, corte, data inexistente
    const ruins: Record<string, string>[] = [{ quantas: "7" }, { lado: "meio" }, { lado: "dentro", papel: "bot" }, { factory: "../x" }, { corte: "ontem" }, { de: "2026-02-30" }];
    for (const extra of ruins) {
      const r = await GET(new Request(url(extra)));
      expect(r.status, JSON.stringify(extra)).toBe(400);
    }
  });

  test("sem quantas, vale 5; quantas=10 é aceito; quantas=7 é recusado", () => {
    expect(lerFiltro(url())?.quantas).toBe(5);
    expect(lerFiltro(url({ quantas: "10" }))?.quantas).toBe(10);
    expect(lerFiltro(url({ quantas: "7" }))).toBeNull();
  });
});

describe("CH-2 (B-2): corte e ordem", () => {
  // 30 chamadas de um supervisor da padaria, uma por minuto, de 14:00Z a 14:29Z de 24/12
  const usos: Uso[] = Array.from({ length: 30 }, (_, i) => {
    const minuto = String(i).padStart(2, "0");
    return [1, `2026-12-24T14:${minuto}:00.000Z`, "claude-sonnet-5-6", `2026-12-24T14:${minuto}:02.000Z`];
  });
  const db = criaBanco("corte", RUNS, usos);

  test("com quantas=5, o corte às 14:20Z devolve os minutos 20 a 16, nessa ordem", () => {
    const r = chamadasRecentes(db, AGORA, lerFiltro(url({ corte: "2026-12-24T14:20:00Z" }))!);
    expect(r.chamadas.map((c) => c.em)).toEqual([
      "2026-12-24T14:20:00.000Z",
      "2026-12-24T14:19:00.000Z",
      "2026-12-24T14:18:00.000Z",
      "2026-12-24T14:17:00.000Z",
      "2026-12-24T14:16:00.000Z",
    ]);
  });

  test("com quantas=10, dez linhas; nenhuma depois do corte", () => {
    const r = chamadasRecentes(db, AGORA, lerFiltro(url({ quantas: "10", corte: "2026-12-24T14:20:00Z" }))!);
    expect(r.chamadas).toHaveLength(10);
    expect(r.chamadas.every((c) => c.em <= "2026-12-24T14:20:00.999Z")).toBe(true);
    expect(r.parcial).toBe(false);
  });
});

describe("CH-3 (B-6): quem só comparado", () => {
  // uma chamada da execução com especialidade "agentspec:architect:genai-architect" e outra da de HTML ("<b>x</b>")
  const db = criaBanco("quem", RUNS, [
    [1, "2026-12-24T14:00:00.000Z", "claude-sonnet-5-6", "2026-12-24T14:00:02.000Z"],
    [3, "2026-12-24T14:05:00.000Z", "claude-sonnet-5-6", "2026-12-24T14:05:02.000Z"],
  ]);

  test("texto de SQL não casa nada e não altera o banco", () => {
    const antes = (db.raw.prepare("SELECT count(*) AS n FROM usage").get() as { n: number }).n;
    const r = chamadasRecentes(db, AGORA, lerFiltro(url({ quem: "x' OR 1=1 --" }))!);
    expect(r.chamadas).toEqual([]);
    expect((db.raw.prepare("SELECT count(*) AS n FROM usage").get() as { n: number }).n).toBe(antes);
  });

  test("especialidade com HTML é desconhecida: não casa pelo texto e sai como não declarada", () => {
    expect(chamadasRecentes(db, AGORA, lerFiltro(url({ quem: "<b>x</b>" }))!).chamadas).toEqual([]);
    const r = chamadasRecentes(db, AGORA, lerFiltro(url({ quem: "especialidade não declarada" }))!);
    expect(r.chamadas.map((c) => [c.trace, c.quem])).toEqual([[3, "especialidade não declarada"]]);
  });
});

describe("CH-4 (B-5): teto de 2 000 linhas", () => {
  // 2 500 chamadas de um supervisor da padaria, uma por segundo, a partir de 12/12 às 09h Z
  const base = Date.parse("2026-12-12T12:00:00Z");
  const usos: Uso[] = Array.from({ length: 2500 }, (_, i) => {
    const ts = new Date(base + i * 1000).toISOString();
    return [1, ts, "claude-sonnet-5-6", ts];
  });
  const db = criaBanco("teto", RUNS, usos);

  test("filtro que não casa para no teto: lista vazia, parcial, olhadas 2000", () => {
    const r = chamadasRecentes(db, AGORA, lerFiltro(url({ lado: "fora", papel: "bot" }))!);
    expect(r.chamadas).toEqual([]);
    expect(r.parcial).toBe(true);
    expect(r.olhadas).toBe(2000);
  });

  test("sem filtro, quantas=10: dez linhas, olhadas 10, não parcial", () => {
    const r = chamadasRecentes(db, AGORA, lerFiltro(url({ quantas: "10" }))!);
    expect(r.chamadas).toHaveLength(10);
    expect(r.olhadas).toBe(10);
    expect(r.parcial).toBe(false);
  });
});

describe("CH-5 (B-4): janela e leitura da chegada", () => {
  // (a) ts 20:30Z, lida 20:30:02 (2 s, entra); (b) ts 20:40Z, lida 20:40:05 (5 s, entra);
  // (c) ts 19:50Z, lida 19:52Z (antes do arranque 20:00Z, fora); (d) ts 17:00Z (passa das três horas, fora)
  const db = criaBanco("chegada", RUNS, [
    [1, "2026-12-24T20:30:00.000Z", "claude-sonnet-5-6", "2026-12-24T20:30:02.000Z"],
    [1, "2026-12-24T20:40:00.000Z", "claude-sonnet-5-6", "2026-12-24T20:40:05.000Z"],
    [1, "2026-12-24T19:50:00.000Z", "claude-sonnet-5-6", "2026-12-24T19:52:00.000Z"],
    [1, "2026-12-24T17:00:00.000Z", "claude-sonnet-5-6", "2026-12-24T20:10:00.000Z"],
  ]);

  test("só (a) e (b): casos 2, mediana 3,5, maior 5, sem p90 nem p99", () => {
    expect(chegadaDe(db, AGORA, Date.parse("2026-12-24T20:00:00Z"))).toMatchObject({ casos: 2, mediana: 3.5, p90: null, p99: null, maior: 5 });
    // total: (a), (b) e (c) estão nas três horas; (c) não tem tempo medido
    expect(chegadaDe(db, AGORA, Date.parse("2026-12-24T20:00:00Z"))!.total).toBe(3);
  });
});

describe("CH-6 (B-3, falha): sem chamada nas três horas, a chegada é null", () => {
  const db = criaBanco("vazio", RUNS, [[1, "2026-12-20T10:00:00.000Z", "claude-sonnet-5-6", "2026-12-20T10:00:02.000Z"]]);
  test("chegadaDe devolve null", () => {
    expect(chegadaDe(db, AGORA, Date.parse("2026-12-24T20:00:00Z"))).toBeNull();
  });
});
