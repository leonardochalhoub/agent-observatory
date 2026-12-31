// F55: na primeira visita o site abre no idioma esperado do país do usuário, lido do fuso do computador, sem perguntar nada fora dele.
import { describe, expect, test, vi } from "vitest";
import { lerIdioma } from "../../src/lib/idioma";
import { idiomaDoFuso } from "../../src/server/pais";

const PT = ["America/Sao_Paulo", "America/Manaus", "America/Rio_Branco", "America/Noronha", "America/Bahia", "Europe/Lisbon", "Atlantic/Azores", "Atlantic/Madeira", "Africa/Luanda", "Africa/Maputo", "Atlantic/Cape_Verde", "Africa/Bissau", "Africa/Sao_Tome", "Asia/Dili"];
const ES = ["Europe/Madrid", "Atlantic/Canary", "Africa/Ceuta", "America/Caracas", "America/Bogota", "America/Mexico_City", "America/Tijuana", "America/Buenos_Aires", "America/Argentina/Buenos_Aires", "America/Argentina/San_Luis", "America/Santiago", "America/Punta_Arenas", "America/Lima", "America/La_Paz", "America/Montevideo", "America/Asuncion", "America/Havana", "America/Santo_Domingo", "America/Puerto_Rico", "Africa/Malabo"];
const EN = ["America/New_York", "America/Los_Angeles", "America/Toronto", "Europe/London", "Europe/Paris", "Europe/Berlin", "Asia/Tokyo", "Asia/Calcutta", "Australia/Sydney", "Africa/Johannesburg"];

/** O Intl.Locale com as duas formas da lista de fusos: `getTimeZones()` (Node 24 e 25) e `timeZones` (Node 22). */
type LocaleComFusos = Intl.Locale & { getTimeZones?(): string[]; timeZones?: string[] };

describe("PA-1: o idioma do país", () => {
  test.each([["pt", PT], ["es", ES], ["en", EN]] as const)("%s", (idioma, fusos) => {
    expect(fusos.map((f) => [f, idiomaDoFuso(f)])).toEqual(fusos.map((f) => [f, idioma]));
  });
  test("todo fuso do Brasil e de Portugal é português, e todo fuso da Espanha e do México é espanhol", () => {
    const fusos = (pais: string) => {
      const local = new Intl.Locale(`und-${pais}`) as LocaleComFusos;
      return local.getTimeZones?.() ?? local.timeZones ?? [];
    };
    for (const pais of ["BR", "PT"]) expect(new Set(fusos(pais).map(idiomaDoFuso)), pais).toEqual(new Set(["pt"]));
    for (const pais of ["ES", "MX"]) expect(new Set(fusos(pais).map(idiomaDoFuso)), pais).toEqual(new Set(["es"]));
  });
  test("fuso sem país fica em português, a língua em que o painel é escrito", () => {
    for (const f of ["UTC", "GMT", "Etc/UTC", "Etc/GMT+3", ""]) expect(idiomaDoFuso(f), f).toBe("pt");
  });
});

test("PA-2: a escolha do usuário vence o país; valor desconhecido fica no idioma do país", () => {
  for (const pais of ["pt", "es", "en"] as const) {
    for (const escolha of ["pt", "es", "en"] as const) expect(lerIdioma(escolha, pais)).toBe(escolha);
    for (const v of [undefined, "", "fr", "EN", "constructor"]) expect(lerIdioma(v, pais), String(v)).toBe(pais);
  }
});

/** Muda o `Intl.Locale.prototype`, roda `fn` com o módulo recarregado e devolve o protótipo como estava. */
async function comPrototipo<T>(mudar: (proto: LocaleComFusos) => void, fn: () => Promise<T>): Promise<T> {
  const proto = Intl.Locale.prototype as LocaleComFusos;
  const antes = (["getTimeZones", "timeZones"] as const).map((k) => [k, Object.getOwnPropertyDescriptor(proto, k)] as const);
  try {
    mudar(proto);
    vi.resetModules();
    return await fn();
  } finally {
    for (const [k, descritor] of antes) {
      delete proto[k];
      if (descritor) Object.defineProperty(proto, k, descritor);
    }
    vi.resetModules();
  }
}

/** O Node 22: sem `getTimeZones`, com `timeZones` (a lista). Onde ainda há o método, `timeZones` devolve o que ele devolveria. */
const noNode22 = <T>(fn: () => Promise<T>) =>
  comPrototipo((proto) => {
    const metodo = proto.getTimeZones;
    delete proto.getTimeZones;
    if (metodo) Object.defineProperty(proto, "timeZones", { configurable: true, get(this: Intl.Locale) { return metodo.call(this); } });
  }, fn);

/** Sem nenhuma das duas listas. */
const semListas = <T>(fn: () => Promise<T>) =>
  comPrototipo((proto) => {
    delete proto.getTimeZones;
    delete proto.timeZones;
  }, fn);

test("PAIS-22: no Node 22 (sem getTimeZones, com timeZones) o módulo carrega e responde igual", async () => {
  const fusos = [...PT, ...ES, ...EN];
  const simulado = await noNode22(async () => {
    const local = new Intl.Locale("und-BR") as LocaleComFusos;
    expect(local.getTimeZones).toBeUndefined();
    expect(Array.isArray(local.timeZones)).toBe(true);
    const { idiomaDoFuso: doNode22 } = await import("../../src/server/pais");
    expect([doNode22("America/Sao_Paulo"), doNode22("Europe/Madrid"), doNode22("Europe/London")]).toEqual(["pt", "es", "en"]);
    expect(["UTC", ""].map((f) => doNode22(f))).toEqual(["pt", "pt"]);
    return fusos.map((f) => [f, doNode22(f)]);
  });
  expect(simulado).toEqual(fusos.map((f) => [f, idiomaDoFuso(f)]));
});

test("PAIS-22: sem getTimeZones nem timeZones, o módulo carrega e não derruba o painel", async () => {
  await semListas(async () => {
    const local = new Intl.Locale("und-BR") as LocaleComFusos;
    expect(local.getTimeZones).toBeUndefined();
    expect(local.timeZones).toBeUndefined();
    const { idiomaDoFuso: semLista } = await import("../../src/server/pais");
    expect(semLista("UTC")).toBe("pt");
    expect(["pt", "es", "en"]).toContain(semLista("America/Sao_Paulo"));
  });
});

test("PAIS-22: depois da simulação, o Intl.Locale volta como estava", async () => {
  const antes = Object.getOwnPropertyDescriptors(Intl.Locale.prototype);
  await noNode22(() => import("../../src/server/pais"));
  await semListas(() => import("../../src/server/pais"));
  expect(Object.getOwnPropertyDescriptors(Intl.Locale.prototype)).toEqual(antes);
});
