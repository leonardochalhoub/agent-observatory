// Aquecimento ao ligar e voltas das respostas prontas: uma conta por vez, sem resposta velha de 10 min, quem pede passa na frente.
// Relógio falso e cálculo de mentira; nenhum servidor, nenhum banco.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aquece, AQUECE_MS, criaProntas, REFAZ_MS, VELHA_MS, type Corpo } from "../../src/server/prontas";

const ABAS = ["/um", "/dois", "/tres", "/quatro", "/cinco", "/seis"];

/** Uma máquina de mentira: cada conta leva `tempo` ms; `falhaUmaVez` são os endereços que caem na primeira conta. */
function maquina(opts: { tempo?: number; falhaUmaVez?: string[] } = {}) {
  const chamadas: { url: string; ini: number }[] = [];
  const falhar = new Set(opts.falhaUmaVez ?? []);
  let abertas = 0;
  let pico = 0;
  const calcula = (url: string) =>
    new Promise<Corpo>((ok, no) => {
      chamadas.push({ url, ini: Date.now() });
      abertas++;
      pico = Math.max(pico, abertas);
      setTimeout(() => {
        abertas--;
        if (falhar.delete(url)) no(new Error("caiu"));
        else ok({ status: 200, corpo: `${url}@${Date.now()}` });
      }, opts.tempo ?? 14_000);
    });
  return { calcula, chamadas, pico: () => pico };
}

beforeEach(() => void vi.useFakeTimers({ now: 1_800_000_000_000 }));
afterEach(() => void vi.useRealTimers());

describe("aquecimento e voltas", () => {
  it("AQ-1: ao ligar, cada aba é calculada uma vez, na ordem dada, e nunca duas contas ao mesmo tempo", async () => {
    const m = maquina({ tempo: 5_000 });
    const p = criaProntas(m.calcula, vi.fn());
    aquece(ABAS.map((url) => ({ fila: p, url })));
    await vi.advanceTimersByTimeAsync(AQUECE_MS + 6 * 5_000 + 10);
    expect(m.chamadas.map((c) => c.url)).toEqual(ABAS);
    expect(m.pico()).toBe(1);
  });

  it("AQ-2: a fila da hora (Desempenho) e a das outras abas também não calculam juntas durante as voltas", async () => {
    const m = maquina({ tempo: 3_000 });
    const p = criaProntas(m.calcula, vi.fn());
    const naHora = criaProntas(m.calcula, vi.fn(), Date.now, true);
    aquece([
      { fila: p, url: "/um" },
      { fila: naHora, url: "/desempenho" },
      { fila: p, url: "/dois" },
    ]);
    await vi.advanceTimersByTimeAsync(AQUECE_MS + 60 * 60_000);
    expect(m.pico()).toBe(1);
    expect(m.chamadas.filter((c) => c.url === "/desempenho").length).toBeGreaterThan(3);
  });

  it("AQ-3: cada aba é refeita a cada REFAZ_MS (8 min) e a conta seguinte nunca começa 10 min (VELHA_MS) depois da anterior", async () => {
    const m = maquina({ tempo: 14_000 });
    const p = criaProntas(m.calcula, vi.fn());
    aquece(ABAS.map((url) => ({ fila: p, url })));
    await vi.advanceTimersByTimeAsync(AQUECE_MS + 6 * 14_000 + 40 * 60_000);
    for (const url of ABAS) {
      const ini = m.chamadas.filter((c) => c.url === url).map((c) => c.ini);
      expect(ini.length, `${url}: contas em 40 min`).toBeGreaterThanOrEqual(4);
      for (let i = 1; i < ini.length; i++) {
        const espaco = ini[i] - ini[i - 1];
        expect(espaco, `${url}: espaço mínimo`).toBeGreaterThanOrEqual(REFAZ_MS);
        expect(espaco, `${url}: espaço máximo`).toBeLessThan(VELHA_MS);
      }
    }
  });

  it("AQ-4: quem pede uma aba sem resposta guardada passa na frente das voltas que faltam", async () => {
    const m = maquina({ tempo: 5_000 });
    const p = criaProntas(m.calcula, vi.fn());
    aquece(ABAS.map((url) => ({ fila: p, url })));
    // /um já saiu e /dois está em curso
    await vi.advanceTimersByTimeAsync(AQUECE_MS + 5_000 + 10);
    void p.pede("/pedido");
    await vi.advanceTimersByTimeAsync(4 * 5_000);
    expect(m.chamadas.map((c) => c.url).slice(0, 4)).toEqual(["/um", "/dois", "/pedido", "/tres"]);
  });

  it("AQ-5: uma aba que cai ao ligar não para as outras, volta sozinha em até 1 min e o pedido dela recebe resposta", async () => {
    const m = maquina({ tempo: 1_000, falhaUmaVez: ["/dois"] });
    const p = criaProntas(m.calcula, vi.fn());
    aquece(ABAS.map((url) => ({ fila: p, url })));
    await vi.advanceTimersByTimeAsync(AQUECE_MS + 6 * 1_000 + 10);
    expect(m.chamadas.map((c) => c.url).slice(0, 6)).toEqual(ABAS);
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(m.chamadas.filter((c) => c.url === "/dois").length, "a volta tentou de novo").toBeGreaterThanOrEqual(2);
    const pedido = p.pede("/dois");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await pedido).toMatchObject({ status: 200 });
  });
});
