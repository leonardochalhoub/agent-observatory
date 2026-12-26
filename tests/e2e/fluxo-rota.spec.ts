// r1-fluxo-dados: a rota de verdade, no servidor compilado (a conta pesada roda na linha à parte).
import { expect, test } from "./app";

test("FR-1 o servidor no ar responde o fluxo, com e sem factory", async ({ start }) => {
  const app = await start();
  for (const q of ["", "?periodo=mes", "?factory=sem-factory"]) {
    const r = await app.json(`/api/factories/fluxo${q}`);
    expect(Object.keys(r.etapas), q).toContain("implementa");
  }
});
