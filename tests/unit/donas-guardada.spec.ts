// Tarefa 413, folha donas-guardada-no-fim: a conta de donas lenta vale a partir do fim, e factories() aceita a conta pronta. Cena inventada.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "../../src/server/db";
import { donasDe, factories, lerDeclaracao } from "../../src/server/factories";
import { AGORA, cenaBase, prepara } from "./factory-nas-contas-cena";
import { tmp } from "./helpers";

let db: Db;
let relogio = 0;
let leituras = 0;

beforeEach(() => {
  db = prepara();
  vi.stubEnv("OBS_AGILE", tmp());
  vi.stubEnv("FACTORY_SPECS_DIR", tmp());
  vi.stubEnv("OBS_FACTORY_ROOTS", "");
  cenaBase(db);
  relogio = 1_000_000;
  leituras = 0;
  vi.spyOn(Date, "now").mockImplementation(() => relogio);
  const preparar = db.raw.prepare.bind(db.raw);
  // a leitura do registro acontece uma vez por conta de donas; aqui ela "leva" 15 s
  vi.spyOn(db.raw, "prepare").mockImplementation((sql: string) => {
    if (sql.includes("type = 'registro'")) {
      leituras++;
      relogio += 15_000;
    }
    return preparar(sql);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test("B-1: conta de mais de 10 s vale 10 s a partir do fim dela", () => {
  const primeira = donasDe(db);
  relogio += 9_000;
  expect(donasDe(db)).toBe(primeira);
  expect(leituras).toBe(1);
  relogio += 2_000;
  expect(donasDe(db)).not.toBe(primeira);
  expect(leituras).toBe(2);
});

test("B-2: factories() com a conta pronta não relê o registro e responde o mesmo", () => {
  const declaracao = lerDeclaracao();
  const sozinha = factories(db, "dia", AGORA, declaracao);
  const contas = donasDe(db);
  leituras = 0;
  const comAsContas = factories(db, "dia", AGORA, declaracao, undefined, contas);
  expect(leituras).toBe(0);
  expect(comAsContas).toEqual(sozinha);
});
