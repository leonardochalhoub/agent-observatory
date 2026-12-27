// A leitura nova de pastas deve chegar à derivação mesmo se a volta que a leu precisar esperar.
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import type { OrcaState } from "../../src/server/adapters/orca";
import { config, tmp } from "./helpers";

const cena = vi.hoisted(() => ({ agora: 1_000_000, pastas: [] as OrcaState["worktrees"], aplicadas: [] as OrcaState["worktrees"][] }));
vi.mock("../../src/server/adapters/orca", async (original) => ({
  ...await original<typeof import("../../src/server/adapters/orca")>(),
  readOrca: async () => ({ chats: {}, worktrees: structuredClone(cena.pastas) }),
}));
vi.mock("../../src/server/adapters/orca-worker-show", async (original) => ({
  ...await original<typeof import("../../src/server/adapters/orca-worker-show")>(),
  sincronizarWorkerShow: async () => false,
}));
vi.mock("../../src/server/derive", async (original) => {
  const real = await original<typeof import("../../src/server/derive")>();
  return {
    ...real,
    derive: (...args: Parameters<typeof real.derive>) => {
      real.derive(...args);
      cena.aplicadas.push(args[2]?.worktrees ?? []);
      // Primeira volta leva 400 ms simulados, logo a janela custa pelo menos 4 × 400 = 1600 ms.
      if (cena.aplicadas.length === 1) cena.agora += 400;
    },
  };
});

test("OR-PENDENTE: uma pasta nova permanece pendente até depois da janela de derive", async () => {
  const dir = tmp();
  const cfg = loadConfig(config(dir, { orca_bin: "orca-ficticio" }));
  const db = openDb(join(dir, "obs.db"));
  const relogio = vi.spyOn(Date, "now").mockImplementation(() => cena.agora);
  try {
    const volta = () => ingestAll(db, cfg, undefined, { deriveEvery: 1_000 });
    await volta();
    expect(cena.aplicadas).toEqual([[]]);

    const pasta = { id: "pasta-teste", parent: null, path: join(dir, "pasta"), bot: null };
    cena.pastas = [pasta];
    const adiada = await volta();
    expect(adiada.orca, "o snapshot novo já foi lido").toBe(true);
    expect(cena.aplicadas, "a derivação respeita a janela").toEqual([[]]);

    // A nova leitura é idêntica; 5000 ms já excedem a janela de 1600 ms.
    cena.agora += 5_000;
    expect((await volta()).orca).toBe(false);
    expect(cena.aplicadas, "a pasta lida durante a janela chega à derivação").toEqual([[], [{ ...pasta, gone: false }]]);
    await volta();
    expect(cena.aplicadas).toHaveLength(2);
  } finally {
    relogio.mockRestore();
    db.close();
  }
});
