// Prazo de 30 s estourado sem dado não é erro: a tela segue carregando e tenta de novo. Sem navegador: o React é de mentira.
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const react = vi.hoisted(() => ({ montou: false, fim: [] as (() => void)[] }));
vi.mock("react", () => ({
  useId: () => "k",
  useRef: (v: unknown) => ({ current: v }),
  useState: (v: unknown) => [typeof v === "function" ? (v as () => unknown)() : v, () => {}],
  useSyncExternalStore: (_: unknown, le: () => unknown) => le(),
  useEffect: (f: () => unknown) => {
    if (react.montou) return;
    const volta = f();
    if (typeof volta === "function") react.fim.push(volta as () => void);
  },
}));

/** Monta a busca uma vez; as chamadas seguintes só leem o registro. */
async function monta() {
  const { useBusca } = await import("../../src/components/data");
  const le = () => useBusca("/api/tokenomics?periodo=semana&recorte=1");
  le();
  react.montou = true;
  return le;
}
/** Servidor que não responde: o pedido só acaba quando a tela desiste dele. */
const calado = (_: string, { signal }: { signal: AbortSignal }) =>
  new Promise<Response>((_ok, no) => signal.addEventListener("abort", () => no(new DOMException("desistiu", "AbortError"))));

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  react.montou = false;
  react.fim.length = 0;
});
afterEach(() => {
  react.fim.forEach((f) => f());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("B-1: prazo estourado sem dado não é erro, e a tela pede de novo", async () => {
  const pede = vi.fn(calado);
  vi.stubGlobal("fetch", pede);
  const le = await monta();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(le().falhou).toBe(false);
  expect(le().data).toBeNull();
  await vi.advanceTimersByTimeAsync(2_000);
  expect(pede).toHaveBeenCalledTimes(2);
});

test("B-2: erro de rede continua sendo erro", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("sem rede"))));
  const le = await monta();
  await vi.advanceTimersByTimeAsync(10);
  expect(le().falhou).toBe(true);
});

test("B-2: status de erro continua sendo erro", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
  const le = await monta();
  await vi.advanceTimersByTimeAsync(10);
  expect(le().falhou).toBe(true);
});
