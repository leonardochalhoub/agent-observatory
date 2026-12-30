// Tarefa 413, folha faixa-conta-unica: a faixa faz uma conta de donas só, mesmo quando ela passa de 10 s. Cena inventada.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "../../src/server/db";
import { faixa } from "../../src/server/faixa";
import { AGORA, cenaBase, execucao, prepara, SEM } from "./factory-nas-contas-cena";
import { tmp } from "./helpers";

let db: Db;

beforeEach(() => {
  db = prepara();
  vi.stubEnv("OBS_AGILE", tmp());
  vi.stubEnv("FACTORY_SPECS_DIR", tmp());
  vi.stubEnv("OBS_FACTORY_ROOTS", "");
  cenaBase(db);
  // uma execução aberta agora na Horta, para `trabalhando` não sair vazio
  execucao(db, 5, "/srv/orca/workspaces/horta-app/canteiro", 5, 1);
  db.raw.prepare("UPDATE run SET outcome = NULL WHERE id = 5").run();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test("B-1: com o relógio passando de 10 s a cada conta, a faixa lê o registro uma vez só e responde o mesmo", () => {
  let relogio = 1_000_000;
  let leituras = 0;
  vi.spyOn(Date, "now").mockImplementation(() => (relogio += 11_000));
  const preparar = db.raw.prepare.bind(db.raw);
  vi.spyOn(db.raw, "prepare").mockImplementation((sql: string) => {
    if (sql.includes("type = 'registro'")) leituras++;
    return preparar(sql);
  });
  const resposta = faixa(db, AGORA);
  expect(leituras).toBe(1);
  expect(resposta).toEqual({
    trabalhando: ["horta"],
    listas: {
      aurora: { tarefas: 0, execucoes: 1, traces: 1 },
      horta: { tarefas: 0, execucoes: 3, traces: 3 },
      padaria: { tarefas: 0, execucoes: 0, traces: 0 },
      [SEM]: { tarefas: 0, execucoes: 1, traces: 1 },
    },
  });
});
