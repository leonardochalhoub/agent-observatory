// Tokenomics no padrão do site (tarefa 325, folha tokenomics-padrao): varreduras do repositório, sem servidor.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

describe("TPD: a aba usa o padrão do site", () => {
  test("TPD-1 (B-1): o CSS da aba não tem cor própria nem Fraunces", () => {
    const css = ler("src/components/tokenomics.css");
    expect(css.match(/#[0-9a-fA-F]{3,8}\b(?=\s*[;)},])/g) ?? []).toEqual([]);
    expect(css).not.toMatch(/fraunces/i);
  });

  test("TPD-2 (B-1): fundo, cartão, tinta, texto apagado e linha são apelidos dos tokens globais, sob .tk", () => {
    const css = ler("src/components/tokenomics.css");
    for (const [tk, global] of [["paper", "canvas"], ["card", "subtle"], ["ink", "ink"], ["muted", "muted"], ["line", "border"]])
      expect(css, tk).toMatch(new RegExp(`\\.tk\\b[^{}]*\\{[^}]*--tk-${tk}:\\s*var\\(--color-${global}\\)`));
  });

  test("TPD-3 (B-1): o rodapé da aba não cita mais a Fraunces, que a aba deixou de usar", () => {
    expect(ler("src/i18n/tokenomics.json")).not.toContain("Fraunces");
    expect(ler("src/app/tokenomics/page.tsx")).not.toContain("Fraunces");
  });

  test("TPD-4 (B-3): o beabá entra logo depois de 'Cada centavo tem dono'", () => {
    expect(ler("src/app/tokenomics/page.tsx")).toMatch(/<Centavo\b[^>]*\/>\s*<Beaba\b/);
    expect(ler("src/components/tokenomics/beaba.tsx")).toMatch(/id="beaba"/);
  });
});
