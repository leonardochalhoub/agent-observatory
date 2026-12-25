// Agile, pontos do dono com a escala em que foram dados (R-7, R-10, R-11) no `painel.jsonl`. Números e nomes inventados (tarefas 77 e 276).
// Cada teste cria a sua pasta; OBS_AGILE aponta para ela. Nada toca a pasta real.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { gravaPontos, lePainel } from "../../src/server/painel-arquivo";

// 14:30 de São Paulo (UTC-3) = 17:30Z do dia 24/12/2026
const EM = "2026-12-24T17:30:00.000Z";
const EM_DEPOIS = "2026-12-24T18:05:00.000Z"; // 15:05 de São Paulo

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-painel-escala-"));
  vi.stubEnv("OBS_AGILE", dir);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const arquivo = () => join(dir, "painel.jsonl");
let seq = 0;
/** Uma linha do painel com o cabeçalho de todo tipo (`v`, `id`, `em`, `quem`). */
const linha = (o: object, em = EM): string => JSON.stringify({ v: 1, id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, em, quem: "dono", ...o }) + "\n";
const escreve = (...linhas: string[]): void => writeFileSync(arquivo(), linhas.join(""));

test("PE-1 R-10: a linha guarda o valor e a escala em que foi dado; o mapa e as mudanças levam a escala", () => {
  // 4 só existe na escala de 1 a 5: a linha com 4 e "cinco" entra
  escreve(linha({ tipo: "pontos", tarefa: 77, valor: 4, escala: "cinco", antes: null, depois: 4 }));
  const p = lePainel() as any;
  expect(p.pontos.get(77)).toEqual({ valor: 4, escala: "cinco", em: EM });
  expect(p.mudancas).toEqual([expect.objectContaining({ tipo: "pontos", tarefa: 77, valor: 4, escala: "cinco" })]);
  expect(p.versao).toBe(1);
});

test("PE-2 legado: linha de pontos sem escala vale como a escala atual (fib), e o valor 8 entra", () => {
  escreve(linha({ tipo: "pontos", tarefa: 276, valor: 8, antes: null, depois: 8 }));
  const p = lePainel() as any;
  expect(p.pontos.get(276)).toEqual({ valor: 8, escala: "fib", em: EM });
  expect(p.versao).toBe(1);
});

test("PE-3 R-10: valor que não existe na escala da linha é pulado: 8 na de 1 a 5 e 4 na atual não entram", () => {
  escreve(
    linha({ tipo: "pontos", tarefa: 77, valor: 8, escala: "cinco", antes: null, depois: 8 }),
    linha({ tipo: "pontos", tarefa: 77, valor: 4, escala: "fib", antes: null, depois: 4 }),
    linha({ tipo: "pontos", tarefa: 77, valor: 3, escala: "xpto", antes: null, depois: 3 }),
  );
  const p = lePainel() as any;
  expect(p.pontos.has(77)).toBe(false);
  expect(p.mudancas).toEqual([]);
  expect(p.versao).toBe(0);
});

test("PE-4 R-11: o primeiro valor dado fica guardado; mudar depois não o apaga, e cancelar também não", () => {
  // 1 na atual, depois 3 na de 1 a 5, depois cancelado (valor nulo): o primeiro continua 1 na atual
  escreve(
    linha({ tipo: "pontos", tarefa: 276, valor: 1, escala: "fib", antes: null, depois: 1 }),
    linha({ tipo: "pontos", tarefa: 276, valor: 3, escala: "cinco", antes: 1, depois: 3 }, EM_DEPOIS),
    linha({ tipo: "pontos", tarefa: 276, valor: null, escala: null, antes: 3, depois: null }, EM_DEPOIS),
  );
  const p = lePainel() as any;
  expect(p.pontos.has(276), "cancelado: sem valor do dono").toBe(false);
  expect(p.primeiros.get(276), "o primeiro dado continua o 1 da atual").toEqual({ valor: 1, escala: "fib" });
  expect(p.versao).toBe(3);
});

test("PE-5 R-7: gravaPontos acrescenta uma linha com a escala, sem tirar nada do arquivo", () => {
  escreve(linha({ tipo: "pontos", tarefa: 77, valor: 1, escala: "fib", antes: null, depois: 1 }));
  const antes = readFileSync(arquivo(), "utf8");
  const versao = gravaPontos(77, 3, "cinco", 1, 3);
  expect(versao).toBe(2);
  const depois = readFileSync(arquivo(), "utf8");
  expect(depois.startsWith(antes), "o arquivo só cresce: o começo é o de antes").toBe(true);
  const nova = JSON.parse(depois.slice(antes.length));
  expect(nova).toMatchObject({ v: 1, quem: "dono", tipo: "pontos", tarefa: 77, valor: 3, escala: "cinco", antes: 1, depois: 3 });
  expect((lePainel() as any).pontos.get(77)).toMatchObject({ valor: 3, escala: "cinco" });
});
