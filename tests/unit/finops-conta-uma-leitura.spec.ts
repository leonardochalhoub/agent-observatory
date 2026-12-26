// Tarefa 346 (relatorios-conta): o rodapé "A conta fecha" e o total do topo do FinOps saem da mesma leitura do banco.
// Hoje a rota /api/finops lê o banco duas vezes (o topo em finops(), o bloco de tarefas em blocoDasTarefas()) sem uma
// leitura única; se a ingestão grava entre as duas, as contas diferem no mesmo papel. Dados INVENTADOS (loja fictícia).
// Mensagem esperada na base (CU-1): "rodapé e topo saem da mesma leitura" com o rodapé maior que o topo.
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { config, tmp } from "./helpers";

// a rota roda com o banco aberto direto (como em finops-projetos.spec.ts); o banco fica num objeto para o teste
// poder ligar a gravação concorrente em cima da conexão que a rota usa
const sob = vi.hoisted(() => ({ db: undefined as any }));
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, reply: (make: any) => Response.json(make(sob.db)) };
});

import { GET } from "../../src/app/api/finops/route";

const PERIODO = "http://x/api/finops?period=intervalo&from=2026-11-01&to=2026-11-30";
const LIMITE = 40; // chamadas gravadas no meio da leitura, no máximo
let escrita: any; // a outra conexão: a ingestão que grava enquanto a tela é servida
let entra = 0; // chamadas que a ingestão gravou no meio da resposta
let ligada = false;

const soma = (fs: { metric: { nanoUsd: number | null } }[]) => fs.reduce((s, f) => s + (f.metric.nanoUsd ?? 0), 0);

async function resposta() {
  const body = await (await GET(new Request(PERIODO))).json();
  return { rodape: body.tarefas.atual.soma.totalNano as number | null, topo: soma(body.byFactory), body };
}

beforeAll(() => {
  const dir = tmp();
  process.env.OBS_CONFIG = config(dir);
  process.env.OBS_DB = join(dir, "obs.db");
  // sem o arquivo, a declaração de factories fica vazia: o teste não lê o factories.yaml de ninguém
  process.env.OBS_FACTORIES = join(dir, "factories.yaml");
  const db = openDb(process.env.OBS_DB);
  db.raw
    .prepare(
      "INSERT INTO run (id, external_id, source, kind, title, project, cwd, branch, billing, started_at, ended_at, outcome, inferred, role) VALUES (1, 'loja-aurora-1', 'claude-code', 'main', 'Tarefa de Loja Aurora', 'loja-aurora', '/home/fake/loja-aurora', 'main', 'unknown', '2026-11-02T08:00:00Z', '2026-11-02T09:00:00Z', 'done', 0, NULL)",
    )
    .run();
  const use = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, 1, ?, 'anthropic', 'claude-sonnet-5-6', ?, 100, 0, 0, 0, 'x.jsonl', ?, '2026-11-30T00:00:00Z', '{}')",
  );
  db.raw.exec("BEGIN");
  for (let i = 0; i < 12; i++) use.run(`base-${i}`, `2026-11-${String(i + 1).padStart(2, "0")}T10:00:00Z`, 5000 + i, i);
  db.raw.exec("COMMIT");
  sob.db = db;
  escrita = openDb(process.env.OBS_DB);
  // a gravação concorrente entra antes de cada leitura de chamadas do período (a forma que a rota usa para ler)
  const prepara = db.raw.prepare.bind(db.raw);
  const grava = escrita.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, 1, ?, 'anthropic', 'claude-sonnet-5-6', ?, 100, 0, 0, 0, 'y.jsonl', ?, '2026-11-30T00:00:00Z', '{}')",
  );
  db.raw.prepare = (sql: string) => {
    if (ligada && sql.includes("FROM usage WHERE ts >= ?") && entra < LIMITE) {
      grava.run(`ingestao-${entra}`, `2026-11-15T12:00:00Z`, 9000 + entra, 1000 + entra);
      entra++;
    }
    return prepara(sql);
  };
});

describe("FinOps: rodapé e topo de uma resposta (tarefa 346, B-1)", () => {
  it("CU-1: com a ingestão gravando no meio da resposta, o rodapé 'A conta fecha' e o total do topo são iguais", async () => {
    ligada = true;
    const { rodape, topo } = await resposta();
    // o teste só vale se a gravação de fato caiu no meio da leitura
    expect(entra, "a ingestão não gravou no meio da resposta; o teste não provou nada").toBeGreaterThan(0);
    expect(rodape, "o rodapé precisa de dado (chamadas com preço no período)").not.toBeNull();
    expect(rodape, "rodapé e topo saem da mesma leitura do banco").toBe(topo);
  });

  it("CU-2: sem gravação no meio da resposta, o rodapé e o topo batem (controle; já vale na base)", async () => {
    ligada = false;
    const antes = entra;
    const { rodape, topo, body } = await resposta();
    expect(entra).toBe(antes);
    expect(rodape).not.toBeNull();
    expect(topo).toBeGreaterThan(0);
    expect(rodape).toBe(topo);
    // a resposta continua trazendo os dois blocos que a tela lê
    expect(body.tarefas.atual.soma).toHaveProperty("totalNano");
    expect(Array.isArray(body.byFactory)).toBe(true);
  });
});

describe("FinOps: a leitura única não muda o número (tarefa 346, B-1)", () => {
  it("CU-3: a chamada gravada no meio entra na resposta seguinte e o rodapé continua igual ao topo", async () => {
    ligada = false;
    const antes = await resposta();
    escrita.raw.prepare(
      "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', 'depois-1', 1, '2026-11-20T10:00:00Z', 'anthropic', 'claude-sonnet-5-6', 7000, 100, 0, 0, 0, 'z.jsonl', 99, '2026-11-30T00:00:00Z', '{}')",
    ).run();
    const depois = await resposta();
    expect(depois.rodape).toBeGreaterThan(antes.rodape!);
    expect(depois.rodape).toBe(depois.topo);
  });
});
