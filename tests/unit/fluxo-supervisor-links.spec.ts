// A faixa do SUPERVISOR sai do desenho: o módulo não a exporta e o código de Fluxo.tsx não tem o que a sustentava.
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import * as fluxo from "../../src/components/Fluxo";

const codigo = readFileSync(new URL("../../src/components/Fluxo.tsx", import.meta.url), "utf8");

describe("a faixa do SUPERVISOR saiu do desenho", () => {
  test("B-1: o módulo do desenho não exporta FaixaSupervisor", () => {
    expect(Object.keys(fluxo)).not.toContain("FaixaSupervisor");
  });

  test("B-2: o código de Fluxo.tsx não tem FaixaSupervisor, etapas.supervisor nem fluxo-supervisor-abre", () => {
    for (const trecho of ["FaixaSupervisor", "etapas.supervisor", "fluxo-supervisor-abre"]) {
      expect(codigo).not.toContain(trecho);
    }
  });
});
