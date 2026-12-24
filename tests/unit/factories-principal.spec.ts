// F17 factories-principal: a atividade da Fábrica conta o registro dela, e a sessão citada no registro de um repo declarado fica com a factory desse repo.
// Dados sintéticos, com a forma dos registros reais; relógio fixo.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { tmp } from "./helpers";

const AGORA = new Date("2026-12-24T12:00:00.000Z");
const min = (n: number) => new Date(AGORA.getTime() - n * 60_000).toISOString();
const dias = (n: number) => min(n * 24 * 60);
const YAML = `
- id: principal
  nome: Factory
  resumo: A principal.
  repos: [fabrica, factory_engineering]
- id: horta
  nome: Factory Horta
  resumo: O app da horta.
  repos: [horta-app]
`;

let db: Db;
beforeEach(() => {
  db = openDb(join(tmp(), "obs.db"));
});

/** Uma linha de run; `kind: "fabrica_role"` é a linha sintética do registro da Fábrica. */
function run(id: number, { kind = "main", project = "", cwd = "/home/fake/avulsa", externo = `r${id}`, ini, fim }: { kind?: string; project?: string; cwd?: string; externo?: string; ini: string; fim: string }) {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', ?, NULL, ?, ?, ?, ?, 'done', ?)")
    .run(id, externo, kind, project, cwd, ini, fim, Date.parse(fim));
}
/** Evento `registro` da linha `runId` (o corpo é o JSON do registro da folha). */
function registro(runId: number, corpo: unknown) {
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'registro', 'registro', ?, 'runs.jsonl', 1, ?, ?)")
    .run(runId, min(30), JSON.stringify(corpo), min(30), `reg${runId}`);
}
const arquivo = (texto: string) => {
  const p = join(tmp(), "factories.yaml");
  writeFileSync(p, texto);
  return p;
};
const modulo = async (): Promise<any> => import("../../src/server/factories");

test("FQ-1 a atividade da Factory principal é a da linha da Fábrica no registro; execuções, custo e tokens não mudam por ela", async () => {
  const { factories, lerDeclaracao } = await modulo();
  // o registro da Fábrica (repo `fabrica`) terminou há 9 dias; nenhuma execução, nenhuma chamada
  run(1, { kind: "fabrica_role", project: "fabrica", cwd: "/home/fake/fabrica", ini: dias(9), fim: dias(9) });
  const r = factories(db, "mes", AGORA, lerDeclaracao(arquivo(YAML)));
  const principal = r.factories.find((f: any) => f.id === "principal");
  expect(principal.ultimaAtividade, "a última atividade é a do registro").toBe(dias(9));
  expect(principal.estado, "não está sem registro: está parada há 9 dias").toBe("parada");
  expect({ execucoes: principal.execucoes, nanoUsd: principal.nanoUsd, tokens: principal.tokens, listas: principal.listas }).toEqual({ execucoes: 0, nanoUsd: null, tokens: null, listas: { execucoes: 0, traces: 0 } });
});

test("FQ-2 sessão citada como executor no registro de um repo declarado fica com a factory desse repo; sem citação, continua em sem-factory", async () => {
  const { factoryDasExecucoes, lerDeclaracao } = await modulo();
  run(1, { kind: "fabrica_role", project: "fabrica", cwd: "/home/fake/fabrica", ini: min(60), fim: min(60) });
  // executor citado: pasta temporária, sem repo declarado e sem supervisor no banco
  run(2, { cwd: "/tmp/cvg-wt-abc", externo: "sessao-citada", ini: min(50), fim: min(40) });
  // mesma situação, mas nenhum registro cita esta sessão: não há prova, fica de fora
  run(3, { cwd: "/tmp/cvg-outro", externo: "sessao-sem-citacao", ini: min(50), fim: min(40) });
  registro(1, { supervisor_sessao: { claude: "sessao-do-supervisor" }, executores: [{ pasta: "/tmp/cvg-wt-abc", sessao: "sessao-citada", especialista: "especialista-telas" }] });
  const dona = factoryDasExecucoes(db, lerDeclaracao(arquivo(YAML)).declaradas);
  expect({ fabrica: dona.get(1), citada: dona.get(2), semCitacao: dona.get(3) }).toEqual({ fabrica: "principal", citada: "principal", semCitacao: "sem-factory" });
});
