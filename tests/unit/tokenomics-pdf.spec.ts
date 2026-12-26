// Tokenomics em PDF (tarefa 325, folha tokenomics-pdf): varreduras do repositório, sem servidor.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

describe("TPF: o PDF sai pelo navegador", () => {
  test("TPF-1 (B-2): o botão usa window.print e a aba não ganhou dependência", () => {
    expect(ler("src/components/tokenomics/pdf.tsx")).toContain("window.print()");
    const pkg = JSON.parse(ler("package.json")) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(["@dagrejs/dagre", "@xyflow/react", "next", "react", "react-dom", "recharts", "yaml"]);
  });

  test("TPF-2 (B-5): o CSS tem @media print e nenhuma quebra de página fixa", () => {
    const css = ler("src/components/tokenomics/pdf.css");
    expect(css).toMatch(/@media print/);
    expect(css).not.toMatch(/(page-)?break-(before|after)\s*:\s*(page|always|left|right)/);
  });
});
