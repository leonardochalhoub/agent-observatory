// Como trabalhamos no padrão do site (tarefa 334): varreduras do repositório, sem servidor.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

describe("CNP: a mesma roupa e a mesma peça de PDF", () => {
  test("CNP-1 (B-1, B-2): o CSS da visão não tem o papel marrom, a letra própria nem fichas de cor próprias", () => {
    const css = ler("src/components/como-trabalhamos.css");
    expect(css).not.toMatch(/F7F2E8|17130F|EFE7D8|211C16/i);
    expect(css).not.toMatch(/fraunces/i);
  });

  test("CNP-2 (B-4): a visão usa a peça de PDF da Tokenomics, e só ela chama window.print", () => {
    expect(ler("src/components/ComoTrabalhamos.tsx")).toMatch(/PdfBotao[^\n]*from "\.\/tokenomics\/pdf"/);
    const pasta = "src/components";
    const quem = readdirSync(join(RAIZ, pasta), { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && ler(join(pasta, f)).includes("window.print("));
    expect(quem).toEqual([join("tokenomics", "pdf.tsx")]);
  });
});
