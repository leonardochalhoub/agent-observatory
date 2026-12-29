// lugar-de-cada-tarefa-cinco-segundos (tarefa 442, parte 3): a leitura barata do registro de passagens, sem a conta pesada. Tudo inventado (Loja Aurora).
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { tmp } from "./helpers";

// B-4: a leitura barata não chama o quadro inteiro nem a conta pesada do fluxo
vi.mock("../../src/server/quadro", () => ({ quadro: vi.fn() }));
vi.mock("../../src/server/fluxo", () => ({ fluxo: vi.fn() }));

// B-5: a dona de uma linha só com supervisor sai do tique, pelo resolvedor da conta; banco e resolvedor são falsos
const dono = vi.hoisted(() => ({ aberturas: 0, resolve: (sessao: string): number | null => (sessao === "sessao-952" ? 952 : null) }));
vi.mock("../../src/server/db", () => ({ openDb: () => { dono.aberturas++; return { raw: {}, close: () => {} }; } }));
vi.mock("../../src/server/etapas", () => ({ donoDasSessoes: () => dono.resolve }));

const HORA = (min: number) => `2026-12-28T13:${String(min).padStart(2, "0")}:00Z`;
/** Uma linha do registro, como a Factory grava, com a quebra de linha no fim. */
const linha = (tarefa: number, passagem: string, evento: "entrada" | "saida", etapa: string, min: number, extra: Record<string, unknown> = {}) =>
  `${JSON.stringify({ v: 1, evento, passagem, etapa, hora: HORA(min), modo: "trabalho", folha: "T-20261228-carrinho", supervisor: `sessao-${tarefa}`, tarefa, ...extra })}\n`;

const ROTA = "../../src/app/api/factories/fluxo/leve/route";
let dir = "";
const registro = () => join(dir, "passagens.jsonl");

beforeEach(() => {
  // só o tique (setInterval) é falso; Request e Response seguem reais
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  vi.resetModules();
  dono.aberturas = 0;
  dir = tmp();
  mkdirSync(join(dir, "agora"));
  vi.stubEnv("FABRICA_AGORA_DIR", join(dir, "agora"));
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** Carrega a rota com o relógio falso já instalado: o tique começa ao carregar. */
async function rota(): Promise<any> {
  const mod: any = await import(/* @vite-ignore */ ROTA).catch(() => ({}));
  expect(typeof mod.GET, "src/app/api/factories/fluxo/leve/route.ts exporta GET").toBe("function");
  return mod;
}
const pede = async (mod: any, q = ""): Promise<any> => (await mod.GET(new Request(`http://127.0.0.1/api/factories/fluxo/leve${q}`))).json();
const passa = (ms = 1000) => vi.advanceTimersByTime(ms);

describe("lugar-de-cada-tarefa-cinco-segundos", () => {
  test("B-1 devolve só as passagens depois do número do cliente, na ordem; número acima do atual, inválido ou negativo manda recomeçar", async () => {
    writeFileSync(registro(), linha(1, "h", "entrada", "pedido", 0)); // já existia na abertura: fica para a conta pesada
    const mod = await rota();
    expect(await pede(mod)).toMatchObject({ n: 0, novas: [], recomeca: false });
    appendFileSync(registro(), linha(2, "f", "entrada", "spec", 1));
    passa();
    const r = await pede(mod, "?depois=0");
    expect(r.novas.map((p: any) => p.passagem)).toEqual(["f"]);
    expect(r.n).toBe(1);
    expect(await pede(mod, "?depois=1")).toMatchObject({ n: 1, novas: [] });
    expect(await pede(mod, "?depois=99")).toMatchObject({ novas: [], recomeca: true });
    expect(await pede(mod, "?depois=abc")).toMatchObject({ recomeca: true });
    expect(await pede(mod, "?depois=-1")).toMatchObject({ recomeca: true });
  });

  test("B-2 a resposta sai do que o tique já preparou: antes do tique a linha nova não aparece; depois, aparece", async () => {
    const mod = await rota();
    const r0 = await pede(mod);
    appendFileSync(registro(), linha(7, "d", "entrada", "verifica", 7));
    expect((await pede(mod, `?depois=${r0.n}`)).novas).toEqual([]); // o pedido não lê o arquivo
    passa();
    expect((await pede(mod, `?depois=${r0.n}`)).novas.map((p: any) => p.passagem)).toEqual(["d"]);
  });

  test("B-3 três etapas gravadas de uma vez chegam uma depois da outra, na ordem do arquivo", async () => {
    const mod = await rota();
    const r0 = await pede(mod);
    appendFileSync(
      registro(),
      linha(1, "a", "entrada", "spec", 1) + linha(1, "a", "saida", "spec", 2) +
        linha(2, "b", "entrada", "plano", 3) + linha(2, "b", "saida", "plano", 4) +
        linha(3, "c", "entrada", "implementa", 5) + linha(3, "c", "saida", "implementa", 6),
    );
    passa();
    const r = await pede(mod, `?depois=${r0.n}`);
    expect(r.novas.map((p: any) => `${p.passagem}:${p.evento}`)).toEqual(["a:entrada", "a:saida", "b:entrada", "b:saida", "c:entrada", "c:saida"]);
    expect(r.n).toBe(6);
  });

  test("falha: registro que não se lê dá resposta com estado parcial e sem novas, sem derrubar o tique", async () => {
    mkdirSync(registro()); // um diretório no lugar do arquivo
    const mod = await rota();
    passa(2000);
    expect(await pede(mod)).toMatchObject({ estado: "parcial", novas: [] });
  });

  test("B-4 o pedido não chama quadro() nem a conta pesada do fluxo", async () => {
    const quadro = await import("../../src/server/quadro");
    const fluxo = await import("../../src/server/fluxo");
    const mod = await rota();
    appendFileSync(registro(), linha(4, "e", "entrada", "pr", 1));
    passa();
    await pede(mod, "?depois=0");
    expect(quadro.quadro).not.toHaveBeenCalled();
    expect(fluxo.fluxo).not.toHaveBeenCalled();
  });

  test("B-5 linha só com supervisor sai com a dona achada no tique; sem dona, tarefa null; o pedido não abre o banco", async () => {
    const mod = await rota();
    const r0 = await pede(mod);
    const so = (supervisor: string, passagem: string) => `${JSON.stringify({ v: 1, evento: "entrada", passagem, etapa: "verifica", hora: HORA(5), modo: "trabalho", folha: null, supervisor })}\n`;
    writeFileSync(registro(), so("sessao-952", "k") + so("sessao-sem-dona", "m"));
    expect(dono.aberturas).toBe(0);
    passa();
    expect(dono.aberturas).toBe(1);
    expect((await pede(mod, `?depois=${r0.n}`)).novas.map((p: any) => [p.passagem, p.tarefa])).toEqual([["k", 952], ["m", null]]);
    expect(dono.aberturas).toBe(1);
    passa();
    expect(dono.aberturas).toBe(1);
  });
});
