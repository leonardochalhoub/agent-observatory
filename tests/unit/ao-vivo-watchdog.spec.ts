import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/stream/route";
import { assina, estadoAoVivo } from "../../src/components/data";

// banco sem nenhuma volta gravada: a leitura não está parada, e o sinal é o de sempre
const db = { raw: { prepare: () => ({ get: () => undefined }) } };
vi.mock("@/server/runtime", () => ({ runtime: () => ({ listeners: new Set(), db }) }));

/** EventSource falso: o teste manda os eventos. */
class Fonte extends EventTarget {
  static todas: Fonte[] = [];
  fechada = false;
  constructor(public url: string) {
    super();
    Fonte.todas.push(this);
  }
  close() {
    this.fechada = true;
  }
  manda(tipo: string, data?: string) {
    this.dispatchEvent(Object.assign(new Event(tipo), { data }));
  }
}

const aviso = (ts: string) => JSON.stringify({ ts, runIds: [1] });
const passa = (s: number) => vi.advanceTimersByTime(s * 1000);
const ultima = () => Fonte.todas.at(-1)!;

describe("ao vivo: vigia de 35 s", () => {
  let solta: () => void;
  let subiu = 0;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("EventSource", Fonte);
    vi.stubGlobal("document", { visibilityState: "visible", addEventListener: () => {}, removeEventListener: () => {} });
    Fonte.todas = [];
    subiu = 0;
    solta = assina({ run: null, sobe: () => subiu++ });
    ultima().manda("open");
  });

  afterEach(() => {
    solta();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("34 s sem evento: não reconecta", () => {
    passa(34);
    expect(Fonte.todas).toHaveLength(1);
    expect(ultima().fechada).toBe(false);
    expect(estadoAoVivo().conectado).toBe(true);
  });

  test("35 s sem evento: fecha, diz reconectando e reconecta", () => {
    passa(35);
    expect(Fonte.todas[0].fechada).toBe(true);
    expect(estadoAoVivo().conectado).toBe(false);
    passa(1);
    expect(Fonte.todas).toHaveLength(2);
  });

  test("evento aos 30 s e silêncio até 64 s: não reconecta", () => {
    passa(30);
    ultima().manda("change", aviso("a"));
    passa(34);
    expect(Fonte.todas).toHaveLength(1);
    expect(ultima().fechada).toBe(false);
  });

  test("heartbeat zera o relógio, sem subir contador nem mudar a hora do dado", () => {
    for (let i = 0; i < 5; i++) {
      passa(30);
      ultima().manda("vivo", "1");
    }
    expect(Fonte.todas).toHaveLength(1);
    expect(subiu).toBe(0);
    expect(estadoAoVivo().ultimoMs).toBeNull();
  });

  test("sem abrir, a espera cresce: 1 s e depois 2 s", () => {
    passa(36);
    expect(Fonte.todas).toHaveLength(2);
    passa(35);
    passa(1);
    expect(Fonte.todas).toHaveLength(2);
    passa(1);
    expect(Fonte.todas).toHaveLength(3);
  });

  test("conexão velha não fala mais: aviso atrasado dela é ignorado", () => {
    passa(36);
    ultima().manda("open");
    const antes = subiu;
    Fonte.todas[0].manda("change", aviso("velho"));
    Fonte.todas[0].manda("error");
    expect(subiu).toBe(antes);
    expect(estadoAoVivo().conectado).toBe(true);
  });

  test("depois de reconectar, um aviso já visto não entra de novo", () => {
    ultima().manda("change", aviso("a"));
    expect(subiu).toBe(1);
    passa(36);
    ultima().manda("open");
    expect(subiu).toBe(2); // a volta busca o que se perdeu
    ultima().manda("change", aviso("a"));
    expect(subiu).toBe(2);
    ultima().manda("change", aviso("b"));
    expect(subiu).toBe(3);
  });

  test("sem assinantes, o relógio para", () => {
    solta();
    passa(120);
    expect(Fonte.todas).toHaveLength(1);
  });
});

test("o servidor manda o heartbeat 'vivo' a cada 15 s", async () => {
  vi.useFakeTimers();
  const corta = new AbortController();
  const leitor = GET(new Request("http://x/api/stream", { signal: corta.signal })).body!.getReader();
  const le = async () => new TextDecoder().decode((await leitor.read()).value);
  expect(await le()).toBe(": ok\n\n");
  for (let i = 0; i < 2; i++) {
    vi.advanceTimersByTime(14_999);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    vi.advanceTimersByTime(1);
    expect(await le()).toBe("event: vivo\ndata: 1\n\n");
  }
  corta.abort();
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});
