// Folha painel-em-dia, R-4 a R-8: quando a leitura do painel para de terminar voltas, o servidor diz desde quando e a tela troca o "ao vivo".
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/stream/route";
import { estadoDaPilula } from "../../src/components/data";
import { define } from "../../src/lib/idioma";
import { type Db, openDb } from "../../src/server/db";
import { leituraParada } from "../../src/server/fontes";
import { tmp } from "./helpers";

const alvo = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/server/runtime", () => ({ runtime: () => ({ listeners: new Set(), db: alvo.db }) }));

const FIM = "2026-12-15T17:18:05.000Z"; // 14:18:05 em São Paulo
const fimMs = Date.parse(FIM);

function banco(ultima: string | null): Db {
  const db = openDb(join(tmp(), "obs.db"));
  if (ultima !== null) db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('last_ingest', ?)").run(JSON.stringify({ at: ultima, files: 1, linesRead: 1 }));
  return db;
}

afterEach(() => {
  vi.useRealTimers();
  define("pt");
});

test("PE-4 parada só depois de 2 minutos sem terminar uma volta", () => {
  const db = banco(FIM);
  expect(leituraParada(db, new Date(fimMs + 120_000))).toBeNull();
  expect(leituraParada(db, new Date(fimMs + 120_001))).toBe(FIM);
  db.close();
  const vazio = banco(null);
  expect(leituraParada(vazio, new Date())).toBeNull();
  vazio.close();
});

describe("PE-5 o aviso que o servidor manda", () => {
  const abre = () => {
    const corta = new AbortController();
    const leitor = GET(new Request("http://x/api/stream", { signal: corta.signal })).body!.getReader();
    return { le: async () => new TextDecoder().decode((await leitor.read()).value), corta: () => corta.abort() };
  };

  test("com a leitura parada, a tela fica sabendo ao abrir; quando ela volta, no sinal seguinte", async () => {
    vi.useFakeTimers({ now: fimMs + 121_000 });
    const db = banco(FIM);
    alvo.db = db;
    const c = abre();
    expect(await c.le()).toBe(": ok\n\n");
    expect(await c.le()).toBe(`event: vivo\ndata: {"parada":"${FIM}"}\n\n`);
    // a leitura terminou uma volta: em até 15 s a tela sabe
    db.raw.prepare("UPDATE meta SET value = ? WHERE key = 'last_ingest'").run(JSON.stringify({ at: new Date(fimMs + 130_000).toISOString() }));
    vi.advanceTimersByTime(15_000);
    expect(await c.le()).toBe("event: vivo\ndata: 1\n\n");
    c.corta();
    db.close();
  });

  test("em dia, nada sai ao abrir; se ela para, o sinal de 15 s diz desde quando", async () => {
    vi.useFakeTimers({ now: fimMs + 110_000 });
    const db = banco(FIM);
    alvo.db = db;
    const c = abre();
    expect(await c.le()).toBe(": ok\n\n");
    vi.advanceTimersByTime(15_000); // 125 s depois da última volta
    expect(await c.le()).toBe(`event: vivo\ndata: {"parada":"${FIM}"}\n\n`);
    c.corta();
    db.close();
  });
});

describe("PE-6 o que a tela diz", () => {
  const base = { pausada: false, online: true, falhas: 0, dadosMs: fimMs, pedidoDesdeMs: null, agora: fimMs + 300_000, parada: fimMs };

  test("atrasado só quando nada mais grave ou mais novo vale", () => {
    expect(estadoDaPilula(base)).toBe("atrasado");
    expect(estadoDaPilula({ ...base, pedidoDesdeMs: base.agora - 5_000 }), "uma busca em curso não esconde o atraso").toBe("atrasado");
    expect(estadoDaPilula({ ...base, pausada: true })).toBe("pausado");
    expect(estadoDaPilula({ ...base, online: false })).toBe("sem-conexao");
    expect(estadoDaPilula({ ...base, falhas: 2, dadosMs: base.agora - 1_000 })).toBe("parado");
    expect(estadoDaPilula({ ...base, parada: null })).toBe("vivo");
  });

  // folha ao-vivo-em-todas: o texto "atrasado · dados de HH:MM:SS" era do LiveStatus, que saiu; a pílula diz o estado e a hora (AT/PE-7)
  test("o estado da pílula é 'atrasado' com a hora da última volta, sem reconectar", () => {
    const agora = fimMs + 300_000;
    expect(estadoDaPilula({ ...base, agora, parada: fimMs })).toBe("atrasado");
    expect(estadoDaPilula({ ...base, agora, parada: fimMs, online: false })).toBe("sem-conexao");
    define("es");
    expect(estadoDaPilula({ ...base, agora, parada: fimMs })).toBe("atrasado");
    define("en");
    expect(estadoDaPilula({ ...base, agora, parada: fimMs })).toBe("atrasado");
  });
});
