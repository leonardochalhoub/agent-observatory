// Tarefa 274: /api/desempenho monta a partida com o medidor, o modelo da conversa do WORKER e as lições. Tudo inventado (Horta).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/desempenho/route";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  return { ...real, now: () => new Date("2026-12-23T18:00:00.000Z"), reply: (make: any) => Response.json(make(abre(process.env.OBS_DB!))) };
});
afterEach(() => void vi.unstubAllEnvs());

const hora = (m: number) => new Date(Date.UTC(2026, 11, 22, 12, m)).toISOString();

function prepara(licoes: object[]) {
  const dir = tmp();
  const banco = join(dir, "obs.db");
  const db = openDb(banco);
  // a conversa do WORKER rodou Haiku; o registro grava o apelido Sonnet
  const run = Number(db.raw.prepare("INSERT INTO run (external_id, source) VALUES ('w1', 'claude-code')").run().lastInsertRowid);
  db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, src_path, src_line, read_at, origins) VALUES ('claude-code', 'm1', ?, ?, 'anthropic', 'claude-haiku-5-5', 'x', 1, ?, '{}')").run(run, hora(0), hora(0));
  const horta = join(dir, "horta");
  mkdirSync(join(horta, "factory"), { recursive: true });
  mkdirSync(join(horta, ".git"));
  const arquivo = join(horta, "factory", "runs.jsonl");
  const linhas = Array.from({ length: 8 }, (_, i) => ({
    task: `p${i}`, task_id: `T-20261222-canteiro-${i}x`, size: "S", grupo: "tela-S", accepted: true,
    started_at: hora(i), ended_at: hora(i + 20), ciclo_s: 660, espera_vaga_s: 60, pausa_s: 0,
    modelo: "claude-sonnet-5-5", receita: { versao: "v1", lado: "atual" },
    executores: [{ sessao: "w1", esforco: "medium", modelo: "claude-sonnet-5-5" }],
  }));
  writeFileSync(arquivo, linhas.map((l) => JSON.stringify(l) + "\n").join(""));
  db.raw.prepare(`INSERT INTO cursor (path, "offset", line, state, updated_at) VALUES (?, 0, 0, '{}', ?)`).run(arquivo, hora(0));
  writeFileSync(join(dir, "licoes.jsonl"), licoes.map((l) => JSON.stringify(l) + "\n").join(""));
  writeFileSync(join(dir, "factories.yaml"), "factories: []\n");
  vi.stubEnv("OBS_DB", banco);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
}
const corpo = async () => (await (await GET(new Request("http://localhost/api/desempenho?periodo=mes"))).json()) as any;

test("8 partes viram uma linha com o modelo da conversa, o tempo sem a espera e a lição da receita", async () => {
  prepara([
    { fato: "licao_especialista", id: "abc12345", regra: "Meça antes de assinar", hora: hora(0) },
    { fato: "receita", grupo: "tela-S", versao: "v2", licao: "abc12345", estado: "em-teste", motivo: "", hora: hora(0) },
  ]);
  const { partida } = await corpo();
  // 660 - 60 = 600 s = 10 min; as 8 são "atual" desde o fato, nenhuma "nova"
  expect(partida).toEqual({
    fora: 0,
    linhas: [{
      grupo: "tela-S", modelo: "claude-haiku-5-5", esforco: "medium", partes: 8, primeira: 8, metadeMin: 10, oitoMin: 10, vezes: 8,
      receita: expect.objectContaining({ versao: "v2", estado: "em-teste", com: 0, sem: 8, licao: "Meça antes de assinar" }),
    }],
  });
});

test("sem lições, a linha vem sem receita", async () => {
  prepara([]);
  expect((await corpo()).partida.linhas[0].receita).toBeNull();
});
