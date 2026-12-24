// F58 desempenho-linha-alheia: uma linha de outro módulo da Factory não é linha ilegível da aba. Tudo inventado (Horta).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { lerFatos, montaDesempenho } from "../../src/server/desempenho";
import { tmp } from "./helpers";

afterEach(() => void vi.unstubAllEnvs());

const estimativa = '{"fato":"estimativa","projeto":"horta","tarefa":1,"hora":"2026-12-20T12:00:00.000Z","quando":"antes","previsto_min":30}';
const alheia = '{"fato":"licao_especialista","papel":"worker","especialista":"especialista-horta","regra":"regue cedo","causa":"codigo","tarefa":"T-20261222-horta","projeto":"horta","hora":"2026-12-22T12:00:00.000Z"}';

/** Escreve o arquivo de fatos com as linhas dadas e devolve o que a aba enxerga. */
function aba(linhas: string[]) {
  const dir = tmp();
  writeFileSync(join(dir, "desempenho.jsonl"), linhas.join("\n") + "\n");
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
  const fatos = lerFatos();
  const r = montaDesempenho({ tarefas: [], relogios: new Map(), etapas: new Map(), fatos, agora: Date.UTC(2026, 11, 24) });
  return { fatos, avisos: r.avisos };
}

describe("linha de outro módulo (DL)", () => {
  test("DL-1 a linha de outro módulo é pulada: um fato, nenhum ilegível, nenhum aviso", () => {
    const { fatos, avisos } = aba([estimativa, alheia]);
    expect(fatos.fatos.map((f) => f.fato)).toEqual(["estimativa"]);
    expect(fatos.ilegiveis).toBe(0);
    expect(avisos).toEqual([]);
  });

  test("DL-2 as linhas ruins continuam ilegíveis e a alheia não entra na conta", () => {
    const ruins = ['{"fato":"causa",', "[1]", '{"tarefa":1,"hora":"2026-12-20T12:00:00.000Z"}', '{"fato":"causa"}'];
    const { fatos, avisos } = aba([estimativa, ...ruins, alheia]);
    expect(fatos.fatos.map((f) => f.fato)).toEqual(["estimativa"]);
    expect(fatos.ilegiveis).toBe(4);
    expect(avisos).toEqual([{ tipo: "linha-ilegivel", n: 4 }]);
  });
});
