// os textos novos do cartão em três idiomas, numa só tabela; os que já existem em outro arquivo não se repetem. Dados inventados.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const PASTA = join(process.cwd(), "src/i18n");
const tabela = (arquivo: string): Record<string, string[]> => JSON.parse(readFileSync(join(PASTA, arquivo), "utf8"));

/** Texto novo do cartão: "Português": ["Espanhol", "Inglês"]. */
const NOVOS: Record<string, string[]> = {
  "Tempo até agora": ["Tiempo hasta ahora", "Time so far"],
  Lugar: ["Lugar", "Place"],
  "Abrir tarefa": ["Abrir tarea", "Open task"],
  "Abrir spec": ["Abrir spec", "Open spec"],
  "Abrir PR": ["Abrir PR", "Open PR"],
  "sem PR": ["sin PR", "no PR"],
};

/** Já existem em outro arquivo de src/i18n: o cartão usa a chave existente e não a copia para fluxo.json. */
const JA_EXISTEM = ["sem dado", "custo não calculado", "Custo", "SUPERVISOR", "WORKERS", "Especialidade", "Modelo"];

describe("textos do cartão do fluxo", () => {
  test("B-1 cada texto novo tem a tradução em espanhol e em inglês, em fluxo.json", () => {
    const fluxo = tabela("fluxo.json");
    for (const [pt, traducoes] of Object.entries(NOVOS)) expect(fluxo[pt], pt).toEqual(traducoes);
  });

  test("B-2 os textos que já existem não são repetidos em fluxo.json, e existem em outro arquivo", () => {
    const fluxo = tabela("fluxo.json");
    const outros = readdirSync(PASTA).filter((f) => f.endsWith(".json") && f !== "fluxo.json");
    for (const pt of JA_EXISTEM) {
      expect(fluxo, pt).not.toHaveProperty(pt);
      expect(outros.some((f) => pt in tabela(f)), pt).toBe(true);
    }
  });
});
