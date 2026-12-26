import { expect, it } from "vitest";
import { dolar } from "@/components/format";

it("VC-1: apresenta custo positivo mesmo abaixo de vinte casas decimais", () => {
  expect(dolar(0)).toBe("US$ 0,00");
  expect(dolar(0.000008)).toBe("US$ 0,000008");
  expect(dolar(1e-21)).toBe("US$ 1E-21");
  expect(dolar(Number.MIN_VALUE)).toMatch(/^US\$ [1-9].*E-324$/);
});
