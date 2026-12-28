// Tarefa 305, pôr e tirar história da sprint (R-4, R-5): `pertencer` e `estadoDasSprints` com a pasta de OBS_AGILE temporária.
// Dados inventados: factory "loja-aurora" (sigla LAU), histórias 101 (Vitrine), 102 (Carrinho), 104 (Frete). Nada toca a pasta real.
// Relógio: 22/12/2026 15:00 de São Paulo = 18:00 UTC (AGORA). Sprint 26 começa como planejada; a sprint 27 vem da revisão da 26.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { estadoDasSprints, fechaSprint, iniciaSprint, pertencer } from "../../src/server/agile/sprints";

const FABRICA = "loja-aurora";
const AGORA = new Date("2026-12-22T18:00:00.000Z"); // 15:00 em São Paulo, terça
const DEPOIS = new Date("2026-12-22T19:00:00.000Z"); // 16:00, uma hora depois do início (18:00 UTC)
const DEPOIS_DE_NOVO = new Date("2026-12-22T19:30:00.000Z"); // 16:30
const DEPOIS_DA_REVISAO = new Date("2026-12-22T20:00:00.000Z"); // 17:00, depois de fechar a 26

let dir = "";
const arquivo = (): string => join(dir, "sprints.jsonl");
const texto = (): string => (existsSync(arquivo()) ? readFileSync(arquivo(), "utf8") : "");
const linhas = (): Record<string, unknown>[] => texto().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-pertenca-"));
  vi.stubEnv("OBS_AGILE", dir);
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe("pôr e tirar história da sprint (planejada ou aberta)", () => {
  test("sem nada gravado, a sprint planejada não tem membros; entrar grava uma linha e devolve o membro", () => {
    expect(estadoDasSprints(FABRICA, AGORA).membros).toEqual([]);
    expect(estadoDasSprints(FABRICA, AGORA).proxima).toMatchObject({ ano: 2026, numero: 26 }); // 22/12 cai na Sprint 26
    // entrar 101, que está entre as vivas
    expect(pertencer(FABRICA, 101, "entrar", AGORA, [101, 102])).toEqual({ ok: true, valor: { mudou: true, membros: [{ numero: 101, depois: false }] } });
    // uma linha, da sprint 26, com a história e o instante do relógio
    expect(linhas()).toEqual([{ v: 1, tipo: "historia-entrou", factory: FABRICA, ano: 2026, numero: 26, historia: 101, em: "2026-12-22T18:00:00.000Z" }]);
  });

  test("entrar de novo não grava nada (mudou: false); história fora das vivas é recusada sem linha", () => {
    pertencer(FABRICA, 101, "entrar", AGORA, [101, 102]);
    const antes = texto();
    expect(pertencer(FABRICA, 101, "entrar", AGORA, [101, 102])).toEqual({ ok: true, valor: { mudou: false, membros: [{ numero: 101, depois: false }] } });
    expect(pertencer(FABRICA, 999, "entrar", AGORA, [101, 102])).toEqual({ ok: false, motivo: "historia-desconhecida" });
    expect(texto()).toBe(antes);
  });

  test("entrada depois do começo fica marcada (A-4); tirar grava uma linha nova e não apaga nenhuma (A-5)", () => {
    pertencer(FABRICA, 101, "entrar", AGORA, [101, 102]);
    expect(iniciaSprint(FABRICA, AGORA)).toEqual({ ok: true, valor: { ano: 2026, numero: 26, iniciouEm: "2026-12-22T18:00:00.000Z" } });
    // 102 entra uma hora depois do início: marcado como depois do começo
    expect(pertencer(FABRICA, 102, "entrar", DEPOIS, [101, 102])).toEqual({
      ok: true,
      valor: {
        mudou: true,
        membros: [
          { numero: 101, depois: false },
          { numero: 102, depois: true },
        ],
      },
    });
    const antesDeTirar = texto();
    // tirar 101: sai da conta, e a linha de entrada continua no arquivo
    expect(pertencer(FABRICA, 101, "sair", DEPOIS_DE_NOVO, [101, 102])).toEqual({ ok: true, valor: { mudou: true, membros: [{ numero: 102, depois: true }] } });
    expect(texto().startsWith(antesDeTirar)).toBe(true);
    expect(linhas().map((l) => l.tipo)).toEqual(["historia-entrou", "sprint-iniciou", "historia-entrou", "historia-saiu"]);
  });

  test("fechar a 26 leva adiante a 102 (proxima) e a 27 começa com ela na base, sem marca", () => {
    pertencer(FABRICA, 101, "entrar", AGORA, [101, 102]);
    iniciaSprint(FABRICA, AGORA);
    pertencer(FABRICA, 102, "entrar", DEPOIS, [101, 102]);
    // revisão: 102 ainda andamento e destino padrão "proxima"; 101 feita
    const r = fechaSprint(FABRICA, DEPOIS_DA_REVISAO, {}, [
      { numero: 101, titulo: "Vitrine no ar", pontos: 3, coluna: "concluida" },
      { numero: 102, titulo: "Carrinho", pontos: 5, coluna: "andamento" },
    ]);
    expect(r.ok).toBe(true);
    const estado = estadoDasSprints(FABRICA, DEPOIS_DA_REVISAO);
    expect(estado.aberta).toBeNull();
    expect(estado.proxima).toMatchObject({ ano: 2026, numero: 27 });
    // a 27 começa só com a 102 (vinda da revisão, sem marca); a 101 não passa adiante
    expect(estado.membros).toEqual([{ numero: 102, depois: false }]);
    // entrar a 101 na planejada 27: entra sem marca, porque a 27 ainda não começou
    expect(pertencer(FABRICA, 101, "entrar", DEPOIS_DA_REVISAO, [101, 102])).toEqual({
      ok: true,
      valor: {
        mudou: true,
        membros: [
          { numero: 101, depois: false },
          { numero: 102, depois: false },
        ],
      },
    });
  });
});
