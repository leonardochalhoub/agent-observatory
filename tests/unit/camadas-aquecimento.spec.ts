// T-20261222-camadas-seis-rapido (B-3): a lista do aquecimento das camadas tem os mesmos endereços que a tela pede, na ordem certa.
// A tela monta `periodo` antes de `camada` e não manda `factory` (src/components/tokenomics/camadas.tsx, linhas 35 a 40).
// Factories inventadas: "padaria", "horta" e, na conta de tamanho, sete ids sem nome real.
import { describe, expect, test } from "vitest";
import { urlsDeCamadas } from "../../src/server/runtime";

describe("camadas: aquecimento (B-3)", () => {
  test("CA-1 sem factory declarada, o aquecimento é só o nível tudo dos três períodos, nessa ordem", () => {
    expect(urlsDeCamadas([])).toEqual([
      "/api/tokenomics/camadas?periodo=dia&camada=tudo",
      "/api/tokenomics/camadas?periodo=semana&camada=tudo",
      "/api/tokenomics/camadas?periodo=mes&camada=tudo",
    ]);
  });

  test("CA-2 cada factory declarada entra em semana e em mes, depois de tudo, na ordem da declaração; `periodo` vem antes de `camada`, e não há `factory=`", () => {
    const urls = urlsDeCamadas(["padaria", "horta"]);
    expect(urls.slice(3)).toEqual([
      "/api/tokenomics/camadas?periodo=semana&camada=fpadaria",
      "/api/tokenomics/camadas?periodo=mes&camada=fpadaria",
      "/api/tokenomics/camadas?periodo=semana&camada=fhorta",
      "/api/tokenomics/camadas?periodo=mes&camada=fhorta",
    ]);
    expect(urls).toHaveLength(7);
    expect(new Set(urls).size, "sem endereço repetido").toBe(urls.length);
    expect(urls.some((u) => u.includes("factory="))).toBe(false);
  });

  test("CA-3 com as sete factories da cena, são 17 endereços: três de tudo e dois por factory", () => {
    const ids = ["padaria", "horta", "oficina", "biblioteca", "cafe", "estufa", "ponte"];
    expect(urlsDeCamadas(ids)).toHaveLength(3 + 2 * ids.length);
  });
});
