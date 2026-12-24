// Folha tokenomics-conta, B-10: a rota /api/tokenomics entra na lista de aquecimento de runtime.ts (A-9: resposta em até 1 s).
// Varredura do código, como static.spec.ts: falha enquanto a rota não estiver na lista.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "./helpers";

describe("tokenomics-aquecimento (B-10)", () => {
  test("TK-A1 /api/tokenomics está na lista OITO de runtime.ts", () => {
    const fonte = readFileSync(join(REPO, "src", "server", "runtime.ts"), "utf8");
    const bloco = fonte.match(/const OITO = \[([\s\S]*?)\];/);
    expect(bloco, "a lista OITO não foi encontrada em runtime.ts").not.toBeNull();
    expect(bloco![1]).toContain('"/api/tokenomics"');
  });
});
